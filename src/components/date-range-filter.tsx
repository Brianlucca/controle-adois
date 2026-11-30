"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronDown, Loader2, Settings2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { getLocalDateKey } from "@/lib/finance/date";
import { getFinancialCycleRange } from "@/lib/finance/financial-cycle";

interface DateRangeFilterProps {
  from: string;
  to: string;
  onChange: (range: { from: string; to: string }) => void;
  cycleRange?: { from: string; to: string };
  onUseCycle?: () => void;
  cycleStartDay?: number;
  onSaveCycle?: (startDay: number) => Promise<unknown>;
}

type FilterMode = "today" | "cycle" | "month" | "year" | "all" | "custom";

const formatLabelDate = (date: string) => {
  const [year, month, day] = date.split("-");
  if (!year || !month || !day) return date;
  return `${day}/${month}/${year}`;
};

function detectFilterMode(
  from: string,
  to: string,
  cycleRange?: { from: string; to: string },
): FilterMode {
  const today = new Date();
  const todayKey = getLocalDateKey(today);
  if (from === todayKey && to === todayKey) return "today";
  if (cycleRange && from === cycleRange.from && to === cycleRange.to) {
    return "cycle";
  }
  if (
    from === getLocalDateKey(new Date(today.getFullYear(), today.getMonth(), 1)) &&
    to === getLocalDateKey(new Date(today.getFullYear(), today.getMonth() + 1, 0))
  ) {
    return "month";
  }
  if (from === `${today.getFullYear()}-01-01` && to === `${today.getFullYear()}-12-31`) {
    return "year";
  }
  if (from === "2000-01-01" && to === "2099-12-31") return "all";
  return "custom";
}

export function DateRangeFilter({
  from,
  to,
  onChange,
  cycleRange,
  onUseCycle,
  cycleStartDay = 1,
  onSaveCycle,
}: DateRangeFilterProps) {
  const [localFrom, setLocalFrom] = useState(from);
  const [localTo, setLocalTo] = useState(to);
  const [isOpen, setIsOpen] = useState(false);
  const [localCycleStart, setLocalCycleStart] = useState(cycleStartDay);
  const [savingCycle, setSavingCycle] = useState(false);
  const [activeMode, setActiveMode] = useState<FilterMode>(() =>
    detectFilterMode(from, to, cycleRange),
  );
  const [showCycleSettings, setShowCycleSettings] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const cyclePreview = useMemo(
    () => getFinancialCycleRange(new Date(), localCycleStart),
    [localCycleStart],
  );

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
      setShowCycleSettings(false);
      setIsOpen(false);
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
            setShowCycleSettings(false);
            setActiveMode(detectFilterMode(from, to, cycleRange));
          }
          setIsOpen((value) => !value);
        }}
        className="flex h-10 w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-[#d9e0ea] bg-white px-3 text-left text-sm text-[#526176] transition-colors hover:border-[#b8c4d6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3767e8]/20 sm:w-[270px]"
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
        <>
          <button
            type="button"
            aria-label="Fechar filtro de período"
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 z-[160] bg-[#0b1628]/15 backdrop-blur-[1px] sm:hidden"
          />
          <div className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-[180] max-h-[calc(100dvh-6.5rem)] overflow-y-auto rounded-2xl border border-[#dfe5ee] bg-white p-3 text-[#102540] shadow-[0_24px_60px_-28px_rgba(15,31,54,.42)] sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:top-[calc(100%+0.5rem)] sm:z-[120] sm:w-[360px] sm:max-h-[calc(100dvh-6rem)]">
          <div className="grid grid-cols-3 gap-1">
            {presets.map((preset) => (
              <button
                key={preset.mode}
                type="button"
                onClick={() => {
                  if (preset.mode === "custom") {
                    setActiveMode("custom");
                    setShowCycleSettings(false);
                    return;
                  }
                  applyPreset(preset.mode);
                }}
                className={`h-9 rounded-lg px-1.5 text-xs font-bold transition ${
                  activeMode === preset.mode
                    ? "bg-[#eaf0ff] text-[#2456cb]"
                    : "text-[#65738a] hover:bg-[#f4f7fb] hover:text-[#102540]"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {onSaveCycle && activeMode !== "custom" && !showCycleSettings && (
            <div className="mt-2 flex items-center justify-between gap-3 border-t border-[#edf0f5] pt-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#748096]">Ciclo atual</p>
                <p className="truncate text-xs font-bold text-[#102540]">
                  {formatLabelDate(cycleRange?.from || cyclePreview.from)} →{" "}
                  {formatLabelDate(cycleRange?.to || cyclePreview.to)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveMode("cycle");
                  setShowCycleSettings(true);
                }}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold text-[#2456cb] hover:bg-[#edf3ff]"
              >
                <Settings2 size={14} />
                Configurar
              </button>
            </div>
          )}

          {onSaveCycle && showCycleSettings && (
            <div className="mt-2 border-t border-[#edf0f5] pt-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-extrabold text-[#102540]">Ciclo financeiro</p>
                  <p className="text-xs text-[#65738a]">O fim é calculado automaticamente.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCycleSettings(false)}
                  className="text-xs font-bold text-[#65738a] hover:text-[#102540]"
                >
                  Voltar
                </button>
              </div>
              <div className="grid grid-cols-[118px_minmax(0,1fr)] gap-2">
                <label className="space-y-1.5">
                  <span className="sr-only">Dia de início</span>
                  <select
                    value={localCycleStart}
                    onChange={(event) =>
                      setLocalCycleStart(Number(event.target.value))
                    }
                    className="h-10 w-full rounded-xl border border-[#d9e0ea] bg-white px-2.5 text-sm font-bold text-[#102540] outline-none focus:border-[#8eabef] focus:ring-2 focus:ring-[#3767e8]/15"
                  >
                    {Array.from({ length: 28 }, (_, index) => index + 1).map(
                      (day) => (
                        <option key={day} value={day}>
                          Dia {day}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <div className="flex min-w-0 items-center rounded-xl bg-[#f5f7fa] px-3">
                  <p className="truncate text-xs font-extrabold text-[#102540]">
                    {formatLabelDate(cyclePreview.from)} →{" "}
                    {formatLabelDate(cyclePreview.to)}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                disabled={savingCycle}
                onClick={async () => {
                  setSavingCycle(true);
                  try {
                    await onSaveCycle(localCycleStart);
                    setIsOpen(false);
                  } finally {
                    setSavingCycle(false);
                  }
                }}
                className="mt-2 h-9 w-full bg-[#2f66e8] px-4 text-sm text-white hover:bg-[#2456cb]"
              >
                {savingCycle && <Loader2 size={16} className="mr-2 animate-spin" />}
                Salvar ciclo
              </Button>
            </div>
          )}

          {activeMode === "custom" && (
            <div className="mt-2 border-t border-[#edf0f5] pt-3">
              <div className="grid grid-cols-2 gap-2">
                <FilterField label="Data inicial">
                  <Input
                    type="date"
                    value={localFrom}
                    onChange={(event) => setLocalFrom(event.target.value)}
                    className="h-10 bg-white px-2 text-xs"
                  />
                </FilterField>
                <FilterField label="Data final">
                  <Input
                    type="date"
                    value={localTo}
                    onChange={(event) => setLocalTo(event.target.value)}
                    className="h-10 bg-white px-2 text-xs"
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
        </>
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
