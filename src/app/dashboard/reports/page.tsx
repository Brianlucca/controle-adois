"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useFinance } from "@/hooks/use-finance";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DateRangeFilter } from "@/components/date-range-filter";
import { formatCurrency } from "@/lib/utils";
import { useWorkspace } from "@/contexts/workspace-context";
import { calculateSpendingGoal } from "@/lib/finance/spending-goal";
import { summarizeAccountBalances } from "@/lib/finance/account-balances";
import { calculatePeriodFinancialPosition } from "@/lib/finance/financial-position";
import { getLocalDateKey } from "@/lib/finance/date";
import {
  calculateReportsData,
  exportTransactionsReport,
} from "@/lib/finance/reports";
import {
  Download,
  Calendar,
  ExternalLink,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  PiggyBank,
  Layers,
  Activity,
  AlertTriangle,
  Target,
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
  ComposedChart,
  Line,
} from "recharts";

const COLORS = {
  primary: "#6366f1",
  success: "#10b981",
  danger: "#f43f5e",
  warning: "#f59e0b",
  info: "#06b6d4",
  purple: "#8b5cf6",
  pink: "#ec4899",
  slate: "#64748b",
};

const CHART_COLORS = [
  COLORS.primary,
  COLORS.purple,
  COLORS.pink,
  COLORS.danger,
  COLORS.warning,
  COLORS.success,
  COLORS.info,
  COLORS.slate,
];

type EvolutionChartView = "overview" | "balance" | "flow";

const EVOLUTION_CHART_VIEWS: Array<{ value: EvolutionChartView; label: string }> = [
  { value: "overview", label: "Visão geral" },
  { value: "balance", label: "Saldo" },
  { value: "flow", label: "Fluxo" },
];

const formatAxisValue = (value: number) => {
  if (value === 0) return "0";
  if (Math.abs(value) < 1000) return String(Math.round(value));
  return `${(value / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}k`;
};

type ChartTooltipEntry = {
  color?: string;
  name?: string;
  value?: number | string;
};

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: ChartTooltipEntry[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;

  return (
    <div className="z-50 rounded-xl border border-[#e4e1e5] bg-white/95 p-4 shadow-xl backdrop-blur-md">
      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#858790]">
        {label}
      </p>
      {payload.map((entry, index) => (
        <div key={index} className="mb-1 flex items-center gap-2 last:mb-0">
          <div
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: entry.color }}
          />
          <span className="text-xs font-medium text-[#70727a]">
            {entry.name}:
          </span>
          <span className="font-mono text-xs font-bold text-[#292a30]">
            {formatCurrency(Number(entry.value) || 0)}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function ReportsPage() {
  const [evolutionChartView, setEvolutionChartView] =
    useState<EvolutionChartView>("overview");
  const {
    transactions,
    snapshotTransactions,
    accountBalances,
    accountBalancesLoading,
    dateRange,
    setDateRange,
    loading,
    cycleRange,
    cycleStartDay,
    resetToFinancialCycle,
    saveFinancialCycle,
  } = useFinance();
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

  const handleExportExcel = async () => {
    await exportTransactionsReport(transactions, dateRange);
  };

  const reportData = useMemo(
    () => calculateReportsData(transactions, todayKey),
    [todayKey, transactions],
  );
  const financialPosition = useMemo(
    () =>
      calculatePeriodFinancialPosition(snapshotTransactions, {
        todayKey,
        period: dateRange,
        currentCycleStartKey: cycleRange.from,
        currentAccountBalance: activeAccounts.length
          ? currentAccountBalance
          : undefined,
      }),
    [
      activeAccounts.length,
      currentAccountBalance,
      cycleRange.from,
      dateRange,
      snapshotTransactions,
      todayKey,
    ],
  );
  const spendingGoal = useMemo(
    () =>
      calculateSpendingGoal(
        snapshotTransactions,
        activeWorkspace?.budgetLimit || 0,
        dateRange,
      ),
    [activeWorkspace?.budgetLimit, dateRange, snapshotTransactions],
  );
  const {
    totalIncome,
    totalExpense,
    netInvested,
    balance,
    savingsRate,
    categoryChartData,
    cumulativeData,
    topExpenses,
    pendingBills,
  } = reportData;
  const isPastPeriod = dateRange.to < todayKey;
  const isFuturePeriod = dateRange.from > todayKey;
  const highlightedBalance = isPastPeriod
    ? balance
    : financialPosition.projectedBalance;
  const plannedIncome = totalIncome + financialPosition.scheduledIncome;
  const plannedExpense = totalExpense + financialPosition.scheduledExpense;
  const categoryChartTotal = categoryChartData.reduce(
    (total, category) => total + category.value,
    0,
  );
  const showAccumulatedBalance = evolutionChartView !== "flow";
  const showCashFlow = evolutionChartView !== "balance";

  if (loading || accountBalancesLoading) return null;

  return (
    <div className="mx-auto max-w-[1460px] space-y-5 pb-24 animate-in fade-in duration-700 lg:pb-16">
      <div className="flex flex-col items-start justify-between gap-4 xl:flex-row xl:items-end">
        <div className="space-y-2">
          <p className="app-kicker">Análise financeira</p>
          <h1 className="app-title mt-1">Relatórios financeiros</h1>
          <p className="max-w-lg text-sm text-[#65738a]">
            Compare entradas, saídas, categorias e o avanço da meta do casal.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full xl:w-auto">
          <DateRangeFilter
            from={dateRange.from}
            to={dateRange.to}
            onChange={setDateRange}
            cycleRange={cycleRange}
            onUseCycle={resetToFinancialCycle}
            cycleStartDay={cycleStartDay}
            onSaveCycle={saveFinancialCycle}
          />
          <Button
            onClick={handleExportExcel}
            className="h-11 rounded-xl bg-[#2f66e8] px-6 font-bold text-white shadow-[0_10px_24px_rgba(47,102,232,0.2)] hover:bg-[#2456cb]"
          >
            <Download className="mr-2" size={16} /> Exportar Relatório
          </Button>
        </div>
      </div>

      {spendingGoal.limit > 0 && (
        <section className="app-card overflow-hidden">
          <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center sm:p-6">
            <div>
              <div className="flex items-center gap-2">
                <Target size={18} className="text-[#2f66e8]" />
                <h2 className="text-base font-extrabold text-[#102540]">Meta de gastos do ciclo</h2>
              </div>
              <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[#e7ecf3]">
                <div
                  className={`h-full rounded-full ${spendingGoal.status === "healthy" ? "bg-[#11a683]" : spendingGoal.status === "attention" ? "bg-[#f0a34a]" : "bg-[#e05d63]"}`}
                  style={{ width: `${Math.min(spendingGoal.usedPercentage, 100)}%` }}
                />
              </div>
              <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs font-semibold text-[#65738a]">
                <span>{formatCurrency(spendingGoal.spent)} realizados de {formatCurrency(spendingGoal.limit)}</span>
                <span>{Math.round(spendingGoal.usedPercentage)}% utilizado</span>
              </div>
            </div>
            <div className="flex items-center gap-4 rounded-2xl bg-[#f4f7fb] px-4 py-3">
              {spendingGoal.projectedPercentage > 100 && <AlertTriangle size={19} className="text-[#d45f51]" />}
              <div>
                <p className="text-xs font-semibold text-[#65738a]">Projeção com pendências</p>
                <p className="mt-0.5 text-lg font-black text-[#102540]">{formatCurrency(spendingGoal.projected)}</p>
              </div>
              <Link href="/dashboard/workspace" className="ml-2 text-sm font-bold text-[#2456cb]">
                Ajustar meta
              </Link>
            </div>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="group border-[#dfe5ee] bg-white shadow-[0_8px_22px_rgba(16,37,64,0.035)] transition-all hover:-translate-y-0.5 hover:border-[#cbd7e6]">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between text-xs font-bold uppercase tracking-widest text-[#65738a]">
              {isPastPeriod ? "Resultado confirmado" : "Saldo previsto no fim"}
              <Wallet
                size={16}
                className="text-[#2f66e8] transition-transform group-hover:scale-110"
              />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div
              className={`text-3xl font-bold ${
                highlightedBalance >= 0 ? "text-[#102540]" : "text-[#c94f44]"
              }`}
            >
              {formatCurrency(highlightedBalance)}
            </div>
            <p className="mt-2 text-xs font-semibold text-[#65738a]">
              {isPastPeriod
                ? `${savingsRate.toFixed(0)}% de margem no período`
                : `${isFuturePeriod ? "Saldo inicial previsto" : "Saldo disponível hoje"}: ${formatCurrency(
                    isFuturePeriod
                      ? financialPosition.openingProjectedBalance
                      : financialPosition.availableBalance,
                  )}`}
            </p>
            {!isPastPeriod && (
              <p className="mt-1 text-xs text-[#8792a3]">
                Resultado confirmado no período: {formatCurrency(balance)}
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="group border-[#d7e2ff] bg-[#f7f9ff] shadow-[0_8px_22px_rgba(16,37,64,0.035)] transition-all hover:-translate-y-0.5 hover:border-[#b9cbf5]">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between text-xs font-bold uppercase tracking-widest text-[#65738a]">
              Investimentos Líquidos
              <PiggyBank
                size={16}
                className="text-teal-600 group-hover:scale-110 transition-transform"
              />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#102540]">
              {formatCurrency(netInvested)}
            </div>
            <p className="mt-2 text-sm text-[#65738a]">Aportes menos resgates</p>
          </CardContent>
        </Card>

        <Card className="group border-[#c5e9df] bg-[#f3fbf8] shadow-[0_8px_22px_rgba(16,37,64,0.035)] transition-all hover:-translate-y-0.5 hover:border-[#a9ddcf]">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between text-xs font-bold uppercase tracking-widest text-[#65738a]">
              Entradas
              <ArrowUpRight
                size={16}
                className="text-emerald-500 group-hover:scale-110 transition-transform"
              />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#0b8d70]">
              {formatCurrency(plannedIncome)}
            </div>
            <div className="mt-2 space-y-1 text-xs font-semibold text-[#65738a]">
              <p>{formatCurrency(totalIncome)} recebidas</p>
              <p className="text-[#0b8d70]">
                {formatCurrency(financialPosition.scheduledIncome)} a receber
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="group border-[#f0d3cf] bg-[#fff7f6] shadow-[0_8px_22px_rgba(16,37,64,0.035)] transition-all hover:-translate-y-0.5 hover:border-[#e8bbb6]">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between text-xs font-bold uppercase tracking-widest text-[#65738a]">
              Saídas
              <ArrowDownRight
                size={16}
                className="text-red-500 group-hover:scale-110 transition-transform"
              />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#c94f44]">
              {formatCurrency(plannedExpense)}
            </div>
            <div className="mt-2 space-y-1 text-xs font-semibold text-[#65738a]">
              <p>{formatCurrency(totalExpense)} pagas</p>
              <p className="text-[#c94f44]">
                {formatCurrency(financialPosition.scheduledExpense)} a pagar
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="flex min-h-[380px] flex-col overflow-hidden rounded-2xl border border-[#dfe5ee] bg-white shadow-[0_10px_26px_rgba(16,37,64,0.04)] lg:col-span-2">
          <div className="flex flex-col gap-4 border-b border-[#edf0f5] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-[#e7f7f2] p-2 text-[#0b8d70]">
                <Activity size={20} />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-[#102540]">
                  Evolução financeira
                </h3>
                <p className="text-sm text-[#65738a]">
                  Saldo acumulado e movimentações confirmadas no período.
                </p>
              </div>
            </div>
            <div
              className="grid grid-cols-3 rounded-xl border border-[#dfe5ee] bg-[#f5f7fa] p-1"
              role="group"
              aria-label="Visualização do gráfico"
            >
              {EVOLUTION_CHART_VIEWS.map((view) => (
                <button
                  key={view.value}
                  type="button"
                  aria-pressed={evolutionChartView === view.value}
                  onClick={() => setEvolutionChartView(view.value)}
                  className={`h-8 rounded-lg px-3 text-xs font-bold transition-colors ${
                    evolutionChartView === view.value
                      ? "bg-white text-[#2456cb] shadow-sm"
                      : "text-[#65738a] hover:text-[#102540]"
                  }`}
                >
                  {view.label}
                </button>
              ))}
            </div>
          </div>
          <div className="h-[340px] w-full flex-1 px-2 pb-4 pt-3 sm:px-4 sm:pb-5">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={cumulativeData}
                margin={{ top: 12, right: 12, bottom: 12, left: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#dfe5ee"
                  vertical={false}
                />
                <XAxis
                  dataKey="displayDate"
                  stroke="#748096"
                  tick={{ fontSize: 11, fill: "#748096" }}
                  tickLine={false}
                  axisLine={false}
                  dy={10}
                  minTickGap={28}
                  interval="preserveStartEnd"
                />
                {showAccumulatedBalance && (
                  <YAxis
                    yAxisId="left"
                    stroke="#748096"
                    tick={{ fontSize: 11, fill: "#748096" }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={formatAxisValue}
                    width={48}
                  />
                )}
                {showCashFlow && evolutionChartView === "overview" && (
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    stroke="#748096"
                    tick={{ fontSize: 11, fill: "#748096" }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={formatAxisValue}
                    width={48}
                  />
                )}
                {showCashFlow && evolutionChartView === "flow" && (
                  <YAxis
                    yAxisId="left"
                    stroke="#748096"
                    tick={{ fontSize: 11, fill: "#748096" }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={formatAxisValue}
                    width={48}
                  />
                )}
                <RechartsTooltip
                  content={<ChartTooltip />}
                  cursor={{ fill: "rgba(47,102,232,0.04)" }}
                />
                <Legend
                  wrapperStyle={{ paddingTop: "16px", fontSize: "13px" }}
                  iconType="circle"
                />

                {showAccumulatedBalance && (
                  <Line
                    yAxisId="left"
                    type="monotone"
                    name="Saldo acumulado"
                    dataKey="Acumulado"
                    stroke={COLORS.primary}
                    strokeWidth={3}
                    dot={false}
                    activeDot={{
                      r: 5,
                      stroke: "#c7d2fe",
                      strokeWidth: 2,
                      fill: COLORS.primary,
                    }}
                  />
                )}
                {showCashFlow && (
                  <Bar
                    yAxisId={evolutionChartView === "overview" ? "right" : "left"}
                    name="Entradas"
                    dataKey="Receitas"
                    fill={COLORS.success}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={18}
                    fillOpacity={0.82}
                  />
                )}
                {showCashFlow && (
                  <Bar
                    yAxisId={evolutionChartView === "overview" ? "right" : "left"}
                    name="Saídas"
                    dataKey="Despesas"
                    fill={COLORS.danger}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={18}
                    fillOpacity={0.82}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="flex flex-col">
          <div className="flex min-h-[280px] flex-1 flex-col overflow-hidden rounded-2xl border border-[#dfe5ee] bg-white shadow-[0_10px_26px_rgba(16,37,64,0.04)]">
            <div className="flex items-center justify-between border-b border-[#edf0f5] p-4">
              <div>
                <h3 className="flex items-center gap-2 font-extrabold text-[#102540]">
                  <Layers size={17} className="text-[#2f66e8]" /> Saídas por categoria
                </h3>
                <p className="mt-1 text-xs text-[#65738a]">
                  Pagas e pendentes no período, sem investimentos.
                </p>
              </div>
            </div>
            {categoryChartData.length ? (
              <div className="grid flex-1 gap-4 p-4 sm:grid-cols-[180px_minmax(0,1fr)] sm:items-center lg:grid-cols-1 2xl:grid-cols-[180px_minmax(0,1fr)]">
                <div className="relative mx-auto h-[180px] w-[180px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryChartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={54}
                        outerRadius={80}
                        paddingAngle={3}
                        dataKey="value"
                        stroke="none"
                      >
                        {categoryChartData.map((entry, index) => (
                          <Cell
                            key={entry.name}
                            fill={CHART_COLORS[index % CHART_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <RechartsTooltip content={<ChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                    <div>
                      <span className="block text-[11px] font-semibold text-[#748096]">
                        Total previsto
                      </span>
                      <strong className="mt-0.5 block text-sm text-[#102540]">
                        {formatCurrency(categoryChartTotal)}
                      </strong>
                    </div>
                  </div>
                </div>
                <div className="grid gap-2.5">
                  {categoryChartData.map((category, index) => (
                    <div key={category.name} className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
                      />
                      <span className="min-w-0 flex-1 truncate text-xs font-semibold text-[#526176]">
                        {category.name}
                      </span>
                      <span className="text-xs font-bold text-[#102540]">
                        {categoryChartTotal > 0
                          ? `${Math.round((category.value / categoryChartTotal) * 100)}%`
                          : "0%"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid min-h-[260px] place-items-center p-5 text-center text-sm text-[#748096]">
                Nenhuma saída registrada no período.
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="flex flex-col overflow-hidden rounded-2xl border border-[#dfe5ee] bg-white shadow-[0_10px_26px_rgba(16,37,64,0.04)]">
          <div className="flex items-center justify-between border-b border-[#edf0f5] p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-[#fff6e8] p-2 text-[#c57b18]">
                <Calendar size={20} />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-[#102540]">
                  Contas Pendentes
                </h3>
                <p className="text-sm text-[#65738a]">Próximos vencimentos</p>
              </div>
            </div>
            <span className="rounded-full border border-[#f1d7a8] bg-[#fff6e8] px-3 py-1 text-xs font-bold text-[#a86614]">
              {pendingBills.length} a pagar
            </span>
          </div>

          <div className="flex flex-1 flex-col overflow-hidden bg-white p-0">
            {pendingBills.length > 0 ? (
              <div className="custom-scrollbar max-h-[300px] space-y-3 overflow-y-auto p-3 sm:p-5">
                {pendingBills.map((t) => {
                  const dateParts = {
                    day: t.dueDate.split("-")[2],
                    month: new Date(t.dueDate)
                      .toLocaleString("pt-BR", { month: "short" })
                      .toUpperCase(),
                  };
                  return (
                    <div
                      key={t.id}
                      className="group flex items-center gap-3 rounded-xl border border-[#e3e8ef] bg-[#f8fafc] p-3 transition-all hover:border-[#e5c98f] hover:bg-[#fffaf1]"
                    >
                      <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg border border-[#dfe5ee] bg-white text-[#46566d] transition-colors group-hover:border-[#e5c98f] group-hover:text-[#a86614]">
                        <span className="text-base font-bold leading-none">
                          {dateParts.day}
                        </span>
                        <span className="mt-0.5 text-xs font-bold uppercase opacity-70">
                          {dateParts.month}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0">
                        <h4 className="truncate text-sm font-extrabold text-[#102540] transition-colors group-hover:text-[#a86614]">
                          {t.description}
                        </h4>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="rounded bg-white px-1.5 text-xs font-bold uppercase tracking-wider text-[#748096]">
                            {t.category}
                          </span>
                          <span className="font-mono text-xs font-bold text-[#46566d]">
                            R$ {t.amount}
                          </span>
                        </div>
                      </div>

                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-9 w-9 shrink-0 rounded-lg text-[#748096] transition-all hover:bg-[#edf3ff] hover:text-[#2456cb]"
                        onClick={() => {
                          const title = encodeURIComponent(
                            `Pagar: ${t.description}`,
                          );
                          window.open(
                            `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}`,
                            "_blank",
                          );
                        }}
                      >
                        <ExternalLink size={16} />
                      </Button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex h-[200px] flex-col items-center justify-center text-[#65738a]">
                <div className="bg-emerald-500/10 p-4 rounded-full mb-4 text-emerald-500">
                  <CheckCircle2 size={24} />
                </div>
                <p className="text-center text-sm text-[#65738a]">
                  Tudo pago! Nenhuma pendência.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col overflow-hidden rounded-2xl border border-[#dfe5ee] bg-white shadow-[0_10px_26px_rgba(16,37,64,0.04)]">
          <div className="flex items-center justify-between border-b border-[#edf0f5] p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-[#fff1ef] p-2 text-[#c94f44]">
                <ArrowDownRight size={20} />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-[#102540]">
                  Maiores despesas
                </h3>
                <p className="text-sm text-[#65738a]">
                  Onde você gastou mais (sem investimentos).
                </p>
              </div>
            </div>
          </div>
          <div className="flex flex-1 flex-col overflow-hidden bg-white p-0">
            {topExpenses.length > 0 ? (
              <div className="custom-scrollbar max-h-[300px] space-y-3 overflow-y-auto p-3 sm:p-5">
                {topExpenses.map((t, idx) => (
                  <div
                    key={t.id}
                    className="group flex items-center justify-between rounded-xl border border-[#e3e8ef] bg-[#f8fafc] p-3 transition-colors hover:border-[#efc5c1] hover:bg-[#fff7f6]"
                  >
                    <div className="flex items-center gap-4">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs border ${
                          idx === 0
                            ? "bg-red-500/10 text-red-400 border-red-500/20"
                            : "border-[#dfe5ee] bg-white text-[#65738a]"
                        }`}
                      >
                        {idx + 1}
                      </div>
                      <div>
                        <p className="max-w-[190px] truncate text-sm font-extrabold text-[#102540] transition-colors group-hover:text-[#c94f44]">
                          {t.description}
                        </p>
                        <p className="text-xs font-bold uppercase tracking-wider text-[#748096]">
                          {t.category}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-md border border-[#dfe5ee] bg-white px-2 py-1 font-mono text-sm font-bold text-[#102540]">
                      {formatCurrency(Number(t.amount))}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex h-[200px] items-center justify-center text-sm text-[#65738a]">
                Sem dados suficientes.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
