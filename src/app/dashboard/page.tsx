"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  CircleDollarSign,
  Clock3,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Scale,
  Sparkles,
  Wallet,
} from "lucide-react";
import { AccountBalanceOverview } from "@/components/accounts/account-balance-overview";
import { BrandIcon } from "@/components/brand-icon";
import { FinancialCharts } from "@/components/dashboard/financial-charts";
import { DateRangeFilter } from "@/components/date-range-filter";
import { usePreferences } from "@/contexts/preferences-context";
import { useWorkspace } from "@/contexts/workspace-context";
import { useFinance } from "@/hooks/use-finance";
import { useFinancialNotifications } from "@/hooks/use-financial-notifications";
import { calculateFinancialAssistant } from "@/lib/finance/assistant";
import { summarizeAccountBalances } from "@/lib/finance/account-balances";
import { calculateDashboardData } from "@/lib/finance/dashboard";
import { getLocalDateKey } from "@/lib/finance/date";
import { calculateSpendingGoal } from "@/lib/finance/spending-goal";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function DashboardPage() {
  const {
    transactions,
    snapshotTransactions,
    accountBalances,
    accountBalancesLoading,
    loading,
    dateRange,
    setDateRange,
    cycleRange,
    cycleStartDay,
    rangeMode,
    resetToFinancialCycle,
    saveFinancialCycle,
  } = useFinance();
  const { hideValues, toggleHideValues, notifications } = usePreferences();
  const { activeWorkspace } = useWorkspace();
  const todayKey = getLocalDateKey(new Date());
  const activeAccounts = useMemo(
    () => accountBalances.filter((account) => !account.archivedAt),
    [accountBalances],
  );
  const currentAccountBalance = useMemo(
    () => summarizeAccountBalances(activeAccounts).total,
    [activeAccounts],
  );
  const hasAccounts = activeAccounts.length > 0;
  const isFuturePeriod = dateRange.from > todayKey;
  const spendingGoal = useMemo(
    () =>
      calculateSpendingGoal(
        snapshotTransactions,
        activeWorkspace?.budgetLimit || 0,
        dateRange,
      ),
    [activeWorkspace?.budgetLimit, dateRange, snapshotTransactions],
  );
  const data = useMemo(
    () =>
      calculateDashboardData(
        transactions,
        spendingGoal.limit,
        todayKey,
        snapshotTransactions,
        dateRange.to,
        hasAccounts ? currentAccountBalance : undefined,
        dateRange.from,
        cycleRange.from,
      ),
    [
      cycleRange.from,
      dateRange.from,
      dateRange.to,
      currentAccountBalance,
      hasAccounts,
      snapshotTransactions,
      spendingGoal.limit,
      todayKey,
      transactions,
    ],
  );
  const insights = useMemo(
    () => calculateFinancialAssistant(snapshotTransactions, todayKey),
    [snapshotTransactions, todayKey],
  );

  useFinancialNotifications({
    transactions: snapshotTransactions,
    enabled: notifications,
    projectedBalance: data.projectedBalance,
  });

  const displayValue = (value: number) =>
    hideValues ? "••••••" : formatCurrency(Number.isNaN(value) ? 0 : value);
  const periodResult = data.income - data.expense;

  if (loading || accountBalancesLoading) {
    return (
      <div className="grid min-h-[55vh] place-items-center">
        <div className="text-center">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#2f66e8]" />
          <p className="mt-3 text-sm text-[#748096]">Atualizando sua visão financeira…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-20 lg:space-y-6 lg:pb-0">
      <section className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0">
          <p className="app-kicker">Painel financeiro</p>
          <div className="mt-1.5 flex items-center gap-2.5">
            <h1 className="app-title">Visão geral do casal</h1>
            <button
              type="button"
              aria-label={hideValues ? "Mostrar valores" : "Ocultar valores"}
              onClick={toggleHideValues}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#dfe5ee] bg-white text-[#65738a] transition hover:border-[#c6d1df] hover:text-[#102540]"
            >
              {hideValues ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          <p className="mt-2 text-sm text-[#65738a] sm:text-[15px]">
            Saldos, compromissos e desempenho de {activeWorkspace?.name || "nosso espaço"}.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <DateRangeFilter
            from={dateRange.from}
            to={dateRange.to}
            onChange={setDateRange}
            cycleRange={cycleRange}
            onUseCycle={resetToFinancialCycle}
            cycleStartDay={cycleStartDay}
            onSaveCycle={saveFinancialCycle}
          />
          <Link
            href="/dashboard/transactions?new=1"
            className="flex h-10 items-center justify-center gap-2 rounded-xl bg-[#2f66e8] px-4 text-sm font-bold text-white shadow-[0_12px_26px_-16px_rgba(47,102,232,.8)] transition hover:bg-[#2456cb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f66e8]/30"
          >
            <Plus size={17} /> Adicionar movimentação
          </Link>
        </div>
      </section>

      <section className="dashboard-balance-card relative overflow-hidden rounded-[24px] bg-[#102540] p-5 text-white shadow-[0_22px_55px_-34px_rgba(9,29,54,.8)] sm:p-7">
        <div className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full bg-[#2f66e8]/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 h-64 w-64 rounded-full bg-[#11a683]/15 blur-3xl" />
        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(300px,.75fr)] lg:items-end">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.14em] text-[#a8bff8]">
              <Wallet size={16} /> Saldo disponível nas contas
            </div>
            <p
              className={`mt-3 text-[clamp(2.25rem,5vw,3.6rem)] font-black leading-none tracking-[-.055em] ${
                data.balance < 0 ? "text-[#ffaaa6]" : "text-white"
              }`}
            >
              {displayValue(data.balance)}
            </p>
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#d3ddeb]">
              Soma dos saldos atuais das contas ativas. Entradas e contas futuras aparecem somente na projeção.
            </p>
            {spendingGoal.limit > 0 && (
              <div className="mt-6 max-w-xl">
                <div className="flex items-center justify-between gap-4 text-xs font-semibold text-[#d3ddeb]">
                  <span>Meta de gastos do ciclo</span>
                  <span>{Math.round(spendingGoal.usedPercentage)}% utilizado</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#29425f]">
                  <div
                    className={`h-full rounded-full transition-all ${
                      spendingGoal.status === "healthy"
                        ? "bg-[#55d6b4]"
                        : spendingGoal.status === "attention"
                          ? "bg-[#f8b85d]"
                          : "bg-[#ff7d78]"
                    }`}
                    style={{
                      width: `${Math.min(spendingGoal.usedPercentage, 100)}%`,
                    }}
                  />
                </div>
                <div className="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-xs font-semibold text-[#b8c8dc]">
                  <span>
                    {displayValue(spendingGoal.spent)} realizados de{" "}
                    {displayValue(spendingGoal.limit)}
                  </span>
                  <span>
                    Com pendências: {displayValue(spendingGoal.projected)}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-[#1b3658] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,.04)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#d3ddeb]">
                  {rangeMode === "cycle"
                    ? "Previsão no fim do ciclo"
                    : "Previsão no fim do período"}
                </p>
                <p className={`mt-1.5 text-2xl font-extrabold tracking-tight ${data.projectedBalance < 0 ? "text-[#ffaaa6]" : "text-white"}`}>
                  {displayValue(data.projectedBalance)}
                </p>
              </div>
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#294767] text-[#a8bff8]">
                <Clock3 size={19} />
              </span>
            </div>
            {isFuturePeriod && (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-[#294767]/80 px-3 py-2.5 text-xs text-[#d3ddeb]">
                <span>Saldo inicial previsto</span>
                <strong className={data.openingProjectedBalance < 0 ? "text-[#ffaaa6]" : "text-white"}>
                  {displayValue(data.openingProjectedBalance)}
                </strong>
              </div>
            )}
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#345071] pt-4">
              <ProjectionValue label="A receber" value={displayValue(data.pendingIncome)} tone="positive" />
              <ProjectionValue label="A pagar" value={displayValue(data.pendingExpense)} tone="negative" />
            </div>
            <p className="mt-4 text-xs leading-5 text-[#b8c8dc]">
              {isFuturePeriod
                ? `Saldo inicial previsto + entradas − contas do período até ${formatDate(dateRange.to)}.`
                : `Saldo atual + valores a receber − contas a pagar até ${formatDate(dateRange.to)}.`}
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={ArrowUpRight} label="Entradas realizadas" value={displayValue(data.income)} tone="green" />
        <Metric icon={ArrowDownRight} label="Saídas realizadas" value={displayValue(data.expense)} tone="red" />
        <Metric icon={Scale} label="Resultado do período" value={displayValue(periodResult)} tone={periodResult < 0 ? "red" : "blue"} />
        <Metric icon={Sparkles} label="Média livre mensal" value={displayValue(insights.averageMonthlySurplus)} tone="purple" />
      </section>

      <FinancialCharts
        cashFlow={data.chartData}
        categories={data.categoryData}
        displayValue={displayValue}
      />

      <AccountBalanceOverview />

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(340px,.75fr)]">
        <article className="app-card overflow-hidden">
          <div className="app-card-header">
            <div>
              <h2>Movimentações recentes</h2>
              <p>Últimos registros feitos em nosso espaço.</p>
            </div>
            <Link href="/dashboard/transactions" className="app-link">
              Ver todas
            </Link>
          </div>
          <div className="divide-y divide-[#edf0f5] px-4 sm:px-5">
            {data.recentTransactions.length ? (
              data.recentTransactions.map((transaction) => (
                <div key={transaction.id} className="flex items-center gap-3 py-4">
                  <BrandIcon
                    description={transaction.description}
                    category={transaction.category}
                    type={transaction.type}
                    className="h-10 w-10 rounded-xl border border-[#e6ebf2] bg-[#f7f9fc]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#102540]">{transaction.description}</p>
                    <p className="mt-0.5 truncate text-xs text-[#748096]">
                      {formatDate(transaction.dueDate)} · {transaction.category}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`text-sm font-extrabold ${transaction.type === "income" ? "text-[#0b8d70]" : "text-[#102540]"}`}>
                      {transaction.type === "expense" ? "−" : "+"} {displayValue(Number(transaction.amount))}
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-[#8a95a5]">
                      {transaction.status === "paid"
                        ? transaction.type === "income" ? "Recebida" : "Paga"
                        : transaction.type === "income" ? "A receber" : "A pagar"}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <EmptyState
                icon={CircleDollarSign}
                title="Nenhuma movimentação no período"
                text="Adicione uma entrada ou saída para começar a acompanhar o fluxo financeiro."
              />
            )}
          </div>
        </article>

        <article className="app-card overflow-hidden">
          <div className="app-card-header">
            <div>
              <h2>Próximos compromissos</h2>
              <p>Despesas pendentes que pedem atenção.</p>
            </div>
            <Link href="/dashboard/payments" className="app-link">
              Ver agenda
            </Link>
          </div>
          <div className="divide-y divide-[#edf0f5] px-4 sm:px-5">
            {data.upcomingBills.length ? (
              data.upcomingBills.map((bill) => (
                <div key={bill.id} className="flex items-center gap-3 py-4">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#fff3e8] text-[#d66d35]">
                    <CalendarDays size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#102540]">{bill.description}</p>
                    <p className="mt-0.5 text-xs text-[#748096]">Vence em {formatDate(bill.dueDate)}</p>
                  </div>
                  <b className="whitespace-nowrap text-sm text-[#102540]">{displayValue(Number(bill.amount))}</b>
                </div>
              ))
            ) : (
              <EmptyState
                icon={CalendarDays}
                title="Nenhuma conta pendente"
                text="Os próximos vencimentos aparecerão aqui."
              />
            )}
          </div>
        </article>
      </section>
    </div>
  );
}

function ProjectionValue({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "positive" | "negative";
}) {
  return (
    <div>
      <p className="text-[11px] font-semibold text-[#9eacc0]">{label}</p>
      <p className={`mt-1 truncate text-sm font-bold ${tone === "positive" ? "text-[#6ce0c0]" : "text-[#ffaaa6]"}`}>
        {value}
      </p>
    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof ArrowUpRight;
  label: string;
  value: string;
  tone: "green" | "red" | "blue" | "purple";
}) {
  return (
    <article className="app-card flex min-w-0 items-center gap-3.5 p-4 sm:p-5">
      <span className={`metric-icon metric-icon-${tone}`}>
        <Icon size={19} />
      </span>
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold text-[#748096]">{label}</p>
        <p className="mt-1 truncate text-lg font-extrabold tracking-tight text-[#102540] sm:text-xl">{value}</p>
      </div>
    </article>
  );
}

function EmptyState({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof CalendarDays;
  title: string;
  text: string;
}) {
  return (
    <div className="grid min-h-48 place-items-center py-8 text-center">
      <div className="max-w-xs">
        <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-[#eef3ff] text-[#2f66e8]">
          <Icon size={20} />
        </span>
        <p className="mt-3 text-sm font-bold text-[#102540]">{title}</p>
        <p className="mt-1 text-xs leading-5 text-[#748096]">{text}</p>
      </div>
    </div>
  );
}
