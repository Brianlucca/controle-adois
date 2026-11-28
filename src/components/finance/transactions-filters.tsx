import { ChangeEvent, RefObject } from "react";
import { ChevronDown, Search, SlidersHorizontal } from "lucide-react";
import { DateRangeFilter } from "@/components/date-range-filter";
import { Input } from "@/components/ui/input";
import { DateRange, TransactionStatusFilter } from "@/lib/types";

interface TransactionsFiltersProps {
  categories: string[];
  filterTerm: string;
  selectedCategory: string;
  statusFilter: TransactionStatusFilter;
  dateRange: DateRange;
  cycleRange: DateRange;
  cycleStartDay: number;
  cycleEndDay: number;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onFilterTermChange: (value: string) => void;
  onCategoryChange: (value: string) => void;
  onStatusFilterChange: (value: TransactionStatusFilter) => void;
  onUseCycle: () => void;
  onSaveCycle: (startDay: number, endDay: number) => Promise<unknown>;
  onDateRangeChange: (range: DateRange) => void;
  onImportFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
}

export function TransactionsFilters({
  categories,
  filterTerm,
  selectedCategory,
  statusFilter,
  dateRange,
  cycleRange,
  cycleStartDay,
  cycleEndDay,
  fileInputRef,
  onFilterTermChange,
  onCategoryChange,
  onStatusFilterChange,
  onUseCycle,
  onSaveCycle,
  onDateRangeChange,
  onImportFileChange,
}: TransactionsFiltersProps) {
  return (
    <div
      aria-label="Filtros de movimentações"
      className="border-y border-[#e9edf3] bg-[#fafbfe] p-4"
    >
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#526176] lg:hidden">
        <SlidersHorizontal size={15} /> Filtrar lançamentos
      </div>
      <div className="grid gap-3 lg:grid-cols-[minmax(260px,1fr)_190px_160px_auto] lg:items-end">
        <label className="min-w-0">
          <span className="mb-1.5 block text-sm font-medium text-[#526176]">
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

        <label>
          <span className="mb-1.5 block text-sm font-medium text-[#526176]">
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
          <span className="mb-1.5 block text-sm font-medium text-[#526176]">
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

        <div>
          <span className="mb-1.5 block text-sm font-medium text-[#526176]">
            Período
          </span>
          <DateRangeFilter
            from={dateRange.from}
            to={dateRange.to}
            onChange={onDateRangeChange}
            cycleRange={cycleRange}
            onUseCycle={onUseCycle}
            cycleStartDay={cycleStartDay}
            cycleEndDay={cycleEndDay}
            onSaveCycle={onSaveCycle}
          />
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
