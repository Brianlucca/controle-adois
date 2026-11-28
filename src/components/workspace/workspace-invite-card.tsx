"use client";

import { CheckCircle2, Copy, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type WorkspaceInviteCardProps = {
  copied: boolean;
  inviteCode?: string;
  isPersonal: boolean;
  onCopy: () => void;
};

export function WorkspaceInviteCard({ copied, inviteCode, isPersonal, onCopy }: WorkspaceInviteCardProps) {
  return (
    <Card className="border-[#dfe5ee] bg-white shadow-[0_10px_26px_rgba(16,37,64,0.035)] md:col-span-1">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-[0.12em] text-[#65738a]">
          <KeyRound size={17} className="text-[#2f66e8]" />
          Código de acesso
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="mb-4 rounded-xl border border-[#d7e2ff] bg-[#f4f7ff] p-5 text-center">
          <p className="font-mono text-3xl font-black tracking-[0.22em] text-[#0b9b83]">
            {inviteCode || "------"}
          </p>
        </div>
        <Button
          variant="outline"
          className="h-11 w-full rounded-xl border-[#cbd6e5] font-bold text-[#2456cb] hover:bg-[#edf3ff] hover:text-[#1f4db5]"
          onClick={onCopy}
          disabled={!inviteCode}
        >
          {copied ? <CheckCircle2 size={18} className="mr-2 text-[#0b8d70]" /> : <Copy size={18} className="mr-2" />}
          {copied ? "Código copiado" : "Copiar código"}
        </Button>
        {isPersonal && (
          <p className="mt-3 text-center text-xs leading-5 text-[#748096]">
            Seu espaço pessoal também pode receber um participante.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
