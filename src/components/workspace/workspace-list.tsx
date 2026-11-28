"use client";

import { ArrowRightLeft, Briefcase, CheckCircle2, Loader2, Lock, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { WorkspaceDetails, WorkspaceListItem } from "@/components/workspace/types";

type WorkspaceListProps = {
  activeWorkspace: WorkspaceDetails | null;
  loading: boolean;
  workspaces: WorkspaceListItem[];
  onActivate: (workspaceId: string) => void;
  onMakePersonal: (workspaceId: string) => void;
};

export function WorkspaceList({
  activeWorkspace,
  loading,
  workspaces,
  onActivate,
  onMakePersonal,
}: WorkspaceListProps) {
  return (
    <section aria-labelledby="workspace-list-title">
      <div className="mb-3">
        <h2 id="workspace-list-title" className="text-lg font-extrabold text-[#102540]">
          Seus espaços
        </h2>
        <p className="mt-1 text-sm text-[#65738a]">
          Escolha onde deseja visualizar e organizar as finanças.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {workspaces.map((workspace) => {
          const isActive = activeWorkspace?.id === workspace.id;
          const isPersonal = workspace.type === "personal";

          return (
            <Card
              key={workspace.id}
              className={`relative overflow-hidden bg-white transition-all ${
                isActive
                  ? "border-[#8cafff] shadow-[0_14px_30px_rgba(47,102,232,0.1)]"
                  : "border-[#dfe5ee] shadow-[0_8px_22px_rgba(16,37,64,0.03)] hover:-translate-y-0.5 hover:border-[#c5d2e3]"
              }`}
            >
              {isActive && <div className="absolute inset-x-0 top-0 h-1 bg-[#2f66e8]" aria-hidden="true" />}
              <CardContent className="p-5 pt-6 sm:p-6 sm:pt-7">
                <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                      isPersonal ? "bg-[#edf3ff] text-[#2f66e8]" : "bg-[#f3ecff] text-[#8757d9]"
                    }`}
                  >
                    {isPersonal ? <User size={22} /> : <Briefcase size={22} />}
                  </div>

                  <div className="min-w-0 pt-0.5">
                    <div className="flex min-h-6 items-start justify-between gap-3">
                      <h3 className="flex min-w-0 items-center gap-2 text-base font-extrabold text-[#102540]">
                        <span className="truncate">{workspace.name}</span>
                        {isPersonal && <Lock size={13} className="shrink-0 text-[#8b97a8]" />}
                      </h3>
                      {isActive && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#edf3ff] px-2 py-1 text-xs font-bold text-[#2456cb]">
                          <CheckCircle2 size={14} />
                          Em uso
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs font-bold uppercase tracking-[0.12em] text-[#748096]">
                      {isPersonal ? "Pessoal" : "Compartilhado"}
                    </p>
                  </div>
                </div>

                {(!isActive || (workspace.isOwner && !isPersonal)) && (
                  <div className="mt-5 space-y-2">
                    {!isActive && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onActivate(workspace.id)}
                        disabled={loading}
                        className="h-10 w-full rounded-xl border-[#cbd6e5] text-[#2456cb] hover:bg-[#edf3ff] hover:text-[#1f4db5]"
                      >
                        {loading ? <Loader2 size={16} className="mr-2 animate-spin" /> : <ArrowRightLeft size={16} className="mr-2" />}
                        Usar este espaço
                      </Button>
                    )}

                    {workspace.isOwner && !isPersonal && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onMakePersonal(workspace.id)}
                        disabled={loading}
                        className="h-10 w-full rounded-xl border-[#ddd1f3] bg-[#faf7ff] text-[#7244bf] hover:bg-[#f3ecff] hover:text-[#6138a7]"
                      >
                        <User size={16} className="mr-2" />
                        Tornar meu espaço pessoal
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
