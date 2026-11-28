import type { ReactNode } from "react";
import {
  AlertTriangle,
  ListFilter,
  Loader2,
  ReceiptText,
  UsersRound,
} from "lucide-react";
import { BrandIcon } from "@/components/brand-icon";
import { TransactionStatusBadge } from "@/components/finance/transaction-status-badge";
import { Button } from "@/components/ui/button";
import { isOverduePendingExpense } from "@/lib/finance/transaction-calculations";
import { Transaction, TransactionSortMode } from "@/lib/types";
import { formatDate } from "@/lib/utils";

interface TransactionListProps {
  transactions: Transaction[];
  loading: boolean;
  totalCount: number;
  currentPage: number;
  totalPages: number;
  itemsPerPage: number;
  sortMode: TransactionSortMode;
  todayKey: string;
  toolbar: ReactNode;
  displayValue: (value: number) => string;
  onOpenDetails: (transaction: Transaction) => void;
  onSortToggle: () => void;
  onPageChange: (page: number) => void;
}

export function TransactionList({
  transactions,
  loading,
  totalCount,
  currentPage,
  totalPages,
  itemsPerPage,
  sortMode,
  todayKey,
  toolbar,
  displayValue,
  onOpenDetails,
  onSortToggle,
  onPageChange,
}: TransactionListProps) {
  const firstItem = totalCount === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const lastItem = Math.min(currentPage * itemsPerPage, totalCount);
  const sortLabel =
    sortMode === "priority"
      ? "Prioridade"
      : sortMode === "desc"
        ? "Mais recentes"
        : "Mais antigas";

  return (
    <section
      className="mt-6 overflow-hidden rounded-[22px] border border-[#e1e6ee] bg-white shadow-[0_24px_55px_-46px_rgba(15,31,54,.42)]"
      aria-labelledby="transactions-list-title"
    >
      <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-5">
        <div>
          <h2 id="transactions-list-title" className="text-lg font-extrabold tracking-[-.02em] text-[#132743]">
            Movimentações
          </h2>
          <p className="mt-0.5 text-sm text-[#7b8799]">
            {totalCount === 1 ? "1 lançamento" : `${totalCount} lançamentos`}
          </p>
        </div>
        <button
          type="button"
          onClick={onSortToggle}
          aria-label={`Ordenação atual: ${sortLabel}. Alterar ordenação`}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#d9e0ea] bg-white px-3 text-sm font-semibold text-[#526176] transition hover:border-[#b9c4d3] hover:bg-[#f8f9fc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3767e8]/25"
        >
          {sortMode === "priority" ? (
            <AlertTriangle size={16} className="text-[#b87516]" />
          ) : (
            <ListFilter size={16} className="text-[#3767e8]" />
          )}
          {sortLabel}
        </button>
      </div>

      {toolbar}

      {loading ? (
        <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 text-sm text-[#718096]">
          <Loader2 className="h-7 w-7 animate-spin text-[#3767e8]" />
          Organizando os lançamentos…
        </div>
      ) : transactions.length === 0 ? (
        <div className="flex min-h-[300px] flex-col items-center justify-center px-6 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#eef3ff] text-[#3767e8]">
            <ReceiptText size={22} />
          </span>
          <p className="mt-4 font-bold text-[#22344d]">Nenhuma movimentação encontrada</p>
          <p className="mt-1 max-w-sm text-sm leading-6 text-[#718096]">
            Ajuste os filtros ou registre uma nova movimentação para este período.
          </p>
        </div>
      ) : (
        <div>
          <div className="hidden grid-cols-[minmax(280px,1.2fr)_minmax(130px,.55fr)_140px_120px_150px] gap-4 border-b border-[#edf0f5] bg-[#fbfcfe] px-5 py-3 text-[13px] font-semibold text-[#7a8799] xl:grid">
            <span>Descrição</span>
            <span>Categoria</span>
            <span>Status</span>
            <span>Data</span>
            <span className="text-right">Valor</span>
          </div>

          <div className="divide-y divide-[#edf0f5]">
            {transactions.map((transaction) => {
              const isOverdue = isOverduePendingExpense(transaction, todayKey);
              return (
                <button
                  key={transaction.id}
                  type="button"
                  onClick={() => onOpenDetails(transaction)}
                  className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-4 text-left transition hover:bg-[#f8faff] focus-visible:relative focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#3767e8] xl:grid-cols-[minmax(280px,1.2fr)_minmax(130px,.55fr)_140px_120px_150px] xl:gap-4 xl:px-5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <BrandIcon
                      description={transaction.description}
                      category={transaction.category}
                      type={transaction.type}
                      className="h-11 w-11 shrink-0 rounded-[14px] bg-[#f4f6fa] ring-1 ring-[#e2e7ef]"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-bold text-[#172840] transition-colors group-hover:text-[#2854cf]">
                        {transaction.description}
                      </p>
                      <div className="mt-1 flex min-w-0 items-center gap-2 text-[13px] text-[#7b8799]">
                        <span className="truncate xl:hidden">{transaction.category}</span>
                        <span className="xl:hidden">·</span>
                        <span>{transaction.userName?.split(" ")[0] || "Você"}</span>
                        {transaction.scope === "shared" && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#eef3ff] px-2 py-0.5 text-xs font-semibold text-[#3767e8]">
                            <UsersRound size={11} /> Do casal
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="hidden min-w-0 xl:block">
                    <span className="inline-flex max-w-full truncate rounded-full bg-[#f2f4f8] px-2.5 py-1.5 text-[13px] font-medium text-[#526176]">
                      {transaction.category}
                    </span>
                  </div>
                  <div className="hidden xl:block">
                    <TransactionStatusBadge transaction={transaction} todayKey={todayKey} />
                  </div>
                  <div className={`hidden text-sm font-medium xl:block ${isOverdue ? "text-[#bf4e42]" : "text-[#68758a]"}`}>
                    {formatDate(transaction.dueDate)}
                  </div>

                  <div className="text-right">
                    <p
                      className={`text-[15px] font-extrabold tabular-nums ${
                        isOverdue
                          ? "text-[#bf4e42]"
                          : transaction.type === "income"
                            ? "text-[#168267]"
                            : "text-[#172840]"
                      }`}
                    >
                      {transaction.type === "expense" ? "− " : "+ "}
                      {displayValue(transaction.amount)}
                    </p>
                    <p className={`mt-1 text-xs xl:hidden ${isOverdue ? "text-[#bf4e42]" : "text-[#7b8799]"}`}>
                      {formatDate(transaction.dueDate)}
                    </p>
                    <div className="mt-1.5 flex justify-end xl:hidden">
                      <TransactionStatusBadge transaction={transaction} todayKey={todayKey} />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!loading && totalCount > itemsPerPage && (
        <div className="flex flex-col items-center justify-between gap-3 border-t border-[#edf0f5] bg-[#fbfcfe] p-3 sm:flex-row sm:px-5">
          <p className="text-sm font-medium text-[#68758a]">
            Mostrando {firstItem}–{lastItem} de {totalCount}
          </p>
          <div className="flex w-full gap-2 sm:w-auto">
            <Button
              variant="outline"
              size="sm"
              className="flex-1 sm:min-w-24"
              onClick={() => onPageChange(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
            >
              Anterior
            </Button>
            <span className="grid min-w-16 place-items-center rounded-xl bg-[#eef1f6] px-3 text-sm font-bold text-[#526176]">
              {currentPage}/{totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="flex-1 sm:min-w-24"
              onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
            >
              Próxima
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
