"use client";

import { createContext, createElement, ReactNode, useState, useEffect, useCallback, useContext, useMemo, useRef } from "react";
import { signOut } from "firebase/auth";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase-client";
import { getTransactions, getTransactionsThrough, getPendingTransactionsThrough, addTransaction, deleteTransaction, updateTransactionStatus, editTransaction, importTransactions, deleteRecurrence } from "@/actions/finance-actions";
import { getAccountBalanceOverview } from "@/actions/account-actions";
import { logout } from "@/actions/auth-actions";
import { Transaction } from "@/lib/types";
import { FinancialAccount } from "@/lib/finance/account-types";
import { getFinancialCycleRange } from "@/lib/finance/financial-cycle";
import {
  ACCOUNT_BALANCES_CHANGED_EVENT,
  ACCOUNT_BALANCES_REPAIRED_EVENT,
} from "@/lib/finance/events";
import { getFinancialCyclePreferences, updateFinancialCyclePreferences } from "@/actions/user-actions";
import { mergeTransactionRange, readFinanceCache, writeFinanceCache } from "@/lib/finance/finance-cache";
import { useWorkspace } from "@/contexts/workspace-context";
import { useAuth } from "@/contexts/auth-context";
import { useAppFeedback } from "@/components/ui/app-feedback-provider";

function useFinanceController() {
  const { notify } = useAppFeedback();
  const [snapshotTransactions, setSnapshotTransactions] = useState<Transaction[]>([]);
  const [accountBalances, setAccountBalances] = useState<FinancialAccount[]>([]);
  const [accountBalancesLoading, setAccountBalancesLoading] = useState(true);
  const [accountBalancesWorkspaceId, setAccountBalancesWorkspaceId] =
    useState<string>();
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const { activeWorkspace, loadingWorkspaces } = useWorkspace();
  const router = useRouter();
  
  const today = new Date();
  const initialCycle = getFinancialCycleRange(today, 1);
  const [cycleStartDay, setCycleStartDay] = useState(1);
  const [rangeMode, setRangeMode] = useState<"cycle" | "custom">("cycle");

  const [dateRange, setInternalDateRange] = useState(initialCycle);
  const requestSequence = useRef(0);
  const accountRequestSequence = useRef(0);
  const loadedRanges = useRef(new Set<string>());
  const cacheReady = useRef(false);
  const cacheScope = user?.uid && activeWorkspace?.id ? `${user.uid}:${activeWorkspace.id}` : "";
  const transactions = useMemo(
    () => snapshotTransactions.filter((item) => item.dueDate >= dateRange.from && item.dueDate <= dateRange.to),
    [snapshotTransactions, dateRange.from, dateRange.to]
  );

  const refreshAccountBalances = useCallback(async () => {
    const workspaceId = activeWorkspace?.id;
    const sequence = ++accountRequestSequence.current;
    if (!workspaceId) {
      setAccountBalances([]);
      setAccountBalancesWorkspaceId(undefined);
      setAccountBalancesLoading(false);
      return;
    }
    setAccountBalancesLoading(true);
    try {
      const result = await getAccountBalanceOverview();
      if (sequence !== accountRequestSequence.current) return;
      setAccountBalances(result.success ? result.accounts : []);
      setAccountBalancesWorkspaceId(workspaceId);
    } finally {
      if (sequence === accountRequestSequence.current) {
        setAccountBalancesLoading(false);
      }
    }
  }, [activeWorkspace?.id]);

  const handleAuthError = async (response: any) => {
    if (response?.error === "unauthenticated") {
      await signOut(auth);
      await logout();
      router.replace("/");
      return true;
    }
    return false;
  };

  useEffect(() => {
    if (!user) {
      setSnapshotTransactions([]);
      setLoading(false);
      return;
    }
    if (!cacheScope) return;

    let active = true;
    setLoading(true);
    void readFinanceCache(cacheScope).then((cached) => {
      if (!active || !cached) return;
      setSnapshotTransactions(cached.transactions);
      setLoading(false);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [user, cacheScope]);

  useEffect(() => {
    if (user && cacheScope && !loadingWorkspaces) {
      void hydrateAndSync(user.uid, cacheScope);
    }
  }, [user, cacheScope, loadingWorkspaces]);

  useEffect(() => {
    if (user && !loadingWorkspaces && !activeWorkspace) {
      setSnapshotTransactions([]);
      setLoading(false);
    }
  }, [user, loadingWorkspaces, activeWorkspace]);

  useEffect(() => {
    void refreshAccountBalances();
  }, [refreshAccountBalances]);

  useEffect(() => {
    const refreshBalances = () => {
      void refreshAccountBalances();
    };
    window.addEventListener(ACCOUNT_BALANCES_REPAIRED_EVENT, refreshBalances);
    window.addEventListener(ACCOUNT_BALANCES_CHANGED_EVENT, refreshBalances);
    return () =>
      {
        window.removeEventListener(
          ACCOUNT_BALANCES_REPAIRED_EVENT,
          refreshBalances,
        );
        window.removeEventListener(
          ACCOUNT_BALANCES_CHANGED_EVENT,
          refreshBalances,
        );
      };
  }, [refreshAccountBalances]);

  useEffect(() => {
    if (!cacheScope || !cacheReady.current) return;
    const timeout = window.setTimeout(() => {
      void writeFinanceCache(cacheScope, snapshotTransactions).catch(() => undefined);
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [cacheScope, snapshotTransactions]);

  useEffect(() => {
    if (!user) return;
    getFinancialCyclePreferences().then((preferences) => {
      if (preferences) {
        setCycleStartDay(preferences.startDay);
        setRangeMode("cycle");
        setInternalDateRange(
          getFinancialCycleRange(new Date(), preferences.startDay)
        );
      }
    }).catch(() => undefined);
  }, [user]);

  async function hydrateAndSync(uid: string, scope: string) {
    const sequence = ++requestSequence.current;
    cacheReady.current = false;
    loadedRanges.current.clear();
    try {
    const cached = await readFinanceCache(scope).catch(() => null);
    if (sequence !== requestSequence.current) return;
    if (cached) {
      setSnapshotTransactions(cached.transactions);
      setLoading(false);
    } else {
      setLoading(true);
    }

    const cycle = getFinancialCycleRange(new Date(), cycleStartDay);
    const syncEnd = new Date();
    syncEnd.setFullYear(syncEnd.getFullYear() + 1);
    const syncRange = { from: cycle.from, to: syncEnd.toISOString().slice(0, 10) };
    const [serverResult, pendingResult] = await Promise.all([
      retryOnce(() => getTransactions(uid, syncRange.from, syncRange.to)),
      retryOnce(() => getPendingTransactionsThrough(syncRange.to)),
    ]);
    if (sequence !== requestSequence.current) return;
    const serverData = mergeTransactionsById(
      serverResult.transactions,
      pendingResult.transactions,
    );
    const merged = cached
      ? mergeTransactionRange(cached.transactions, serverData, syncRange)
      : serverData;
    setSnapshotTransactions(merged);
    loadedRanges.current.add(`${syncRange.from}:${syncRange.to}`);
    cacheReady.current = true;
    notifyAccountBalancesRepaired(serverResult.repairedAccountBalances);
    await writeFinanceCache(scope, merged).catch(() => undefined);
    } catch {
      cacheReady.current = true;
    } finally {
      if (sequence === requestSequence.current) setLoading(false);
    }
  }

  const ensureRangeLoaded = useCallback(async (range: { from: string; to: string }, force = false) => {
    if (!user || !cacheScope || !range.from || !range.to) return;
    const key = `${range.from}:${range.to}`;
    if (!force && loadedRanges.current.has(key)) return;
    try {
      const serverResult = await retryOnce(() =>
        getTransactions(user.uid, range.from, range.to),
      );
      const serverData = serverResult.transactions;
      setSnapshotTransactions((items) => mergeTransactionRange(items, serverData, range));
      loadedRanges.current.add(key);
      notifyAccountBalancesRepaired(serverResult.repairedAccountBalances);
    } catch { /* preserve cached data when a deployment changes */ }
  }, [user, cacheScope]);

  useEffect(() => {
    if (!user || rangeMode !== "cycle") return;
    const cycle = getFinancialCycleRange(new Date(), cycleStartDay);
    void ensureRangeLoaded(cycle);
  }, [cycleStartDay, ensureRangeLoaded, rangeMode, user]);

  const loadAllTransactions = useCallback(async () => {
    if (!user || !cacheScope) return;
    try {
      const serverResult = await retryOnce(() =>
        getTransactionsThrough("2100-12-31"),
      );
      const serverData = serverResult.transactions;
      setSnapshotTransactions(serverData);
      loadedRanges.current.add("all");
      notifyAccountBalancesRepaired(serverResult.repairedAccountBalances);
      await writeFinanceCache(cacheScope, serverData).catch(() => undefined);
    } catch { /* preserve cached data when a deployment changes */ }
  }, [user, cacheScope]);

  const setDateRange = useCallback((range: { from: string; to: string }) => {
    setRangeMode("custom");
    setInternalDateRange(range);
    void ensureRangeLoaded(range);
  }, [ensureRangeLoaded]);

  const resetToFinancialCycle = useCallback(() => {
    setRangeMode("cycle");
    setInternalDateRange(getFinancialCycleRange(new Date(), cycleStartDay));
  }, [cycleStartDay]);

  const saveFinancialCycle = useCallback(async (startDay: number) => {
    const result = await updateFinancialCyclePreferences(startDay);
    if (!result.success || !result.startDay) return result;
    setCycleStartDay(result.startDay);
    setRangeMode("cycle");
    setInternalDateRange(getFinancialCycleRange(new Date(), result.startDay));
    return result;
  }, []);

  const refresh = () => {
    if (user) void ensureRangeLoaded(dateRange, true);
    void refreshAccountBalances();
  };

  return {
    transactions,
    snapshotTransactions,
    accountBalances:
      accountBalancesWorkspaceId === activeWorkspace?.id ? accountBalances : [],
    accountBalancesLoading:
      accountBalancesLoading ||
      accountBalancesWorkspaceId !== activeWorkspace?.id,
    loading,
    user,
    dateRange,
    setDateRange,
    cycleStartDay,
    cycleRange: getFinancialCycleRange(new Date(), cycleStartDay),
    rangeMode,
    resetToFinancialCycle,
    saveFinancialCycle,
    refresh,
    ensureRangeLoaded,
    loadAllTransactions,
    
    addTransaction: async (data: any) => {
      const res = await addTransaction(data);
      if (await handleAuthError(res)) return res;

      if (res.success && "transactions" in res && Array.isArray(res.transactions)) {
        setSnapshotTransactions((items) => [...items, ...(res.transactions as Transaction[])]);
        void refreshAccountBalances();
      }
      else notify({ title: "Não foi possível registrar", description: (res as any).error, tone: "error" });
      return res;
    },
    editTransaction: async (id: string, data: any) => {
      const res = await editTransaction(id, data);
      if (await handleAuthError(res)) return res;

      if (res.success) refresh();
      else notify({ title: "Não foi possível atualizar", description: (res as any).error, tone: "error" });
      return res;
    },
    deleteTransaction: async (id: string) => {
      const previous = snapshotTransactions.find((item) => item.id === id);
      setSnapshotTransactions((items) => items.filter((item) => item.id !== id));
      const res = await deleteTransaction(id);
      if (await handleAuthError(res)) {
        if (previous) setSnapshotTransactions((items) => [...items, previous]);
        return res;
      }

      if (!res.success && previous) {
        setSnapshotTransactions((items) => [...items, previous]);
      } else if (res.success) {
        void refreshAccountBalances();
      }
      return res;
    },
    deleteRecurrence: async (id: string) => {
      const res = await deleteRecurrence(id);
      if (await handleAuthError(res)) return res;

      if (res.success) refresh();
      else notify({ title: "Não foi possível encerrar a recorrência", description: (res as any).error, tone: "error" });
      return res;
    },
    updateTransactionStatus: async (id: string, status: 'paid' | 'pending') => {
      const previous = snapshotTransactions.find((item) => item.id === id);
      setSnapshotTransactions((items) => items.map((item) => item.id === id ? {
        ...item,
        status,
        paidAt: status === "paid" ? new Date().toISOString() : undefined,
      } : item));
      const res = await updateTransactionStatus(id, status);
      if (await handleAuthError(res)) {
        if (previous) setSnapshotTransactions((items) => items.map((item) => item.id === id ? previous : item));
        return res;
      }

      if (!res.success) {
        if (previous) setSnapshotTransactions((items) => items.map((item) => item.id === id ? previous : item));
        notify({
          title: "Não foi possível atualizar o status",
          description: (res as any).error || "A movimentação voltou ao estado anterior.",
          tone: "error",
        });
      } else {
        void refreshAccountBalances();
      }
      return res;
    },
    importTransactions: async (items: any[]) => {
      const res = await importTransactions(items);
      if (await handleAuthError(res)) return res;

      if (res.success) refresh();
      else notify({ title: "Não foi possível importar", description: (res as any).error, tone: "error" });
      return res;
    }
  };
}

type FinanceContextValue = ReturnType<typeof useFinanceController>;
const FinanceContext = createContext<FinanceContextValue | null>(null);

export function FinanceProvider({ children }: { children: ReactNode }) {
  const value = useFinanceController();
  return createElement(FinanceContext.Provider, { value }, children);
}

export function useFinance() {
  const value = useContext(FinanceContext);
  if (!value) throw new Error("useFinance precisa estar dentro de FinanceProvider.");
  return value;
}

function notifyAccountBalancesRepaired(repaired: boolean) {
  if (repaired) {
    window.dispatchEvent(new Event(ACCOUNT_BALANCES_REPAIRED_EVENT));
  }
}

async function retryOnce<T>(operation: () => Promise<T>) {
  try {
    return await operation();
  } catch {
    await new Promise((resolve) => window.setTimeout(resolve, 500));
    return operation();
  }
}

function mergeTransactionsById(
  first: Transaction[],
  second: Transaction[],
) {
  const merged = new Map<string, Transaction>();
  [...first, ...second].forEach((transaction) =>
    merged.set(transaction.id, transaction),
  );
  return [...merged.values()];
}
