"use client";

import { useState } from "react";
import {
  CalendarDays,
  Check,
  ChevronDown,
  CircleDollarSign,
  Coins,
  ListChecks,
  Loader2,
  Repeat2,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Input } from "@/components/ui/input";
import type { WorkspaceParticipant } from "@/contexts/workspace-context";
import { getLocalDateKey } from "@/lib/finance/date";
import type {
  FinancialGoal,
  FinancialGoalAccent,
  FinancialGoalInput,
  FinancialGoalKind,
  FinancialGoalScope,
} from "@/lib/finance/goal-types";

const KIND_OPTIONS: Array<{
  value: FinancialGoalKind;
  label: string;
  description: string;
  icon: React.ReactNode;
}> = [
  {
    value: "amount",
    label: "Juntar um valor",
    description: "Para viagem, reserva ou compra importante.",
    icon: <Coins size={19} />,
  },
  {
    value: "checklist",
    label: "Concluir etapas",
    description: "Transforme um plano grande em passos claros.",
    icon: <ListChecks size={19} />,
  },
  {
    value: "consistency",
    label: "Criar constância",
    description: "Conte hábitos como cozinhar ou evitar delivery.",
    icon: <Repeat2 size={19} />,
  },
];

const ACCENTS: Array<{ value: FinancialGoalAccent; color: string; label: string }> = [
  { value: "blue", color: "bg-[#3767e8]", label: "Azul" },
  { value: "green", color: "bg-[#25947f]", label: "Verde" },
  { value: "coral", color: "bg-[#ee7466]", label: "Coral" },
  { value: "violet", color: "bg-[#7b61d1]", label: "Violeta" },
];

const CONSISTENCY_UNITS = ["dias", "semanas", "meses", "vezes"] as const;

export function GoalFormPanel({
  goal,
  participants,
  currentUserId,
  onCancel,
  onSubmit,
}: {
  goal?: FinancialGoal | null;
  participants: WorkspaceParticipant[];
  currentUserId: string;
  onCancel: () => void;
  onSubmit: (
    values: FinancialGoalInput,
    id?: string,
  ) => Promise<{ success: boolean; error?: string }>;
}) {
  const canCreateShared = participants.length >= 2;
  const [kind, setKind] = useState<FinancialGoalKind>(goal?.kind || "amount");
  const [name, setName] = useState(goal?.name || "");
  const [description, setDescription] = useState(goal?.description || "");
  const [targetDate, setTargetDate] = useState(
    goal?.targetDate || defaultTargetDate(),
  );
  const [scope, setScope] = useState<FinancialGoalScope>(
    goal?.scope || (canCreateShared ? "shared" : "individual"),
  );
  const [ownerUserId, setOwnerUserId] = useState(
    goal?.ownerUserId || currentUserId,
  );
  const [responsibleUserId, setResponsibleUserId] = useState(
    goal?.responsibleUserId || currentUserId,
  );
  const [accent, setAccent] = useState<FinancialGoalAccent>(
    goal?.accent || "blue",
  );
  const [targetAmount, setTargetAmount] = useState(
    goal?.targetAmountCents ? (goal.targetAmountCents / 100).toFixed(2) : "",
  );
  const [targetCount, setTargetCount] = useState(
    goal?.targetCount ? String(goal.targetCount) : "",
  );
  const [unit, setUnit] = useState(
    CONSISTENCY_UNITS.includes(
      goal?.unit as (typeof CONSISTENCY_UNITS)[number],
    )
      ? goal?.unit || "dias"
      : "dias",
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    const result = await onSubmit(
      {
        kind,
        name,
        description,
        targetDate,
        scope,
        ownerUserId: scope === "individual" ? ownerUserId : null,
        responsibleUserId,
        accent,
        targetAmount: kind === "amount" ? Number(targetAmount || 0) : null,
        currentAmount:
          kind === "amount" ? (goal?.currentAmountCents || 0) / 100 : null,
        targetCount: kind === "consistency" ? Number(targetCount || 0) : null,
        currentCount:
          kind === "consistency" ? goal?.currentCount || 0 : null,
        unit: kind === "consistency" ? unit : null,
        milestones: kind === "checklist" ? goal?.milestones || [] : [],
      },
      goal?.id,
    );
    setSubmitting(false);
    if (!result.success) setError(result.error || "Não foi possível salvar a meta.");
  }

  return (
    <form onSubmit={submit} className="app-card overflow-hidden">
      <div className="app-card-header">
        <div>
          <h2>{goal ? "Atualizar meta" : "Nova meta"}</h2>
          <p>Escolha um formato que combine com o que vocês querem conquistar.</p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Fechar formulário"
          className="grid h-10 w-10 place-items-center rounded-xl text-[#748096] transition hover:bg-[#f2f5f9]"
        >
          <X size={18} />
        </button>
      </div>

      <div className="space-y-6 p-5 sm:p-6">
        {!goal ? <fieldset>
          <legend className="text-sm font-extrabold text-[#46566d]">
            Como essa meta funciona?
          </legend>
          <div className="mt-3 grid gap-3 lg:grid-cols-3">
            {KIND_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={kind === option.value}
                onClick={() => setKind(option.value)}
                className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                  kind === option.value
                    ? "border-[#b9caff] bg-[#eef3ff] shadow-[0_8px_22px_rgba(55,103,232,.08)]"
                    : "border-[#e0e5ed] bg-white hover:border-[#cbd5e4] hover:bg-[#fafcff]"
                }`}
              >
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${kind === option.value ? "bg-[#3767e8] text-white" : "bg-[#f1f4f8] text-[#65738a]"}`}>
                  {option.icon}
                </span>
                <span>
                  <span className="block text-sm font-extrabold text-[#102540]">
                    {option.label}
                  </span>
                  <span className="mt-1 block text-sm leading-5 text-[#748096]">
                    {option.description}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </fieldset> : (
          <div className="flex items-center gap-3 rounded-2xl border border-[#dce5f4] bg-[#f7faff] p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#eef3ff] text-[#3767e8]">
              {kind === "amount" ? <CircleDollarSign size={19} /> : kind === "checklist" ? <ListChecks size={19} /> : <Repeat2 size={19} />}
            </span>
            <div>
              <p className="text-sm font-extrabold text-[#102540]">
                {kind === "amount" ? "Meta de valor" : kind === "checklist" ? "Meta por etapas" : "Desafio de constância"}
              </p>
              <p className="mt-1 text-sm text-[#748096]">
                O formato e o progresso são atualizados diretamente pelo cartão da meta.
              </p>
            </div>
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-2">
          <Field label="Nome da meta">
            <Input
              required
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={kind === "amount" ? "Ex.: Nossa viagem" : kind === "checklist" ? "Ex.: Mudar de apartamento" : "Ex.: 30 dias sem delivery"}
              className="h-12 bg-white"
            />
          </Field>
          <Field label="Prazo">
            <div className="relative">
              <CalendarDays className="pointer-events-none absolute left-3.5 top-3.5 text-[#7c8798]" size={18} />
              <Input
                required
                type="date"
                min={getLocalDateKey(new Date())}
                value={targetDate}
                onChange={(event) => setTargetDate(event.target.value)}
                className="h-12 bg-white pl-11"
              />
            </div>
          </Field>
          <Field label="Descrição opcional">
            <Input
              maxLength={180}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Por que isso importa para vocês?"
              className="h-12 bg-white"
            />
          </Field>
          <Field label="Quem acompanha">
            <SelectShell>
              <select
                value={responsibleUserId}
                onChange={(event) => setResponsibleUserId(event.target.value)}
                className="h-12 w-full appearance-none bg-transparent px-3 pr-10 text-sm font-semibold outline-none"
              >
                {participants.map((participant) => (
                  <option key={participant.userId} value={participant.userId}>
                    {participant.displayName}{participant.isCurrentUser ? " (você)" : ""}
                  </option>
                ))}
              </select>
            </SelectShell>
          </Field>
        </div>

        <fieldset>
          <legend className="text-sm font-extrabold text-[#46566d]">
            Para quem é?
          </legend>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <ScopeButton
              active={scope === "shared"}
              disabled={!canCreateShared}
              icon={<UsersRound size={18} />}
              label="Do casal"
              description="Os dois acompanham a conquista."
              onClick={() => setScope("shared")}
            />
            <ScopeButton
              active={scope === "individual"}
              icon={<UserRound size={18} />}
              label="Individual"
              description="Uma pessoa lidera esta meta."
              onClick={() => setScope("individual")}
            />
          </div>
          {scope === "individual" && (
            <div className="mt-3 max-w-md">
              <SelectShell>
                <select
                  aria-label="Titular da meta"
                  value={ownerUserId}
                  onChange={(event) => setOwnerUserId(event.target.value)}
                  className="h-12 w-full appearance-none bg-transparent px-3 pr-10 text-sm font-semibold outline-none"
                >
                  {participants.map((participant) => (
                    <option key={participant.userId} value={participant.userId}>
                      {participant.displayName}{participant.isCurrentUser ? " (você)" : ""}
                    </option>
                  ))}
                </select>
              </SelectShell>
            </div>
          )}
        </fieldset>

        {kind === "amount" && !goal && (
          <div className="rounded-2xl border border-[#dce5f4] bg-[#f7faff] p-4">
            <Field label="Quanto vocês querem alcançar?">
              <CurrencyInput
                required
                value={targetAmount}
                onValueChange={setTargetAmount}
                placeholder="0,00"
                className="h-12 bg-white font-mono font-bold"
              />
            </Field>
            <p className="mt-3 text-sm leading-5 text-[#65738a]">
              Depois de criar, use “Atualizar valor” para registrar cada entrada ou retirada da meta.
            </p>
          </div>
        )}

        {kind === "checklist" && !goal && (
          <p className="rounded-2xl border border-[#dce5f4] bg-[#f7faff] p-4 text-sm leading-6 text-[#65738a]">
            Crie a meta primeiro. Depois, o botão “Ver etapas” abrirá um modal próprio para adicionar e concluir cada passo.
          </p>
        )}

        {kind === "consistency" && !goal && (
          <div className="grid gap-4 rounded-2xl border border-[#dce5f4] bg-[#f7faff] p-4 sm:grid-cols-2">
            <Field label="Quantas vezes deseja cumprir?">
              <Input
                required
                type="number"
                min={1}
                max={100000}
                value={targetCount}
                onChange={(event) => setTargetCount(event.target.value)}
                placeholder="30"
                className="h-12 bg-white"
              />
            </Field>
            <Field label="Como será contado?">
              <SelectShell>
                <select
                  required
                  value={unit}
                  onChange={(event) => setUnit(event.target.value)}
                  className="h-12 w-full appearance-none bg-transparent px-3 pr-10 text-sm font-semibold text-[#102540] outline-none"
                >
                  <option value="dias">Dias</option>
                  <option value="semanas">Semanas</option>
                  <option value="meses">Meses</option>
                  <option value="vezes">Vezes</option>
                </select>
              </SelectShell>
            </Field>
          </div>
        )}

        <fieldset>
          <legend className="text-sm font-extrabold text-[#46566d]">Cor da meta</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {ACCENTS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-label={option.label}
                aria-pressed={accent === option.value}
                onClick={() => setAccent(option.value)}
                className={`grid h-10 w-10 place-items-center rounded-full border-4 border-white shadow-sm ring-offset-2 transition ${option.color} ${accent === option.value ? "ring-2 ring-[#3767e8]" : "hover:scale-105"}`}
              >
                {accent === option.value && <Check size={16} className="text-white" />}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      {error && (
        <p role="alert" className="border-t border-[#f0d3cf] bg-[#fff8f6] px-5 py-3 text-sm text-[#b84e45]">
          {error}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 border-t border-[#e8edf4] bg-[#fafcff] p-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={submitting} className="bg-[#3767e8] text-white hover:bg-[#2854cf]">
          {submitting && <Loader2 size={16} className="mr-2 animate-spin" />}
          {goal ? "Salvar mudanças" : "Criar meta"}
        </Button>
      </div>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="space-y-2">
      <span className="block text-sm font-extrabold text-[#46566d]">{label}</span>
      {children}
    </label>
  );
}

function SelectShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative rounded-xl border border-[#d8e0eb] bg-white focus-within:border-[#3767e8] focus-within:ring-2 focus-within:ring-[#3767e8]/10">
      {children}
      <ChevronDown className="pointer-events-none absolute right-3 top-3.5 text-[#748096]" size={17} />
    </div>
  );
}

function ScopeButton({
  active,
  disabled = false,
  icon,
  label,
  description,
  onClick,
}: {
  active: boolean;
  disabled?: boolean;
  icon: React.ReactNode;
  label: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={active}
      onClick={onClick}
      className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-45 ${active ? "border-[#b9caff] bg-[#eef3ff]" : "border-[#e0e5ed] bg-white hover:border-[#cbd5e4]"}`}
    >
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${active ? "bg-[#3767e8] text-white" : "bg-[#f1f4f8] text-[#65738a]"}`}>{icon}</span>
      <span>
        <span className="block text-sm font-extrabold text-[#102540]">{label}</span>
        <span className="mt-0.5 block text-sm text-[#748096]">{description}</span>
      </span>
    </button>
  );
}

function defaultTargetDate() {
  const date = new Date();
  date.setMonth(date.getMonth() + 6);
  return getLocalDateKey(date);
}
