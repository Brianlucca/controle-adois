"use client";

import { useEffect, useRef, useState } from "react";
import { Calendar, ChevronDown, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { getLocalDateKey } from "@/lib/finance/date";

interface DateRangeFilterProps {
  from: string;
  to: string;
  onChange: (range: { from: string; to: string }) => void;
  cycleRange?: { from: string; to: string };
  onUseCycle?: () => void;
  cycleStartDay?: number;
  cycleEndDay?: number;
  onSaveCycle?: (startDay: number, endDay: number) => Promise<unknown>;
}

type FilterMode = "today" | "cycle" | "month" | "year" | "all" | "custom";

const formatLabelDate = (date: string) => {
  const [year, month, day] = date.split("-");
  if (!year || !month || !day) return date;
  return `${day}/${month}/${year}`;
};

export function DateRangeFilter({
  from,
  to,
  onChange,
  cycleRange,
  onUseCycle,
  cycleStartDay = 1,
  cycleEndDay = 31,
  onSaveCycle,
}: DateRangeFilterProps) {
  const [localFrom, setLocalFrom] = useState(from);
  const [localTo, setLocalTo] = useState(to);
  const [isOpen, setIsOpen] = useState(false);
  const [localCycleStart, setLocalCycleStart] = useState(cycleStartDay);
  const [localCycleEnd, setLocalCycleEnd] = useState(cycleEndDay);
  const [savingCycle, setSavingCycle] = useState(false);
  const [activeMode, setActiveMode] = useState<FilterMode>("cycle");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleApply = () => {
    if (!localFrom || !localTo || localFrom > localTo) return;
    onChange({ from: localFrom, to: localTo });
    setIsOpen(false);
  };

  const applyPreset = (preset: Exclude<FilterMode, "custom">) => {
    const today = new Date();
    const todayKey = getLocalDateKey(today);
    let nextRange = { from: todayKey, to: todayKey };

    if (preset === "cycle" && cycleRange) {
      setLocalFrom(cycleRange.from);
      setLocalTo(cycleRange.to);
      setActiveMode("cycle");
      onUseCycle?.();
      return;
    }
    if (preset === "month") {
      nextRange = {
        from: getLocalDateKey(new Date(today.getFullYear(), today.getMonth(), 1)),
        to: getLocalDateKey(new Date(today.getFullYear(), today.getMonth() + 1, 0)),
      };
    }
    if (preset === "year") {
      nextRange = {
        from: `${today.getFullYear()}-01-01`,
        to: `${today.getFullYear()}-12-31`,
      };
    }
    if (preset === "all") nextRange = { from: "2000-01-01", to: "2099-12-31" };

    setActiveMode(preset);
    setLocalFrom(nextRange.from);
    setLocalTo(nextRange.to);
    onChange(nextRange);
    setIsOpen(false);
  };

  const presets: Array<{ mode: FilterMode; label: string }> = [
    { mode: "today", label: "Hoje" },
    ...(cycleRange ? [{ mode: "cycle" as const, label: "Meu ciclo" }] : []),
    { mode: "month", label: "Mês" },
    { mode: "year", label: "Ano" },
    { mode: "all", label: "Tudo" },
    { mode: "custom", label: "Personalizado" },
  ];

  return (
    <div ref={containerRef} className="relative w-full sm:w-auto">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => {
          if (!isOpen) {
            setLocalFrom(from);
            setLocalTo(to);
            setLocalCycleStart(cycleStartDay);
            setLocalCycleEnd(cycleEndDay);
          }
          setIsOpen((value) => !value);
        }}
        className="flex h-10 w-full min-w-[232px] items-center justify-between gap-3 rounded-xl border border-[#d9e0ea] bg-white px-3 text-left text-sm text-[#526176] transition-colors hover:border-[#b8c4d6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3767e8]/20 sm:w-[280px]"
      >
        <span className="flex min-w-0 items-center gap-2">
          <Calendar size={17} className="shrink-0 text-[#65738a]" />
          <span className="truncate font-semibold">
            {from === to ? formatLabelDate(from) : `${formatLabelDate(from)} – ${formatLabelDate(to)}`}
          </span>
        </span>
        <ChevronDown
          size={16}
          className={`shrink-0 text-[#7b8799] transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-[calc(100%+0.5rem)] z-[120] w-[calc(100vw-2rem)] max-w-[440px] overflow-hidden rounded-2xl border border-[#dfe5ee] bg-white p-3 text-[#102540] shadow-[0_24px_60px_-28px_rgba(15,31,54,.42)] sm:p-4">
          <div className="grid grid-cols-3 gap-1.5">
            {presets.map((preset) => (
              <button
                key={preset.mode}
                type="button"
                onClick={() => {
                  if (preset.mode === "custom") {
                    setActiveMode("custom");
                    return;
                  }
                  applyPreset(preset.mode);
                }}
                className={`h-10 rounded-xl px-2 text-sm font-bold transition ${
                  activeMode === preset.mode
                    ? "bg-[#eaf0ff] text-[#2456cb]"
                    : "text-[#65738a] hover:bg-[#f4f7fb] hover:text-[#102540]"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {onSaveCycle && activeMode === "cycle" && (
            <div className="mt-3 rounded-xl border border-[#d7e2ff] bg-[#f5f8ff] p-3">
              <div className="mb-3">
                <p className="text-sm font-extrabold text-[#2456cb]">Configurar ciclo financeiro</p>
                <p className="mt-1 text-sm leading-5 text-[#65738a]">
                  Defina o primeiro e o último dia usados nos painéis e relatórios.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <FilterField label="Começa no dia">
                  <Input
                    type="number"
                    min={1}
                    max={28}
                    value={localCycleStart}
                    onChange={(event) => setLocalCycleStart(Number(event.target.value))}
                    className="h-11 bg-white"
                  />
                </FilterField>
                <FilterField label="Termina no dia">
                  <Input
                    type="number"
                    min={1}
                    max={31}
                    value={localCycleEnd}
                    onChange={(event) => setLocalCycleEnd(Number(event.target.value))}
                    className="h-11 bg-white"
                  />
                </FilterField>
              </div>
              <Button
                type="button"
                disabled={savingCycle}
                onClick={async () => {
                  setSavingCycle(true);
                  try {
                    await onSaveCycle(localCycleStart, localCycleEnd);
                    setIsOpen(false);
                  } finally {
                    setSavingCycle(false);
                  }
                }}
                className="mt-3 h-10 w-full bg-[#2f66e8] px-5 text-white hover:bg-[#2456cb]"
              >
                {savingCycle && <Loader2 size={16} className="mr-2 animate-spin" />}
                Salvar ciclo
              </Button>
            </div>
          )}

          {activeMode === "custom" && (
            <div className="mt-3 rounded-xl border border-[#e2e7ef] bg-[#f8fafd] p-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <FilterField label="Data inicial">
                  <Input
                    type="date"
                    value={localFrom}
                    onChange={(event) => setLocalFrom(event.target.value)}
                    className="h-11 bg-white"
                  />
                </FilterField>
                <FilterField label="Data final">
                  <Input
                    type="date"
                    value={localTo}
                    onChange={(event) => setLocalTo(event.target.value)}
                    className="h-11 bg-white"
                  />
                </FilterField>
              </div>
              <div className="mt-3 flex justify-end gap-2 border-t border-[#e2e7ef] pt-3">
                <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>
                  Cancelar
                </Button>
                <Button
                  type="button"
                  onClick={handleApply}
                  disabled={!localFrom || !localTo || localFrom > localTo}
                  className="bg-[#2f66e8] text-white hover:bg-[#2456cb]"
                >
                  Aplicar período
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="space-y-1.5">
      <span className="block text-xs font-bold text-[#65738a]">{label}</span>
      {children}
    </label>
  );
}
