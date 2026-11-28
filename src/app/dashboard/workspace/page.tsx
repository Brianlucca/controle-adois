"use client";

import { useMemo } from "react";
import { Briefcase, Loader2, User } from "lucide-react";
import { WorkspaceCreateJoin } from "@/components/workspace/workspace-create-join";
import { WorkspaceDangerZone } from "@/components/workspace/workspace-danger-zone";
import { WorkspaceInviteCard } from "@/components/workspace/workspace-invite-card";
import { WorkspaceList } from "@/components/workspace/workspace-list";
import { WorkspaceMembersCard } from "@/components/workspace/workspace-members-card";
import { WorkspaceSettingsCard } from "@/components/workspace/workspace-settings-card";
import { WorkspaceSpendingGoalCard } from "@/components/workspace/workspace-spending-goal-card";
import { useWorkspaceManagement } from "@/hooks/use-workspace-management";
import { useFinance } from "@/hooks/use-finance";
import { calculateSpendingGoal } from "@/lib/finance/spending-goal";

export default function WorkspacePage() {
  const workspace = useWorkspaceManagement();
  const { snapshotTransactions, cycleRange } = useFinance();
  const isOwner = workspace.activeData?.ownerId === workspace.currentUser?.uid;
  const isPersonal = workspace.activeData?.type === "personal";
  const spendingGoal = useMemo(
    () =>
      calculateSpendingGoal(
        snapshotTransactions,
        workspace.activeData?.budgetLimit || 0,
        cycleRange,
      ),
    [cycleRange, snapshotTransactions, workspace.activeData?.budgetLimit],
  );

  if (workspace.initialLoading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="animate-spin text-teal-600" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl animate-in space-y-7 pb-24 duration-500 fade-in">
      <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
        <div>
          <p className="app-kicker">Nosso espaço</p>
          <h1 className="app-title mt-1">Espaços do casal</h1>
          <p className="mt-2 text-sm text-[#65738a]">
            Gerencie participantes, permissões e a meta financeira compartilhada.
          </p>
        </div>

        {workspace.activeData && (
          <div className="flex w-full items-center gap-3 rounded-2xl border border-[#d7e2ff] bg-[#eef3ff] px-4 py-3 shadow-[0_8px_20px_rgba(47,102,232,0.06)] md:w-auto">
            <div className="text-xs font-bold uppercase tracking-wider text-[#65738a]">
              Em uso:
            </div>
            <div className="flex items-center gap-2 font-bold text-[#2456cb]">
              {isPersonal ? <User size={18} /> : <Briefcase size={18} />}
              {workspace.activeData.name}
            </div>
          </div>
        )}
      </div>

      <WorkspaceList
        activeWorkspace={workspace.activeData}
        loading={workspace.loading}
        workspaces={workspace.myWorkspaces}
        onActivate={workspace.handleSwitch}
        onMakePersonal={(workspaceId) =>
          workspace.handleSetPrimary(workspaceId, true)
        }
      />

      <WorkspaceCreateJoin
        inviteCode={workspace.inviteCode}
        loading={workspace.loading}
        newWorkspaceName={workspace.newWorkspaceName}
        onCreate={workspace.handleCreate}
        onInviteCodeChange={workspace.setInviteCode}
        onJoin={workspace.handleJoin}
        onNewWorkspaceNameChange={workspace.setNewWorkspaceName}
      />

      {workspace.activeData && (
        <div className="space-y-5 border-t border-[#dfe5ee] pt-7">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                isPersonal
                  ? "bg-[#edf3ff] text-[#2f66e8]"
                  : "bg-[#f3ecff] text-[#8757d9]"
              }`}
            >
              {isPersonal ? <User size={23} /> : <Briefcase size={23} />}
            </div>
            <div>
              <h2 className="text-2xl font-extrabold text-[#102540]">
                {workspace.activeData.name}
              </h2>
              <p className="mt-0.5 text-sm text-[#65738a]">
                Configurações e acompanhamento do espaço atual.
              </p>
            </div>
          </div>

          {isOwner && (
            <WorkspaceSettingsCard
              budget={workspace.editBudget}
              name={workspace.editName}
              saving={workspace.savingSettings}
              onBudgetChange={workspace.setEditBudget}
              onNameChange={workspace.setEditName}
              onSave={workspace.handleSaveSettings}
            />
          )}

          {workspace.activeData.budgetLimit > 0 && (
            <WorkspaceSpendingGoalCard goal={spendingGoal} />
          )}

          <div className="grid gap-4 md:grid-cols-3">
            <WorkspaceInviteCard
              copied={workspace.copied}
              inviteCode={workspace.activeData.inviteCode}
              isPersonal={isPersonal}
              onCopy={workspace.handleCopy}
            />

            <WorkspaceMembersCard
              currentUserId={workspace.currentUser?.uid}
              isOwner={Boolean(isOwner)}
              members={workspace.activeData.members}
              onTogglePermission={workspace.togglePermission}
            />
          </div>

          <WorkspaceDangerZone
            isOwner={Boolean(isOwner)}
            loading={workspace.loading}
            onDelete={workspace.handleDelete}
            onLeave={workspace.handleLeave}
          />
        </div>
      )}
    </div>
  );
}
