"use client";

import { ChangeEvent, RefObject, useMemo, useState } from "react";
import { ChevronDown, Search, SlidersHorizontal } from "lucide-react";
import { DateRangeFilter } from "@/components/date-range-filter";
import { Input } from "@/components/ui/input";
import {
  DateRange,
  TransactionStatusFilter,
  TransactionTypeFilter,
} from "@/lib/types";

interface TransactionsFiltersProps {
  categories: string[];
  filterTerm: string;
  selectedCategory: string;
  statusFilter: TransactionStatusFilter;
  typeFilter: TransactionTypeFilter;
  dateRange: DateRange;
  cycleRange: DateRange;
  cycleStartDay: number;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onFilterTermChange: (value: string) => void;
  onCategoryChange: (value: string) => void;
  onStatusFilterChange: (value: TransactionStatusFilter) => void;
  onTypeFilterChange: (value: TransactionTypeFilter) => void;
  onUseCycle: () => void;
  onSaveCycle: (startDay: number) => Promise<unknown>;
  onDateRangeChange: (range: DateRange) => void;
  onImportFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
}

export function TransactionsFilters({
  categories,
  filterTerm,
  selectedCategory,
  statusFilter,
  typeFilter,
  dateRange,
  cycleRange,
  cycleStartDay,
  fileInputRef,
  onFilterTermChange,
  onCategoryChange,
  onStatusFilterChange,
  onTypeFilterChange,
  onUseCycle,
  onSaveCycle,
  onDateRangeChange,
  onImportFileChange,
}: TransactionsFiltersProps) {
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const activeFilterCount = useMemo(
    () =>
      Number(typeFilter !== "all") +
      Number(selectedCategory !== "Todas") +
      Number(statusFilter !== "all"),
    [selectedCategory, statusFilter, typeFilter],
  );

  return (
    <div
      aria-label="Filtros de movimentações"
      className="border-y border-[#e9edf3] bg-[#fafbfe] p-3 sm:p-4"
    >
      <div className="grid gap-2 xl:grid-cols-[minmax(220px,1fr)_130px_160px_140px_270px] xl:items-end">
        <div className="flex min-w-0 items-end gap-2">
          <label className="min-w-0 flex-1">
          <span className="mb-1 block text-xs font-semibold text-[#526176] sm:text-sm">
            Buscar
          </span>
          <span className="relative block">
            <Search className="absolute left-3 top-3 text-[#7c899b]" size={16} />
            <Input
              placeholder="Descrição, categoria, valor ou ID"
              className="h-10 w-full rounded-xl pl-10"
              value={filterTerm}
              onChange={(event) => onFilterTermChange(event.target.value)}
            />
          </span>
          </label>

          <button
            type="button"
            aria-expanded={showMobileFilters}
            aria-controls="transaction-advanced-filters"
            onClick={() => setShowMobileFilters((value) => !value)}
            className={`relative flex h-10 shrink-0 items-center gap-2 rounded-xl border px-3 text-sm font-bold transition xl:hidden ${
              showMobileFilters || activeFilterCount > 0
                ? "border-[#a9bdf1] bg-[#edf3ff] text-[#2456cb]"
                : "border-[#d9e0ea] bg-white text-[#526176]"
            }`}
          >
            <SlidersHorizontal size={16} />
            <span className="hidden sm:inline">Filtros</span>
            {activeFilterCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#2f66e8] px-1 text-[11px] text-white">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        <div
          id="transaction-advanced-filters"
          className={`grid-cols-2 gap-2 rounded-xl border border-[#e1e6ef] bg-white p-2.5 sm:grid-cols-2 xl:contents ${
            showMobileFilters ? "grid" : "max-xl:hidden"
          }`}
        >

        <label>
          <span className="mb-1 block text-xs font-semibold text-[#526176] sm:text-sm">
            Tipo
          </span>
          <span className="relative block">
            <select
              value={typeFilter}
              onChange={(event) =>
                onTypeFilterChange(
                  event.target.value as TransactionTypeFilter,
                )
              }
              className="h-10 w-full appearance-none rounded-xl border border-[#d9e0ea] bg-white px-3 pr-9 text-sm text-[#132743] outline-none [color-scheme:light] focus:border-[#3767e8] focus:ring-2 focus:ring-[#3767e8]/15"
            >
              <option value="all">Todas</option>
              <option value="income">Entradas</option>
              <option value="expense">Saídas</option>
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-3 text-[#7c899b]" size={16} />
          </span>
        </label>

        <label>
          <span className="mb-1 block text-xs font-semibold text-[#526176] sm:text-sm">
            Categoria
          </span>
          <span className="relative block">
            <select
              value={selectedCategory}
              onChange={(event) => onCategoryChange(event.target.value)}
              className="h-10 w-full appearance-none rounded-xl border border-[#d9e0ea] bg-white px-3 pr-9 text-sm text-[#132743] outline-none [color-scheme:light] focus:border-[#3767e8] focus:ring-2 focus:ring-[#3767e8]/15"
            >
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-3 text-[#7c899b]" size={16} />
          </span>
        </label>

        <label>
          <span className="mb-1 block text-xs font-semibold text-[#526176] sm:text-sm">
            Status
          </span>
          <span className="relative block">
            <select
              value={statusFilter}
              onChange={(event) =>
                onStatusFilterChange(event.target.value as TransactionStatusFilter)
              }
              className="h-10 w-full appearance-none rounded-xl border border-[#d9e0ea] bg-white px-3 pr-9 text-sm text-[#132743] outline-none [color-scheme:light] focus:border-[#3767e8] focus:ring-2 focus:ring-[#3767e8]/15"
            >
              <option value="all">Todos</option>
              <option value="pending">Pendente</option>
              <option value="paid">Pago</option>
              <option value="received">Recebido</option>
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-3 text-[#7c899b]" size={16} />
          </span>
        </label>

        <div className="col-span-2 sm:col-span-1">
          <span className="mb-1 block text-xs font-semibold text-[#526176] sm:text-sm">
            Período
          </span>
          <DateRangeFilter
            from={dateRange.from}
            to={dateRange.to}
            onChange={onDateRangeChange}
            cycleRange={cycleRange}
            onUseCycle={onUseCycle}
            cycleStartDay={cycleStartDay}
            onSaveCycle={onSaveCycle}
          />
        </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={onImportFileChange}
          className="hidden"
        />
      </div>
    </div>
  );
}
