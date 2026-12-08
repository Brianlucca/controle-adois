"use server";

import { Timestamp, type DocumentData } from "firebase-admin/firestore";
import { revalidatePath } from "next/cache";
import { adminDb } from "@/lib/firebase-admin";
import { buildEntityAuditRecord } from "@/lib/finance/audit-log";
import {
  FinancialGoalAmountAdjustmentSchema,
  FinancialGoalCountAdjustmentSchema,
  FinancialGoalIdSchema,
  FinancialGoalMilestoneSchema,
  FinancialGoalSchema,
  FinancialGoalWorkspaceIdSchema,
} from "@/lib/finance/goal-schema";
import type {
  FinancialGoal,
  FinancialGoalKind,
  FinancialGoalMilestone,
  FinancialGoalProgressEntry,
} from "@/lib/finance/goal-types";
import { applyGoalProgressAdjustment } from "@/lib/finance/goals";
import { consumeWorkspaceActionRateLimit } from "@/lib/server/action-rate-limit";
import { fetchLinkMetadata } from "@/lib/server/link-metadata";
import {
  getAuthenticatedUser,
  getValidatedActiveWorkspace,
  handleAuthFailure,
} from "@/lib/server/action-context";
import {
  canEditWorkspace,
  getWorkspaceMemberId,
} from "@/lib/workspace/membership";

const MAX_GOALS_PER_WORKSPACE = 36;
const GOAL_MUTATION_RATE_LIMIT = { limit: 30, windowMs: 5 * 60_000 };

export async function getFinancialGoals(rawWorkspaceId: unknown) {
  const context = await getGoalContext();
  if (!context) {
    return { success: false as const, error: "unauthenticated", goals: [] };
  }
  if (!isExpectedWorkspace(rawWorkspaceId, context.workspaceRef.id)) {
    return {
      success: false as const,
      error: "workspace_changed" as const,
      goals: [],
    };
  }

  try {
    const snapshot = await context.workspaceRef
      .collection("goals")
      .limit(MAX_GOALS_PER_WORKSPACE + 1)
      .get();
    const goals = snapshot.docs
      .map((document) =>
        toFinancialGoal(document.id, document.data(), context.user.uid),
      )
      .filter((goal): goal is FinancialGoal => Boolean(goal))
      .sort((left, right) => left.targetDate.localeCompare(right.targetDate));
    return {
      success: true as const,
      goals,
      canEdit: context.canEdit,
    };
  } catch (error) {
    console.error("get_financial_goals_failed", error);
    return {
      success: false as const,
      error: "Não foi possível carregar as metas.",
      goals: [],
    };
  }
}

export async function saveFinancialGoal(
  rawData: unknown,
  rawGoalId?: unknown,
  rawWorkspaceId?: unknown,
) {
  const context = await getGoalContext();
  if (!context) return await handleAuthFailure();
  if (!isExpectedWorkspace(rawWorkspaceId, context.workspaceRef.id)) {
    return {
      success: false,
      error: "O espaço ativo mudou. Abra o formulário novamente.",
    };
  }
  if (!context.canEdit) {
    return { success: false, error: "Você não pode alterar este espaço." };
  }
  const rateLimitError = await getGoalRateLimitError(context);
  if (rateLimitError) return rateLimitError;

  const parsed = FinancialGoalSchema.safeParse(rawData);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }
  const participantIds = getParticipantIds(
    context.workspaceData,
    context.user.uid,
  );
  if (!participantIds.has(parsed.data.responsibleUserId)) {
    return {
      success: false,
      error: "Escolha uma pessoa deste espaço para acompanhar.",
    };
  }
  if (
    parsed.data.ownerUserId &&
    !participantIds.has(parsed.data.ownerUserId)
  ) {
    return { success: false, error: "Escolha uma pessoa deste espaço." };
  }
  if (parsed.data.scope === "shared" && participantIds.size < 2) {
    return {
      success: false,
      error: "Convide outra pessoa antes de criar uma meta do casal.",
    };
  }

  const targetAmountCents = toOptionalCents(parsed.data.targetAmount);
  const record = {
    kind: parsed.data.kind,
    name: parsed.data.name,
    description: parsed.data.description,
    targetDate: parsed.data.targetDate,
    scope: parsed.data.scope,
    ownerUserId: parsed.data.ownerUserId || null,
    responsibleUserId: parsed.data.responsibleUserId,
    accent: parsed.data.accent,
    targetAmountCents:
      parsed.data.kind === "amount" ? targetAmountCents : null,
    currentAmountCents:
      parsed.data.kind === "amount" ? 0 : null,
    targetCount:
      parsed.data.kind === "consistency" ? parsed.data.targetCount || 0 : null,
    currentCount:
      parsed.data.kind === "consistency" ? 0 : null,
    unit: parsed.data.kind === "consistency" ? parsed.data.unit || null : null,
    milestones: [],
  };
  const collection = context.workspaceRef.collection("goals");

  try {
    if (rawGoalId !== undefined) {
      const goalId = FinancialGoalIdSchema.safeParse(rawGoalId);
      if (!goalId.success) return { success: false, error: "Meta inválida." };
      const ref = collection.doc(goalId.data);
      const current = await ref.get();
      if (!current.exists) {
        return { success: false, error: "Meta não encontrada." };
      }
      const changes = {
        name: parsed.data.name,
        description: parsed.data.description,
        targetDate: parsed.data.targetDate,
        scope: parsed.data.scope,
        ownerUserId: parsed.data.ownerUserId || null,
        responsibleUserId: parsed.data.responsibleUserId,
        accent: parsed.data.accent,
        updatedAt: new Date(),
        updatedBy: context.user.uid,
      };
      const batch = adminDb.batch();
      batch.update(ref, changes);
      batch.set(
        context.workspaceRef.collection("auditLogs").doc(),
        buildEntityAuditRecord({
          action: "updated",
          entityType: "goal",
          entityId: ref.id,
          user: context.user,
          before: current.data() || null,
          after: { ...current.data(), ...changes },
        }),
      );
      await batch.commit();
      revalidateGoalPaths();
      return { success: true, id: ref.id };
    }

    const countSnapshot = await collection.limit(MAX_GOALS_PER_WORKSPACE).get();
    if (countSnapshot.size >= MAX_GOALS_PER_WORKSPACE) {
      return {
        success: false,
        error: `Este espaço atingiu o limite de ${MAX_GOALS_PER_WORKSPACE} metas.`,
      };
    }
    const ref = collection.doc();
    const created = {
      ...record,
      createdAt: new Date(),
      createdBy: context.user.uid,
      updatedAt: null,
      updatedBy: null,
    };
    const batch = adminDb.batch();
    batch.set(ref, created);
    batch.set(
      context.workspaceRef.collection("auditLogs").doc(),
      buildEntityAuditRecord({
        action: "created",
        entityType: "goal",
        entityId: ref.id,
        user: context.user,
        after: created,
      }),
    );
    await batch.commit();
    revalidateGoalPaths();
    return { success: true, id: ref.id };
  } catch (error) {
    console.error("save_financial_goal_failed", error);
    return { success: false, error: "Não foi possível salvar a meta." };
  }
}

export async function getFinancialGoalProgressEntries(
  rawGoalId: unknown,
  rawWorkspaceId: unknown,
) {
  const context = await getGoalContext();
  if (!context) return { success: false as const, entries: [] };
  if (!isExpectedWorkspace(rawWorkspaceId, context.workspaceRef.id)) {
    return { success: false as const, entries: [] };
  }
  const goalId = FinancialGoalIdSchema.safeParse(rawGoalId);
  if (!goalId.success) return { success: false as const, entries: [] };

  try {
    const snapshot = await context.workspaceRef
      .collection("goals")
      .doc(goalId.data)
      .collection("progressEntries")
      .orderBy("createdAt", "desc")
      .limit(12)
      .get();
    const entries = snapshot.docs.flatMap((document) => {
      const data = document.data();
      if (
        !["increase", "decrease"].includes(data.direction) ||
        !Number.isSafeInteger(data.amountCents) ||
        !Number.isSafeInteger(data.beforeCents) ||
        !Number.isSafeInteger(data.afterCents)
      ) {
        return [];
      }
      return [{
        id: document.id,
        direction: data.direction,
        amountCents: data.amountCents,
        beforeCents: data.beforeCents,
        afterCents: data.afterCents,
        createdAt: toIsoString(data.createdAt) || "",
        createdBy: typeof data.createdBy === "string" ? data.createdBy : "",
      } satisfies FinancialGoalProgressEntry];
    });
    return { success: true as const, entries };
  } catch (error) {
    console.error("get_goal_progress_entries_failed", error);
    return { success: false as const, entries: [] };
  }
}

export async function adjustFinancialGoalAmount(
  rawGoalId: unknown,
  rawAdjustment: unknown,
  rawWorkspaceId: unknown,
) {
  const context = await getGoalContext();
  if (!context) return await handleAuthFailure();
  const error = await validateGoalMutation(
    context,
    rawGoalId,
    rawWorkspaceId,
  );
  if (error) return error;
  const goalId = FinancialGoalIdSchema.parse(rawGoalId);
  const adjustment = FinancialGoalAmountAdjustmentSchema.safeParse(rawAdjustment);
  if (!adjustment.success) {
    return { success: false, error: adjustment.error.issues[0].message };
  }
  const amountCents = Math.round(adjustment.data.amount * 100);
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    return { success: false, error: "O valor informado é inválido." };
  }

  const goalRef = context.workspaceRef.collection("goals").doc(goalId);
  const entryRef = goalRef.collection("progressEntries").doc();
  try {
    let nextAmountCents = 0;
    await adminDb.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(goalRef);
      if (!snapshot.exists) throw new Error("goal_not_found");
      const before = snapshot.data() || {};
      if ((isGoalKind(before.kind) ? before.kind : "amount") !== "amount") {
        throw new Error("wrong_goal_kind");
      }
      const currentAmountCents = getStoredCurrentAmountCents(before);
      try {
        nextAmountCents = applyGoalProgressAdjustment(
          currentAmountCents,
          amountCents,
          adjustment.data.direction,
        );
      } catch {
        throw new Error("negative_goal_progress");
      }
      const changes = {
        currentAmountCents: nextAmountCents,
        updatedAt: new Date(),
        updatedBy: context.user.uid,
      };
      const entry = {
        direction: adjustment.data.direction,
        amountCents,
        beforeCents: currentAmountCents,
        afterCents: nextAmountCents,
        createdAt: new Date(),
        createdBy: context.user.uid,
      };
      transaction.update(goalRef, changes);
      transaction.set(entryRef, entry);
      transaction.set(
        context.workspaceRef.collection("auditLogs").doc(),
        buildEntityAuditRecord({
          action: "status_changed",
          entityType: "goal",
          entityId: goalRef.id,
          user: context.user,
          before,
          after: { ...before, ...changes, progressEntry: entry },
        }),
      );
    });
    revalidateGoalPaths();
    return { success: true, currentAmountCents: nextAmountCents };
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : "";
    if (message === "negative_goal_progress") {
      return { success: false, error: "A retirada não pode deixar o progresso negativo." };
    }
    if (message === "wrong_goal_kind") {
      return { success: false, error: "Esta meta não usa atualização por valor." };
    }
    console.error("adjust_goal_amount_failed", caught);
    return { success: false, error: "Não foi possível atualizar o valor da meta." };
  }
}

export async function adjustFinancialGoalConsistency(
  rawGoalId: unknown,
  rawAdjustment: unknown,
  rawWorkspaceId: unknown,
) {
  const context = await getGoalContext();
  if (!context) return await handleAuthFailure();
  const error = await validateGoalMutation(
    context,
    rawGoalId,
    rawWorkspaceId,
  );
  if (error) return error;
  const goalId = FinancialGoalIdSchema.parse(rawGoalId);
  const adjustment = FinancialGoalCountAdjustmentSchema.safeParse(rawAdjustment);
  if (!adjustment.success) {
    return { success: false, error: adjustment.error.issues[0].message };
  }
  const goalRef = context.workspaceRef.collection("goals").doc(goalId);
  try {
    let nextCount = 0;
    await adminDb.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(goalRef);
      if (!snapshot.exists) throw new Error("goal_not_found");
      const before = snapshot.data() || {};
      if (before.kind !== "consistency") throw new Error("wrong_goal_kind");
      const currentCount = Math.max(0, Number(before.currentCount) || 0);
      try {
        nextCount = applyGoalProgressAdjustment(
          currentCount,
          adjustment.data.count,
          adjustment.data.direction,
        );
      } catch {
        throw new Error("negative_goal_progress");
      }
      const changes = {
        currentCount: nextCount,
        updatedAt: new Date(),
        updatedBy: context.user.uid,
      };
      transaction.update(goalRef, changes);
      transaction.set(
        context.workspaceRef.collection("auditLogs").doc(),
        buildEntityAuditRecord({
          action: "status_changed",
          entityType: "goal",
          entityId: goalRef.id,
          user: context.user,
          before,
          after: { ...before, ...changes },
        }),
      );
    });
    revalidateGoalPaths();
    return { success: true, currentCount: nextCount };
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : "";
    if (message === "negative_goal_progress") {
      return { success: false, error: "A redução não pode deixar o progresso negativo." };
    }
    return { success: false, error: "Não foi possível atualizar o desafio." };
  }
}

export async function addFinancialGoalMilestone(
  rawGoalId: unknown,
  rawData: unknown,
  rawWorkspaceId: unknown,
) {
  const context = await getGoalContext();
  if (!context) return await handleAuthFailure();
  const error = await validateGoalMutation(
    context,
    rawGoalId,
    rawWorkspaceId,
  );
  if (error) return error;
  const goalId = FinancialGoalIdSchema.parse(rawGoalId);
  const parsed = FinancialGoalMilestoneSchema.safeParse(rawData);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }
  const amountCents = Math.round(parsed.data.amount * 100);
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    return { success: false, error: "O valor informado é inválido." };
  }
  const goalRef = context.workspaceRef.collection("goals").doc(goalId);
  try {
    const goalSnapshot = await goalRef.get();
    if (!goalSnapshot.exists) {
      return { success: false, error: "Meta não encontrada." };
    }
    if (goalSnapshot.data()?.kind !== "checklist") {
      return { success: false, error: "Esta meta não usa etapas." };
    }
  } catch (caught) {
    console.error("validate_goal_for_milestone_failed", caught);
    return { success: false, error: "Não foi possível adicionar a etapa." };
  }
  const linkMetadata = await fetchLinkMetadata(parsed.data.link);
  const milestoneId = goalRef.collection("progressEntries").doc().id;
  try {
    await adminDb.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(goalRef);
      if (!snapshot.exists) throw new Error("goal_not_found");
      const before = snapshot.data() || {};
      if (before.kind !== "checklist") throw new Error("wrong_goal_kind");
      const milestones = toMilestones(before.milestones);
      if (milestones.length >= 12) throw new Error("milestone_limit");
      const nextMilestones = [
        ...milestones,
        {
          id: milestoneId,
          label: parsed.data.label,
          amountCents,
          link: parsed.data.link,
          linkTitle: linkMetadata.title,
          imageUrl: linkMetadata.imageUrl,
          siteName: linkMetadata.siteName,
          completed: false,
        },
      ];
      const changes = {
        milestones: nextMilestones,
        updatedAt: new Date(),
        updatedBy: context.user.uid,
      };
      transaction.update(goalRef, changes);
      transaction.set(
        context.workspaceRef.collection("auditLogs").doc(),
        buildEntityAuditRecord({
          action: "updated",
          entityType: "goal",
          entityId: goalRef.id,
          user: context.user,
          before,
          after: { ...before, ...changes },
        }),
      );
    });
    revalidateGoalPaths();
    return { success: true, id: milestoneId };
  } catch (caught) {
    if (caught instanceof Error && caught.message === "milestone_limit") {
      return { success: false, error: "Esta meta já possui o limite de 12 etapas." };
    }
    return { success: false, error: "Não foi possível adicionar a etapa." };
  }
}

export async function updateFinancialGoalMilestone(
  rawGoalId: unknown,
  rawMilestoneId: unknown,
  rawData: unknown,
  rawWorkspaceId: unknown,
) {
  const context = await getGoalContext();
  if (!context) return await handleAuthFailure();
  const error = await validateGoalMutation(
    context,
    rawGoalId,
    rawWorkspaceId,
  );
  if (error) return error;
  const goalId = FinancialGoalIdSchema.parse(rawGoalId);
  const milestoneId = FinancialGoalIdSchema.safeParse(rawMilestoneId);
  if (!milestoneId.success) {
    return { success: false, error: "Etapa inválida." };
  }
  const parsed = FinancialGoalMilestoneSchema.safeParse(rawData);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }
  const amountCents = Math.round(parsed.data.amount * 100);
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    return { success: false, error: "O valor informado é inválido." };
  }

  const goalRef = context.workspaceRef.collection("goals").doc(goalId);
  try {
    const goalSnapshot = await goalRef.get();
    const goalData = goalSnapshot.data();
    if (!goalSnapshot.exists) {
      return { success: false, error: "Meta não encontrada." };
    }
    if (goalData?.kind !== "checklist") {
      return { success: false, error: "Esta meta não usa etapas." };
    }
    if (!toMilestones(goalData.milestones).some((item) => item.id === milestoneId.data)) {
      return { success: false, error: "Etapa não encontrada." };
    }
  } catch (caught) {
    console.error("validate_goal_milestone_update_failed", caught);
    return { success: false, error: "Não foi possível atualizar a etapa." };
  }

  const linkMetadata = await fetchLinkMetadata(parsed.data.link);
  try {
    await adminDb.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(goalRef);
      if (!snapshot.exists) throw new Error("goal_not_found");
      const before = snapshot.data() || {};
      if (before.kind !== "checklist") throw new Error("wrong_goal_kind");
      const milestones = toMilestones(before.milestones);
      if (!milestones.some((item) => item.id === milestoneId.data)) {
        throw new Error("milestone_not_found");
      }
      const changes = {
        milestones: milestones.map((item) =>
          item.id === milestoneId.data
            ? {
                ...item,
                label: parsed.data.label,
                amountCents,
                link: parsed.data.link,
                linkTitle: linkMetadata.title,
                imageUrl: linkMetadata.imageUrl,
                siteName: linkMetadata.siteName,
              }
            : item,
        ),
        updatedAt: new Date(),
        updatedBy: context.user.uid,
      };
      transaction.update(goalRef, changes);
      transaction.set(
        context.workspaceRef.collection("auditLogs").doc(),
        buildEntityAuditRecord({
          action: "updated",
          entityType: "goal",
          entityId: goalRef.id,
          user: context.user,
          before,
          after: { ...before, ...changes },
        }),
      );
    });
    revalidateGoalPaths();
    return { success: true };
  } catch {
    return { success: false, error: "Não foi possível atualizar a etapa." };
  }
}

export async function deleteFinancialGoalMilestone(
  rawGoalId: unknown,
  rawMilestoneId: unknown,
  rawWorkspaceId: unknown,
) {
  const context = await getGoalContext();
  if (!context) return await handleAuthFailure();
  const error = await validateGoalMutation(
    context,
    rawGoalId,
    rawWorkspaceId,
  );
  if (error) return error;
  const goalId = FinancialGoalIdSchema.parse(rawGoalId);
  const milestoneId = FinancialGoalIdSchema.safeParse(rawMilestoneId);
  if (!milestoneId.success) {
    return { success: false, error: "Etapa inválida." };
  }

  const goalRef = context.workspaceRef.collection("goals").doc(goalId);
  try {
    await adminDb.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(goalRef);
      if (!snapshot.exists) throw new Error("goal_not_found");
      const before = snapshot.data() || {};
      if (before.kind !== "checklist") throw new Error("wrong_goal_kind");
      const milestones = toMilestones(before.milestones);
      if (!milestones.some((item) => item.id === milestoneId.data)) {
        throw new Error("milestone_not_found");
      }
      const changes = {
        milestones: milestones.filter((item) => item.id !== milestoneId.data),
        updatedAt: new Date(),
        updatedBy: context.user.uid,
      };
      transaction.update(goalRef, changes);
      transaction.set(
        context.workspaceRef.collection("auditLogs").doc(),
        buildEntityAuditRecord({
          action: "updated",
          entityType: "goal",
          entityId: goalRef.id,
          user: context.user,
          before,
          after: { ...before, ...changes },
        }),
      );
    });
    revalidateGoalPaths();
    return { success: true };
  } catch {
    return { success: false, error: "Não foi possível excluir a etapa." };
  }
}

export async function setFinancialGoalMilestoneCompleted(
  rawGoalId: unknown,
  rawMilestoneId: unknown,
  completed: boolean,
  rawWorkspaceId: unknown,
) {
  const context = await getGoalContext();
  if (!context) return await handleAuthFailure();
  const error = await validateGoalMutation(
    context,
    rawGoalId,
    rawWorkspaceId,
  );
  if (error) return error;
  const goalId = FinancialGoalIdSchema.parse(rawGoalId);
  const milestoneId = FinancialGoalIdSchema.safeParse(rawMilestoneId);
  if (!milestoneId.success || typeof completed !== "boolean") {
    return { success: false, error: "Etapa inválida." };
  }
  const goalRef = context.workspaceRef.collection("goals").doc(goalId);
  try {
    await adminDb.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(goalRef);
      if (!snapshot.exists) throw new Error("goal_not_found");
      const before = snapshot.data() || {};
      if (before.kind !== "checklist") throw new Error("wrong_goal_kind");
      const milestones = toMilestones(before.milestones);
      if (!milestones.some((item) => item.id === milestoneId.data)) {
        throw new Error("milestone_not_found");
      }
      const changes = {
        milestones: milestones.map((item) =>
          item.id === milestoneId.data ? { ...item, completed } : item,
        ),
        updatedAt: new Date(),
        updatedBy: context.user.uid,
      };
      transaction.update(goalRef, changes);
      transaction.set(
        context.workspaceRef.collection("auditLogs").doc(),
        buildEntityAuditRecord({
          action: "status_changed",
          entityType: "goal",
          entityId: goalRef.id,
          user: context.user,
          before,
          after: { ...before, ...changes },
        }),
      );
    });
    revalidateGoalPaths();
    return { success: true };
  } catch {
    return { success: false, error: "Não foi possível atualizar a etapa." };
  }
}

export async function deleteFinancialGoal(
  rawGoalId: unknown,
  rawWorkspaceId: unknown,
) {
  const context = await getGoalContext();
  if (!context) return await handleAuthFailure();
  if (!isExpectedWorkspace(rawWorkspaceId, context.workspaceRef.id)) {
    return { success: false, error: "O espaço ativo mudou. Tente novamente." };
  }
  if (!context.canEdit) {
    return { success: false, error: "Você não pode alterar este espaço." };
  }
  const goalId = FinancialGoalIdSchema.safeParse(rawGoalId);
  if (!goalId.success) return { success: false, error: "Meta inválida." };
  const rateLimitError = await getGoalRateLimitError(context);
  if (rateLimitError) return rateLimitError;

  try {
    const ref = context.workspaceRef.collection("goals").doc(goalId.data);
    const current = await ref.get();
    if (!current.exists) return { success: false, error: "Meta não encontrada." };
    const auditRecord = buildEntityAuditRecord({
      action: "deleted",
      entityType: "goal",
      entityId: ref.id,
      user: context.user,
      before: current.data() || null,
    });
    await adminDb.recursiveDelete(ref);
    await context.workspaceRef.collection("auditLogs").add(
      auditRecord,
    );
    revalidateGoalPaths();
    return { success: true };
  } catch (error) {
    console.error("delete_financial_goal_failed", error);
    return { success: false, error: "Não foi possível excluir a meta." };
  }
}

async function getGoalContext(): Promise<GoalContext | null> {
  const user = await getAuthenticatedUser();
  if (!user) return null;
  const workspace = await getValidatedActiveWorkspace(user.uid);
  if (!workspace) return null;
  return {
    user,
    workspaceRef: adminDb.collection("workspaces").doc(workspace.id),
    workspaceData: workspace.data,
    canEdit: canEditWorkspace(workspace.data, user.uid),
  };
}

type GoalContext = {
  user: { uid: string; name?: string; email?: string };
  workspaceRef: FirebaseFirestore.DocumentReference;
  workspaceData: DocumentData;
  canEdit: boolean;
};

function isExpectedWorkspace(rawWorkspaceId: unknown, workspaceId: string) {
  const parsed = FinancialGoalWorkspaceIdSchema.safeParse(rawWorkspaceId);
  return parsed.success && parsed.data === workspaceId;
}

function getParticipantIds(workspace: DocumentData, currentUserId: string) {
  return new Set([
    currentUserId,
    ...(workspace.members || [])
      .map(getWorkspaceMemberId)
      .filter((id: string | undefined): id is string => Boolean(id)),
  ]);
}

function toOptionalCents(value: number | null | undefined) {
  if (value === null || value === undefined) return null;
  const cents = Math.round(value * 100);
  return Number.isSafeInteger(cents) ? cents : null;
}

function getStoredCurrentAmountCents(data: DocumentData) {
  if (Number.isSafeInteger(data.currentAmountCents)) {
    return Math.max(0, Number(data.currentAmountCents));
  }
  const legacyAmount = Number(data.currentAmount);
  return Number.isFinite(legacyAmount) && legacyAmount > 0
    ? Math.round(legacyAmount * 100)
    : 0;
}

async function validateGoalMutation(
  context: GoalContext,
  rawGoalId: unknown,
  rawWorkspaceId: unknown,
) {
  if (!isExpectedWorkspace(rawWorkspaceId, context.workspaceRef.id)) {
    return { success: false, error: "O espaço ativo mudou. Tente novamente." };
  }
  if (!context.canEdit) {
    return { success: false, error: "Você não pode alterar este espaço." };
  }
  if (!FinancialGoalIdSchema.safeParse(rawGoalId).success) {
    return { success: false, error: "Meta inválida." };
  }
  return await getGoalRateLimitError(context);
}

function toFinancialGoal(
  id: string,
  data: DocumentData,
  currentUserId: string,
): FinancialGoal | null {
  const kind = isGoalKind(data.kind) ? data.kind : "amount";
  const targetDate = typeof data.targetDate === "string" ? data.targetDate : "";
  const name = typeof data.name === "string" ? data.name.trim() : "";
  if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) return null;
  const legacyTarget = Number(data.targetAmount);
  const legacyCurrent = Number(data.currentAmount);
  const targetAmountCents = Number.isSafeInteger(data.targetAmountCents)
    ? data.targetAmountCents
    : Number.isFinite(legacyTarget)
      ? Math.round(legacyTarget * 100)
      : null;
  const currentAmountCents = Number.isSafeInteger(data.currentAmountCents)
    ? data.currentAmountCents
    : Number.isFinite(legacyCurrent)
      ? Math.round(legacyCurrent * 100)
      : 0;
  return {
    id,
    kind,
    name,
    description: typeof data.description === "string" ? data.description : "",
    targetDate,
    scope: data.scope === "individual" ? "individual" : "shared",
    ownerUserId:
      data.scope === "individual" && typeof data.ownerUserId === "string"
        ? data.ownerUserId
        : null,
    responsibleUserId:
      typeof data.responsibleUserId === "string"
        ? data.responsibleUserId
        : typeof data.createdBy === "string"
          ? data.createdBy
          : currentUserId,
    accent: ["blue", "green", "coral", "violet"].includes(data.accent)
      ? data.accent
      : "blue",
    targetAmountCents: kind === "amount" ? targetAmountCents : null,
    currentAmountCents: kind === "amount" ? currentAmountCents : null,
    targetCount:
      kind === "consistency" ? Math.max(0, Number(data.targetCount) || 0) : null,
    currentCount:
      kind === "consistency" ? Math.max(0, Number(data.currentCount) || 0) : null,
    unit:
      kind === "consistency" && typeof data.unit === "string" ? data.unit : null,
    milestones: kind === "checklist" ? toMilestones(data.milestones) : [],
    createdAt: toIsoString(data.createdAt) || "",
    createdBy:
      typeof data.createdBy === "string" ? data.createdBy : currentUserId,
    updatedAt: toIsoString(data.updatedAt),
    updatedBy: typeof data.updatedBy === "string" ? data.updatedBy : null,
  };
}

function isGoalKind(value: unknown): value is FinancialGoalKind {
  return ["amount", "checklist", "consistency"].includes(String(value));
}

function toMilestones(value: unknown): FinancialGoalMilestone[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 12).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const record = item as Record<string, unknown>;
    if (typeof record.id !== "string" || typeof record.label !== "string") {
      return [];
    }
    return [
      {
        id: record.id,
        label: record.label,
        amountCents:
          Number.isSafeInteger(record.amountCents) &&
          Number(record.amountCents) >= 0
            ? Number(record.amountCents)
            : null,
        link: toHttpUrl(record.link),
        linkTitle: toOptionalText(record.linkTitle, 180),
        imageUrl: toHttpUrl(record.imageUrl),
        siteName: toOptionalText(record.siteName, 100),
        completed: record.completed === true,
      },
    ];
  });
}

function toHttpUrl(value: unknown) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

function toOptionalText(value: unknown, maxLength: number) {
  if (typeof value !== "string") return null;
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized ? normalized.slice(0, maxLength) : null;
}

function toIsoString(value: unknown) {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  return typeof value === "string" ? value : null;
}

async function getGoalRateLimitError(context: GoalContext) {
  try {
    const rate = await consumeWorkspaceActionRateLimit({
      workspaceRef: context.workspaceRef,
      userId: context.user.uid,
      scope: "goals:write",
      policy: GOAL_MUTATION_RATE_LIMIT,
    });
    if (rate.allowed) return null;
    const minutes = Math.max(1, Math.ceil(rate.retryAfterSeconds / 60));
    return {
      success: false,
      error: `Muitas alterações de metas. Aguarde ${minutes} minuto${minutes > 1 ? "s" : ""}.`,
    };
  } catch (error) {
    console.error("goal_rate_limit_failed", error);
    return {
      success: false,
      error: "Não foi possível validar o limite de alterações. Tente novamente.",
    };
  }
}

function revalidateGoalPaths() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/goals");
}
