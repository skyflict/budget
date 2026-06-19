export type RequiredExpense = {
  id: string;
  title: string;
  amount: number;
};

export type Budget = {
  salary: number;
  startedAt: string;
  requiredExpenses: RequiredExpense[];
  saving: number;
};

export type Purchase = {
  id: string;
  amount: number;
  title: string;
  createdAt: string;
};

export type AppState = {
  budget: Budget;
  purchases: Purchase[];
  previousRequiredExpenses: RequiredExpense[];
};

export type DayBudget = {
  key: string;
  date: Date;
  day: number;
  start: number;
  spent: number;
  balance: number;
  carryIn: number;
};

export type BudgetCalculation = {
  salary: number;
  startedAt: Date;
  endsAt: Date;
  requiredTotal: number;
  saving: number;
  spendable: number;
  baseDaily: number;
  purchases: Purchase[];
  monthSpent: number;
  days: DayBudget[];
};

export type Tab = "today" | "budget" | "history";
