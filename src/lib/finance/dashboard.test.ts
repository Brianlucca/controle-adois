import { describe, expect, it } from "vitest";
import { calculateDashboardData } from "./dashboard";
import { calculateFinanceOverview, isCurrentCashTransaction } from "./transaction-calculations";
import { Transaction } from "@/lib/types";

function transaction(
  id: string,
  amount: number,
  type: "income" | "expense",
  status: "paid" | "pending",
  dueDate: string,
  extra: Partial<Transaction> = {}
): Transaction {
  return {
    id,
    amount,
    type,
    status,
    dueDate,
    description: id,
    category: "Casa",
    userId: "user",
    userName: "User",
    createdAt: `${dueDate}T12:00:00.000Z`,
    ...extra,
  };
}

describe("financial position", () => {
  it("groups paid expenses by category for the dashboard composition chart", () => {
    const period = [
      transaction("market-1", 180, "expense", "paid", "2026-08-05", {
        category: "Mercado",
      }),
      transaction("market-2", 120, "expense", "paid", "2026-08-12", {
        category: "Mercado",
      }),
      transaction("transport", 90, "expense", "paid", "2026-08-13", {
        category: "Transporte",
      }),
      transaction("pending", 700, "expense", "pending", "2026-08-20", {
        category: "Casa",
      }),
      transaction("salary", 2_000, "income", "paid", "2026-08-01", {
        category: "Salário",
      }),
    ];

    const result = calculateDashboardData(
      period,
      2_000,
      "2026-08-20",
      period,
      "2026-08-31",
    );

    expect(result.categoryData).toEqual([
      { name: "Mercado", value: 300 },
      { name: "Transporte", value: 90 },
    ]);
  });

  it("preserves the full expense total when more than five categories exist", () => {
    const period = [
      transaction("housing", 700, "expense", "paid", "2026-08-01", { category: "Moradia" }),
      transaction("market", 600, "expense", "paid", "2026-08-02", { category: "Mercado" }),
      transaction("transport", 500, "expense", "paid", "2026-08-03", { category: "Transporte" }),
      transaction("food", 400, "expense", "paid", "2026-08-04", { category: "Alimentação" }),
      transaction("health", 300, "expense", "paid", "2026-08-05", { category: "Saúde" }),
      transaction("leisure", 200, "expense", "paid", "2026-08-06", { category: "Lazer" }),
      transaction("other", 100, "expense", "paid", "2026-08-07", { category: "Outros" }),
    ];

    const result = calculateDashboardData(
      period,
      3_000,
      "2026-08-20",
      period,
      "2026-08-31",
    );

    expect(result.categoryData).toEqual([
      { name: "Moradia", value: 700 },
      { name: "Mercado", value: 600 },
      { name: "Transporte", value: 500 },
      { name: "Alimentação", value: 400 },
      { name: "Saúde", value: 300 },
      { name: "Demais categorias", value: 300 },
    ]);
  });

  it("carries historical cash and separates current from projected balance", () => {
    const snapshot = [
      transaction("opening-income", 1_000, "income", "paid", "2026-07-10"),
      transaction("paid-bill", 200, "expense", "paid", "2026-08-05"),
      transaction("receivable", 300, "income", "pending", "2026-08-25"),
      transaction("payable", 450, "expense", "pending", "2026-08-28"),
    ];

    const result = calculateDashboardData(
      snapshot.slice(1),
      2_000,
      "2026-08-20",
      snapshot,
      "2026-08-31"
    );

    expect(result.balance).toBe(800);
    expect(result.pendingIncome).toBe(300);
    expect(result.pendingExpense).toBe(450);
    expect(result.projectedBalance).toBe(650);
  });

  it("projects from the materialized account total instead of a partial history", () => {
    const snapshot = [
      transaction("cycle-income", 300, "income", "paid", "2026-08-15"),
      transaction("receivable", 600, "income", "pending", "2026-08-25"),
      transaction("payable", 250, "expense", "pending", "2026-08-28"),
    ];

    const result = calculateDashboardData(
      snapshot,
      2_000,
      "2026-08-20",
      snapshot,
      "2026-08-31",
      1_400,
    );

    expect(result.balance).toBe(1_400);
    expect(result.pendingIncome).toBe(600);
    expect(result.pendingExpense).toBe(250);
    expect(result.projectedBalance).toBe(1_750);
  });

  it("keeps future cycle commitments isolated while carrying its opening forecast", () => {
    const snapshot = [
      transaction("older-overdue", 700, "expense", "pending", "2026-11-12"),
      transaction("previous-income", 1_000, "income", "pending", "2026-12-05"),
      transaction("previous-bill", 5_000, "expense", "pending", "2026-12-12"),
      transaction("selected-income", 200, "income", "pending", "2027-01-05"),
      transaction("selected-bill", 431.68, "expense", "pending", "2026-12-20"),
      transaction("later-bill", 900, "expense", "pending", "2027-01-13"),
    ];
    const selectedPeriod = snapshot.filter(
      (item) => item.dueDate >= "2026-12-13" && item.dueDate <= "2027-01-12",
    );

    const result = calculateDashboardData(
      selectedPeriod,
      3_000,
      "2026-11-30",
      snapshot,
      "2027-01-12",
      1_017.25,
      "2026-12-13",
      "2026-11-13",
    );

    expect(result.balance).toBe(1_017.25);
    expect(result.openingProjectedBalance).toBeCloseTo(-2_982.75);
    expect(result.pendingIncome).toBe(200);
    expect(result.pendingExpense).toBe(431.68);
    expect(result.projectedBalance).toBeCloseTo(-3_214.43);
    expect(result.recentTransactions.map((item) => item.id)).toEqual([
      "selected-income",
      "selected-bill",
    ]);
    expect(result.upcomingBills.map((item) => item.id)).toEqual([
      "selected-bill",
    ]);
  });

  it("counts a future bill immediately when it is marked as paid", () => {
    const income = transaction("income", 500, "income", "paid", "2026-08-25", {
      paidAt: "2026-08-20T12:00:00.000Z",
    });
    const expense = transaction("expense", 377, "expense", "paid", "2026-08-25", {
      paidAt: "2026-08-20T12:00:00.000Z",
    });

    expect(isCurrentCashTransaction(income, "2026-08-20")).toBe(true);
    expect(isCurrentCashTransaction(expense, "2026-08-20")).toBe(true);

    const result = calculateDashboardData(
      [transaction("cash", 1_000, "income", "paid", "2026-08-01"), expense],
      2_000,
      "2026-08-20",
      [transaction("cash", 1_000, "income", "paid", "2026-08-01"), expense],
      "2026-08-31"
    );

    expect(result.balance).toBe(623);
    expect(result.pendingExpense).toBe(0);
    expect(calculateFinanceOverview(
      [transaction("cash", 1_000, "income", "paid", "2026-08-01"), expense],
      "2026-08-20"
    ).totalAssets).toBe(623);
  });

  it("includes overdue pending bills in the projection", () => {
    const snapshot = [
      transaction("cash", 500, "income", "paid", "2026-08-01"),
      transaction("overdue", 125, "expense", "pending", "2026-08-10"),
    ];

    const result = calculateDashboardData(
      snapshot,
      1_000,
      "2026-08-20",
      snapshot,
      "2026-08-31"
    );

    expect(result.projectedBalance).toBe(375);
  });

  it("does not count future receivables as current assets", () => {
    const overview = calculateFinanceOverview([
      transaction("cash", 1_000, "income", "paid", "2026-08-01"),
      transaction("future", 4_500, "income", "pending", "2026-09-10"),
    ], "2026-08-20");

    expect(overview.totalAssets).toBe(1_000);
  });

  it("moves a future income into current assets when it is received early", () => {
    const snapshot = [
      transaction("cash", 1_200, "income", "paid", "2026-08-01"),
      transaction("future-income", 2_000, "income", "paid", "2026-08-25", {
        paidAt: "2026-08-20T12:00:00.000Z",
      }),
      transaction("bills", 2_500, "expense", "pending", "2026-08-28"),
    ];
    const result = calculateDashboardData(snapshot, 4_000, "2026-08-20", snapshot, "2026-08-31");
    expect(result.balance).toBe(3_200);
    expect(result.pendingIncome).toBe(0);
    expect(result.projectedBalance).toBe(700);
    expect(calculateFinanceOverview(snapshot, "2026-08-20").totalAssets).toBe(3_200);
  });
});
