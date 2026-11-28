"use client";

import { useMemo, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Loader2,
  Pencil,
  Repeat2,
  Search,
  StopCircle,
  X,
} from "lucide-react";
import { BrandIcon } from "@/components/brand-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Transaction } from "@/lib/types";
import { formatCurrency, formatDate } from "@/lib/utils";

type RecurrenceFilter = "active" | "completed" | "all";

interface RecurrenceItem {
  id: string;
  representative: Transaction;
  currentIndex: number;
  total: number;
  completed: number;
  remaining: number;
  progress: number;
  isComplete: boolean;
}

export function RecurrencesModal({
  transactions,
  onClose,
  onEdit,
  onDelete,
  loading = false,
}: {
  transactions: Transaction[];
  onClose: () => void;
  onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => Promise<void>;
  loading?: boolean;
}) {
  const [busyGroup, setBusyGroup] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<RecurrenceFilter>("active");

  const recurrences = useMemo<RecurrenceItem[]>(() => {
    const unique = new Map<string, Transaction>();
    for (const transaction of transactions) {
      if (transaction.deletedAt || transaction.recurrenceActive === false) continue;
      const groupId = transaction.recurrenceGroupId || transaction.id;
      const current = unique.get(groupId);
      if (!current || transaction.dueDate < current.dueDate) {
        unique.set(groupId, transaction);
      }
    }

    return [...unique.entries()]
      .map(([id, representative]) => {
        const currentIndex = Math.max(1, representative.recurrenceIndex || 1);
        const total = Math.max(
          currentIndex,
          representative.recurrenceTotal ||
            representative.recurrenceMonths ||
            currentIndex,
        );
        const isComplete = representative.status === "paid";
        const completed = isComplete ? total : Math.max(0, currentIndex - 1);
        const remaining = Math.max(0, total - completed);

        return {
          id,
          representative,
          currentIndex,
          total,
          completed,
          remaining,
          progress: total > 0 ? Math.round((completed / total) * 100) : 0,
          isComplete,
        };
      })
      .sort((a, b) =>
        a.representative.dueDate.localeCompare(b.representative.dueDate),
      );
  }, [transactions]);

  const activeCount = recurrences.filter((item) => !item.isComplete).length;
  const completedCount = recurrences.length - activeCount;
  const visibleRecurrences = recurrences.filter((item) => {
    const matchesFilter =
      filter === "all" ||
      (filter === "active" && !item.isComplete) ||
      (filter === "completed" && item.isComplete);
    const normalizedQuery = query.trim().toLocaleLowerCase("pt-BR");
    const matchesQuery =
      !normalizedQuery ||
      item.representative.description
        .toLocaleLowerCase("pt-BR")
        .includes(normalizedQuery) ||
      item.representative.category
        .toLocaleLowerCase("pt-BR")
        .includes(normalizedQuery);
    return matchesFilter && matchesQuery;
  });

  async function run(groupId: string, action: () => Promise<void>) {
    setBusyGroup(groupId);
    try {
      await action();
    } finally {
      setBusyGroup("");
    }
  }

  return (
    <div
      className="fixed inset-0 z-[85] flex items-end justify-center bg-[#0b1628]/35 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="recurrences-title"
        className="flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-[#dfe5ee] bg-white shadow-[0_30px_90px_-30px_rgba(11,22,40,.58)] sm:max-h-[88vh] sm:rounded-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="border-b border-[#e7ebf1] bg-white px-4 pb-4 pt-5 sm:px-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#eef3ff] text-[#3767e8]">
                <Repeat2 size={20} />
              </span>
              <div>
                <h2
                  id="recurrences-title"
                  className="text-xl font-bold tracking-[-.025em] text-[#132743]"
                >
                  Recorrências
                </h2>
                <p className="mt-0.5 text-sm text-[#5f6d80]">
                  Acompanhe e ajuste seus lançamentos mensais.
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Fechar recorrências"
              onClick={onClose}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#d9e0ea] text-[#5f6d80] transition hover:bg-[#f4f6fa] hover:text-[#132743]"
            >
              <X size={18} />
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <Summary
              icon={<CalendarClock size={18} />}
              label="Em andamento"
              value={activeCount}
              tone="blue"
            />
            <Summary
              icon={<CheckCircle2 size={18} />}
              label="Concluídas"
              value={completedCount}
              tone="green"
            />
          </div>
        </header>

        <div className="border-b border-[#e7ebf1] px-4 py-3 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <Search
                size={17}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8792a4]"
              />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar recorrência"
                aria-label="Buscar recorrência"
                className="h-10 pl-10"
              />
            </div>
            <div
              className="grid grid-cols-3 rounded-xl bg-[#f1f4f8] p-1"
              role="group"
              aria-label="Filtrar recorrências"
            >
              <FilterButton
                active={filter === "active"}
                onClick={() => setFilter("active")}
              >
                Ativas
              </FilterButton>
              <FilterButton
                active={filter === "completed"}
                onClick={() => setFilter("completed")}
              >
                Concluídas
              </FilterButton>
              <FilterButton
                active={filter === "all"}
                onClick={() => setFilter("all")}
              >
                Todas
              </FilterButton>
            </div>
          </div>
        </div>

        <div className="custom-scrollbar flex-1 overflow-y-auto px-4 sm:px-6">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm font-semibold text-[#5f6d80]">
              <Loader2 className="animate-spin text-[#3767e8]" size={20} />
              Carregando recorrências
            </div>
          ) : visibleRecurrences.length === 0 ? (
            <div className="py-16 text-center">
              <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-[#f1f4f8] text-[#8792a4]">
                <Repeat2 size={20} />
              </span>
              <p className="mt-3 font-bold text-[#132743]">
                {query ? "Nenhum resultado encontrado" : "Nenhuma recorrência aqui"}
              </p>
              <p className="mt-1 text-sm text-[#5f6d80]">
                {filter === "active"
                  ? "As próximas séries mensais aparecerão nesta lista."
                  : "Altere o filtro para consultar outras séries."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#e7ebf1]">
              {visibleRecurrences.map((item) => (
                <RecurrenceRow
                  key={item.id}
                  item={item}
                  busy={busyGroup === item.id}
                  onEdit={() => onEdit(item.representative)}
                  onStop={() =>
                    void run(item.id, () => onDelete(item.representative))
                  }
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function RecurrenceRow({
  item,
  busy,
  onEdit,
  onStop,
}: {
  item: RecurrenceItem;
  busy: boolean;
  onEdit: () => void;
  onStop: () => void;
}) {
  const { representative } = item;
  const dueDay = Number(representative.dueDate.slice(8, 10));

  return (
    <article className="py-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <BrandIcon
          description={representative.description}
          category={representative.category}
          type={representative.type}
          className="h-11 w-11 shrink-0 rounded-xl bg-[#f7f9fc] ring-1 ring-[#e2e7ef]"
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h3 className="truncate font-bold text-[#132743]">
                {representative.description}
              </h3>
              <p className="mt-1 text-sm text-[#5f6d80]">
                {representative.category} · Todo dia {dueDay}
              </p>
            </div>
            <p className="shrink-0 text-lg font-bold text-[#132743]">
              {formatCurrency(representative.amount)}
            </p>
          </div>

          <div className="mt-4">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="font-semibold text-[#5f6d80]">
                {item.isComplete
                  ? "Série concluída"
                  : `Próximo lançamento: ${formatDate(representative.dueDate)}`}
              </span>
              <span className="shrink-0 font-semibold text-[#132743]">
                {item.completed} de {item.total}
              </span>
            </div>
            <div
              className="mt-2 h-2 overflow-hidden rounded-full bg-[#e8edf4]"
              role="progressbar"
              aria-label={`Progresso de ${representative.description}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={item.progress}
            >
              <div
                className={`h-full rounded-full ${
                  item.isComplete ? "bg-[#21a77d]" : "bg-[#3767e8]"
                }`}
                style={{ width: `${item.progress}%` }}
              />
            </div>
            <p className="mt-2 text-sm text-[#718096]">
              {item.isComplete
                ? `${item.total} lançamentos concluídos`
                : `${item.remaining} ${
                    item.remaining === 1 ? "lançamento restante" : "lançamentos restantes"
                  }`}
            </p>
          </div>

          {!item.isComplete && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={onEdit}
                className="h-10 px-3"
              >
                <Pencil size={15} className="mr-2" />
                Editar próximos
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={onStop}
                className="h-10 px-3 text-[#bd4f43] hover:bg-[#fff1ef] hover:text-[#a93f34]"
              >
                {busy ? (
                  <Loader2 size={15} className="mr-2 animate-spin" />
                ) : (
                  <StopCircle size={16} className="mr-2" />
                )}
                Encerrar recorrência
              </Button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function Summary({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  tone: "blue" | "green";
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-[#f7f9fc] p-3">
      <span
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
          tone === "blue"
            ? "bg-[#eef3ff] text-[#3767e8]"
            : "bg-[#eaf8f3] text-[#187653]"
        }`}
      >
        {icon}
      </span>
      <div>
        <p className="text-sm text-[#5f6d80]">{label}</p>
        <p className="text-lg font-bold text-[#132743]">{value}</p>
      </div>
    </div>
  );
}

function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`h-8 rounded-lg px-3 text-sm font-semibold transition ${
        active
          ? "bg-white text-[#132743] shadow-sm"
          : "text-[#64748b] hover:text-[#132743]"
      }`}
    >
      {children}
    </button>
  );
}
