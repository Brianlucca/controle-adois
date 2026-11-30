import { Banknote, Landmark, PiggyBank, TrendingUp, WalletCards } from "lucide-react";
import type { FinancialAccountType } from "@/lib/finance/account-types";
import { cn } from "@/lib/utils";

type BankBrandIconProps = {
  institutionName?: string;
  type?: FinancialAccountType;
  className?: string;
};

const bankBrands = [
  { match: ["nubank", "nu pagamentos"], label: "Nu", background: "#f2e9ff", color: "#7629b7" },
  { match: ["itau", "itaú"], label: "Itaú", background: "#fff0dc", color: "#d65f00" },
  { match: ["inter", "banco inter"], label: "Inter", background: "#fff0e7", color: "#e8590c" },
  { match: ["bradesco"], label: "B", background: "#ffe9ee", color: "#c5264d" },
  { match: ["santander"], label: "S", background: "#ffe9e9", color: "#c71f2d" },
  { match: ["caixa"], label: "CEF", background: "#e5f4ff", color: "#0066a6" },
  { match: ["banco do brasil", "bb"], label: "BB", background: "#fff7bf", color: "#23449b" },
  { match: ["c6", "c6 bank"], label: "C6", background: "#eceff3", color: "#15171b" },
  { match: ["mercado pago"], label: "MP", background: "#e6f5ff", color: "#0784c7" },
  { match: ["picpay"], label: "P", background: "#e5f8ed", color: "#0a8f4c" },
  { match: ["sicoob"], label: "Sic", background: "#e3f5f2", color: "#087b6c" },
  { match: ["pluxee", "sodexo"], label: "Plu", background: "#f2eaff", color: "#6727a8" },
] as const;

export function BankBrandIcon({ institutionName = "", type = "checking", className }: BankBrandIconProps) {
  const normalized = institutionName.trim().toLocaleLowerCase("pt-BR");
  const brand = bankBrands.find((candidate) => candidate.match.some((name) => normalized.includes(name)));

  if (brand) {
    return (
      <span
        aria-hidden="true"
        className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[11px] font-black", className)}
        style={{ backgroundColor: brand.background, color: brand.color }}
      >
        {brand.label}
      </span>
    );
  }

  const Icon = type === "cash"
    ? Banknote
    : type === "savings"
      ? PiggyBank
      : type === "investment"
        ? TrendingUp
        : normalized
          ? Landmark
          : WalletCards;

  return (
    <span
      aria-hidden="true"
      className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#eaf0ff] text-[#2f66e8]", className)}
    >
      <Icon size={18} />
    </span>
  );
}
