import { describe, expect, it } from "vitest";
import { Transaction } from "@/lib/types";
import { calculatePeriodFinancialMetrics } from "./financial-metrics";
import { calculateReportsData } from "./reports";
import { calculateDashboardData } from "./dashboard";

const item = (id: string, amount: number, type: "income" | "expense", status: "paid" | "pending", dueDate: string): Transaction => ({
  id, description: id, amount, type, status, dueDate, category: "Outros", userId: "u", userName: "U", createdAt: dueDate,
});

describe("shared financial metrics", () => {
  it("keeps dashboard and reports on the same confirmed period totals", () => {
    const transactions = [
      item("income", 2_000, "income", "paid", "2026-08-10"),
      item("expense", 400, "expense", "paid", "2026-08-11"),
      item("pending", 900, "expense", "pending", "2026-08-12"),
      item("future-paid", 700, "income", "paid", "2026-08-25"),
    ];
    const metrics = calculatePeriodFinancialMetrics(transactions, "2026-08-20");
    const reports = calculateReportsData(transactions, "2026-08-20");
    const dashboard = calculateDashboardData(transactions, 3_000, "2026-08-20", transactions, "2026-09-04");
    expect(metrics.totalIncome).toBe(2_000);
    expect(metrics.totalExpense).toBe(400);
    expect(reports.totalIncome).toBe(metrics.totalIncome);
    expect(reports.totalExpense).toBe(metrics.totalExpense);
    expect(reports.cumulativeData.at(-1)?.Acumulado).toBe(1_600);
    expect(reports.categoryChartData).toEqual([
      { name: "Outros", value: 1_300 },
    ]);
    expect(dashboard.income).toBe(metrics.totalIncome);
    expect(dashboard.expense).toBe(metrics.totalExpense);
  });

  it("includes pending expenses and groups smaller categories in the report chart", () => {
    const transactions = [
      { ...item("rent", 1_000, "expense", "paid", "2026-08-10"), category: "Moradia" },
      { ...item("market", 800, "expense", "pending", "2026-08-11"), category: "Mercado" },
      { ...item("transport", 600, "expense", "paid", "2026-08-12"), category: "Transporte" },
      { ...item("health", 500, "expense", "pending", "2026-08-13"), category: "Saúde" },
      { ...item("leisure", 400, "expense", "paid", "2026-08-14"), category: "Lazer" },
      { ...item("games", 300, "expense", "pending", "2026-08-15"), category: "Jogos" },
      { ...item("books", 200, "expense", "paid", "2026-08-16"), category: "Livros" },
    ];

    const reports = calculateReportsData(transactions, "2026-08-20");

    expect(reports.categoryChartData).toEqual([
      { name: "Moradia", value: 1_000 },
      { name: "Mercado", value: 800 },
      { name: "Transporte", value: 600 },
      { name: "Saúde", value: 500 },
      { name: "Lazer", value: 400 },
      { name: "Demais categorias", value: 500 },
    ]);
  });
});
