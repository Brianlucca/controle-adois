"use server";

import { revalidatePath } from "next/cache";
import { adminDb } from "@/lib/firebase-admin";
import { buildEntityAuditRecord } from "@/lib/finance/audit-log";
import {
  PersonalPixKeyIdSchema,
  PersonalPixKeyInputSchema,
  PIX_KEY_TYPES,
  type PersonalPixKey,
  type PixKeyType,
} from "@/lib/finance/pix-keys";
import {
  getAuthenticatedUser,
  getValidatedActiveWorkspace,
  handleAuthFailure,
} from "@/lib/server/action-context";
import { consumeWorkspaceActionRateLimit } from "@/lib/server/action-rate-limit";

const MAX_PIX_KEYS_PER_USER = 20;

export async function getPersonalPixKeys() {
  const context = await getPixKeyContext();
  if (!context) return { success: false as const, keys: [], error: "unauthenticated" };

  try {
    const snapshot = await context.workspaceRef
      .collection("pixKeys")
      .where("ownerUserId", "==", context.user.uid)
      .limit(MAX_PIX_KEYS_PER_USER)
      .get();
    const keys: PersonalPixKey[] = snapshot.docs
      .map((document) => {
        const data = document.data();
        return {
          id: document.id,
          label: typeof data.label === "string" ? data.label : "Minha chave",
          keyValue: typeof data.keyValue === "string" ? data.keyValue : "",
          keyType: isPixKeyType(data.keyType) ? data.keyType : "random",
          accountId: typeof data.accountId === "string" ? data.accountId : "",
          createdAt: data.createdAt?.toDate?.().toISOString?.() || "",
        };
      })
      .filter((key) => Boolean(key.keyValue && key.accountId))
      .sort((left, right) => left.label.localeCompare(right.label, "pt-BR"));
    return { success: true as const, keys };
  } catch (error) {
    console.error("get_personal_pix_keys_failed", error);
    return { success: false as const, keys: [], error: "Não foi possível carregar suas chaves Pix." };
  }
}

export async function createPersonalPixKey(rawData: unknown) {
  const context = await getPixKeyContext();
  if (!context) return await handleAuthFailure();
  const parsed = PersonalPixKeyInputSchema.safeParse(rawData);
  if (!parsed.success) return { success: false as const, error: parsed.error.issues[0].message };
  const rateError = await getPixKeyRateLimitError(context);
  if (rateError) return rateError;

  const accountRef = context.workspaceRef.collection("accounts").doc(parsed.data.accountId);
  const keysRef = context.workspaceRef.collection("pixKeys");
  const [account, existing] = await Promise.all([
    accountRef.get(),
    keysRef.where("ownerUserId", "==", context.user.uid).limit(MAX_PIX_KEYS_PER_USER + 1).get(),
  ]);
  if (!account.exists || account.data()?.archivedAt) {
    return { success: false as const, error: "Selecione uma conta ativa." };
  }
  const accountOwnerId = account.data()?.ownerUserId;
  if (typeof accountOwnerId === "string" && accountOwnerId !== context.user.uid) {
    return { success: false as const, error: "Você só pode vincular suas chaves a uma conta sua ou compartilhada." };
  }
  if (existing.size >= MAX_PIX_KEYS_PER_USER) {
    return { success: false as const, error: `Você pode salvar até ${MAX_PIX_KEYS_PER_USER} chaves Pix.` };
  }
  if (existing.docs.some((document) => document.data().keyValue === parsed.data.keyValue)) {
    return { success: false as const, error: "Esta chave Pix já está cadastrada." };
  }

  const keyRef = keysRef.doc();
  const record = {
    ...parsed.data,
    ownerUserId: context.user.uid,
    createdAt: new Date(),
    createdBy: context.user.uid,
  };
  const batch = adminDb.batch();
  batch.set(keyRef, record);
  batch.set(
    context.workspaceRef.collection("auditLogs").doc(),
    buildEntityAuditRecord({
      action: "created",
      entityType: "pix_key",
      entityId: keyRef.id,
      user: context.user,
      after: {
        label: record.label,
        keyType: record.keyType,
        accountId: record.accountId,
        ownerUserId: record.ownerUserId,
      },
    }),
  );
  await batch.commit();
  revalidatePath("/dashboard/accounts");
  return { success: true as const, id: keyRef.id };
}

export async function deletePersonalPixKey(rawId: unknown) {
  const context = await getPixKeyContext();
  if (!context) return await handleAuthFailure();
  const parsed = PersonalPixKeyIdSchema.safeParse(rawId);
  if (!parsed.success) return { success: false as const, error: parsed.error.issues[0].message };
  const rateError = await getPixKeyRateLimitError(context);
  if (rateError) return rateError;

  const keyRef = context.workspaceRef.collection("pixKeys").doc(parsed.data);
  const key = await keyRef.get();
  if (!key.exists || key.data()?.ownerUserId !== context.user.uid) {
    return { success: false as const, error: "Chave Pix não encontrada." };
  }
  const batch = adminDb.batch();
  batch.delete(keyRef);
  batch.set(
    context.workspaceRef.collection("auditLogs").doc(),
    buildEntityAuditRecord({
      action: "deleted",
      entityType: "pix_key",
      entityId: keyRef.id,
      user: context.user,
      before: {
        label: key.data()?.label,
        keyType: key.data()?.keyType,
        accountId: key.data()?.accountId,
        ownerUserId: context.user.uid,
      },
    }),
  );
  await batch.commit();
  revalidatePath("/dashboard/accounts");
  return { success: true as const };
}

async function getPixKeyContext() {
  const user = await getAuthenticatedUser();
  if (!user) return null;
  const workspace = await getValidatedActiveWorkspace(user.uid);
  if (!workspace) return null;
  return {
    user,
    workspaceRef: adminDb.collection("workspaces").doc(workspace.id),
  };
}

async function getPixKeyRateLimitError(context: NonNullable<Awaited<ReturnType<typeof getPixKeyContext>>>) {
  try {
    const rate = await consumeWorkspaceActionRateLimit({
      workspaceRef: context.workspaceRef,
      userId: context.user.uid,
      scope: "pix-keys:write",
      policy: { limit: 20, windowMs: 5 * 60_000 },
    });
    return rate.allowed
      ? null
      : { success: false as const, error: "Muitas alterações de chaves Pix. Aguarde alguns minutos." };
  } catch (error) {
    console.error("pix_key_rate_limit_failed", error);
    return { success: false as const, error: "Não foi possível validar a alteração. Tente novamente." };
  }
}

function isPixKeyType(value: unknown): value is PixKeyType {
  return typeof value === "string" && PIX_KEY_TYPES.includes(value as PixKeyType);
}
