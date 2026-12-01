import { describe, expect, it } from "bun:test";
import { buildMonthlyCashFlow } from "./cash-flow.ts";

describe("buildMonthlyCashFlow", () => {
  it("totals income, expenses and loan payments by month", () => {
    const months = buildMonthlyCashFlow(
      [
        { income_date: "2026-10-03", amount: "50000" },
        { income_date: "2026-10-28", amount: 12000 },
      ],
      [
        { expense_date: "2026-10-04", amount: 8000 },
        { expense_date: "2026-10-15", amount: 5000 }, // Loan and EMI payments are already expenses.
      ],
      "2026-10",
      1,
    );

    expect(months).toEqual([{ month: "2026-10", income: 62000, outgoing: 13000, net: 49000 }]);
  });
});