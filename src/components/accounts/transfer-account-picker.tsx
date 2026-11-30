"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Landmark } from "lucide-react";
import { BankBrandIcon } from "@/components/accounts/bank-brand-icon";
import type { FinancialAccount } from "@/lib/finance/account-types";
import { getFinancialAccountInstitutionLabel } from "@/lib/finance/account-labels";
import { formatCurrency } from "@/lib/utils";

interface TransferAccountPickerProps {
  label: string;
  accounts: FinancialAccount[];
  hideValues: boolean;
  value: string;
  excludedId: string;
  onChange: (value: string) => void;
}

interface MenuPosition {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

export function TransferAccountPicker({
  label,
  accounts,
  hideValues,
  value,
  excludedId,
  onChange,
}: TransferAccountPickerProps) {
  const labelId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<MenuPosition>();
  const selectedAccount = accounts.find((account) => account.id === value);
  const availableAccounts = accounts.filter(
    (account) => account.id !== excludedId,
  );

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const viewportPadding = 12;
    const gap = 6;
    const spaceBelow = window.innerHeight - rect.bottom - viewportPadding;
    const spaceAbove = rect.top - viewportPadding;
    const openAbove = spaceBelow < 260 && spaceAbove > spaceBelow;
    const availableHeight = (openAbove ? spaceAbove : spaceBelow) - gap;
    const width = Math.min(
      Math.max(rect.width, 300),
      window.innerWidth - viewportPadding * 2,
    );
    const left = Math.min(
      Math.max(viewportPadding, rect.left),
      window.innerWidth - width - viewportPadding,
    );

    setMenuPosition({
      left,
      width,
      maxHeight: Math.max(120, Math.min(360, availableHeight)),
      ...(openAbove
        ? { bottom: window.innerHeight - rect.top + gap }
        : { top: rect.bottom + gap }),
    });
  }, []);

  useLayoutEffect(() => {
    if (open) updateMenuPosition();
  }, [open, updateMenuPosition]);

  useEffect(() => {
    if (!open) return;

    const closeOnOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    };

    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("resize", updateMenuPosition);
    window.addEventListener("scroll", updateMenuPosition, true);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("resize", updateMenuPosition);
      window.removeEventListener("scroll", updateMenuPosition, true);
    };
  }, [open, updateMenuPosition]);

  const selectAccount = (accountId: string) => {
    onChange(accountId);
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div className="min-w-0 space-y-1.5">
      <span
        id={labelId}
        className="block text-xs font-bold uppercase tracking-[.1em] text-[#65738a]"
      >
        {label}
      </span>
      <button
        ref={triggerRef}
        type="button"
        aria-labelledby={labelId}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex min-h-14 w-full items-center gap-2.5 rounded-xl border border-[#dedce1] bg-white px-3 text-left outline-none transition hover:border-[#b8c6d8] focus-visible:border-[#4f9a8d] focus-visible:ring-2 focus-visible:ring-[#3767e8]/15"
      >
        {selectedAccount ? (
          <>
            <BankBrandIcon
              institutionName={selectedAccount.institutionName}
              type={selectedAccount.type}
              className="h-9 w-9 rounded-lg"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold text-[#132743]">
                {getFinancialAccountInstitutionLabel(selectedAccount)}
              </span>
              <span className="block truncate text-[11px] text-[#718096]">
                {selectedAccount.name}
              </span>
            </span>
            <span className="shrink-0 text-xs font-bold text-[#43526a]">
              {formatAccountBalance(selectedAccount, hideValues)}
            </span>
          </>
        ) : (
          <>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#f1f4f8] text-[#718096]">
              <Landmark size={16} />
            </span>
            <span className="min-w-0 flex-1 text-sm font-semibold text-[#43526a]">
              Selecione uma conta
            </span>
          </>
        )}
        <ChevronDown
          size={16}
          className={`shrink-0 text-[#718096] transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && menuPosition && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={menuRef}
              role="listbox"
              aria-labelledby={labelId}
              style={menuPosition}
              className="fixed z-[120] space-y-1 overflow-y-auto overscroll-contain rounded-xl border border-[#d9e0ea] bg-white p-1.5 shadow-[0_22px_60px_-20px_rgba(15,31,54,.48)]"
            >
              {availableAccounts.map((account) => (
                <button
                  key={account.id}
                  type="button"
                  role="option"
                  aria-selected={value === account.id}
                  onClick={() => selectAccount(account.id)}
                  className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2.5 text-left transition hover:bg-[#eef3ff] focus-visible:bg-[#eef3ff] focus-visible:outline-none"
                >
                  <BankBrandIcon
                    institutionName={account.institutionName}
                    type={account.type}
                    className="h-10 w-10"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-[#132743]">
                      {getFinancialAccountInstitutionLabel(account)}
                    </span>
                    <span className="block truncate text-[11px] text-[#718096]">
                      {account.name}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-xs font-bold text-[#43526a]">
                      {formatAccountBalance(account, hideValues)}
                    </span>
                    {value === account.id && (
                      <span className="mt-1 flex justify-end text-[#3767e8]">
                        <Check size={15} />
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

function formatAccountBalance(account: FinancialAccount, hideValues: boolean) {
  return hideValues ? "••••••" : formatCurrency(account.currentBalance);
}
