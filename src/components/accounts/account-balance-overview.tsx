"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Landmark, Loader2 } from "lucide-react";
import { getAccountBalanceOverview } from "@/actions/account-actions";
import { BankBrandIcon } from "@/components/accounts/bank-brand-icon";
import { usePreferences } from "@/contexts/preferences-context";
import { useWorkspace } from "@/contexts/workspace-context";
import { FinancialAccount } from "@/lib/finance/account-types";
import { summarizeAccountBalances } from "@/lib/finance/account-balances";
import { formatCurrency } from "@/lib/utils";

export function AccountBalanceOverview() {
  const { activeWorkspace } = useWorkspace();
  const { hideValues } = usePreferences();
  const [accounts, setAccounts] = useState<FinancialAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadedWorkspaceId, setLoadedWorkspaceId] = useState<string | undefined>();

  useEffect(() => {
    let mounted = true;
    getAccountBalanceOverview()
      .then((result) => {
        if (mounted) {
          setAccounts(
            result.success
              ? result.accounts.filter((account) => !account.archivedAt)
              : [],
          );
        }
      })
      .finally(() => {
        if (mounted) {
          setLoadedWorkspaceId(activeWorkspace?.id);
          setLoading(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, [activeWorkspace?.id]);

  const sortedAccounts = useMemo(
    () => [...accounts].sort((left, right) => right.currentBalance - left.currentBalance),
    [accounts],
  );
  const total = summarizeAccountBalances(accounts).total;
  const displayValue = (value: number) =>
    hideValues ? "••••••" : formatCurrency(value);

  return (
    <section className="app-card overflow-hidden">
      <div className="app-card-header">
        <div>
          <h2 className="flex items-center gap-2">
            <Landmark size={17} className="text-[#2f66e8]" /> Saldos por conta
          </h2>
          <p>Distribuição do saldo disponível entre as contas ativas.</p>
        </div>
        <Link href="/dashboard/accounts" className="app-link">
          Gerenciar contas
        </Link>
      </div>
      {loading || loadedWorkspaceId !== activeWorkspace?.id ? (
        <div className="grid min-h-28 place-items-center">
          <Loader2 size={19} className="animate-spin text-[#3767e8]" />
        </div>
      ) : accounts.length ? (
        <div className="grid gap-5 p-5 lg:grid-cols-[.65fr_1.35fr] lg:items-center sm:p-6">
          <div className="rounded-2xl bg-[#f4f7fb] p-4">
            <p className="text-[11px] font-bold uppercase tracking-[.12em] text-[#748096]">
              Total nas contas
            </p>
            <p className="mt-2 text-2xl font-black tracking-tight text-[#102540]">
              {displayValue(total)}
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            {sortedAccounts.slice(0, 3).map((account) => (
              <div
                key={account.id}
                className="flex items-center gap-3 rounded-2xl border border-[#e2e7ef] bg-white px-3 py-3 shadow-[0_12px_30px_-28px_rgba(15,31,54,.5)]"
              >
                <BankBrandIcon institutionName={account.institutionName} type={account.type} />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#748096]">
                    {account.institutionName || account.name}
                  </p>
                  <p className="mt-1 truncate text-sm font-extrabold text-[#102540]">
                    {displayValue(account.currentBalance)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 px-5 py-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-[#858892]">
            Cadastre uma conta para separar o saldo por banco.
          </p>
          <Link
            href="/dashboard/accounts"
            className="text-sm font-bold text-[#3767e8] hover:text-[#2854cf]"
          >
            Cadastrar primeira conta
          </Link>
        </div>
      )}
    </section>
  );
}
