import {
  ArrowDown,
  ArrowUp,
  CircleAlert,
  Eye,
  EyeOff,
  WalletCards,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";

interface TransactionsSummaryCardsProps {
  income: number;
  expense: number;
  pendingExpense: number;
  projectedBalance: number;
  balance: number;
  netInvestments: number;
  totalAssets: number;
  hideValues: boolean;
  onToggleHideValues: () => void;
}

export function TransactionsSummaryCards({
  income,
  expense,
  pendingExpense,
  projectedBalance,
  balance,
  netInvestments,
  totalAssets,
  hideValues,
  onToggleHideValues,
}: TransactionsSummaryCardsProps) {
  const displayValue = (value: number) =>
    hideValues ? "••••••" : formatCurrency(value);

  return (
    <section
      aria-label="Resumo financeiro do período"
      className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      <article className="relative overflow-hidden rounded-[20px] border border-[#dbe4fb] bg-[linear-gradient(145deg,#eef3ff_0%,#ffffff_68%)] p-5 shadow-[0_18px_45px_-38px_rgba(44,79,165,.45)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-[#506078]">
              <WalletCards size={17} className="text-[#3767e8]" />
              Saldo disponível
            </p>
            <p className="mt-3 text-[1.7rem] font-extrabold tracking-[-.04em] text-[#132743]">
              {displayValue(balance)}
            </p>
          </div>
          <button
            type="button"
            aria-label={hideValues ? "Mostrar valores" : "Ocultar valores"}
            onClick={onToggleHideValues}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#d9e2f2] bg-white text-[#66758c] transition hover:border-[#b9c8e4] hover:text-[#2854cf] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3767e8]/25"
          >
            {hideValues ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-[#dfe6f2] pt-4">
          <SmallValue label="Patrimônio" value={displayValue(totalAssets)} />
          <SmallValue label="Saldo previsto" value={displayValue(projectedBalance)} />
        </div>
        <p className="mt-3 text-xs text-[#8490a2]">
          {netInvestments > 0
            ? `${displayValue(netInvestments)} em investimentos`
            : "Saldos das contas do espaço"}
        </p>
      </article>

      <Metric
        icon={ArrowUp}
        label="Entradas"
        value={displayValue(income)}
        description="Recebidas no período"
        tone="positive"
      />
      <Metric
        icon={ArrowDown}
        label="Saídas"
        value={displayValue(expense)}
        description="Pagas no período"
        tone="negative"
      />
      <Metric
        icon={CircleAlert}
        label="A pagar"
        value={displayValue(pendingExpense)}
        description="Compromissos pendentes"
        tone="warning"
      />
    </section>
  );
}

function SmallValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium text-[#7b8799]">{label}</p>
      <p className="mt-1 truncate text-sm font-bold text-[#243750]">{value}</p>
    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  description,
  tone,
}: {
  icon: typeof ArrowUp;
  label: string;
  value: string;
  description: string;
  tone: "positive" | "negative" | "warning";
}) {
  const tones = {
    positive: {
      icon: "bg-[#eaf7f2] text-[#168267]",
      rule: "bg-[#22a77d]",
    },
    negative: {
      icon: "bg-[#fff1ee] text-[#c95549]",
      rule: "bg-[#e6796e]",
    },
    warning: {
      icon: "bg-[#fff6e7] text-[#b87516]",
      rule: "bg-[#e6ad48]",
    },
  };

  return (
    <article className="relative overflow-hidden rounded-[20px] border border-[#e2e7ef] bg-white p-5 shadow-[0_18px_45px_-40px_rgba(15,31,54,.4)]">
      <span className={`absolute inset-x-0 top-0 h-[3px] ${tones[tone].rule}`} />
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-[#506078]">{label}</p>
        <span className={`grid h-9 w-9 place-items-center rounded-xl ${tones[tone].icon}`}>
          <Icon size={17} />
        </span>
      </div>
      <p className="mt-5 truncate text-2xl font-extrabold tracking-[-.035em] text-[#132743]">
        {value}
      </p>
      <p className="mt-1.5 text-sm text-[#7b8799]">{description}</p>
    </article>
  );
}
