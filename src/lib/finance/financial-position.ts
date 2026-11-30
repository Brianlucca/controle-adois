import { isCurrentCashTransaction } from "@/lib/finance/financial-metrics";
import type { DateRange, Transaction } from "@/lib/types";

export interface FinancialPosition {
  availableBalance: number;
  scheduledIncome: number;
  scheduledExpense: number;
  projectedBalance: number;
}

export interface PeriodFinancialPosition extends FinancialPosition {
  openingProjectedBalance: number;
}

interface PeriodFinancialPositionOptions {
  todayKey: string;
  period: DateRange;
  currentCycleStartKey: string;
  currentAccountBalance?: number;
}

interface ScheduledTotals {
  income: number;
  expense: number;
}

export function calculateFinancialPosition(
  transactions: Transaction[],
  todayKey: string,
  projectionEndKey: string,
  currentAccountBalance?: number,
): FinancialPosition {
  const availableBalance = calculateAvailableBalance(
    transactions,
    todayKey,
    currentAccountBalance,
  );
  const scheduled = calculateScheduledTotals(
    transactions,
    todayKey,
    (dueDate) => dueDate <= projectionEndKey,
  );

  return {
    availableBalance,
    scheduledIncome: scheduled.income,
    scheduledExpense: scheduled.expense,
    projectedBalance:
      availableBalance + scheduled.income - scheduled.expense,
  };
}

export function calculatePeriodFinancialPosition(
  transactions: Transaction[],
  options: PeriodFinancialPositionOptions,
): PeriodFinancialPosition {
  const availableBalance = calculateAvailableBalance(
    transactions,
    options.todayKey,
    options.currentAccountBalance,
  );
  const scheduled = calculateScheduledTotals(
    transactions,
    options.todayKey,
    (dueDate) =>
      dueDate >= options.period.from && dueDate <= options.period.to,
  );
  const carryOver =
    options.period.from > options.todayKey
      ? calculateScheduledTotals(
          transactions,
          options.todayKey,
          (dueDate) =>
            dueDate >= options.currentCycleStartKey &&
            dueDate < options.period.from,
        )
      : { income: 0, expense: 0 };
  const openingProjectedBalance =
    availableBalance + carryOver.income - carryOver.expense;

  return {
    availableBalance,
    openingProjectedBalance,
    scheduledIncome: scheduled.income,
    scheduledExpense: scheduled.expense,
    projectedBalance:
      openingProjectedBalance + scheduled.income - scheduled.expense,
  };
}

function calculateAvailableBalance(
  transactions: Transaction[],
  todayKey: string,
  currentAccountBalance?: number,
) {
  if (currentAccountBalance !== undefined) {
    return Number(currentAccountBalance) || 0;
  }

  return transactions.reduce((balance, transaction) => {
    if (!isCurrentCashTransaction(transaction, todayKey)) return balance;
    const amount = Number(transaction.amount) || 0;
    return balance + (transaction.type === "income" ? amount : -amount);
  }, 0);
}

function calculateScheduledTotals(
  transactions: Transaction[],
  todayKey: string,
  isInWindow: (dueDate: string) => boolean,
): ScheduledTotals {
  return transactions.reduce<ScheduledTotals>(
    (totals, transaction) => {
      if (
        !transaction.dueDate ||
        !isInWindow(transaction.dueDate) ||
        transaction.category === "Investimento" ||
        isCurrentCashTransaction(transaction, todayKey)
      ) {
        return totals;
      }

      const amount = Number(transaction.amount) || 0;
      if (transaction.type === "income") totals.income += amount;
      if (transaction.type === "expense") totals.expense += amount;
      return totals;
    },
    { income: 0, expense: 0 },
  );
}
