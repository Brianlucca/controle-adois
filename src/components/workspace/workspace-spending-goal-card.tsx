import Link from "next/link";
import { AlertTriangle, CheckCircle2, Target } from "lucide-react";
import type { calculateSpendingGoal } from "@/lib/finance/spending-goal";
import { formatCurrency } from "@/lib/utils";

type Goal = ReturnType<typeof calculateSpendingGoal>;

const statusCopy = {
  healthy: "O ritmo de gastos está saudável para o ciclo.",
  attention: "A meta já passou de 70%. Vale revisar as próximas despesas.",
  critical: "A projeção do ciclo pode ultrapassar a meta definida.",
  exceeded: "A meta de gastos já foi ultrapassada neste ciclo.",
} as const;

export function WorkspaceSpendingGoalCard({ goal }: { goal: Goal }) {
  const critical = goal.status === "critical" || goal.status === "exceeded";
  return (
    <section className="app-card overflow-hidden">
      <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-center sm:p-6">
        <div>
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#102540]">
            <Target size={18} className="text-[#2f66e8]" /> Meta de gastos do espaço
          </div>
          <p className="mt-2 text-sm leading-6 text-[#65738a]">{statusCopy[goal.status]}</p>
          <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-[#e7ecf3]">
            <div
              className={`h-full rounded-full ${critical ? "bg-[#e05d63]" : goal.status === "attention" ? "bg-[#f0a34a]" : "bg-[#11a683]"}`}
              style={{ width: `${Math.min(goal.usedPercentage, 100)}%` }}
            />
          </div>
          <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs font-semibold text-[#65738a]">
            <span>{Math.round(goal.usedPercentage)}% utilizado</span>
            <span>Meta: {formatCurrency(goal.limit)}</span>
          </div>
        </div>
        <div className={`rounded-2xl p-4 ${critical ? "bg-[#fff1ef]" : "bg-[#edf9f5]"}`}>
          <div className="flex items-start gap-3">
            {critical ? <AlertTriangle className="mt-0.5 text-[#c94f44]" size={19} /> : <CheckCircle2 className="mt-0.5 text-[#0b8d70]" size={19} />}
            <div>
              <p className="text-xs font-bold text-[#65738a]">Projeção com pendências</p>
              <p className="mt-1 text-xl font-black text-[#102540]">{formatCurrency(goal.projected)}</p>
              <p className="mt-1 text-xs leading-5 text-[#65738a]">
                Realizado: {formatCurrency(goal.spent)} · Pendente: {formatCurrency(goal.pending)}
              </p>
            </div>
          </div>
          <Link href="/dashboard/budgets" className="mt-3 inline-flex text-sm font-bold text-[#2456cb]">
            Detalhar por categoria
          </Link>
        </div>
      </div>
    </section>
  );
}
