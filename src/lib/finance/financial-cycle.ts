import { DateRange, Transaction } from "@/lib/types";
import { getLocalDateKey } from "@/lib/finance/date";

export function inferFinancialCycleStartDay(transactions: Transaction[]) {
  const incomeDays = transactions
    .filter((item) => item.type === "income" && item.status === "paid" && item.dueDate)
    .sort((a, b) => b.dueDate.localeCompare(a.dueDate))
    .slice(0, 12)
    .map((item) => Math.min(Number(item.dueDate.slice(8, 10)), 28));
  if (!incomeDays.length) return 1;
  const counts = incomeDays.reduce((result, day) => {
    result[day] = (result[day] || 0) + 1;
    return result;
  }, {} as Record<number, number>);
  return Number(Object.entries(counts).sort((a, b) => b[1] - a[1] || Number(b[0]) - Number(a[0]))[0][0]);
}

export function normalizeFinancialCycleStartDay(startDay: number) {
  return Math.max(1, Math.min(28, Math.round(Number(startDay) || 1)));
}

export function getFinancialCycleEndDay(startDay: number) {
  const safeStartDay = normalizeFinancialCycleStartDay(startDay);
  return safeStartDay === 1 ? 31 : safeStartDay;
}

export function getFinancialCycleRange(reference: Date, startDay: number): DateRange {
  const safeDay = normalizeFinancialCycleStartDay(startDay);
  const year = reference.getFullYear();
  const month = reference.getMonth();
  const startsThisMonth = reference.getDate() >= safeDay;
  const from = new Date(year, startsThisMonth ? month : month - 1, safeDay, 12);
  const nextCycleStart = new Date(
    from.getFullYear(),
    from.getMonth() + 1,
    safeDay,
    12,
  );
  const to = new Date(nextCycleStart);
  if (safeDay === 1) to.setDate(to.getDate() - 1);
  return { from: getLocalDateKey(from), to: getLocalDateKey(to) };
}

export function filterByRange(transactions: Transaction[], range: DateRange) {
  return transactions.filter((item) => item.dueDate >= range.from && item.dueDate <= range.to);
}
