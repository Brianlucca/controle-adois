import { describe, expect, it } from "vitest";
import {
  calculateFinancialPosition,
  calculatePeriodFinancialPosition,
} from "./financial-position";
import { calculateDashboardData } from "./dashboard";
import { Transaction } from "@/lib/types";

const item = (id: string, amount: number, type: "income" | "expense", status: "paid" | "pending", dueDate: string): Transaction => ({
  id, description: id, amount, type, status, dueDate, category: "Geral",
  userId: "u", userName: "U", createdAt: `${dueDate}T12:00:00Z`,
});

describe("single financial position source", () => {
  it("returns the same projection consumed by dashboard and transactions", () => {
    const transactions = [
      item("saldo", 1_242.36, "income", "paid", "2026-08-01"),
      item("receber", 3_000, "income", "paid", "2026-08-25"),
      item("contas", 3_276.95, "expense", "pending", "2026-08-28"),
    ];
    const position = calculateFinancialPosition(transactions, "2026-08-20", "2026-09-04");
    const dashboard = calculateDashboardData(transactions, 5_000, "2026-08-20", transactions, "2026-09-04");

    expect(position.projectedBalance).toBeCloseTo(965.41);
    expect(dashboard.projectedBalance).toBe(position.projectedBalance);
    expect(dashboard.pendingIncome).toBe(position.scheduledIncome);
    expect(dashboard.pendingExpense).toBe(position.scheduledExpense);
  });

  it("uses account balances as the source of truth for available cash", () => {
    const transactions = [
      item("old-income-not-loaded", 200, "income", "paid", "2026-08-01"),
      item("receivable", 800, "income", "pending", "2026-08-25"),
      item("payable", 500, "expense", "pending", "2026-08-28"),
    ];

    const position = calculateFinancialPosition(
      transactions,
      "2026-08-20",
      "2026-09-04",
      1_350,
    );

    expect(position.availableBalance).toBe(1_350);
    expect(position.scheduledIncome).toBe(800);
    expect(position.scheduledExpense).toBe(500);
    expect(position.projectedBalance).toBe(1_650);
  });

  it("carries the previous forecast without mixing its bills into a future cycle", () => {
    const transactions = [
      item("older-overdue-bill", 700, "expense", "pending", "2026-11-12"),
      item("previous-cycle-income", 1_000, "income", "pending", "2026-12-05"),
      item("previous-cycle-bills", 5_000, "expense", "pending", "2026-12-12"),
      item("future-cycle-bill", 431.68, "expense", "pending", "2026-12-20"),
      item("future-cycle-income", 200, "income", "pending", "2027-01-05"),
      item("later-cycle-bill", 900, "expense", "pending", "2027-01-13"),
    ];

    const position = calculatePeriodFinancialPosition(
      transactions,
      {
        todayKey: "2026-11-30",
        period: { from: "2026-12-13", to: "2027-01-12" },
        currentCycleStartKey: "2026-11-13",
        currentAccountBalance: -318.58,
      },
    );

    expect(position.availableBalance).toBe(-318.58);
    expect(position.openingProjectedBalance).toBeCloseTo(-4_318.58);
    expect(position.scheduledIncome).toBe(200);
    expect(position.scheduledExpense).toBe(431.68);
    expect(position.projectedBalance).toBeCloseTo(-4_550.26);
  });
});
