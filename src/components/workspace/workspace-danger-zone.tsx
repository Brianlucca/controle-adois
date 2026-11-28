"use client";

import { Loader2, LogOut, ShieldAlert, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

type WorkspaceDangerZoneProps = {
  isOwner: boolean;
  loading: boolean;
  onDelete: () => void;
  onLeave: () => void;
};

export function WorkspaceDangerZone({ isOwner, loading, onDelete, onLeave }: WorkspaceDangerZoneProps) {
  return (
    <section className="overflow-hidden rounded-2xl border border-[#f1c9c5] bg-white">
      <div className="flex items-center gap-3 border-b border-[#f4d6d3] bg-[#fff5f4] px-5 py-4 text-[#b94740]">
        <ShieldAlert size={20} />
        <h3 className="font-extrabold">Ações do espaço</h3>
      </div>
      <div className="flex flex-col items-start justify-between gap-5 p-5 md:flex-row md:items-center">
        <div>
          <h4 className="text-base font-extrabold text-[#102540]">
            {isOwner ? "Excluir este espaço" : "Sair deste espaço"}
          </h4>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-[#65738a]">
            {isOwner
              ? "Esta ação é permanente e remove os dados financeiros e o histórico deste espaço."
              : "Você perderá o acesso às movimentações e informações compartilhadas deste espaço."}
          </p>
        </div>
        <Button
          variant="destructive"
          onClick={isOwner ? onDelete : onLeave}
          disabled={loading}
          className="h-11 w-full shrink-0 rounded-xl bg-[#d94f49] px-5 font-bold text-white hover:bg-[#c4423d] md:w-auto"
        >
          {loading ? (
            <Loader2 size={18} className="mr-2 animate-spin" />
          ) : isOwner ? (
            <Trash2 size={18} className="mr-2" />
          ) : (
            <LogOut size={18} className="mr-2" />
          )}
          {isOwner ? "Excluir espaço" : "Sair do espaço"}
        </Button>
      </div>
    </section>
  );
}
