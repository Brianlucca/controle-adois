"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Baby,
  Bike,
  BriefcaseBusiness,
  CalendarDays,
  CarFront,
  CheckCircle2,
  CircleHelp,
  Coins,
  Dumbbell,
  Flag,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Laptop,
  ListChecks,
  Luggage,
  MapPinned,
  Monitor,
  Loader2,
  PawPrint,
  Pencil,
  PiggyBank,
  Plane,
  Plus,
  Repeat2,
  ShoppingBag,
  Sparkles,
  Smartphone,
  Target,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";
import {
  deleteFinancialGoal,
  getFinancialGoals,
  saveFinancialGoal,
} from "@/actions/goal-actions";
import { GoalFormPanel } from "@/components/goals/goal-form-panel";
import { GoalProgressModal } from "@/components/goals/goal-progress-modal";
import { Button } from "@/components/ui/button";
import { useAppFeedback } from "@/components/ui/app-feedback-provider";
import { usePreferences } from "@/contexts/preferences-context";
import {
  useWorkspace,
  type WorkspaceParticipant,
} from "@/contexts/workspace-context";
import { useFinance } from "@/hooks/use-finance";
import { getBahiaDateKey } from "@/lib/finance/date";
import { summarizeAccountBalances } from "@/lib/finance/account-balances";
import { calculateFinancialPosition } from "@/lib/finance/financial-position";
import { FINANCIAL_GOALS_CHANGED_EVENT } from "@/lib/finance/events";
import type {
  FinancialGoal,
  FinancialGoalAccent,
  FinancialGoalInput,
  FinancialGoalProgress,
  FinancialGoalStatus,
} from "@/lib/finance/goal-types";
import {
  calculateFinancialGoalProgress,
  calculateFinancialGoalsOverview,
  calculateGoalFundingCycleTotals,
  calculateGoalFundingGuidance,
} from "@/lib/finance/goals";
import type { GoalFundingGuidance } from "@/lib/finance/goals";
import { formatCurrency, formatDate } from "@/lib/utils";

type GoalFilter = "all" | "shared" | "individual";

const ACCENT_STYLE: Record<
  FinancialGoalAccent,
  { soft: string; strong: string; bar: string }
> = {
  blue: {
    soft: "bg-[#eef3ff] text-[#315fcf]",
    strong: "bg-[#3767e8]",
    bar: "bg-[#3767e8]",
  },
  green: {
    soft: "bg-[#e8f6f2] text-[#177b63]",
    strong: "bg-[#25947f]",
    bar: "bg-[#25947f]",
  },
  coral: {
    soft: "bg-[#fff0ed] text-[#c65a4d]",
    strong: "bg-[#ee7466]",
    bar: "bg-[#ee7466]",
  },
  violet: {
    soft: "bg-[#f0ecff] text-[#6d54bc]",
    strong: "bg-[#7b61d1]",
    bar: "bg-[#7b61d1]",
  },
};

const STATUS_LABEL: Record<FinancialGoalStatus, string> = {
  active: "No caminho",
  attention: "Ajustar ritmo",
  completed: "Conquistada",
  overdue: "Prazo encerrado",
};

export default function GoalsPage() {
  const { confirm } = useAppFeedback();
  const { activeWorkspace } = useWorkspace();
  const {
    user,
    snapshotTransactions,
    accountBalances,
    accountBalancesLoading,
    cycleRange,
  } = useFinance();
  const { hideValues } = usePreferences();
  const [goals, setGoals] = useState<FinancialGoal[]>([]);
  const [canEdit, setCanEdit] = useState(false);
  const [loadedWorkspaceId, setLoadedWorkspaceId] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [formWorkspaceId, setFormWorkspaceId] = useState<string>();
  const [editingGoal, setEditingGoal] = useState<FinancialGoal | null>(null);
  const [progressGoalId, setProgressGoalId] = useState<string | null>(null);
  const [filter, setFilter] = useState<GoalFilter>("all");
  const requestSequence = useRef(0);
  const formPanelRef = useRef<HTMLDivElement>(null);

  const participants = useMemo<WorkspaceParticipant[]>(() => {
    if (activeWorkspace?.participants.length) return activeWorkspace.participants;
    if (!user) return [];
    return [
      {
        userId: user.uid,
        displayName: user.displayName || user.email?.split("@")[0] || "Você",
        email: user.email || "",
        isCurrentUser: true,
      },
    ];
  }, [activeWorkspace?.participants, user]);

  const loadGoals = useCallback(async () => {
    const workspaceId = activeWorkspace?.id;
    if (!workspaceId) {
      setGoals([]);
      setCanEdit(false);
      setLoadedWorkspaceId(undefined);
      setLoading(false);
      return;
    }
    const sequence = ++requestSequence.current;
    setLoading(true);
    setError("");
    let result = await getFinancialGoals(workspaceId);
    if (!result.success && result.error === "workspace_changed") {
      await new Promise((resolve) => window.setTimeout(resolve, 300));
      result = await getFinancialGoals(workspaceId);
    }
    if (sequence !== requestSequence.current) return;
    if (result.success) {
      setGoals(result.goals);
      setCanEdit(result.canEdit);
    } else {
      setCanEdit(false);
      setError(
        result.error === "workspace_changed"
          ? "O espaço ativo mudou. Atualize a página para continuar."
          : result.error,
      );
    }
    setLoadedWorkspaceId(workspaceId);
    setLoading(false);
  }, [activeWorkspace?.id]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadGoals(), 0);
    return () => {
      window.clearTimeout(timer);
      requestSequence.current += 1;
    };
  }, [loadGoals]);

  useEffect(() => {
    if (!formOpen) return;
    const animationFrame = window.requestAnimationFrame(() => {
      formPanelRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
      formPanelRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(animationFrame);
  }, [editingGoal?.id, formOpen]);

  const currentGoals = useMemo(
    () =>
      activeWorkspace?.id === loadedWorkspaceId
        ? goals
        : [],
    [activeWorkspace?.id, goals, loadedWorkspaceId],
  );
  const todayKey = getBahiaDateKey(new Date());
  const progresses = useMemo(
    () =>
      currentGoals.map((goal) =>
        calculateFinancialGoalProgress(goal, todayKey),
      ),
    [currentGoals, todayKey],
  );
  const overview = useMemo(
    () => calculateFinancialGoalsOverview(progresses),
    [progresses],
  );
  const filteredGoals = useMemo(
    () =>
      progresses.filter(
        (item) => filter === "all" || item.goal.scope === filter,
      ),
    [filter, progresses],
  );
  const participantById = useMemo(
    () => new Map(participants.map((participant) => [participant.userId, participant])),
    [participants],
  );
  const progressGoal = useMemo(
    () => currentGoals.find((goal) => goal.id === progressGoalId) || null,
    [currentGoals, progressGoalId],
  );
  const fundingAccounts = useMemo(
    () =>
      accountBalances.filter(
        (account) => !account.archivedAt && account.type !== "investment",
      ),
    [accountBalances],
  );
  const currentAccountBalance = useMemo(
    () => summarizeAccountBalances(fundingAccounts).total,
    [fundingAccounts],
  );
  const financialPosition = useMemo(
    () =>
      calculateFinancialPosition(
        snapshotTransactions,
        todayKey,
        cycleRange.to,
        fundingAccounts.length ? currentAccountBalance : undefined,
      ),
    [
      fundingAccounts.length,
      currentAccountBalance,
      cycleRange.to,
      snapshotTransactions,
      todayKey,
    ],
  );
  const fundingCycleTotals = useMemo(
    () => calculateGoalFundingCycleTotals(snapshotTransactions, cycleRange),
    [cycleRange, snapshotTransactions],
  );
  const fundingGuidance = useMemo(
    () =>
      calculateGoalFundingGuidance(progresses, {
        todayKey,
        availableBalanceCents: Math.round(financialPosition.availableBalance * 100),
        projectedBalanceCents: Math.round(financialPosition.projectedBalance * 100),
        cycleMarginCents: fundingCycleTotals.marginCents,
      }),
    [financialPosition, fundingCycleTotals.marginCents, progresses, todayKey],
  );
  const effectiveCanEdit =
    canEdit && Boolean(activeWorkspace?.id) && loadedWorkspaceId === activeWorkspace?.id;

  function participantName(userId: string) {
    const participant = participantById.get(userId);
    return participant?.displayName.split(/\s+/)[0] || "Participante";
  }

  function displayMoney(cents: number) {
    return hideValues ? "••••••" : formatCurrency(cents / 100);
  }

  function openCreate() {
    setEditingGoal(null);
    setFormWorkspaceId(activeWorkspace?.id);
    setFormOpen(true);
  }

  function openEdit(goal: FinancialGoal) {
    setEditingGoal(goal);
    setFormWorkspaceId(activeWorkspace?.id);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditingGoal(null);
    setFormWorkspaceId(undefined);
  }

  async function handleSave(values: FinancialGoalInput, id?: string) {
    if (!formWorkspaceId || formWorkspaceId !== activeWorkspace?.id) {
      return {
        success: false,
        error: "O espaço ativo mudou. Abra o formulário novamente.",
      };
    }
    const result = await saveFinancialGoal(values, id, formWorkspaceId);
    if (result.success) {
      closeForm();
      await loadGoals();
      window.dispatchEvent(new Event(FINANCIAL_GOALS_CHANGED_EVENT));
    }
    return result;
  }

  async function handleDelete(goal: FinancialGoal) {
    const confirmed = await confirm({
      title: "Excluir esta meta?",
      description: `A meta “${goal.name}” e seu histórico de progresso serão removidos. Contas e movimentações não serão alteradas.`,
      confirmLabel: "Excluir meta",
      tone: "danger",
    });
    if (!confirmed) return;
    const result = await deleteFinancialGoal(goal.id, activeWorkspace?.id);
    if (!result.success) {
      setError(
        ("error" in result && result.error) || "Não foi possível excluir a meta.",
      );
      return;
    }
    if (editingGoal?.id === goal.id) closeForm();
    await loadGoals();
    window.dispatchEvent(new Event(FINANCIAL_GOALS_CHANGED_EVENT));
  }

  async function handleProgressChanged() {
    await loadGoals();
    window.dispatchEvent(new Event(FINANCIAL_GOALS_CHANGED_EVENT));
  }

  return (
    <div className="space-y-6 pb-20">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="app-kicker">Planos do casal</p>
          <h1 className="app-title mt-1">Metas que saem do papel</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#65738a]">
            Valores, etapas e desafios em um só lugar — com clareza sobre o próximo passo.
          </p>
        </div>
        <Button
          onClick={openCreate}
          disabled={!effectiveCanEdit}
          className="h-12 bg-[#3767e8] px-5 text-white hover:bg-[#2854cf]"
        >
          <Plus size={18} className="mr-2" /> Nova meta
        </Button>
      </header>

      {formOpen &&
        formWorkspaceId === activeWorkspace?.id &&
        user &&
        effectiveCanEdit && (
          <div
            ref={formPanelRef}
            tabIndex={-1}
            className="scroll-mt-4 outline-none"
          >
            <GoalFormPanel
              key={editingGoal?.id || "new-goal"}
              goal={editingGoal}
              participants={participants}
              currentUserId={user.uid}
              onCancel={closeForm}
              onSubmit={handleSave}
            />
          </div>
        )}

      {progressGoal && activeWorkspace?.id && (
        <GoalProgressModal
          goal={progressGoal}
          workspaceId={activeWorkspace.id}
          hideValues={hideValues}
          onClose={() => setProgressGoalId(null)}
          onChanged={handleProgressChanged}
        />
      )}

      {error && (
        <p role="alert" className="rounded-xl border border-[#f0d3cf] bg-[#fff8f6] px-4 py-3 text-sm text-[#b84e45]">
          {error}
        </p>
      )}

      {loading || loadedWorkspaceId !== activeWorkspace?.id ? (
        <GoalsLoading />
      ) : progresses.length ? (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Summary icon={<Target size={18} />} label="Metas ativas" value={String(overview.total - overview.completed)} />
            <Summary icon={<CheckCircle2 size={18} />} label="Conquistadas" value={String(overview.completed)} positive />
            <Summary icon={<Flag size={18} />} label="Progresso médio" value={`${Math.round(overview.averageProgress)}%`} />
            <Summary icon={<AlertCircle size={18} />} label="Pedem atenção" value={String(overview.attention)} alert={overview.attention > 0} />
          </section>

          <GoalFundingInsight
            guidance={fundingGuidance}
            loading={accountBalancesLoading}
            displayMoney={displayMoney}
          />

          <section>
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-lg font-black text-[#102540]">Todas as metas</h2>
                <p className="mt-1 text-sm text-[#748096]">Cada formato mostra o progresso de um jeito diferente.</p>
              </div>
              <div className="inline-flex rounded-xl border border-[#dfe5ee] bg-white p-1">
                <FilterButton active={filter === "all"} onClick={() => setFilter("all")}>Todas</FilterButton>
                <FilterButton active={filter === "shared"} onClick={() => setFilter("shared")}>Do casal</FilterButton>
                <FilterButton active={filter === "individual"} onClick={() => setFilter("individual")}>Individuais</FilterButton>
              </div>
            </div>
            {filteredGoals.length ? (
              <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
                {filteredGoals.map((progress) => (
                  <GoalCard
                    key={progress.goal.id}
                    progress={progress}
                    displayMoney={displayMoney}
                    participantName={participantName}
                    onProgress={effectiveCanEdit ? () => setProgressGoalId(progress.goal.id) : undefined}
                    onEdit={effectiveCanEdit ? () => openEdit(progress.goal) : undefined}
                    onDelete={effectiveCanEdit ? () => handleDelete(progress.goal) : undefined}
                  />
                ))}
              </div>
            ) : (
              <div className="app-card px-5 py-10 text-center text-sm text-[#748096]">
                Nenhuma meta neste filtro.
              </div>
            )}
          </section>
        </>
      ) : (
        <EmptyGoals canEdit={effectiveCanEdit} onCreate={openCreate} />
      )}
    </div>
  );
}

function GoalCard({
  progress,
  displayMoney,
  participantName,
  onProgress,
  onEdit,
  onDelete,
}: {
  progress: FinancialGoalProgress;
  displayMoney: (cents: number) => string;
  participantName: (id: string) => string;
  onProgress?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const { goal } = progress;
  const style = ACCENT_STYLE[goal.accent];
  return (
    <article className="app-card overflow-hidden">
      <div className={`h-1.5 ${style.strong}`} />
      <div className="p-5">
        <div className="flex items-start gap-3">
          <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${style.soft}`}>
            <GoalTitleIcon goal={goal} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-base font-black text-[#102540]">{goal.name}</h3>
            <p className="mt-1 text-sm text-[#748096]">{scopeLabel(goal, participantName)}</p>
          </div>
          {(onEdit || onDelete) && (
            <div className="flex shrink-0 gap-1">
              {onEdit && <button type="button" onClick={onEdit} aria-label={`Editar detalhes de ${goal.name}`} title="Editar detalhes" className="rounded-lg p-2 text-[#748096] hover:bg-[#f1f4f8] hover:text-[#3767e8]"><Pencil size={15} /></button>}
              {onDelete && <button type="button" onClick={onDelete} aria-label={`Excluir ${goal.name}`} className="rounded-lg p-2 text-[#b85a50] hover:bg-[#fff0ef]"><Trash2 size={15} /></button>}
            </div>
          )}
        </div>

        {goal.description && (
          <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-[#65738a]">
            {goal.description}
          </p>
        )}

        <div className="mt-5 flex items-end justify-between gap-3">
          <div>
            <p className="text-2xl font-black tracking-tight text-[#102540]">{Math.round(progress.progressPercentage)}%</p>
            <p className="mt-1 text-sm font-semibold text-[#748096]">{progressLabel(progress, displayMoney)}</p>
          </div>
          <span className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${statusStyle(progress.status)}`}>
            {STATUS_LABEL[progress.status]}
          </span>
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[#edf0f5]">
          <div className={`h-full rounded-full ${style.bar}`} style={{ width: `${progress.progressPercentage}%` }} role="progressbar" aria-label={`Progresso de ${goal.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress.progressPercentage)} />
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#edf0f5] pt-4 text-sm">
          <span className="inline-flex items-center gap-2 font-semibold text-[#748096]"><CalendarDays size={15} /> {formatDate(goal.targetDate)}</span>
          <span className="font-extrabold text-[#536176]">{nextStepShort(progress, displayMoney)}</span>
        </div>
        {onProgress && (
          <Button
            type="button"
            variant="outline"
            onClick={onProgress}
            className="mt-4 h-10 w-full border-[#c9d6ee] bg-[#f7faff] font-extrabold text-[#315fcf] hover:bg-[#eef3ff]"
          >
            {goal.kind === "amount" ? "Atualizar valor" : goal.kind === "checklist" ? "Ver etapas" : "Atualizar progresso"}
          </Button>
        )}
      </div>
    </article>
  );
}

function GoalFundingInsight({
  guidance,
  loading,
  displayMoney,
}: {
  guidance: GoalFundingGuidance;
  loading: boolean;
  displayMoney: (cents: number) => string;
}) {
  const [legendOpen, setLegendOpen] = useState(false);
  const hasFundingGoals = guidance.monthlyNeedCents > 0;
  const hasSuggestion = guidance.suggestedContributionCents > 0;
  const projectionIsTight = guidance.projectedBalanceCents <= 0;

  return (
    <section className="app-card overflow-hidden border-[#cfdbf2]">
      <div className="grid lg:grid-cols-[1.25fr_.95fr]">
        <div className="p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#eaf0ff] text-[#315fcf]">
              <Sparkles size={20} />
            </span>
            <div>
              <p className="app-kicker">Metas conectadas ao caixa</p>
              <h2 className="mt-1 text-lg font-black text-[#102540]">
                Planejamento com base nas movimentações
              </h2>
            </div>
          </div>

          {loading ? (
            <p className="mt-5 text-sm text-[#748096]">Calculando uma margem segura para o ciclo…</p>
          ) : !hasFundingGoals ? (
            <p className="mt-5 max-w-2xl text-sm leading-6 text-[#65738a]">
              Adicione um valor-alvo ou valores às etapas para comparar o ritmo da meta com o caixa do casal.
            </p>
          ) : hasSuggestion ? (
            <div className="mt-5 rounded-2xl border border-[#cddaf5] bg-[#f5f8ff] p-4">
              <p className="text-sm leading-6 text-[#46566d]">
                Pelos lançamentos deste ciclo, vocês podem considerar direcionar até{" "}
                <strong className="text-[#2854cf]">
                  {displayMoney(guidance.suggestedContributionCents)}
                </strong>{" "}
                para <strong>{guidance.priorityGoal?.goalName || "as metas"}</strong> sem deixar a projeção negativa.
              </p>
              <p className="mt-2 text-xs leading-5 text-[#748096]">
                Sugestão informativa: usa até 50% do resultado positivo do ciclo, limitada pelo valor necessário para as metas e pelo saldo que deve restar após as contas.
              </p>
            </div>
          ) : (
            <div className={`mt-5 rounded-2xl border p-4 ${projectionIsTight ? "border-[#f0d3cf] bg-[#fff8f6]" : "border-[#eadfbd] bg-[#fffbef]"}`}>
              <p className="text-sm leading-6 text-[#536176]">
                As metas pedem cerca de <strong>{displayMoney(guidance.monthlyNeedCents)}/mês</strong>, mas o resultado deste ciclo ainda não permite uma sugestão conservadora. Revise despesas ou ajuste os prazos antes de direcionar dinheiro.
              </p>
            </div>
          )}
        </div>

        <div className="border-t border-[#e1e7f0] bg-[#f8faff] p-5 sm:p-6 lg:border-l lg:border-t-0">
          <div className="mb-3 flex justify-end">
            <button
              type="button"
              aria-expanded={legendOpen}
              aria-controls="goal-funding-legend"
              onClick={() => setLegendOpen((open) => !open)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6deeb] bg-white px-2.5 py-1.5 text-xs font-extrabold text-[#536176] transition hover:border-[#b9c8dd] hover:text-[#315fcf]"
            >
              <CircleHelp size={14} />
              {legendOpen ? "Fechar legenda" : "Entender os valores"}
            </button>
          </div>

          {legendOpen && (
            <div
              id="goal-funding-legend"
              className="mb-3 space-y-2 rounded-xl border border-[#d9e2f1] bg-white p-3 text-xs leading-5 text-[#65738a]"
            >
              <LegendItem
                term="Saldo nas contas"
                description="Quanto existe agora nas contas líquidas ativas do casal. Contas de investimento não entram aqui."
              />
              <LegendItem
                term="Saldo após contas"
                description="O que deve sobrar do saldo atual depois de somar entradas pendentes e descontar contas pendentes até o fim do ciclo."
              />
              <LegendItem
                term="Resultado do ciclo"
                description="Entradas do ciclo menos gastos do ciclo. Não inclui o saldo trazido de antes; por isso pode ficar negativo mesmo quando ainda há dinheiro nas contas."
              />
              <LegendItem
                term="Necessário para metas"
                description="Valor mensal estimado para cumprir as metas de valor e as etapas dentro dos prazos cadastrados."
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <FundingMetric
              label="Saldo nas contas"
              hint="Valor atual"
              value={displayMoney(guidance.availableBalanceCents)}
            />
            <FundingMetric
              label="Saldo após contas"
              hint="O que deve sobrar"
              value={displayMoney(guidance.projectedBalanceCents)}
              alert={guidance.projectedBalanceCents < 0}
            />
            <FundingMetric
              label="Resultado do ciclo"
              hint="Entradas menos gastos"
              value={displayMoney(guidance.cycleMarginCents)}
              alert={guidance.cycleMarginCents < 0}
            />
            <FundingMetric
              label="Necessário para metas"
              hint="Estimativa mensal"
              value={`${displayMoney(guidance.monthlyNeedCents)}/mês`}
            />
          </div>
          <Link
            href="/dashboard/transactions"
            className="mt-4 inline-flex items-center gap-2 text-sm font-extrabold text-[#315fcf] hover:underline"
          >
            Revisar movimentações <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </section>
  );
}

function FundingMetric({
  label,
  hint,
  value,
  alert = false,
}: {
  label: string;
  hint: string;
  value: string;
  alert?: boolean;
}) {
  return (
    <div className="rounded-xl border border-[#e0e6ef] bg-white p-3">
      <p className="text-xs font-bold text-[#748096]">{label}</p>
      <p className="mt-0.5 text-[11px] text-[#9aa5b4]">{hint}</p>
      <p className={`mt-1.5 text-sm font-black ${alert ? "text-[#b95045]" : "text-[#102540]"}`}>
        {value}
      </p>
    </div>
  );
}

function LegendItem({ term, description }: { term: string; description: string }) {
  return (
    <p>
      <strong className="text-[#33445c]">{term}:</strong> {description}
    </p>
  );
}

function Summary({ icon, label, value, positive = false, alert = false }: { icon: React.ReactNode; label: string; value: string; positive?: boolean; alert?: boolean }) {
  return (
    <article className="app-card p-5">
      <div className={`flex items-center gap-2 ${alert ? "text-[#c65a4d]" : positive ? "text-[#177b63]" : "text-[#3767e8]"}`}>
        {icon}<p className="text-sm font-extrabold text-[#65738a]">{label}</p>
      </div>
      <p className="mt-3 text-2xl font-black text-[#102540]">{value}</p>
    </article>
  );
}

function FilterButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-pressed={active} onClick={onClick} className={`rounded-lg px-3 py-2 text-sm font-bold transition ${active ? "bg-[#eaf0ff] text-[#2854cf] shadow-sm" : "text-[#65738a] hover:bg-[#f1f4f8]"}`}>{children}</button>;
}

function EmptyGoals({ canEdit, onCreate }: { canEdit: boolean; onCreate: () => void }) {
  return (
    <section className="app-card overflow-hidden">
      <div className="grid gap-0 lg:grid-cols-[1fr_.85fr]">
        <div className="p-7 sm:p-10">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[#eef3ff] text-[#3767e8]"><Target size={26} /></span>
          <h2 className="mt-5 text-2xl font-black text-[#102540]">Qual é a próxima conquista?</h2>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[#65738a]">Crie uma meta de valor, divida um plano em etapas ou transforme uma mudança de hábito em desafio.</p>
          {canEdit && <Button onClick={onCreate} className="mt-6 bg-[#3767e8] text-white hover:bg-[#2854cf]"><Plus size={17} className="mr-2" /> Criar primeira meta</Button>}
        </div>
        <div className="grid gap-3 bg-[#f6f8fc] p-6 sm:grid-cols-3 lg:grid-cols-1">
          <EmptyType icon={<Coins size={18} />} title="Juntar um valor" copy="Plano mensal automático" />
          <EmptyType icon={<ListChecks size={18} />} title="Concluir etapas" copy="Checklist da conquista" />
          <EmptyType icon={<Repeat2 size={18} />} title="Criar constância" copy="Contagem simples e motivadora" />
        </div>
      </div>
    </section>
  );
}

function EmptyType({ icon, title, copy }: { icon: React.ReactNode; title: string; copy: string }) {
  return <div className="flex items-center gap-3 rounded-2xl border border-[#e0e5ed] bg-white p-4"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#eef3ff] text-[#3767e8]">{icon}</span><span><strong className="block text-sm text-[#102540]">{title}</strong><span className="mt-0.5 block text-sm text-[#748096]">{copy}</span></span></div>;
}

function GoalsLoading() {
  return <div className="app-card grid min-h-72 place-items-center"><span className="text-center"><Loader2 className="mx-auto animate-spin text-[#3767e8]" /><span className="mt-3 block text-sm font-semibold text-[#748096]">Organizando as metas…</span></span></div>;
}

function GoalTitleIcon({ goal }: { goal: FinancialGoal }) {
  const title = goal.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/(carro|veiculo|automovel)/.test(title)) return <CarFront size={20} />;
  if (/(pc|gamer|game|console|videogame)/.test(title)) return <Gamepad2 size={20} />;
  if (/(computador|notebook|laptop)/.test(title)) return <Laptop size={20} />;
  if (/(monitor|tela)/.test(title)) return <Monitor size={20} />;
  if (/(viagem|ferias|mala)/.test(title)) return <Luggage size={20} />;
  if (/(aviao|passagem)/.test(title)) return <Plane size={20} />;
  if (/(casa|apartamento|moradia|reforma)/.test(title)) return <House size={20} />;
  if (/(faculdade|curso|estudo|formatura)/.test(title)) return <GraduationCap size={20} />;
  if (/(saude|medico|terapia)/.test(title)) return <HeartPulse size={20} />;
  if (/(academia|treino|musculo)/.test(title)) return <Dumbbell size={20} />;
  if (/(bike|bicicleta)/.test(title)) return <Bike size={20} />;
  if (/(celular|telefone|smartphone)/.test(title)) return <Smartphone size={20} />;
  if (/(reserva|emergencia|poupar|economizar)/.test(title)) return <PiggyBank size={20} />;
  if (/(trabalho|negocio|empresa)/.test(title)) return <BriefcaseBusiness size={20} />;
  if (/(bebe|filho|crianca)/.test(title)) return <Baby size={20} />;
  if (/(pet|cachorro|gato)/.test(title)) return <PawPrint size={20} />;
  if (/(comida|cozinha|restaurante|delivery)/.test(title)) return <UtensilsCrossed size={20} />;
  if (/(comprar|compra|shopping)/.test(title)) return <ShoppingBag size={20} />;
  if (/(presente|aniversario)/.test(title)) return <Gift size={20} />;
  if (/(destino|lugar|mudanca)/.test(title)) return <MapPinned size={20} />;
  if (goal.kind === "checklist") return <ListChecks size={20} />;
  if (goal.kind === "consistency") return <Repeat2 size={20} />;
  return <Coins size={20} />;
}

function scopeLabel(goal: FinancialGoal, participantName: (id: string) => string) {
  return goal.scope === "shared" ? "Meta do casal" : `Meta de ${participantName(goal.ownerUserId || "")}`;
}

function progressLabel(progress: FinancialGoalProgress, displayMoney: (cents: number) => string) {
  if (progress.goal.kind === "amount") return `${displayMoney(progress.completedUnits)} de ${displayMoney(progress.targetUnits)}`;
  if (progress.goal.kind === "checklist") return `${progress.completedUnits} de ${progress.targetUnits} etapas`;
  return `${progress.completedUnits} de ${progress.targetUnits} ${progress.goal.unit || "vezes"}`;
}

function nextStepShort(progress: FinancialGoalProgress, displayMoney: (cents: number) => string) {
  if (progress.status === "completed") return "Concluída";
  if (progress.goal.kind === "amount") return `${displayMoney(progress.monthlyAmountCents)}/mês`;
  return `${progress.remainingUnits} restantes`;
}

function statusStyle(status: FinancialGoalStatus) {
  if (status === "completed") return "bg-[#e5f6ef] text-[#177b63]";
  if (status === "attention" || status === "overdue") return "bg-[#fff0ed] text-[#b95045]";
  return "bg-[#eef3ff] text-[#315fcf]";
}
