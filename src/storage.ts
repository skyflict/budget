import type { AppState } from "./types";

const STORAGE_KEY = "family-budget-v1";

export const emptyState: AppState = {
  budget: { salary: 0, startedAt: "", requiredExpenses: [], saving: 0 },
  purchases: [],
  previousRequiredExpenses: [],
};

export function loadState(): AppState {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as Partial<AppState> | null;

    if (saved && typeof saved === "object") {
      const legacyRequired = Number((saved.budget as { required?: unknown } | undefined)?.required) || 0;
      const requiredExpenses = Array.isArray(saved.budget?.requiredExpenses)
        ? saved.budget.requiredExpenses
        : legacyRequired > 0
          ? [{ id: crypto.randomUUID(), title: "Обязательные расходы", amount: legacyRequired }]
          : [];

      return {
        budget: {
          salary: Number(saved.budget?.salary) || 0,
          startedAt: saved.budget?.startedAt || "",
          requiredExpenses,
          saving: Number(saved.budget?.saving) || 0,
        },
        purchases: Array.isArray(saved.purchases) ? saved.purchases : [],
        previousRequiredExpenses: Array.isArray(saved.previousRequiredExpenses) ? saved.previousRequiredExpenses : [],
      };
    }
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }

  return emptyState;
}

export function saveState(state: AppState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
