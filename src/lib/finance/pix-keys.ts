import { z } from "zod";

export const PIX_KEY_TYPES = ["phone", "email", "cpf", "cnpj", "random"] as const;
export type PixKeyType = (typeof PIX_KEY_TYPES)[number];

export const PIX_KEY_TYPE_LABELS: Record<PixKeyType, string> = {
  phone: "Celular",
  email: "E-mail",
  cpf: "CPF",
  cnpj: "CNPJ",
  random: "Chave aleatória",
};

export type PersonalPixKey = {
  id: string;
  label: string;
  keyValue: string;
  keyType: PixKeyType;
  accountId: string;
  createdAt: string;
};

export const PersonalPixKeyInputSchema = z.object({
  label: z.string().trim().min(2, "Informe um nome para identificar a chave.").max(60),
  keyValue: z.string().trim().min(3, "Informe a chave Pix.").max(77, "A chave Pix é muito longa."),
  keyType: z.enum(PIX_KEY_TYPES),
  accountId: z.string().trim().min(1, "Selecione a conta vinculada.").max(128).refine(
    (value) => !value.includes("/"),
    "Conta inválida.",
  ),
}).superRefine((data, context) => {
  try {
    normalizePixKey(data.keyValue, data.keyType);
  } catch {
    context.addIssue({
      code: "custom",
      path: ["keyValue"],
      message: "Informe uma chave Pix válida para o tipo selecionado.",
    });
  }
}).transform((data) => ({
  ...data,
  keyValue: normalizePixKey(data.keyValue, data.keyType),
}));

export const PersonalPixKeyIdSchema = z.string().trim().min(1).max(128).refine(
  (value) => !value.includes("/"),
  "Chave Pix inválida.",
);

export function normalizePixKey(rawKey: string, keyType: PixKeyType) {
  const value = rawKey.trim();
  if (!value) throw new Error("invalid_pix_key");

  if (keyType === "email") {
    const email = value.toLocaleLowerCase("pt-BR");
    if (email.length > 77 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("invalid_pix_key");
    }
    return email;
  }

  if (keyType === "random") {
    const randomKey = value.toLocaleLowerCase("pt-BR");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(randomKey)) {
      throw new Error("invalid_pix_key");
    }
    return randomKey;
  }

  const digits = value.replace(/\D/g, "");
  if (keyType === "phone") {
    const brazilianNumber = digits.startsWith("55") ? digits.slice(2) : digits;
    if (!/^\d{10,11}$/.test(brazilianNumber)) throw new Error("invalid_pix_key");
    return `+55${brazilianNumber}`;
  }
  if (keyType === "cpf" && digits.length === 11 && hasValidCpfCheckDigits(digits)) return digits;
  if (keyType === "cnpj" && digits.length === 14 && hasValidCnpjCheckDigits(digits)) return digits;
  throw new Error("invalid_pix_key");
}

function hasValidCpfCheckDigits(value: string) {
  if (/^(\d)\1+$/.test(value)) return false;
  const calculate = (length: number) => {
    const sum = value.slice(0, length).split("").reduce(
      (total, digit, index) => total + Number(digit) * (length + 1 - index),
      0,
    );
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };
  return calculate(9) === Number(value[9]) && calculate(10) === Number(value[10]);
}

function hasValidCnpjCheckDigits(value: string) {
  if (/^(\d)\1+$/.test(value)) return false;
  const calculate = (length: number) => {
    const weights = length === 12
      ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
      : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const sum = value.slice(0, length).split("").reduce(
      (total, digit, index) => total + Number(digit) * weights[index],
      0,
    );
    const remainder = sum % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };
  return calculate(12) === Number(value[12]) && calculate(13) === Number(value[13]);
}
