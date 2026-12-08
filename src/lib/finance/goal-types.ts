export const FINANCIAL_GOAL_KINDS = [
  "amount",
  "checklist",
  "consistency",
] as const;

export const FINANCIAL_GOAL_SCOPES = ["shared", "individual"] as const;
export const FINANCIAL_GOAL_ACCENTS = [
  "blue",
  "green",
  "coral",
  "violet",
] as const;

export type FinancialGoalKind = (typeof FINANCIAL_GOAL_KINDS)[number];
export type FinancialGoalScope = (typeof FINANCIAL_GOAL_SCOPES)[number];
export type FinancialGoalAccent = (typeof FINANCIAL_GOAL_ACCENTS)[number];

export interface FinancialGoalMilestone {
  id: string;
  label: string;
  amountCents: number | null;
  link: string | null;
  linkTitle: string | null;
  imageUrl: string | null;
  siteName: string | null;
  completed: boolean;
}

export interface FinancialGoal {
  id: string;
  kind: FinancialGoalKind;
  name: string;
  description: string;
  targetDate: string;
  scope: FinancialGoalScope;
  ownerUserId: string | null;
  responsibleUserId: string;
  accent: FinancialGoalAccent;
  targetAmountCents: number | null;
  currentAmountCents: number | null;
  targetCount: number | null;
  currentCount: number | null;
  unit: string | null;
  milestones: FinancialGoalMilestone[];
  createdAt: string;
  createdBy: string;
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface FinancialGoalInput {
  kind: FinancialGoalKind;
  name: string;
  description: string;
  targetDate: string;
  scope: FinancialGoalScope;
  ownerUserId?: string | null;
  responsibleUserId: string;
  accent: FinancialGoalAccent;
  targetAmount?: number | null;
  currentAmount?: number | null;
  targetCount?: number | null;
  currentCount?: number | null;
  unit?: string | null;
  milestones?: FinancialGoalMilestone[];
}

export interface FinancialGoalProgressEntry {
  id: string;
  direction: "increase" | "decrease";
  amountCents: number;
  beforeCents: number;
  afterCents: number;
  createdAt: string;
  createdBy: string;
}

export type FinancialGoalStatus =
  | "active"
  | "attention"
  | "completed"
  | "overdue";

export interface FinancialGoalProgress {
  goal: FinancialGoal;
  status: FinancialGoalStatus;
  progressPercentage: number;
  completedUnits: number;
  targetUnits: number;
  remainingUnits: number;
  remainingDays: number;
  monthlyAmountCents: number;
}
