import type { AppState, BudgetCalculation, Purchase } from "./types";

export function parseMoney(value: string): number {
  const normalized = value.replace(",", ".").replace(/[^\d.]/g, "");
  const amount = Number(normalized);
  return Number.isFinite(amount) ? Math.max(0, amount) : 0;
}

export function formatMoney(value: number): string {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addBudgetMonth(date: Date): Date {
  const next = new Date(date);
  const originalDay = next.getDate();

  next.setMonth(next.getMonth() + 1);

  if (next.getDate() !== originalDay) {
    next.setDate(0);
  }

  return next;
}

function diffInDays(start: Date, end: Date): number {
  const startDate = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const endDate = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  return Math.max(1, Math.round((endDate.getTime() - startDate.getTime()) / 86_400_000));
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function getBudgetPurchases(purchases: Purchase[], start: Date, end: Date): Purchase[] {
  const startTime = start.getTime();
  const endTime = end.getTime();

  return purchases.filter((purchase) => {
    const purchaseTime = new Date(purchase.createdAt).getTime();
    return purchaseTime >= startTime && purchaseTime < endTime;
  });
}

export function calculateBudget(state: AppState, date = new Date()): BudgetCalculation {
  const { salary, startedAt, requiredExpenses, saving } = state.budget;
  const start = startedAt ? new Date(`${startedAt}T00:00:00`) : new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const end = addBudgetMonth(start);
  const daysInPeriod = diffInDays(start, end);
  const requiredTotal = requiredExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  const spendable = Math.max(0, salary - requiredTotal - saving);
  const baseDaily = daysInPeriod > 0 ? spendable / daysInPeriod : 0;
  const purchases = getBudgetPurchases(state.purchases, start, end);
  const purchasesByDay = new Map<string, number>();

  purchases.forEach((purchase) => {
    const key = formatDateKey(new Date(purchase.createdAt));
    purchasesByDay.set(key, (purchasesByDay.get(key) || 0) + purchase.amount);
  });

  let carry = 0;
  const days = Array.from({ length: daysInPeriod }, (_, index) => {
    const dayDate = addDays(start, index);
    const key = formatDateKey(dayDate);
    const spent = purchasesByDay.get(key) || 0;
    const dayStart = baseDaily + carry;
    const balance = dayStart - spent;
    const carryIn = carry;

    carry = balance;

    return {
      key,
      date: dayDate,
      day: index + 1,
      start: dayStart,
      spent,
      balance,
      carryIn,
    };
  });

  return {
    salary,
    startedAt: start,
    endsAt: end,
    requiredTotal,
    saving,
    spendable,
    baseDaily,
    purchases,
    monthSpent: purchases.reduce((sum, purchase) => sum + purchase.amount, 0),
    days,
  };
}
