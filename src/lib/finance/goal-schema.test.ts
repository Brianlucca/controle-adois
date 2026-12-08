import { describe, expect, it } from "vitest";
import {
  FinancialGoalMilestoneSchema,
  FinancialGoalSchema,
} from "./goal-schema";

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

  it("accepts a checklist step with name, amount and link", () => {
    const result = FinancialGoalMilestoneSchema.parse({
      label: "Placa de vídeo",
      amount: 3_499.9,
      link: "https://example.com/placa-de-video",
    });

    expect(result).toMatchObject({
      label: "Placa de vídeo",
      amount: 3_499.9,
      link: "https://example.com/placa-de-video",
    });
  });

  it("rejects a checklist step without a valid web link", () => {
    const result = FinancialGoalMilestoneSchema.safeParse({
      label: "Monitor",
      amount: 1_500,
      link: "javascript:alert(1)",
    });

    expect(result.success).toBe(false);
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
