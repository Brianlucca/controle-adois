"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  History,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";
import {
  addFinancialGoalMilestone,
  adjustFinancialGoalAmount,
  adjustFinancialGoalConsistency,
  getFinancialGoalProgressEntries,
  setFinancialGoalMilestoneCompleted,
} from "@/actions/goal-actions";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Input } from "@/components/ui/input";
import type {
  FinancialGoal,
  FinancialGoalProgressEntry,
} from "@/lib/finance/goal-types";
import { formatCurrency, formatDate } from "@/lib/utils";

export function GoalProgressModal({
  goal,
  workspaceId,
  hideValues,
  onClose,
  onChanged,
}: {
  goal: FinancialGoal;
  workspaceId: string;
  hideValues: boolean;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  return (
    <div
      className="fixed inset-0 z-[120] flex items-end justify-center bg-[#102540]/30 p-0 backdrop-blur-[2px] sm:items-center sm:p-5"
      role="presentation"
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="goal-progress-title"
        className="max-h-[92dvh] w-full overflow-y-auto rounded-t-[26px] border border-[#dce3ed] bg-white shadow-[0_30px_90px_-34px_rgba(16,37,64,.55)] sm:max-w-2xl sm:rounded-[26px]"
      >
        <header className="sticky top-0 z-10 flex items-start gap-3 border-b border-[#e9edf3] bg-white/95 px-5 py-4 backdrop-blur sm:px-6">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[#3767e8]">Atualizar progresso</p>
            <h2 id="goal-progress-title" className="mt-1 truncate text-xl font-black text-[#102540]">
              {goal.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[#748096] hover:bg-[#f1f4f8]"
          >
            <X size={19} />
          </button>
        </header>

        {goal.kind === "amount" && (
          <AmountProgress
            goal={goal}
            workspaceId={workspaceId}
            hideValues={hideValues}
            onChanged={onChanged}
          />
        )}
        {goal.kind === "checklist" && (
          <ChecklistProgress
            goal={goal}
            workspaceId={workspaceId}
            onChanged={onChanged}
          />
        )}
        {goal.kind === "consistency" && (
          <ConsistencyProgress
            goal={goal}
            workspaceId={workspaceId}
            onChanged={onChanged}
          />
        )}
      </section>
    </div>
  );
}

function AmountProgress({
  goal,
  workspaceId,
  hideValues,
  onChanged,
}: {
  goal: FinancialGoal;
  workspaceId: string;
  hideValues: boolean;
  onChanged: () => Promise<void>;
}) {
  const [direction, setDirection] = useState<"increase" | "decrease">("increase");
  const [amount, setAmount] = useState("");
  const [entries, setEntries] = useState<FinancialGoalProgressEntry[]>([]);
  const [loadingEntries, setLoadingEntries] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const currentCents = goal.currentAmountCents || 0;
  const adjustmentCents = Math.round(Number(amount || 0) * 100);
  const previewCents =
    direction === "increase"
      ? currentCents + adjustmentCents
      : currentCents - adjustmentCents;

  const loadEntries = useCallback(async () => {
    const result = await getFinancialGoalProgressEntries(goal.id, workspaceId);
    setEntries(result.success ? result.entries : []);
    setLoadingEntries(false);
  }, [goal.id, workspaceId]);

  useEffect(() => {
    let cancelled = false;
    void getFinancialGoalProgressEntries(goal.id, workspaceId).then((result) => {
      if (cancelled) return;
      setEntries(result.success ? result.entries : []);
      setLoadingEntries(false);
    });
    return () => {
      cancelled = true;
    };
  }, [goal.id, workspaceId]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSaving(true);
    const result = await adjustFinancialGoalAmount(
      goal.id,
      { direction, amount: Number(amount || 0) },
      workspaceId,
    );
    setSaving(false);
    if (!result.success) {
      setError(("error" in result && result.error) || "Não foi possível atualizar.");
      return;
    }
    setAmount("");
    await Promise.all([onChanged(), loadEntries()]);
  }

  return (
    <div className="space-y-5 p-5 sm:p-6">
      <div className="grid grid-cols-2 gap-3">
        <DirectionButton
          active={direction === "increase"}
          icon={<ArrowDownToLine size={18} />}
          title="Entrou na meta"
          description="Somar ao progresso"
          tone="positive"
          onClick={() => setDirection("increase")}
        />
        <DirectionButton
          active={direction === "decrease"}
          icon={<ArrowUpFromLine size={18} />}
          title="Saiu da meta"
          description="Reduzir o progresso"
          tone="negative"
          onClick={() => setDirection("decrease")}
        />
      </div>

      <form onSubmit={submit} className="rounded-2xl border border-[#dce5f4] bg-[#f7faff] p-4">
        <label className="space-y-2">
          <span className="block text-sm font-extrabold text-[#46566d]">
            Quanto {direction === "increase" ? "entrou" : "saiu"}?
          </span>
          <CurrencyInput
            required
            autoFocus
            value={amount}
            onValueChange={setAmount}
            placeholder="0,00"
            className="h-12 bg-white font-mono text-lg font-bold"
          />
        </label>
        <div className="mt-4 flex flex-col gap-3 rounded-xl bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-[#748096]">Novo progresso</p>
            <p className={`mt-1 text-lg font-black ${previewCents < 0 ? "text-[#c5554b]" : "text-[#102540]"}`}>
              {hideValues ? "••••••" : formatCurrency(Math.max(0, previewCents) / 100)}
            </p>
          </div>
          <Button type="submit" disabled={saving || adjustmentCents <= 0 || previewCents < 0} className="bg-[#3767e8] text-white hover:bg-[#2854cf]">
            {saving && <Loader2 size={16} className="mr-2 animate-spin" />}
            Confirmar atualização
          </Button>
        </div>
        <p className="mt-3 text-sm leading-5 text-[#748096]">
          Isso atualiza somente o acompanhamento da meta. O saldo das contas não muda.
        </p>
      </form>

      {error && <p role="alert" className="rounded-xl bg-[#fff0ef] px-4 py-3 text-sm text-[#b84e45]">{error}</p>}

      <section>
        <div className="flex items-center gap-2">
          <History size={17} className="text-[#3767e8]" />
          <h3 className="text-sm font-black text-[#102540]">Entradas e retiradas recentes</h3>
        </div>
        <div className="mt-3 divide-y divide-[#edf0f5] rounded-2xl border border-[#e1e6ee] px-4">
          {loadingEntries ? (
            <p className="py-5 text-center text-sm text-[#748096]">Carregando histórico…</p>
          ) : entries.length ? (
            entries.map((entry) => (
              <div key={entry.id} className="flex items-center gap-3 py-3">
                <span className={`grid h-9 w-9 place-items-center rounded-xl ${entry.direction === "increase" ? "bg-[#e5f6ef] text-[#177b63]" : "bg-[#fff0ed] text-[#b95045]"}`}>
                  {entry.direction === "increase" ? <Plus size={16} /> : <Minus size={16} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold text-[#102540]">
                    {entry.direction === "increase" ? "Entrou" : "Saiu"} {hideValues ? "••••••" : formatCurrency(entry.amountCents / 100)}
                  </p>
                  <p className="mt-0.5 text-sm text-[#748096]">
                    {formatDate(entry.createdAt.slice(0, 10))}
                  </p>
                </div>
                <span className="text-sm font-bold text-[#65738a]">
                  {hideValues ? "••••••" : formatCurrency(entry.afterCents / 100)}
                </span>
              </div>
            ))
          ) : (
            <p className="py-5 text-center text-sm text-[#748096]">Nenhuma atualização registrada ainda.</p>
          )}
        </div>
      </section>
    </div>
  );
}

function ChecklistProgress({
  goal,
  workspaceId,
  onChanged,
}: {
  goal: FinancialGoal;
  workspaceId: string;
  onChanged: () => Promise<void>;
}) {
  const [newStep, setNewStep] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const completed = goal.milestones.filter((item) => item.completed).length;

  async function toggle(id: string, value: boolean) {
    setError("");
    setBusyId(id);
    const result = await setFinancialGoalMilestoneCompleted(
      goal.id,
      id,
      value,
      workspaceId,
    );
    setBusyId(null);
    if (!result.success) {
      setError(("error" in result && result.error) || "Não foi possível atualizar a etapa.");
      return;
    }
    await onChanged();
  }

  async function add(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setAdding(true);
    const result = await addFinancialGoalMilestone(
      goal.id,
      { label: newStep },
      workspaceId,
    );
    setAdding(false);
    if (!result.success) {
      setError(("error" in result && result.error) || "Não foi possível adicionar a etapa.");
      return;
    }
    setNewStep("");
    await onChanged();
  }

  return (
    <div className="space-y-5 p-5 sm:p-6">
      <div className="rounded-2xl bg-[#f1f5ff] p-4">
        <p className="text-sm font-extrabold text-[#315fcf]">{completed} de {goal.milestones.length} etapas concluídas</p>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white">
          <div className="h-full rounded-full bg-[#3767e8]" style={{ width: `${goal.milestones.length ? (completed / goal.milestones.length) * 100 : 0}%` }} />
        </div>
      </div>

      <div className="space-y-2">
        {goal.milestones.length ? goal.milestones.map((milestone) => (
          <div key={milestone.id} className="flex items-center gap-3 rounded-2xl border border-[#e0e5ed] p-3">
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${milestone.completed ? "bg-[#e5f6ef] text-[#177b63]" : "bg-[#f1f4f8] text-[#9aa5b4]"}`}>
              {milestone.completed ? <Check size={18} /> : <span className="h-2.5 w-2.5 rounded-full border-2 border-current" />}
            </span>
            <span className={`min-w-0 flex-1 text-sm font-bold ${milestone.completed ? "text-[#8b95a3] line-through" : "text-[#102540]"}`}>{milestone.label}</span>
            <Button
              type="button"
              variant="outline"
              disabled={busyId === milestone.id}
              onClick={() => void toggle(milestone.id, !milestone.completed)}
              className={milestone.completed ? "text-[#65738a]" : "border-[#b9caff] bg-[#eef3ff] text-[#315fcf]"}
            >
              {busyId === milestone.id ? <Loader2 size={15} className="animate-spin" /> : milestone.completed ? <><RotateCcw size={15} className="mr-2" /> Desfazer</> : <><Check size={15} className="mr-2" /> Concluir</>}
            </Button>
          </div>
        )) : (
          <div className="rounded-2xl border border-dashed border-[#cbd5e4] px-5 py-8 text-center">
            <p className="text-sm font-bold text-[#536176]">Nenhuma etapa criada.</p>
            <p className="mt-1 text-sm text-[#748096]">Adicione abaixo o primeiro passo dessa conquista.</p>
          </div>
        )}
      </div>

      <form onSubmit={add} className="rounded-2xl border border-[#dce5f4] bg-[#f7faff] p-4">
        <label className="space-y-2">
          <span className="block text-sm font-extrabold text-[#46566d]">Criar nova etapa</span>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input required maxLength={80} value={newStep} onChange={(event) => setNewStep(event.target.value)} placeholder="Ex.: Pesquisar documentação" className="h-11 bg-white" />
            <Button type="submit" disabled={adding || goal.milestones.length >= 12} className="shrink-0 bg-[#3767e8] text-white hover:bg-[#2854cf]">
              {adding ? <Loader2 size={16} className="mr-2 animate-spin" /> : <Plus size={16} className="mr-2" />} Adicionar etapa
            </Button>
          </div>
        </label>
      </form>
      {error && <p role="alert" className="rounded-xl bg-[#fff0ef] px-4 py-3 text-sm text-[#b84e45]">{error}</p>}
    </div>
  );
}

function ConsistencyProgress({
  goal,
  workspaceId,
  onChanged,
}: {
  goal: FinancialGoal;
  workspaceId: string;
  onChanged: () => Promise<void>;
}) {
  const [direction, setDirection] = useState<"increase" | "decrease">("increase");
  const [count, setCount] = useState("1");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const current = goal.currentCount || 0;
  const value = Number(count || 0);
  const preview = direction === "increase" ? current + value : current - value;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const result = await adjustFinancialGoalConsistency(
      goal.id,
      { direction, count: value },
      workspaceId,
    );
    setSaving(false);
    if (!result.success) {
      setError(("error" in result && result.error) || "Não foi possível atualizar.");
      return;
    }
    setCount("1");
    await onChanged();
  }

  return (
    <div className="space-y-5 p-5 sm:p-6">
      <div className="grid grid-cols-2 gap-3">
        <DirectionButton active={direction === "increase"} icon={<Plus size={18} />} title="Cumpri" description="Somar ao progresso" tone="positive" onClick={() => setDirection("increase")} />
        <DirectionButton active={direction === "decrease"} icon={<Minus size={18} />} title="Corrigir" description="Reduzir o progresso" tone="negative" onClick={() => setDirection("decrease")} />
      </div>
      <form onSubmit={submit} className="rounded-2xl border border-[#dce5f4] bg-[#f7faff] p-4">
        <label className="space-y-2">
          <span className="block text-sm font-extrabold text-[#46566d]">Quantos {goal.unit || "registros"}?</span>
          <Input required type="number" min={1} max={100000} value={count} onChange={(event) => setCount(event.target.value)} className="h-12 bg-white text-lg font-bold" />
        </label>
        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-white p-3">
          <div><p className="text-sm text-[#748096]">Novo progresso</p><p className="mt-1 text-lg font-black text-[#102540]">{Math.max(0, preview)} de {goal.targetCount || 0} {goal.unit}</p></div>
          <Button type="submit" disabled={saving || value <= 0 || preview < 0} className="bg-[#3767e8] text-white hover:bg-[#2854cf]">{saving && <Loader2 size={16} className="mr-2 animate-spin" />} Confirmar</Button>
        </div>
      </form>
      {error && <p role="alert" className="rounded-xl bg-[#fff0ef] px-4 py-3 text-sm text-[#b84e45]">{error}</p>}
    </div>
  );
}

function DirectionButton({ active, icon, title, description, tone, onClick }: { active: boolean; icon: React.ReactNode; title: string; description: string; tone: "positive" | "negative"; onClick: () => void }) {
  const selected = tone === "positive" ? "border-[#9dd8ca] bg-[#eaf8f3] text-[#177b63]" : "border-[#f0c7c1] bg-[#fff0ed] text-[#b95045]";
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${active ? selected : "border-[#e0e5ed] bg-white text-[#65738a] hover:border-[#cbd5e4]"}`}>
      <span className="mt-0.5">{icon}</span><span><strong className="block text-sm">{title}</strong><span className="mt-1 block text-sm opacity-80">{description}</span></span>
    </button>
  );
}
