import { z } from "zod";
import {
  FINANCIAL_GOAL_ACCENTS,
  FINANCIAL_GOAL_KINDS,
  FINANCIAL_GOAL_SCOPES,
} from "@/lib/finance/goal-types";

const dateKey = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Informe uma data válida.")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Informe uma data válida.");

const participantId = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .refine((value) => !value.includes("/"), "Participante inválido.");

const optionalAmount = z.coerce
  .number()
  .finite()
  .min(0)
  .max(1_000_000_000)
  .nullable()
  .optional();

const optionalCount = z.coerce
  .number()
  .int()
  .min(0)
  .max(100_000)
  .nullable()
  .optional();

const milestoneLink = z
  .string()
  .trim()
  .max(500, "O link da etapa é muito longo.")
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }, "Informe um link válido começando com http:// ou https://.");

export const FinancialGoalIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .refine((value) => !value.includes("/"), "Meta inválida.");

export const FinancialGoalWorkspaceIdSchema = FinancialGoalIdSchema;

export const FinancialGoalAmountAdjustmentSchema = z.object({
  direction: z.enum(["increase", "decrease"]),
  amount: z.coerce
    .number()
    .finite()
    .positive("Informe um valor maior que zero.")
    .max(1_000_000_000, "O valor informado é muito alto."),
});

export const FinancialGoalCountAdjustmentSchema = z.object({
  direction: z.enum(["increase", "decrease"]),
  count: z.coerce
    .number()
    .int("Informe uma quantidade inteira.")
    .positive("Informe uma quantidade maior que zero.")
    .max(100_000),
});

export const FinancialGoalMilestoneSchema = z.object({
  label: z.string().trim().min(2, "Descreva a nova etapa.").max(80),
  amount: z.coerce
    .number()
    .finite()
    .positive("Informe o valor da etapa.")
    .max(1_000_000_000, "O valor informado é muito alto."),
  link: milestoneLink,
});

export const FinancialGoalSchema = z
  .object({
    kind: z.enum(FINANCIAL_GOAL_KINDS),
    name: z.string().trim().min(2, "Dê um nome para a meta.").max(80),
    description: z.string().trim().max(180).default(""),
    targetDate: dateKey,
    scope: z.enum(FINANCIAL_GOAL_SCOPES),
    ownerUserId: participantId.nullish(),
    responsibleUserId: participantId,
    accent: z.enum(FINANCIAL_GOAL_ACCENTS),
    targetAmount: optionalAmount,
    currentAmount: optionalAmount,
    targetCount: optionalCount,
    currentCount: optionalCount,
    unit: z.enum(["dias", "semanas", "meses", "vezes"]).nullish(),
    milestones: z
      .array(
        z.object({
          id: z.string().trim().min(1).max(40),
          label: z.string().trim().min(2, "Descreva cada etapa.").max(80),
          amountCents: z.number().int().min(0).max(100_000_000_000).nullish(),
          link: milestoneLink.nullish(),
          linkTitle: z.string().trim().max(180).nullish(),
          imageUrl: milestoneLink.nullish(),
          siteName: z.string().trim().max(100).nullish(),
          completed: z.boolean(),
        }),
      )
      .max(12)
      .optional()
      .default([]),
  })
  .superRefine((value, context) => {
    if (value.scope === "individual" && !value.ownerUserId) {
      context.addIssue({
        code: "custom",
        path: ["ownerUserId"],
        message: "Escolha de quem é esta meta.",
      });
    }
    if (value.scope === "shared" && value.ownerUserId) {
      context.addIssue({
        code: "custom",
        path: ["ownerUserId"],
        message: "Uma meta do casal não pertence a uma única pessoa.",
      });
    }
    if (
      value.kind === "amount" &&
      (!value.targetAmount || value.targetAmount <= 0)
    ) {
      context.addIssue({
        code: "custom",
        path: ["targetAmount"],
        message: "Informe um valor-alvo maior que zero.",
      });
    }
    if (
      value.kind === "consistency" &&
      (!value.targetCount || value.targetCount <= 0)
    ) {
      context.addIssue({
        code: "custom",
        path: ["targetCount"],
        message: "Informe quantas vezes deseja cumprir o desafio.",
      });
    }
    if (value.kind === "consistency" && !value.unit) {
      context.addIssue({
        code: "custom",
        path: ["unit"],
        message: "Informe a unidade do desafio.",
      });
    }
  });
