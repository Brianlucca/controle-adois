import { describe, expect, it } from "vitest";
import type { Transaction } from "@/lib/types";
import { calculateSpendingGoal } from "./spending-goal";

function expense(id: string, amount: number, status: "paid" | "pending"): Transaction {
  return {
    id,
    amount,
    status,
    type: "expense",
    dueDate: "2026-11-10",
    description: id,
    category: "Casa",
    userId: "user",
    userName: "User",
    createdAt: "2026-11-10T12:00:00.000Z",
  };
}

describe("spending goal", () => {
  it("separates realized and projected usage", () => {
    const result = calculateSpendingGoal(
      [expense("paid", 700, "paid"), expense("pending", 400, "pending")],
      1_000,
      { from: "2026-11-01", to: "2026-11-30" },
    );
    expect(result.spent).toBe(700);
    expect(result.projected).toBe(1_100);
    expect(result.status).toBe("critical");
  });

  it("marks a realized overspend as exceeded", () => {
    const result = calculateSpendingGoal(
      [expense("paid", 1_200, "paid")],
      1_000,
      { from: "2026-11-01", to: "2026-11-30" },
    );
    expect(result.remaining).toBe(-200);
    expect(result.status).toBe("exceeded");
  });
});
