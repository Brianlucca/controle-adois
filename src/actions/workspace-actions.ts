"use server";

import { FieldValue } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { adminDb } from "@/lib/firebase-admin";
import { getAuthenticatedUser } from "@/lib/server/action-context";
import { buildEntityAuditRecord } from "@/lib/finance/audit-log";
import { isSameIdentity } from "@/lib/security/authorization";
import {
  clearPersistedActiveWorkspace,
  getActiveWorkspaceId as resolveActiveWorkspaceId,
  getFallbackWorkspaceId,
  persistActiveWorkspace,
} from "@/lib/server/workspace-session";
import {
  applyWorkspaceMemberPermissions,
  getWorkspaceMemberId,
  isWorkspaceMember,
  removeWorkspaceMember,
  type WorkspaceMember,
} from "@/lib/workspace/membership";
import {
  buildWorkspaceMember,
  buildWorkspaceRecord,
  createInviteCode,
  DEFAULT_PERSONAL_WORKSPACE_NAME,
  toWorkspaceDetails,
  toWorkspaceListItem,
} from "@/lib/workspace/workspace-records";

export async function getActiveWorkspaceId(userId?: string) {
  const user = await getAuthenticatedUser();
  if (!user || (userId && !isSameIdentity(user.uid, userId))) return null;
  return resolveActiveWorkspaceId(user.uid);
}

async function authenticatedUid(claimedUserId?: string) {
  const user = await getAuthenticatedUser();
  if (!user || (claimedUserId && !isSameIdentity(user.uid, claimedUserId))) return null;
  return user.uid;
}

async function hydrateWorkspaceMemberProfiles(members: WorkspaceMember[]) {
  const userIds = Array.from(
    new Set(
      members
        .map((member) => getWorkspaceMemberId(member))
        .filter((userId): userId is string => Boolean(userId)),
    ),
  ).slice(0, 100);
  if (!userIds.length) return members;

  try {
    const result = await getAuth().getUsers(
      userIds.map((userId) => ({ uid: userId })),
    );
    const profiles = new Map(result.users.map((profile) => [profile.uid, profile]));

    return members.map((member) => {
      const userId = getWorkspaceMemberId(member);
      if (!userId) return member;
      const profile = profiles.get(userId);
      const stored = typeof member === "object" && member ? member : {};
      const storedDisplayName =
        "displayName" in stored && typeof stored.displayName === "string"
          ? stored.displayName
          : "name" in stored && typeof stored.name === "string"
            ? stored.name
            : "";
      const storedEmail =
        "email" in stored && typeof stored.email === "string"
          ? stored.email
          : "";

      return {
        ...stored,
        uid: userId,
        email: storedEmail || profile?.email || "",
        displayName: profile?.displayName?.trim() || storedDisplayName,
      };
    });
  } catch {
    return members;
  }
}

export async function ensurePersonalWorkspace(idToken: string, email: string) {
  try {
    const verified = await getAuth().verifyIdToken(idToken, true);
    const userId = verified.uid;
    if (!verified.email || verified.email.toLowerCase() !== email.trim().toLowerCase()) {
      return { error: "Identidade inválida." };
    }
    const savedWorkspaceId = await getFallbackWorkspaceId(userId);
    if (savedWorkspaceId) {
      await persistActiveWorkspace(userId, savedWorkspaceId);
      return { workspaceId: savedWorkspaceId };
    }

    const workspaceRef = adminDb.collection("workspaces").doc();
    await workspaceRef.set(
      buildWorkspaceRecord({
        ownerId: userId,
        email,
        type: "personal",
        name: DEFAULT_PERSONAL_WORKSPACE_NAME,
        budgetLimit: 3000,
      })
    );

    await adminDb.collection("users").doc(userId).set({
      workspaceIds: FieldValue.arrayUnion(workspaceRef.id),
    }, { merge: true });

    await persistActiveWorkspace(userId, workspaceRef.id);
    return { workspaceId: workspaceRef.id };
  } catch {
    return { error: "Erro interno" };
  }
}

export async function createSharedWorkspace(
  userId: string,
  email: string,
  name: string
) {
  try {
    if (!(await authenticatedUid(userId))) return { success: false, error: "Sessão inválida." };
    const workspaceRef = adminDb.collection("workspaces").doc();
    await workspaceRef.set(
      buildWorkspaceRecord({
        ownerId: userId,
        email,
        type: "shared",
        name,
        budgetLimit: 5000,
        inviteCode: createInviteCode(),
      })
    );

    await adminDb.collection("users").doc(userId).set({
      workspaceIds: FieldValue.arrayUnion(workspaceRef.id),
    }, { merge: true });

    await persistActiveWorkspace(userId, workspaceRef.id);
    return { success: true };
  } catch {
    return { success: false, error: "Erro ao criar grupo." };
  }
}

export async function joinWorkspace(
  userId: string,
  email: string,
  inviteCode: string
) {
  try {
    if (!(await authenticatedUid(userId))) return { success: false, error: "Sessão inválida." };
    const querySnapshot = await adminDb
      .collection("workspaces")
      .where("inviteCode", "==", inviteCode)
      .limit(1)
      .get();

    if (querySnapshot.empty) {
      return { success: false, error: "Código de convite inválido." };
    }

    const workspaceDoc = querySnapshot.docs[0];
    const workspaceId = workspaceDoc.id;
    const workspaceData = workspaceDoc.data();

    if (isWorkspaceMember(workspaceData, userId)) {
      return { success: false, error: "Você já está neste grupo." };
    }

    await adminDb
      .collection("workspaces")
      .doc(workspaceId)
      .update({
        members: FieldValue.arrayUnion(
          buildWorkspaceMember(userId, email, "member")
        ),
        memberIds: FieldValue.arrayUnion(userId),
      });

    await adminDb.collection("users").doc(userId).set({
      workspaceIds: FieldValue.arrayUnion(workspaceId),
    }, { merge: true });

    await persistActiveWorkspace(userId, workspaceId);
    return { success: true, message: "Você entrou no grupo!" };
  } catch {
    return { success: false, error: "Erro interno." };
  }
}

export async function getUserWorkspaces(userId: string) {
  try {
    if (!(await authenticatedUid(userId))) return [];
    const userDoc = await adminDb.collection("users").doc(userId).get();
    const knownIds = new Set<string>(userDoc.data()?.workspaceIds || []);
    if (userDoc.data()?.workspaceId) knownIds.add(userDoc.data()?.workspaceId);

    const [owned, member] = await Promise.all([
      adminDb.collection("workspaces").where("ownerId", "==", userId).get(),
      adminDb.collection("workspaces").where("memberIds", "array-contains", userId).get(),
    ]);
    owned.docs.forEach((doc) => knownIds.add(doc.id));
    member.docs.forEach((doc) => knownIds.add(doc.id));

    const loaded = new Map<string, FirebaseFirestore.DocumentSnapshot>();
    [...owned.docs, ...member.docs].forEach((doc) => loaded.set(doc.id, doc));
    const missing = [...knownIds].filter((id) => !loaded.has(id));
    const missingDocs = await Promise.all(missing.map((id) => adminDb.collection("workspaces").doc(id).get()));
    missingDocs.forEach((doc) => { if (doc.exists) loaded.set(doc.id, doc); });

    const result = [...loaded.values()]
      .filter((doc) => doc.exists && isWorkspaceMember(doc.data(), userId))
      .map((doc) => toWorkspaceListItem(doc.id, doc.data() || {}, userId));

    const ids = result.map((workspace) => workspace.id).sort();
    const savedIds = [...(userDoc.data()?.workspaceIds || [])].sort();
    if (ids.length && JSON.stringify(ids) !== JSON.stringify(savedIds)) {
      await adminDb.collection("users").doc(userId).set({ workspaceIds: ids }, { merge: true });
    }
    return result;
  } catch {
    return [];
  }
}

export async function switchActiveWorkspace(
  workspaceId: string,
  userId?: string
) {
  if (!userId || !(await authenticatedUid(userId))) {
    return { success: false, error: "Usuário não autenticado." };
  }

  const doc = await adminDb.collection("workspaces").doc(workspaceId).get();
  if (!doc.exists || !isWorkspaceMember(doc.data(), userId)) {
    return { success: false, error: "Você não faz parte deste workspace." };
  }

  await persistActiveWorkspace(userId, workspaceId);
  return { success: true };
}

export async function setPrimaryWorkspace(
  userId: string,
  workspaceId: string,
  makePersonal = false
) {
  try {
    if (!(await authenticatedUid(userId))) return { success: false, error: "Sessão inválida." };
    const workspaceRef = adminDb.collection("workspaces").doc(workspaceId);
    const workspaceDoc = await workspaceRef.get();

    if (!workspaceDoc.exists) {
      return { success: false, error: "Workspace não encontrado." };
    }

    const workspace = workspaceDoc.data();
    if (!isWorkspaceMember(workspace, userId)) {
      return { success: false, error: "Você não faz parte deste workspace." };
    }

    if (makePersonal) {
      if (workspace?.ownerId !== userId) {
        return {
          success: false,
          error: "Apenas o dono pode transformar em espaço pessoal.",
        };
      }

      const oldPersonal = await adminDb
        .collection("workspaces")
        .where("ownerId", "==", userId)
        .where("type", "==", "personal")
        .get();

      const batch = adminDb.batch();
      oldPersonal.docs.forEach((personalDoc) => {
        if (personalDoc.id !== workspaceId) {
          batch.update(personalDoc.ref, { type: "shared" });
        }
      });
      batch.update(workspaceRef, {
        type: "personal",
        inviteCode: workspace?.inviteCode || createInviteCode(),
      });
      await batch.commit();
    }

    await persistActiveWorkspace(userId, workspaceId);
    return { success: true };
  } catch {
    return { success: false, error: "Erro ao definir workspace principal." };
  }
}

export async function leaveWorkspace(userId: string, workspaceId: string) {
  try {
    if (!(await authenticatedUid(userId))) return { success: false, error: "Sessão inválida." };
    const workspaceRef = adminDb.collection("workspaces").doc(workspaceId);
    const workspaceDoc = await workspaceRef.get();

    if (!workspaceDoc.exists) {
      return { success: false, error: "Grupo não existe." };
    }

    const workspace = workspaceDoc.data();
    if (workspace?.type === "personal") {
      return {
        success: false,
        error: "Você não pode sair do seu espaço pessoal.",
      };
    }
    if (workspace?.ownerId === userId) {
      return {
        success: false,
        error: "Dono não pode sair. Exclua o grupo ou transfira a posse.",
      };
    }

    await workspaceRef.update({
      members: removeWorkspaceMember(workspace?.members, userId),
      memberIds: FieldValue.arrayRemove(userId),
    });
    await adminDb.collection("users").doc(userId).set({
      workspaceIds: FieldValue.arrayRemove(workspaceId),
    }, { merge: true });

    const fallbackId = await getFallbackWorkspaceId(userId, workspaceId);
    if (fallbackId) await persistActiveWorkspace(userId, fallbackId);

    return { success: true };
  } catch {
    return { success: false, error: "Erro ao sair." };
  }
}

export async function updateMemberPermissions(
  workspaceId: string,
  userId: string,
  memberUid: string,
  permissions: Record<string, unknown>
) {
  try {
    if (!(await authenticatedUid(userId))) return { success: false };
    const workspaceRef = adminDb.collection("workspaces").doc(workspaceId);
    const workspaceDoc = await workspaceRef.get();

    if (!workspaceDoc.exists) return { success: false };
    if (workspaceDoc.data()?.ownerId !== userId) return { success: false };

    await workspaceRef.update({
      members: applyWorkspaceMemberPermissions(
        workspaceDoc.data()?.members,
        memberUid,
        permissions
      ),
    });

    return { success: true };
  } catch {
    return { success: false };
  }
}

export async function updateWorkspaceSettings(
  userId: string,
  settings: { budgetLimit: number }
) {
  const user = await getAuthenticatedUser();
  if (!user || !isSameIdentity(user.uid, userId)) {
    return { success: false, error: "Sessão inválida." };
  }
  const budgetLimit = Number(settings?.budgetLimit);
  if (!Number.isFinite(budgetLimit) || budgetLimit < 100 || budgetLimit > 1_000_000_000) {
    return { success: false, error: "Informe uma meta entre R$ 100 e R$ 1 bilhão." };
  }
  const workspaceId = await resolveActiveWorkspaceId(user.uid);
  if (!workspaceId) {
    return { success: false, error: "Nenhum workspace ativo" };
  }

  const workspaceRef = adminDb.collection("workspaces").doc(workspaceId);
  const snapshot = await workspaceRef.get();
  if (!snapshot.exists || snapshot.data()?.ownerId !== user.uid) {
    return { success: false, error: "Somente o responsável pode alterar a meta." };
  }
  const batch = adminDb.batch();
  batch.update(workspaceRef, { budgetLimit });
  batch.set(
    workspaceRef.collection("auditLogs").doc(),
    buildEntityAuditRecord({
      action: "updated",
      entityType: "workspace",
      entityId: workspaceId,
      user,
      before: { budgetLimit: Number(snapshot.data()?.budgetLimit) || 0 },
      after: { budgetLimit },
    }),
  );
  await batch.commit();

  return { success: true };
}

export async function updateWorkspaceName(userId: string, newName: string) {
  const user = await getAuthenticatedUser();
  if (!user || !isSameIdentity(user.uid, userId)) {
    return { success: false, error: "Sessão inválida." };
  }
  const name = typeof newName === "string" ? newName.trim() : "";
  if (name.length < 2 || name.length > 60) {
    return { success: false, error: "Informe um nome entre 2 e 60 caracteres." };
  }
  const workspaceId = await resolveActiveWorkspaceId(user.uid);
  if (!workspaceId) {
    return { success: false, error: "Nenhum workspace ativo" };
  }

  const workspaceRef = adminDb.collection("workspaces").doc(workspaceId);
  const snapshot = await workspaceRef.get();
  if (!snapshot.exists || snapshot.data()?.ownerId !== user.uid) {
    return { success: false, error: "Somente o responsável pode alterar o nome." };
  }
  const batch = adminDb.batch();
  batch.update(workspaceRef, { name });
  batch.set(
    workspaceRef.collection("auditLogs").doc(),
    buildEntityAuditRecord({
      action: "updated",
      entityType: "workspace",
      entityId: workspaceId,
      user,
      before: { name: snapshot.data()?.name || "" },
      after: { name },
    }),
  );
  await batch.commit();
  return { success: true };
}

export async function getWorkspaceDetails(userId: string) {
  try {
    if (!(await authenticatedUid(userId))) return null;
    let workspaceId = await getActiveWorkspaceId(userId);

  if (!workspaceId) {
    workspaceId = await getFallbackWorkspaceId(userId);
    if (!workspaceId) return null;

    await persistActiveWorkspace(userId, workspaceId);
  }

  let workspaceDoc = await adminDb.collection("workspaces").doc(workspaceId).get();
  if (!workspaceDoc.exists || !isWorkspaceMember(workspaceDoc.data(), userId)) {
    workspaceId = await getFallbackWorkspaceId(userId, workspaceId);
    if (!workspaceId) return null;

    await persistActiveWorkspace(userId, workspaceId);
    workspaceDoc = await adminDb.collection("workspaces").doc(workspaceId).get();
  }

    const details = toWorkspaceDetails(workspaceDoc.id, workspaceDoc.data() || {});
    return {
      ...details,
      members: await hydrateWorkspaceMemberProfiles(details.members),
    };
  } catch {
    return null;
  }
}

export async function deleteWorkspace(userId: string, workspaceId: string) {
  try {
    if (!(await authenticatedUid(userId))) return { success: false, error: "Sessão inválida." };
    const workspaceRef = adminDb.collection("workspaces").doc(workspaceId);
    const workspaceDoc = await workspaceRef.get();

    if (!workspaceDoc.exists) {
      return { success: false, error: "Workspace não encontrado." };
    }

    const workspace = workspaceDoc.data();
    if (workspace?.ownerId !== userId) {
      return {
        success: false,
        error: "Permissão negada. Apenas o dono pode excluir o grupo.",
      };
    }

    const fallbackWorkspaceId = await getFallbackWorkspaceId(
      userId,
      workspaceId
    );
    if (workspace?.type === "personal" && !fallbackWorkspaceId) {
      return {
        success: false,
        error: "Crie ou defina outro workspace antes de excluir o espaço pessoal.",
      };
    }

    await adminDb.recursiveDelete(workspaceRef);

    if (fallbackWorkspaceId) {
      await persistActiveWorkspace(userId, fallbackWorkspaceId);
    } else {
      await clearPersistedActiveWorkspace(userId);
    }

    return { success: true };
  } catch {
    return { success: false, error: "Erro interno ao tentar excluir o grupo." };
  }
}
