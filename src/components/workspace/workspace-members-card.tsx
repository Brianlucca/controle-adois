"use client";

import { Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { WorkspaceMember } from "@/components/workspace/types";

type WorkspaceMembersCardProps = {
  currentUserId?: string;
  isOwner: boolean;
  members: WorkspaceMember[];
  onTogglePermission: (memberUid: string, field: string, currentValue: boolean) => void;
};

export function WorkspaceMembersCard({ currentUserId, isOwner, members, onTogglePermission }: WorkspaceMembersCardProps) {
  return (
    <Card className="border-[#dfe5ee] bg-white shadow-[0_10px_26px_rgba(16,37,64,0.035)] md:col-span-2">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-[0.12em] text-[#65738a]">
          <Users size={17} className="text-[#2f66e8]" />
          Participantes ({members.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {members.map((member, index) => {
          const memberId = typeof member === "string" ? member : member.uid || "";
          const email = typeof member === "string" ? "" : member.email || "";
          const role = typeof member === "string" ? "member" : member.role;
          const canEdit = typeof member === "string" ? false : Boolean(member.canEdit);
          const memberName = email ? email.split("@")[0] : "Usuário";

          return (
            <div
              key={memberId || index}
              className="flex flex-col gap-3 rounded-xl border border-[#e1e7f0] bg-[#f7f9fc] p-4 transition-colors hover:border-[#ccd7e6] sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#d8e1ed] bg-white text-sm font-black text-[#102540] shadow-sm">
                  {(email || "?")[0].toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-[#102540]">{memberName}</p>
                  {email && <p className="mt-0.5 truncate text-xs text-[#748096]">{email}</p>}
                  <span
                    className={`mt-1.5 inline-flex rounded-full px-2 py-0.5 text-xs font-bold ${
                      role === "owner" ? "bg-[#e7f7f2] text-[#0b8d70]" : "bg-[#e9eef8] text-[#596980]"
                    }`}
                  >
                    {role === "owner" ? "Responsável" : "Participante"}
                  </span>
                </div>
              </div>

              {isOwner && memberId !== currentUserId ? (
                <button
                  type="button"
                  onClick={() => onTogglePermission(memberId, "canEdit", canEdit)}
                  className={`min-h-9 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
                    canEdit
                      ? "border-[#b8e5d9] bg-[#e7f7f2] text-[#0b8d70] hover:bg-[#d8f1ea]"
                      : "border-[#d8e0eb] bg-white text-[#65738a] hover:bg-[#edf3ff]"
                  }`}
                >
                  {canEdit ? "Pode editar" : "Somente leitura"}
                </button>
              ) : (
                <span className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#65738a]">
                  {canEdit ? "Editor" : "Visualizador"}
                </span>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
