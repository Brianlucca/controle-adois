import { describe, expect, it } from "vitest";
import {
  getFinancialCycleEndDay,
  getFinancialCycleRange,
  inferFinancialCycleStartDay,
} from "./financial-cycle";
import { Transaction } from "@/lib/types";

const income = (date: string): Transaction => ({ id: date, description: "Salário", amount: 3000, type: "income", category: "Salário", status: "paid", dueDate: date, userId: "u", userName: "U", createdAt: date });

describe("personal financial cycle", () => {
  it("infers payday from repeated income dates", () => {
    expect(inferFinancialCycleStartDay([income("2026-06-13"), income("2026-07-13"), income("2026-08-13")])).toBe(13);
  });
  it("includes the closing day in a cycle from the 13th through the next 13th", () => {
    expect(getFinancialCycleRange(new Date("2026-12-02T12:00:00"), 13)).toEqual({ from: "2026-11-13", to: "2026-12-13" });
  });
  it("uses the previous cycle before payday", () => {
    expect(getFinancialCycleRange(new Date("2026-08-05T12:00:00"), 13)).toEqual({ from: "2026-07-13", to: "2026-08-13" });
  });
  it("keeps the closing day as the boundary of adjacent cycles", () => {
    const current = getFinancialCycleRange(new Date("2026-08-20T12:00:00"), 13);
    const next = getFinancialCycleRange(new Date("2026-09-20T12:00:00"), 13);
    expect(current.to).toBe("2026-09-13");
    expect(next.from).toBe("2026-09-13");
  });
  it("keeps a day-one cycle inside the current calendar month", () => {
    expect(getFinancialCycleRange(new Date("2026-08-20T12:00:00"), 1)).toEqual({
      from: "2026-08-01",
      to: "2026-08-31",
    });
  });
  it("handles February and leap years without manual end dates", () => {
    expect(getFinancialCycleRange(new Date("2028-02-10T12:00:00"), 1)).toEqual({
      from: "2028-02-01",
      to: "2028-02-29",
    });
    expect(getFinancialCycleEndDay(13)).toBe(13);
    expect(getFinancialCycleEndDay(1)).toBe(31);
  });
});
