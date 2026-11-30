"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  DashboardCategoryPoint,
  DashboardChartPoint,
} from "@/lib/finance/dashboard";

const categoryColors = [
  "#2f66e8",
  "#11a683",
  "#f59e5b",
  "#7859d6",
  "#e05d63",
  "#7b8798",
];

type FinancialChartsProps = {
  cashFlow: DashboardChartPoint[];
  categories: DashboardCategoryPoint[];
  displayValue: (value: number) => string;
};

export function FinancialCharts({
  cashFlow,
  categories,
  displayValue,
}: FinancialChartsProps) {
  const expenseTotal = categories.reduce((total, item) => total + item.value, 0);

  return (
    <section className="grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,.55fr)]">
      <article className="app-card overflow-hidden">
        <div className="app-card-header">
          <div>
            <h2>Fluxo de caixa</h2>
            <p>Entradas e saídas realizadas no período selecionado.</p>
          </div>
          <div className="hidden items-center gap-4 text-xs font-semibold text-[#65738a] sm:flex">
            <ChartLegend color="#11a683" label="Entradas" />
            <ChartLegend color="#e05d63" label="Saídas" />
          </div>
        </div>
        <div className="h-[300px] px-2 pb-4 pt-5 sm:px-5">
          {cashFlow.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cashFlow} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="incomeGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#11a683" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#11a683" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="expenseGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#e05d63" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#e05d63" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#e9edf3" strokeDasharray="4 6" vertical={false} />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#748096", fontSize: 12 }}
                  dy={10}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#748096", fontSize: 11 }}
                  tickFormatter={compactCurrency}
                  width={62}
                />
                <Tooltip
                  cursor={{ stroke: "#b8c5d8", strokeDasharray: "3 3" }}
                  contentStyle={{
                    border: "1px solid #dfe5ee",
                    borderRadius: 14,
                    boxShadow: "0 18px 45px -24px rgba(15,31,54,.45)",
                    fontSize: 12,
                  }}
                  formatter={(value) => displayValue(Number(value))}
                />
                <Area
                  type="monotone"
                  dataKey="Entrada"
                  stroke="#11a683"
                  strokeWidth={2.5}
                  fill="url(#incomeGradient)"
                  activeDot={{ r: 5, strokeWidth: 3, stroke: "#fff" }}
                />
                <Area
                  type="monotone"
                  dataKey="Saida"
                  name="Saídas"
                  stroke="#e05d63"
                  strokeWidth={2.5}
                  fill="url(#expenseGradient)"
                  activeDot={{ r: 5, strokeWidth: 3, stroke: "#fff" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <ChartEmptyState text="As movimentações realizadas aparecerão aqui." />
          )}
        </div>
      </article>

      <article className="app-card flex min-h-[380px] flex-col overflow-hidden">
        <div className="app-card-header">
          <div>
            <h2>Gastos por categoria</h2>
            <p>As cinco maiores categorias do período.</p>
          </div>
        </div>
        {categories.length ? (
          <div className="grid min-w-0 flex-1 content-center gap-4 p-5 sm:grid-cols-[minmax(140px,170px)_minmax(0,1fr)] sm:items-center xl:grid-cols-1">
            <div className="dashboard-donut relative mx-auto h-[170px] w-[170px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categories}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={54}
                    outerRadius={77}
                    paddingAngle={3}
                    stroke="none"
                  >
                    {categories.map((category, index) => (
                      <Cell
                        key={category.name}
                        fill={categoryColors[index % categoryColors.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      border: "1px solid #dfe5ee",
                      borderRadius: 14,
                      fontSize: 12,
                    }}
                    formatter={(value) => displayValue(Number(value))}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                <div>
                  <span className="block text-[11px] font-semibold text-[#748096]">Total</span>
                  <strong className="mt-0.5 block text-sm text-[#102540]">
                    {displayValue(expenseTotal)}
                  </strong>
                </div>
              </div>
            </div>
            <div className="min-w-0 space-y-3">
              {categories.map((category, index) => (
                <div key={category.name} className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: categoryColors[index % categoryColors.length] }}
                  />
                  <span className="min-w-0 flex-1 truncate text-xs font-semibold text-[#526176]">
                    {category.name}
                  </span>
                  <span className="text-xs font-bold text-[#102540]">
                    {expenseTotal > 0
                      ? `${Math.round((category.value / expenseTotal) * 100)}%`
                      : "0%"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="h-[300px] p-5">
            <ChartEmptyState text="Registre despesas para visualizar a composição dos gastos." />
          </div>
        )}
      </article>
    </section>
  );
}

function ChartLegend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}

function ChartEmptyState({ text }: { text: string }) {
  return (
    <div className="grid h-full place-items-center rounded-2xl border border-dashed border-[#dbe2ec] bg-[#f8fafd] px-6 text-center text-sm text-[#748096]">
      {text}
    </div>
  );
}

function compactCurrency(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}
