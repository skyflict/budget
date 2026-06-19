import { FormEvent, useMemo, useState } from "react";
import { calculateBudget, formatDateKey, formatMoney, parseMoney } from "./budget";
import { emptyState, loadState, saveState } from "./storage";
import type { AppState, Budget, Purchase, RequiredExpense, Tab } from "./types";

const tabs: Array<{ id: Tab; label: string }> = [
  { id: "today", label: "Сегодня" },
  { id: "budget", label: "Бюджет" },
  { id: "history", label: "История" },
];

const newExpense = (title = "", amount = 0): RequiredExpense => ({
  id: crypto.randomUUID(),
  title,
  amount,
});

const todayInputValue = () => formatDateKey(new Date());

function isBudgetReady(budget: Budget): boolean {
  return budget.salary > 0 && Boolean(budget.startedAt);
}

export function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const budgetConfigured = isBudgetReady(state.budget);
  const [activeTab, setActiveTab] = useState<Tab>(() => (budgetConfigured ? "today" : "budget"));
  const [purchaseAmount, setPurchaseAmount] = useState("");
  const [purchaseTitle, setPurchaseTitle] = useState("");
  const [budgetDraft, setBudgetDraft] = useState<Budget>(() => ({
    ...state.budget,
    startedAt: state.budget.startedAt || todayInputValue(),
    requiredExpenses: state.budget.requiredExpenses.length > 0 ? state.budget.requiredExpenses : [newExpense()],
  }));
  const today = useMemo(() => new Date(), []);
  const todayKey = formatDateKey(today);
  const calculation = useMemo(() => calculateBudget(state, today), [state, today]);
  const todayData = calculation.days.find((day) => day.key === todayKey) || calculation.days[0];
  const todayPurchases = calculation.purchases
    .filter((purchase) => formatDateKey(new Date(purchase.createdAt)) === todayKey)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const daysLeft = calculation.days.filter((day) => day.date >= new Date(today.getFullYear(), today.getMonth(), today.getDate())).length;
  const periodProgress = Math.min(100, Math.max(0, ((calculation.days.length - daysLeft + 1) / calculation.days.length) * 100));
  const spendProgress = calculation.spendable > 0 ? Math.min(100, Math.max(0, (calculation.monthSpent / calculation.spendable) * 100)) : 0;
  const copyableRequiredExpenses =
    state.budget.requiredExpenses.length > 0 ? state.budget.requiredExpenses : state.previousRequiredExpenses;
  const previousRequiredAvailable = copyableRequiredExpenses.length > 0;

  function commitState(nextState: AppState) {
    setState(nextState);
    saveState(nextState);
  }

  function handleBudgetSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const requiredExpenses = budgetDraft.requiredExpenses.filter((expense) => expense.title.trim() || expense.amount > 0);
    const nextBudget = {
      ...budgetDraft,
      requiredExpenses,
    };
    const nextPrevious =
      state.budget.startedAt && state.budget.startedAt !== nextBudget.startedAt
        ? state.budget.requiredExpenses
        : state.previousRequiredExpenses;

    commitState({ ...state, budget: nextBudget, previousRequiredExpenses: nextPrevious });
    setActiveTab("today");
  }

  function handlePurchaseSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = parseMoney(purchaseAmount);

    if (amount <= 0) return;

    const purchase: Purchase = {
      id: crypto.randomUUID(),
      amount,
      title: purchaseTitle.trim(),
      createdAt: new Date().toISOString(),
    };

    commitState({ ...state, purchases: [...state.purchases, purchase] });
    setPurchaseAmount("");
    setPurchaseTitle("");
  }

  function deletePurchase(id: string) {
    commitState({ ...state, purchases: state.purchases.filter((purchase) => purchase.id !== id) });
  }

  function resetData() {
    if (!window.confirm("Очистить бюджет и покупки?")) return;
    commitState(emptyState);
    setBudgetDraft({ ...emptyState.budget, startedAt: todayInputValue(), requiredExpenses: [newExpense()] });
    setActiveTab("budget");
    setPurchaseAmount("");
    setPurchaseTitle("");
  }

  function updateRequiredExpense(id: string, patch: Partial<RequiredExpense>) {
    setBudgetDraft((draft) => ({
      ...draft,
      requiredExpenses: draft.requiredExpenses.map((expense) => (expense.id === id ? { ...expense, ...patch } : expense)),
    }));
  }

  function removeRequiredExpense(id: string) {
    setBudgetDraft((draft) => ({
      ...draft,
      requiredExpenses: draft.requiredExpenses.filter((expense) => expense.id !== id),
    }));
  }

  function copyPreviousRequiredExpenses() {
    if (!previousRequiredAvailable) return;
    setBudgetDraft((draft) => ({
      ...draft,
      requiredExpenses: copyableRequiredExpenses.map((expense) => ({ ...expense, id: crypto.randomUUID() })),
    }));
  }

  const visibleTabs = budgetConfigured ? tabs : tabs.filter((tab) => tab.id === "budget");

  return (
    <main className={`app-shell ${budgetConfigured ? "" : "setup-shell"}`}>
      <header className="topbar">
        <div>
          <p className="eyebrow">{budgetConfigured ? "Мобильный бюджет" : "Первичная настройка"}</p>
          <h1>Семейные расходы</h1>
        </div>
        <button className="icon-button" type="button" aria-label="Очистить данные" onClick={resetData}>
          &#8635;
        </button>
      </header>

      {budgetConfigured && (
        <section className="summary" aria-label="Сводка бюджета">
          <div className="summary-main">
            <span>
              {today.toLocaleDateString("ru-RU", {
                day: "numeric",
                month: "long",
              })}
            </span>
            <strong className={todayData.balance < 0 ? "summary-danger" : undefined}>
              {formatMoney(todayData.balance)}
            </strong>
            <small>Перенос с прошлого дня: {formatMoney(todayData.carryIn)}</small>
            <div className="summary-progress" aria-label="Использовано бюджета">
              <span style={{ width: `${spendProgress}%` }} />
            </div>
          </div>
          <div className="summary-grid">
            <SummaryItem label="В день" value={formatMoney(calculation.baseDaily)} />
            <SummaryItem label="Потрачено" value={formatMoney(calculation.monthSpent)} />
            <SummaryItem label="До конца" value={`${daysLeft} дн.`} />
            <SummaryItem label="На период" value={formatMoney(calculation.spendable)} />
          </div>
          <div className="period-strip">
            <span>
              {calculation.startedAt.toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}
            </span>
            <div className="period-track">
              <span style={{ width: `${periodProgress}%` }} />
            </div>
            <span>
              {calculation.endsAt.toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}
            </span>
          </div>
        </section>
      )}

      <nav className="tabs" aria-label="Разделы">
        {visibleTabs.map((tab) => (
          <button
            className={`tab ${activeTab === tab.id ? "active" : ""}`}
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === "today" && budgetConfigured && (
        <section className="panel active">
          <form className="purchase-form" onSubmit={handlePurchaseSubmit}>
            <label>
              Сумма покупки
              <input
                inputMode="decimal"
                placeholder="Например, 850"
                required
                value={purchaseAmount}
                onChange={(event) => setPurchaseAmount(event.target.value)}
              />
            </label>
            <label>
              Комментарий
              <input
                maxLength={40}
                placeholder="Продукты, такси, кофе"
                value={purchaseTitle}
                onChange={(event) => setPurchaseTitle(event.target.value)}
              />
            </label>
            <button className="primary-button" type="submit">
              Добавить покупку
            </button>
          </form>

          <div className="section-heading">
            <h2>Покупки за день</h2>
            <span>{formatMoney(todayData.spent)}</span>
          </div>
          {todayPurchases.length === 0 ? (
            <div className="empty-state">Покупок за сегодня пока нет.</div>
          ) : (
            <ul className="purchase-list">
              {todayPurchases.map((purchase) => (
                <li className="purchase-item" key={purchase.id}>
                  <div className="purchase-meta">
                    <span className="purchase-title">{purchase.title || "Покупка"}</span>
                    <span className="purchase-time">
                      {new Date(purchase.createdAt).toLocaleTimeString("ru-RU", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <strong className="purchase-amount">{formatMoney(purchase.amount)}</strong>
                  <button
                    className="delete-button"
                    type="button"
                    aria-label="Удалить покупку"
                    onClick={() => deletePurchase(purchase.id)}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {activeTab === "budget" && (
        <section className="panel active">
          {!budgetConfigured && <div className="empty-state setup-state">Сначала внесите зарплату, дату ее получения, обязательные расходы и сумму накоплений.</div>}
          <form className="budget-form" onSubmit={handleBudgetSubmit}>
            <MoneyInput
              label="Зарплата"
              placeholder="120000"
              value={budgetDraft.salary}
              onChange={(salary) => setBudgetDraft((draft) => ({ ...draft, salary }))}
            />
            <label>
              Дата получения зарплаты
              <input
                type="date"
                required
                value={budgetDraft.startedAt}
                onChange={(event) => setBudgetDraft((draft) => ({ ...draft, startedAt: event.target.value }))}
              />
            </label>

            <div className="required-expenses">
              <div className="section-heading compact">
                <h2>Обязательные расходы</h2>
                <span>{formatMoney(budgetDraft.requiredExpenses.reduce((sum, expense) => sum + expense.amount, 0))}</span>
              </div>
              {budgetDraft.requiredExpenses.map((expense) => (
                <div className="expense-row" key={expense.id}>
                  <input
                    maxLength={36}
                    placeholder="Аренда, кредит, связь"
                    value={expense.title}
                    onChange={(event) => updateRequiredExpense(expense.id, { title: event.target.value })}
                  />
                  <input
                    inputMode="decimal"
                    placeholder="25000"
                    value={expense.amount || ""}
                    onChange={(event) => updateRequiredExpense(expense.id, { amount: parseMoney(event.target.value) })}
                  />
                  <button
                    className="delete-button"
                    type="button"
                    aria-label="Удалить обязательный расход"
                    onClick={() => removeRequiredExpense(expense.id)}
                  >
                    ×
                  </button>
                </div>
              ))}
              <div className="inline-actions">
                <button className="secondary-button" type="button" onClick={() => setBudgetDraft((draft) => ({ ...draft, requiredExpenses: [...draft.requiredExpenses, newExpense()] }))}>
                  Добавить
                </button>
                <button className="secondary-button" type="button" disabled={!previousRequiredAvailable} onClick={copyPreviousRequiredExpenses}>
                  Скопировать прошлый месяц
                </button>
              </div>
            </div>

            <MoneyInput
              label="Хочу отложить"
              placeholder="20000"
              value={budgetDraft.saving}
              onChange={(saving) => setBudgetDraft((draft) => ({ ...draft, saving }))}
            />
            <button className="primary-button" type="submit">
              {budgetConfigured ? "Сохранить бюджет" : "Перейти к тратам"}
            </button>
          </form>

          <div className="formula">
            <span>Расчет периода</span>
            <p>
              {budgetDraft.salary > 0
                ? `${formatMoney(budgetDraft.salary)} - ${formatMoney(budgetDraft.requiredExpenses.reduce((sum, expense) => sum + expense.amount, 0))} - ${formatMoney(budgetDraft.saving)}. Период считается с даты зарплаты на один месяц.`
                : "Введите стартовые данные, чтобы увидеть дневной лимит."}
            </p>
          </div>
        </section>
      )}

      {activeTab === "history" && budgetConfigured && (
        <section className="panel active">
          <div className="section-heading">
            <h2>Дни периода</h2>
            <span>
              {calculation.startedAt.toLocaleDateString("ru-RU", { day: "numeric", month: "short" })} -{" "}
              {calculation.endsAt.toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}
            </span>
          </div>
          <ol className="day-list">
            {calculation.days.map((day) => (
              <li className="day-item" key={day.key}>
                <div className="day-meta">
                  <span className="day-title">
                    {day.key === todayKey
                      ? "Сегодня"
                      : day.date.toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}
                  </span>
                  <span className="day-subtitle">
                    Старт {formatMoney(day.start)} · покупки {formatMoney(day.spent)}
                  </span>
                </div>
                <strong className={`day-balance ${day.balance < 0 ? "negative" : "positive"}`}>
                  {formatMoney(day.balance)}
                </strong>
              </li>
            ))}
          </ol>
        </section>
      )}
    </main>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function MoneyInput({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label>
      {label}
      <input
        inputMode="decimal"
        placeholder={placeholder}
        value={value || ""}
        onChange={(event) => onChange(parseMoney(event.target.value))}
      />
    </label>
  );
}
