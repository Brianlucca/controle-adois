"use client";

import { Loader2, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type WorkspaceCreateJoinProps = {
  inviteCode: string;
  loading: boolean;
  newWorkspaceName: string;
  onCreate: () => void;
  onInviteCodeChange: (value: string) => void;
  onJoin: () => void;
  onNewWorkspaceNameChange: (value: string) => void;
};

export function WorkspaceCreateJoin({
  inviteCode,
  loading,
  newWorkspaceName,
  onCreate,
  onInviteCodeChange,
  onJoin,
  onNewWorkspaceNameChange,
}: WorkspaceCreateJoinProps) {
  return (
    <section aria-labelledby="workspace-actions-title">
      <div className="mb-3">
        <h2 id="workspace-actions-title" className="text-lg font-extrabold text-[#102540]">
          Gerenciar espaços
        </h2>
        <p className="mt-1 text-sm text-[#65738a]">
          Crie um novo espaço para o casal ou entre usando um convite.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-[#dfe5ee] bg-white p-5 shadow-[0_10px_26px_rgba(16,37,64,0.035)]">
          <div className="mb-2 flex items-center gap-2 font-extrabold text-[#102540]">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#edf3ff] text-[#2f66e8]">
              <Plus size={19} />
            </span>
            Criar novo espaço
          </div>
          <p className="mb-4 text-sm leading-6 text-[#65738a]">
            Organize as finanças compartilhadas em um espaço separado.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              aria-label="Nome do novo espaço"
              placeholder="Ex.: Finanças do casal"
              value={newWorkspaceName}
              onChange={(event) => onNewWorkspaceNameChange(event.target.value)}
              className="h-11 border-[#d8e0eb] bg-white text-[#102540]"
            />
            <Button
              className="h-11 rounded-xl bg-[#2f66e8] px-5 font-bold hover:bg-[#2456cb]"
              onClick={onCreate}
              disabled={loading}
            >
              {loading ? <Loader2 size={18} className="mr-2 animate-spin" /> : <Plus size={18} className="mr-2" />}
              Criar
            </Button>
          </div>
        </div>

        <div className="rounded-2xl border border-[#dfe5ee] bg-white p-5 shadow-[0_10px_26px_rgba(16,37,64,0.035)]">
          <div className="mb-2 flex items-center gap-2 font-extrabold text-[#102540]">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#edf9f5] text-[#0b8d70]">
              <Users size={19} />
            </span>
            Entrar com código
          </div>
          <p className="mb-4 text-sm leading-6 text-[#65738a]">
            Use o código de convite com 6 caracteres enviado pelo seu par.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              aria-label="Código de convite"
              placeholder="XY99ZZ"
              className="h-11 border-[#d8e0eb] bg-white font-mono uppercase tracking-[0.2em] text-[#102540]"
              maxLength={6}
              value={inviteCode}
              onChange={(event) => onInviteCodeChange(event.target.value.toUpperCase())}
            />
            <Button
              variant="outline"
              className="h-11 rounded-xl border-[#cbd6e5] px-5 font-bold text-[#2456cb] hover:bg-[#edf3ff] hover:text-[#1f4db5]"
              onClick={onJoin}
              disabled={loading}
            >
              {loading ? <Loader2 size={18} className="mr-2 animate-spin" /> : <Users size={18} className="mr-2" />}
              Entrar
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
