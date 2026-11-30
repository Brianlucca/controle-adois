import type {
  FinancialGoal,
  FinancialGoalProgress,
} from "@/lib/finance/goal-types";

export interface GoalContributionInput {
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
}

export interface GoalContributionPlan {
  status: "active" | "completed" | "overdue";
  remainingAmount: number;
  monthsRemaining: number;
  monthlyAmount: number;
}

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function calculateGoalContributionPlan(
  goal: GoalContributionInput,
  todayKey: string,
): GoalContributionPlan {
  if (!DATE_KEY_PATTERN.test(goal.targetDate) || !DATE_KEY_PATTERN.test(todayKey)) {
    throw new RangeError("As datas devem estar no formato AAAA-MM-DD.");
  }
  if (
    !Number.isFinite(goal.targetAmount) ||
    !Number.isFinite(goal.currentAmount) ||
    goal.targetAmount < 0 ||
    goal.currentAmount < 0
  ) {
    throw new RangeError("Os valores do objetivo devem ser números positivos.");
  }

  const targetCents = Math.round(goal.targetAmount * 100);
  const currentCents = Math.round(goal.currentAmount * 100);
  const remainingCents = Math.max(0, targetCents - currentCents);

  if (remainingCents === 0) {
    return {
      status: "completed",
      remainingAmount: 0,
      monthsRemaining: 0,
      monthlyAmount: 0,
    };
  }

  if (goal.targetDate < todayKey) {
    return {
      status: "overdue",
      remainingAmount: remainingCents / 100,
      monthsRemaining: 0,
      monthlyAmount: 0,
    };
  }

  const [targetYear, targetMonth] = goal.targetDate.split("-").map(Number);
  const [todayYear, todayMonth] = todayKey.split("-").map(Number);
  const monthsRemaining =
    (targetYear - todayYear) * 12 + targetMonth - todayMonth + 1;

  return {
    status: "active",
    remainingAmount: remainingCents / 100,
    monthsRemaining,
    monthlyAmount: Math.ceil(remainingCents / monthsRemaining) / 100,
  };
}

export function calculateFinancialGoalProgress(
  goal: FinancialGoal,
  todayKey: string,
): FinancialGoalProgress {
  if (!DATE_KEY_PATTERN.test(todayKey)) {
    throw new RangeError("A data atual deve estar no formato AAAA-MM-DD.");
  }

  let completedUnits = 0;
  let targetUnits = 0;
  let monthlyAmountCents = 0;

  if (goal.kind === "amount") {
    completedUnits = goal.currentAmountCents || 0;
    targetUnits = goal.targetAmountCents || 0;
    if (targetUnits > completedUnits && goal.targetDate >= todayKey) {
      monthlyAmountCents = Math.ceil(
        (targetUnits - completedUnits) /
          Math.max(1, monthsBetween(todayKey, goal.targetDate)),
      );
    }
  } else if (goal.kind === "checklist") {
    completedUnits = goal.milestones.filter((item) => item.completed).length;
    targetUnits = goal.milestones.length;
  } else {
    completedUnits = goal.currentCount || 0;
    targetUnits = goal.targetCount || 0;
  }

  const remainingUnits = Math.max(0, targetUnits - completedUnits);
  const progressPercentage = targetUnits
    ? Math.min(100, Math.max(0, (completedUnits / targetUnits) * 100))
    : 0;
  const remainingDays = daysBetween(todayKey, goal.targetDate);
  const expectedProgress = expectedProgressPercentage(goal, todayKey);
  const status =
    targetUnits === 0
      ? "active"
      : remainingUnits === 0
      ? "completed"
      : goal.targetDate < todayKey
        ? "overdue"
        : progressPercentage + 15 < expectedProgress
          ? "attention"
          : "active";

  return {
    goal,
    status,
    progressPercentage,
    completedUnits,
    targetUnits,
    remainingUnits,
    remainingDays,
    monthlyAmountCents,
  };
}

export function applyGoalProgressAdjustment(
  current: number,
  change: number,
  direction: "increase" | "decrease",
) {
  if (
    !Number.isSafeInteger(current) ||
    !Number.isSafeInteger(change) ||
    current < 0 ||
    change <= 0
  ) {
    throw new RangeError("O progresso e a alteração devem ser inteiros positivos.");
  }
  const next = current + (direction === "increase" ? change : -change);
  if (!Number.isSafeInteger(next) || next < 0) {
    throw new RangeError("A alteração não pode deixar o progresso negativo.");
  }
  return next;
}

export function calculateFinancialGoalsOverview(
  goals: FinancialGoalProgress[],
) {
  const completed = goals.filter((goal) => goal.status === "completed").length;
  const attention = goals.filter(
    (goal) => goal.status === "attention" || goal.status === "overdue",
  ).length;
  const averageProgress = goals.length
    ? goals.reduce((sum, goal) => sum + goal.progressPercentage, 0) /
      goals.length
    : 0;
  return {
    total: goals.length,
    completed,
    attention,
    averageProgress,
  };
}

function monthsBetween(from: string, to: string) {
  const [fromYear, fromMonth] = from.split("-").map(Number);
  const [toYear, toMonth] = to.split("-").map(Number);
  return Math.max(1, (toYear - fromYear) * 12 + toMonth - fromMonth + 1);
}

function daysBetween(from: string, to: string) {
  const fromDate = new Date(`${from}T00:00:00.000Z`).getTime();
  const toDate = new Date(`${to}T00:00:00.000Z`).getTime();
  return Math.max(0, Math.ceil((toDate - fromDate) / 86_400_000));
}

function expectedProgressPercentage(goal: FinancialGoal, todayKey: string) {
  if (!goal.createdAt || goal.targetDate <= todayKey) return 100;
  const createdKey = goal.createdAt.slice(0, 10);
  if (!DATE_KEY_PATTERN.test(createdKey) || todayKey <= createdKey) return 0;
  const totalDays = Math.max(1, daysBetween(createdKey, goal.targetDate));
  const elapsedDays = Math.max(0, daysBetween(createdKey, todayKey));
  return Math.min(100, (elapsedDays / totalDays) * 100);
}
