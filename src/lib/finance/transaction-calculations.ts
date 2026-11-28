import { formatDate } from "@/lib/utils";
import {
  DateRange,
  Transaction,
  TransactionSortMode,
  TransactionStatusFilter,
  TransactionTypeFilter,
} from "@/lib/types";
import { getDateTime } from "@/lib/finance/date";
import { calculatePeriodFinancialMetrics, isCurrentCashTransaction } from "@/lib/finance/financial-metrics";

export { isCurrentCashTransaction } from "@/lib/finance/financial-metrics";

export interface InvestmentOption extends Transaction {
  investedAmount: number;
  redeemedAmount: number;
  remainingAmount: number;
}

export interface TransactionFilterState {
  filterTerm: string;
  selectedCategory: string;
  statusFilter: TransactionStatusFilter | string;
  typeFilter: TransactionTypeFilter;
  dateRange: DateRange;
  sortMode: TransactionSortMode;
  todayKey: string;
}

export function getPriorityRank(transaction: Transaction, todayKey: string) {
  if (transaction.status === "pending") {
    if (transaction.dueDate < todayKey) return 0;
    return 1;
  }

  return 2;
}

export function getTransactionRowStateClass(
  transaction: Transaction,
  todayKey: string
) {
  if (transaction.status !== "pending") {
    return "hover:bg-[#f7faf8]";
  }

  if (isOverduePendingExpense(transaction, todayKey)) {
    return "border-l-4 border-[#d96b61] bg-[#fff9f7] hover:bg-[#fff2ef]";
  }

  return "border-l-2 border-[#d6a441] bg-[#fffcf4] hover:bg-[#fff8e6]";
}

export function isOverduePendingExpense(
  transaction: Pick<Transaction, "type" | "status" | "dueDate">,
  todayKey: string
) {
  return transaction.type === "expense" &&
    transaction.status === "pending" &&
    Boolean(transaction.dueDate) &&
    transaction.dueDate < todayKey;
}

export function filterAndSortTransactions(
  transactions: Transaction[],
  filters: TransactionFilterState
) {
  const normalizedTerm = normalizeSearch(filters.filterTerm);

  return transactions
    .filter((transaction) => {
      const searchableValues = [transaction.description, transaction.category, transaction.id,
        transaction.type === "income" ? "entrada receita recebido" : "saida despesa pago",
        transaction.status === "paid" ? "pago recebido" : "pendente", String(transaction.amount),
        Number(transaction.amount).toFixed(2), Number(transaction.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })];
      const matchesTerm = normalizeSearch(searchableValues.join(" ")).includes(normalizedTerm);
      const matchesCategory =
        filters.selectedCategory === "Todas" ||
        transaction.category === filters.selectedCategory;
      const matchesType =
        filters.typeFilter === "all" ||
        transaction.type === filters.typeFilter;

      let matchesStatus = true;
      if (filters.statusFilter === "pending") {
        matchesStatus = transaction.status === "pending";
      }
      if (filters.statusFilter === "paid") {
        matchesStatus =
          transaction.status === "paid" && transaction.type === "expense";
      }
      if (filters.statusFilter === "received") {
        matchesStatus =
          transaction.type === "income" && transaction.status === "paid";
      }

      const matchesDate =
        transaction.dueDate >= filters.dateRange.from &&
        transaction.dueDate <= filters.dateRange.to;

      return (
        matchesTerm &&
        matchesCategory &&
        matchesType &&
        matchesStatus &&
        matchesDate
      );
    })
    .sort((a, b) => {
      const dateA = getDateTime(a.dueDate);
      const dateB = getDateTime(b.dueDate);

      if (filters.sortMode === "asc") return dateA - dateB;
      if (filters.sortMode === "desc") return dateB - dateA;

      const rankA = getPriorityRank(a, filters.todayKey);
      const rankB = getPriorityRank(b, filters.todayKey);

      if (rankA !== rankB) return rankA - rankB;
      if (rankA === 0 || rankA === 1) return dateA - dateB;

      return dateB - dateA;
    });
}

function normalizeSearch(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export function calculateFinanceOverview(
  transactions: Transaction[],
  todayKey: string
) {
  const metrics = calculatePeriodFinancialMetrics(transactions, todayKey);
  const income = metrics.totalIncome;
  const expense = metrics.totalExpense;
  const pendingExpense = metrics.pendingExpense;
  const pendingIncome = metrics.pendingIncome;
  let grossInvestments = 0;
  let redeemedInvestments = 0;

  const currentInvestmentTransactions: Transaction[] = [];

  for (const transaction of transactions) {
    const amount = Number(transaction.amount) || 0;

    if (isCurrentCashTransaction(transaction, todayKey)) {
      if (
        transaction.status === "paid" &&
        transaction.category === "Investimento"
      ) {
        currentInvestmentTransactions.push(transaction);
        if (transaction.type === "expense") grossInvestments += amount;
        if (transaction.type === "income") redeemedInvestments += amount;
      }
    }
  }

  const investmentRedemptions = currentInvestmentTransactions.filter(
    (transaction) => transaction.type === "income"
  );
  const investmentOptions = currentInvestmentTransactions
    .filter((transaction) => transaction.type === "expense")
    .map((investment) => {
      const investedAmount = Number(investment.amount) || 0;
      const redeemedAmount = investmentRedemptions
        .filter((redemption) => {
          const observation = String(redemption.observation || "");
          const legacyId = observation.match(/ID do investimento: ([^.]+)/)?.[1];
          const linkedInvestmentId =
            redemption.linkedInvestmentId || legacyId;

          if (linkedInvestmentId) return linkedInvestmentId === investment.id;

          const matchesLegacyRescue =
            redemption.description === `Resgate: ${investment.description}` &&
            observation.includes(
              `Resgate referente ao investimento de ${formatDate(
                investment.dueDate
              )}`
            );

          return matchesLegacyRescue;
        })
        .reduce((acc, redemption) => acc + Number(redemption.amount), 0);

      return {
        ...investment,
        investedAmount,
        redeemedAmount,
        remainingAmount: Math.max(investedAmount - redeemedAmount, 0),
      };
    })
    .filter((investment) => investment.remainingAmount > 0)
    .sort(
      (a, b) => new Date(b.dueDate).getTime() - new Date(a.dueDate).getTime()
    );

  const balance = income - expense;
  const netInvestments = grossInvestments - redeemedInvestments;

  return {
    income,
    expense,
    pendingExpense,
    pendingIncome,
    balance,
    grossInvestments,
    redeemedInvestments,
    netInvestments,
    totalAssets: balance + netInvestments,
    currentInvestmentTransactions,
    investmentOptions,
  };
}
