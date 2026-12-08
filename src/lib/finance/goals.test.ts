import { describe, expect, it } from "vitest";
import {
  calculateFinancialGoalProgress,
  calculateFinancialGoalsOverview,
  calculateGoalExpenseImpact,
  calculateGoalFundingCycleTotals,
  calculateGoalFundingGuidance,
  calculateGoalContributionPlan,
  applyGoalProgressAdjustment,
} from "./goals";
import type { FinancialGoal } from "./goal-types";
import type { Transaction } from "@/lib/types";

describe("calculateGoalContributionPlan", () => {
  it("distributes the remaining value through the target month", () => {
    expect(
      calculateGoalContributionPlan(
        { targetAmount: 1_000, currentAmount: 100, targetDate: "2026-11-30" },
        "2026-09-11",
      ),
    ).toEqual({
      status: "active",
      remainingAmount: 900,
      monthsRemaining: 3,
      monthlyAmount: 300,
    });
  });

  it("rounds contributions up to cents so the target can be reached", () => {
    const plan = calculateGoalContributionPlan(
      { targetAmount: 100, currentAmount: 0, targetDate: "2026-11-01" },
      "2026-09-11",
    );

    expect(plan.monthlyAmount).toBe(33.34);
  });

  it("uses one contribution when the deadline is in the current month", () => {
    const plan = calculateGoalContributionPlan(
      { targetAmount: 500, currentAmount: 125, targetDate: "2026-09-30" },
      "2026-09-11",
    );

    expect(plan.monthsRemaining).toBe(1);
    expect(plan.monthlyAmount).toBe(375);
  });

  it("identifies completed and overdue goals", () => {
    expect(
      calculateGoalContributionPlan(
        { targetAmount: 500, currentAmount: 500, targetDate: "2026-01-01" },
        "2026-09-11",
      ).status,
    ).toBe("completed");

    expect(
      calculateGoalContributionPlan(
        { targetAmount: 500, currentAmount: 100, targetDate: "2026-09-10" },
        "2026-09-11",
      ),
    ).toMatchObject({ status: "overdue", remainingAmount: 400 });
  });
});

const baseGoal: FinancialGoal = {
  id: "goal",
  kind: "amount",
  name: "Viagem",
  description: "",
  targetDate: "2026-12-31",
  scope: "shared",
  ownerUserId: null,
  responsibleUserId: "one",
  accent: "blue",
  targetAmountCents: 100_000,
  currentAmountCents: 40_000,
  targetCount: null,
  currentCount: null,
  unit: null,
  milestones: [],
  createdAt: "2026-09-01T00:00:00.000Z",
  createdBy: "one",
  updatedAt: null,
  updatedBy: null,
};

describe("calculateFinancialGoalProgress", () => {
  it("calculates amount progress and a monthly plan without changing balances", () => {
    const result = calculateFinancialGoalProgress(baseGoal, "2026-11-30");
    expect(result).toMatchObject({
      progressPercentage: 40,
      remainingUnits: 60_000,
      monthlyAmountCents: 30_000,
    });
  });

  it("uses completed checklist items as progress", () => {
    const result = calculateFinancialGoalProgress(
      {
        ...baseGoal,
        kind: "checklist",
        targetAmountCents: null,
        currentAmountCents: null,
        milestones: [
          {
            id: "one",
            label: "Escolher destino",
            amountCents: 50_000,
            link: "https://example.com/destino",
            linkTitle: "Destinos",
            imageUrl: "https://example.com/destino.jpg",
            siteName: "Viagens Exemplo",
            completed: true,
          },
          {
            id: "two",
            label: "Comprar passagens",
            amountCents: 250_000,
            link: "https://example.com/passagens",
            linkTitle: "Passagens",
            imageUrl: "https://example.com/passagens.jpg",
            siteName: "Viagens Exemplo",
            completed: false,
          },
        ],
      },
      "2026-11-30",
    );
    expect(result.progressPercentage).toBe(50);
  });

  it("summarizes completed goals and goals needing attention", () => {
    const active = calculateFinancialGoalProgress(baseGoal, "2026-11-30");
    const completed = calculateFinancialGoalProgress(
      { ...baseGoal, currentAmountCents: 100_000 },
      "2026-11-30",
    );
    expect(calculateFinancialGoalsOverview([active, completed])).toMatchObject({
      total: 2,
      completed: 1,
      averageProgress: 70,
    });
  });

  it("keeps an empty checklist active until it receives steps", () => {
    const result = calculateFinancialGoalProgress(
      {
        ...baseGoal,
        kind: "checklist",
        targetAmountCents: null,
        currentAmountCents: null,
        milestones: [],
      },
      "2026-11-30",
    );
    expect(result.status).toBe("active");
    expect(result.progressPercentage).toBe(0);
  });
});

describe("applyGoalProgressAdjustment", () => {
  it("records increases and decreases without allowing negative progress", () => {
    expect(applyGoalProgressAdjustment(10_000, 2_500, "increase")).toBe(12_500);
    expect(applyGoalProgressAdjustment(10_000, 2_500, "decrease")).toBe(7_500);
    expect(() => applyGoalProgressAdjustment(1_000, 1_001, "decrease")).toThrow();
  });
});

describe("goal funding guidance", () => {
  it("uses the cycle margin conservatively and prioritizes the nearest goal", () => {
    const amountGoal = calculateFinancialGoalProgress(
      {
        ...baseGoal,
        targetDate: "2027-03-31",
        targetAmountCents: 180_000,
        currentAmountCents: 60_000,
      },
      "2026-12-07",
    );
    const checklistGoal = calculateFinancialGoalProgress(
      {
        ...baseGoal,
        id: "pc",
        name: "PC gamer",
        kind: "checklist",
        targetDate: "2027-06-30",
        targetAmountCents: null,
        currentAmountCents: null,
        milestones: [{
          id: "gpu",
          label: "Placa de vídeo",
          amountCents: 360_000,
          link: "https://example.com/gpu",
          linkTitle: null,
          imageUrl: null,
          siteName: null,
          completed: false,
        }],
      },
      "2026-12-07",
    );

    const guidance = calculateGoalFundingGuidance(
      [checklistGoal, amountGoal],
      {
        todayKey: "2026-12-07",
        availableBalanceCents: 500_000,
        projectedBalanceCents: 400_000,
        cycleMarginCents: 100_000,
      },
    );

    expect(guidance.priorityGoal?.goalId).toBe("goal");
    expect(guidance.monthlyNeedCents).toBe(81_429);
    expect(guidance.suggestedContributionCents).toBe(50_000);
  });

  it("shows how a new expense reduces the suggested contribution", () => {
    const impact = calculateGoalExpenseImpact(
      {
        availableBalanceCents: 300_000,
        projectedBalanceCents: 250_000,
        cycleMarginCents: 120_000,
        monthlyNeedCents: 80_000,
        suggestedContributionCents: 60_000,
        priorityGoal: null,
        requirements: [],
      },
      40_000,
    );

    expect(impact).toMatchObject({
      projectedBalanceAfterCents: 210_000,
      cycleMarginAfterCents: 80_000,
      suggestedContributionAfterCents: 40_000,
      contributionReductionCents: 20_000,
      status: "attention",
    });
  });

  it("calculates the cycle margin without treating investments as spending", () => {
    const transaction = (
      id: string,
      type: "income" | "expense",
      amount: number,
      category = "Outros",
    ): Transaction => ({
      id,
      description: id,
      amount,
      type,
      category,
      status: "pending",
      dueDate: "2026-12-15",
      userId: "one",
      userName: "One",
      createdAt: "2026-12-01T00:00:00.000Z",
    });

    expect(
      calculateGoalFundingCycleTotals(
        [
          transaction("salary", "income", 5_000, "Salário"),
          transaction("rent", "expense", 2_000, "Moradia"),
          transaction("investment", "expense", 700, "Investimento"),
        ],
        { from: "2026-12-01", to: "2026-12-31" },
      ),
    ).toEqual({
      incomeCents: 500_000,
      expenseCents: 200_000,
      marginCents: 300_000,
    });
  });
});
