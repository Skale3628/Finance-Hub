export type CashFlowIncome = { income_date: string; amount: number | string };
export type CashFlowExpense = { expense_date: string; amount: number | string };

export type CashFlowMonth = {
  month: string;
  income: number;
  outgoing: number;
  net: number;
};

export function buildMonthlyCashFlow(
  incomes: CashFlowIncome[],
  expenses: CashFlowExpense[],
  throughMonth: string,
  count = 6,
): CashFlowMonth[] {
  const [year, month] = throughMonth.split("-").map(Number);
  if (!year || !month || count < 1) return [];

  return Array.from({ length: count }, (_, index) => {
    const date = new Date(year, month - 1 - (count - index - 1), 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const income = incomes
      .filter((entry) => entry.income_date.startsWith(key))
      .reduce((total, entry) => total + (Number(entry.amount) || 0), 0);
    const outgoing = expenses
      .filter((entry) => entry.expense_date.startsWith(key))
      .reduce((total, entry) => total + (Number(entry.amount) || 0), 0);
    return { month: key, income, outgoing, net: income - outgoing };
  });
}