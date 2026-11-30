import { describe, expect, it } from "vitest";
import { FinancialGoalSchema } from "./goal-schema";

const base = {
  name: "Nossa viagem",
  description: "",
  targetDate: "2027-06-30",
  scope: "shared" as const,
  ownerUserId: null,
  responsibleUserId: "user-one",
  accent: "blue" as const,
};

describe("financial goal schema", () => {
  it("accepts an amount goal", () => {
    const result = FinancialGoalSchema.parse({
      ...base,
      kind: "amount",
      targetAmount: 10_000,
      currentAmount: 1_500,
    });
    expect(result.targetAmount).toBe(10_000);
  });

  it("allows a checklist to receive its steps after creation", () => {
    const result = FinancialGoalSchema.safeParse({
      ...base,
      kind: "checklist",
      milestones: [],
    });
    expect(result.success).toBe(true);
  });

  it("requires an owner for an individual goal", () => {
    const result = FinancialGoalSchema.safeParse({
      ...base,
      kind: "consistency",
      scope: "individual",
      targetCount: 30,
      currentCount: 0,
      unit: "dias",
    });
    expect(result.success).toBe(false);
  });

  it("accepts only predefined consistency units", () => {
    const result = FinancialGoalSchema.safeParse({
      ...base,
      kind: "consistency",
      targetCount: 12,
      currentCount: 0,
      unit: "qualquer texto",
    });
    expect(result.success).toBe(false);
  });
});
