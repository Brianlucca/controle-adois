import type { Transaction } from "@/lib/types";

export type SpendingGoalStatus = "healthy" | "attention" | "critical" | "exceeded";

export function calculateSpendingGoal(
  transactions: Transaction[],
  limit: number,
  range: { from: string; to: string },
) {
  const periodExpenses = transactions.filter(
    (transaction) =>
      transaction.type === "expense" &&
      transaction.dueDate >= range.from &&
      transaction.dueDate <= range.to,
  );
  const spent = periodExpenses
    .filter((transaction) => transaction.status === "paid")
    .reduce((total, transaction) => total + (Number(transaction.amount) || 0), 0);
  const pending = periodExpenses
    .filter((transaction) => transaction.status === "pending")
    .reduce((total, transaction) => total + (Number(transaction.amount) || 0), 0);
  const projected = spent + pending;
  const usedPercentage = limit > 0 ? (spent / limit) * 100 : 0;
  const projectedPercentage = limit > 0 ? (projected / limit) * 100 : 0;
  const remaining = limit - spent;
  const status: SpendingGoalStatus =
    usedPercentage > 100
      ? "exceeded"
      : projectedPercentage > 100 || usedPercentage >= 90
        ? "critical"
        : usedPercentage >= 70
          ? "attention"
          : "healthy";

  return {
    limit,
    spent,
    pending,
    projected,
    remaining,
    usedPercentage,
    projectedPercentage,
    status,
  };
}
