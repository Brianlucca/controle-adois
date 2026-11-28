import { CalendarIcon, CheckCircle2 } from "lucide-react";
import { isOverduePendingExpense } from "@/lib/finance/transaction-calculations";
import { Transaction } from "@/lib/types";

interface TransactionStatusBadgeProps {
  transaction: Pick<Transaction, "status" | "type" | "dueDate" | "paidAt">;
  todayKey: string;
  showPaidDate?: boolean;
}

const paidAtFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Bahia",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export function formatPaidAtDate(paidAt?: string) {
  const paidDate = paidAt ? new Date(paidAt) : null;
  return paidDate && !Number.isNaN(paidDate.getTime())
    ? paidAtFormatter.format(paidDate)
    : null;
}

export function TransactionStatusBadge({
  transaction,
  todayKey,
  showPaidDate = true,
}: TransactionStatusBadgeProps) {
  if (isOverduePendingExpense(transaction, todayKey)) {
    return (
      <span className="inline-flex items-center rounded-full bg-[#fff1ee] px-2.5 py-1.5 text-xs font-semibold text-[#bd4f43] ring-1 ring-inset ring-[#f1c6bf]">
        <CalendarIcon size={13} className="mr-1.5" /> Vencida
      </span>
    );
  }

  if (transaction.status === "pending") {
    return (
      <span className="inline-flex items-center rounded-full bg-[#fff7e8] px-2.5 py-1.5 text-xs font-semibold text-[#9a6710] ring-1 ring-inset ring-[#efd49b]">
        <CalendarIcon size={13} className="mr-1.5" /> Pendente
      </span>
    );
  }

  if (transaction.type === "expense") {
    return (
      <CompletedStatus
        label="Pago"
        paidAt={showPaidDate ? transaction.paidAt : undefined}
        badgeClass="bg-[#f1f4f8] text-[#526176] ring-[#dce2eb]"
      />
    );
  }

  return (
    <CompletedStatus
      label="Recebido"
      paidAt={showPaidDate ? transaction.paidAt : undefined}
      badgeClass="bg-[#edf9f5] text-[#168267] ring-[#bfe8d9]"
    />
  );
}

function CompletedStatus({
  label,
  paidAt,
  badgeClass,
}: {
  label: "Pago" | "Recebido";
  paidAt?: string;
  badgeClass: string;
}) {
  const paidDateLabel = formatPaidAtDate(paidAt);

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <span
        className={`inline-flex items-center rounded-full px-2.5 py-1.5 text-xs font-semibold ring-1 ring-inset ${badgeClass}`}
      >
        <CheckCircle2 size={13} className="mr-1.5" /> {label}
      </span>
      {paidDateLabel && (
        <span className="pl-0.5 text-xs font-medium text-[#7b8799]">
          em {paidDateLabel}
        </span>
      )}
    </span>
  );
}
