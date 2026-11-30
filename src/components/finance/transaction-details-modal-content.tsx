import {
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronDown,
  Copy,
  FileText,
  Heart,
  Pencil,
  PieChart,
  Repeat2,
  Tag,
  Trash2,
  UserRound,
  WalletCards,
} from "lucide-react";
import { BrandIcon } from "@/components/brand-icon";
import {
  formatPaidAtDate,
  TransactionStatusBadge,
} from "@/components/finance/transaction-status-badge";
import { Button } from "@/components/ui/button";
import { getLocalDateKey } from "@/lib/finance/date";
import type { FinancialAccountOption } from "@/lib/finance/account-types";
import { formatFinancialAccountLabel } from "@/lib/finance/account-labels";
import type { WorkspaceParticipant } from "@/contexts/workspace-context";
import { isOverduePendingExpense } from "@/lib/finance/transaction-calculations";
import { Transaction, TransactionStatus } from "@/lib/types";
import { createGoogleCalendarLink, formatDate } from "@/lib/utils";

interface TransactionDetailsModalContentProps {
  transaction: Transaction;
  copiedField: string | null;
  canRedeemInvestment: boolean;
  account?: FinancialAccountOption;
  participants: WorkspaceParticipant[];
  displayValue: (value: number) => string;
  onCopy: (text: string, field: string) => void;
  onStartEdit: () => void;
  onDelete: (id: string) => void;
  onDeleteRecurrence: (id: string) => void;
  onStatusChange: (id: string, status: TransactionStatus) => void;
  onRedeemInvestment: (transaction: Transaction) => void;
}

export function TransactionDetailsModalContent({
  transaction,
  copiedField,
  canRedeemInvestment,
  account,
  participants,
  displayValue,
  onCopy,
  onStartEdit,
  onDelete,
  onDeleteRecurrence,
  onStatusChange,
  onRedeemInvestment,
}: TransactionDetailsModalContentProps) {
  const todayKey = getLocalDateKey(new Date());
  const isOverdue = isOverduePendingExpense(transaction, todayKey);
  const paidDateLabel = formatPaidAtDate(transaction.paidAt);
  const statusLabel =
    transaction.status === "pending"
      ? isOverdue
        ? "Vencida"
        : transaction.type === "income"
          ? "A receber"
          : "A pagar"
      : transaction.type === "income"
        ? "Recebida"
        : "Paga";
  const participantName = (userId?: string | null) => {
    const participant = participants.find((item) => item.userId === userId);
    if (!participant) return "Participante anterior";
    return (
      participant.displayName.split(" ")[0] ||
      (participant.isCurrentUser ? "Você" : "Seu par")
    );
  };
  const allocationLabel =
    transaction.scope === "shared"
      ? "Nosso"
      : participantName(transaction.beneficiaryUserIds?.[0]);
  const payerLabel =
    transaction.fundingSource === "joint" || account?.ownership === "joint"
      ? "Nosso saldo"
      : participantName(transaction.paidByUserId || account?.ownerUserId);

  return (
    <div className="space-y-5 pb-2 text-[#132743]">
      <section className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <BrandIcon
            description={transaction.description}
            category={transaction.category}
            type={transaction.type}
            className="h-12 w-12 shrink-0 rounded-xl bg-[#f7f9fc] ring-1 ring-[#e2e7ef]"
          />
          <div className="min-w-0">
            <p className="truncate text-lg font-bold">{transaction.description}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span className="text-sm text-[#718096]">{transaction.category}</span>
              <TransactionStatusBadge
                transaction={transaction}
                todayKey={todayKey}
                showPaidDate={false}
              />
            </div>
          </div>
        </div>
        <p
          className={`shrink-0 font-mono text-3xl font-bold tracking-tight ${
            transaction.type === "income" ? "text-[#187653]" : "text-[#132743]"
          }`}
        >
          {transaction.type === "expense" ? "- " : "+ "}
          {displayValue(transaction.amount)}
        </p>
      </section>

      <dl className="divide-y divide-[#e7ebf1] border-y border-[#e7ebf1]">
        <DetailRow
          icon={<CalendarDays size={18} />}
          label="Data"
          value={formatDate(transaction.dueDate)}
        />
        <DetailRow
          icon={<WalletCards size={18} />}
          label="Conta"
          value={
            account
              ? formatFinancialAccountLabel(account, participants)
              : "Sem conta vinculada"
          }
        />
        <DetailRow
          icon={<Tag size={18} />}
          label="Status"
          value={
            transaction.status === "paid" && paidDateLabel
              ? `${statusLabel} em ${paidDateLabel}`
              : statusLabel
          }
          valueClassName={isOverdue ? "text-[#bd4f43]" : undefined}
        />
        <DetailRow
          icon={<UserRound size={18} />}
          label="Registrado por"
          value={transaction.userName?.split(" ")[0] || "Você"}
        />
      </dl>

      {transaction.type === "expense" && transaction.scope && (
        <section className="rounded-2xl border border-[#e2e7ef] bg-[#ffffff] p-4">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#fff0ed] text-[#d45f51]">
              <Heart size={17} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-[.1em] text-[#718096]">
                De quem é e quem pagou
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-[#132743]">
                {allocationLabel} · pago por {payerLabel}
              </p>
            </div>
          </div>
          {transaction.scope === "shared" && transaction.shares?.length ? (
            <div className="mt-3 flex flex-wrap gap-2 border-t border-[#e7ebf1] pt-3">
              {transaction.shares.map((share) => (
                <span
                  key={share.userId}
                  className="rounded-full bg-[#f1f4f8] px-3 py-1.5 text-xs font-bold text-[#5e6c80]"
                >
                  {participantName(share.userId)} · {displayValue(share.amountCents / 100)}
                </span>
              ))}
            </div>
          ) : null}
          {transaction.fundingSource === "joint" && (
            <p className="mt-3 text-xs leading-5 text-[#65738a]">
              Como saiu de uma conta conjunta, esta despesa não cria acerto entre vocês.
            </p>
          )}
        </section>
      )}

      {transaction.observation && (
        <section className="border-t border-[#e7ebf1] pt-4">
          <h4 className="flex items-center gap-2 text-sm font-bold">
            <FileText size={17} className="text-[#718096]" />
            Observação
          </h4>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#5e6c80]">
            {transaction.observation}
          </p>
        </section>
      )}

      {transaction.isRecurrent && (
        <section className="flex flex-col gap-3 rounded-xl bg-[#f7f9fc] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#eef3ff] text-[#3767e8]">
              <Repeat2 size={17} />
            </span>
            <div>
              <p className="text-sm font-bold">Lançamento recorrente</p>
              <p className="text-sm text-[#718096]">
                {transaction.recurrenceIndex && transaction.recurrenceTotal
                  ? `${transaction.recurrenceIndex} de ${transaction.recurrenceTotal}`
                  : "Série mensal ativa"}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="text-left text-sm font-semibold text-[#bd4f43] hover:underline"
            onClick={() => onDeleteRecurrence(transaction.id)}
          >
            Excluir série
          </button>
        </section>
      )}

      {transaction.barCode && (
        <section className="space-y-2 border-t border-[#e7ebf1] pt-4">
          <h4 className="text-sm font-bold">Dados para pagamento</h4>
          <CopyableCode
            label="Boleto"
            value={transaction.barCode}
            field="barCode"
            copiedField={copiedField}
            onCopy={onCopy}
          />
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        {transaction.type === "expense" && transaction.status === "pending" && (
          <Button
            type="button"
            variant="outline"
            className="h-10 rounded-xl border-[#d9e0ea] bg-white text-[#5e6c80]"
            onClick={() => {
              const link = createGoogleCalendarLink(
                transaction.description,
                transaction.dueDate,
                transaction.amount,
                transaction.observation,
              );
              window.open(link, "_blank");
            }}
          >
            <CalendarPlus size={16} className="mr-2" /> Adicionar à agenda
          </Button>
        )}
        {canRedeemInvestment && (
          <Button
            type="button"
            variant="outline"
            className="h-10 rounded-xl border-[#d9e0ea] bg-white text-[#5e6c80]"
            onClick={() => onRedeemInvestment(transaction)}
          >
            <PieChart size={16} className="mr-2" /> Resgatar valor
          </Button>
        )}
      </div>

      <details className="group border-t border-[#e7ebf1] pt-3">
        <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg py-2 text-sm font-semibold text-[#718096]">
          Informações técnicas
          <ChevronDown size={17} className="transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-2">
          <CopyableCode
            label="ID"
            value={transaction.id}
            field="transactionId"
            copiedField={copiedField}
            onCopy={onCopy}
          />
        </div>
      </details>

      <div className="sticky bottom-0 -mx-4 grid grid-cols-[1fr_1.35fr_auto] gap-2 border-t border-[#e7ebf1] bg-white px-4 pb-1 pt-4 sm:static sm:mx-0 sm:px-0">
        <Button
          type="button"
          variant="outline"
          className="h-12 rounded-xl border-[#d9e0ea] bg-white font-bold text-[#132743]"
          onClick={onStartEdit}
        >
          <Pencil size={16} className="mr-2" /> Editar
        </Button>
        <Button
          type="button"
          className="h-12 rounded-xl bg-[#3767e8] font-bold text-white hover:bg-[#2854cf]"
          onClick={() =>
            onStatusChange(
              transaction.id,
              transaction.status === "paid" ? "pending" : "paid",
            )
          }
        >
          {transaction.status === "paid"
            ? "Marcar pendente"
            : transaction.type === "income"
              ? "Marcar recebida"
              : "Marcar paga"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          aria-label="Excluir movimentação"
          className="h-12 w-12 rounded-xl text-[#bd4f43] hover:bg-[#fff1ef] hover:text-[#a93f34]"
          onClick={() => onDelete(transaction.id)}
        >
          <Trash2 size={18} />
        </Button>
      </div>
    </div>
  );
}

function DetailRow({
  icon,
  label,
  value,
  valueClassName,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <div className="grid grid-cols-[24px_110px_minmax(0,1fr)] items-center gap-2 py-3 text-sm">
      <span className="text-[#9aa6b6]">{icon}</span>
      <dt className="font-medium text-[#718096]">{label}</dt>
      <dd className={`truncate text-right font-semibold text-[#132743] ${valueClassName || ""}`}>
        {value}
      </dd>
    </div>
  );
}

function CopyableCode({
  label,
  value,
  field,
  copiedField,
  onCopy,
}: {
  label: string;
  value: string;
  field: string;
  copiedField: string | null;
  onCopy: (text: string, field: string) => void;
}) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-[#f7f9fc] p-3">
      <span className="rounded-md bg-white px-2 py-1 text-sm font-bold text-[#5e6c80]">
        {label}
      </span>
      <p className="truncate font-mono text-sm text-[#5e6c80]">{value}</p>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="h-9 px-2 text-[#3767e8]"
        onClick={() => onCopy(value, field)}
      >
        {copiedField === field ? (
          <span className="flex items-center gap-1 text-sm font-bold text-[#187653]">
            <Check size={14} /> Copiado
          </span>
        ) : (
          <Copy size={15} />
        )}
      </Button>
    </div>
  );
}
