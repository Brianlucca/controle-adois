"use client";

import { Loader2, Save, Settings, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Input } from "@/components/ui/input";

type WorkspaceSettingsCardProps = {
  budget: string;
  name: string;
  saving: boolean;
  onBudgetChange: (value: string) => void;
  onNameChange: (value: string) => void;
  onSave: () => void;
};

export function WorkspaceSettingsCard({
  budget,
  name,
  saving,
  onBudgetChange,
  onNameChange,
  onSave,
}: WorkspaceSettingsCardProps) {
  return (
    <Card className="overflow-hidden border-[#dfe5ee] bg-white shadow-[0_12px_30px_rgba(16,37,64,0.04)]">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-base text-[#102540]">
          <Settings size={19} className="text-[#2f66e8]" />
          Preferências do espaço
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            onSave();
          }}
        >
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
            <div className="space-y-2">
              <label htmlFor="workspace-display-name" className="text-sm font-bold text-[#46566d]">
                Nome de exibição
              </label>
              <Input
                id="workspace-display-name"
                value={name}
                onChange={(event) => onNameChange(event.target.value)}
                className="h-12 border-[#d8e0eb] bg-white text-[#102540]"
                disabled={saving}
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="workspace-spending-goal"
                className="flex items-center gap-2 text-sm font-bold text-[#46566d]"
              >
                <Target size={16} className="text-[#2f66e8]" />
                Meta de gastos do ciclo
              </label>
              <CurrencyInput
                id="workspace-spending-goal"
                value={budget}
                onValueChange={onBudgetChange}
                className="h-12 border-[#d8e0eb] bg-white font-mono text-[#102540]"
                disabled={saving}
              />
            </div>

            <Button
              type="submit"
              disabled={saving}
              className="h-12 w-full rounded-xl bg-[#2f66e8] px-6 font-bold text-white shadow-[0_10px_24px_rgba(47,102,232,0.2)] hover:bg-[#2456cb] lg:w-auto lg:min-w-44"
            >
              {saving ? (
                <Loader2 size={18} className="mr-2 animate-spin" />
              ) : (
                <Save size={18} className="mr-2" />
              )}
              {saving ? "Salvando..." : "Salvar alterações"}
            </Button>
          </div>

          <p className="text-sm leading-6 text-[#748096]">
            A meta alimenta os alertas, gráficos e a projeção de gastos do nosso espaço.
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
