(function () {
  "use strict";

  const KEY = "spendwise_v1";
  const INCOME_CATEGORIES = ["Salary", "Freelancing", "Business", "Investments", "Gifts", "Other"];
  const EXPENSE_CATEGORIES = ["Food", "Shopping", "Transportation", "Rent", "Bills", "Healthcare", "Entertainment", "Education", "Travel", "Groceries", "Other"];
  const CURRENCIES = { INR: "en-IN", USD: "en-US", EUR: "de-DE", GBP: "en-GB" };
  const defaults = {
    transactions: [],
    budgets: [],
    goals: [],
    settings: { name: "", email: "", profileComplete: false, currency: "INR", theme: "light" }
  };

  function read() {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredCopy(defaults);
    const data = JSON.parse(raw);
    return {
      transactions: Array.isArray(data.transactions) ? data.transactions : [],
      budgets: Array.isArray(data.budgets) ? data.budgets : [],
      goals: Array.isArray(data.goals) ? data.goals : [],
      settings: Object.assign({}, defaults.settings, data.settings || {})
    };
  }

  function structuredCopy(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function write(data) {
    localStorage.setItem(KEY, JSON.stringify(data));
    window.dispatchEvent(new CustomEvent("spendwise:datachange"));
  }

  function update(mutator) {
    const data = read();
    mutator(data);
    write(data);
    return data;
  }

  function makeId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
    return "sw-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  }

  function monthKey(date) {
    return String(date || "").slice(0, 7);
  }

  function formatMoney(amount, settings) {
    const prefs = settings || read().settings;
    const currency = CURRENCIES[prefs.currency] ? prefs.currency : "INR";
    return new Intl.NumberFormat(CURRENCIES[currency], {
      style: "currency", currency: currency, maximumFractionDigits: 2
    }).format(Number(amount) || 0);
  }

  function sum(transactions, type) {
    return transactions.filter(function (item) { return !type || item.type === type; })
      .reduce(function (total, item) { return total + Number(item.amount || 0); }, 0);
  }

  function totalsForMonth(transactions, month) {
    const matching = transactions.filter(function (item) { return monthKey(item.date) === month; });
    return { income: sum(matching, "income"), expenses: sum(matching, "expense"), transactions: matching };
  }

  function categorySpending(transactions, month) {
    const result = {};
    transactions.forEach(function (item) {
      if (item.type === "expense" && (!month || monthKey(item.date) === month)) {
        result[item.category] = (result[item.category] || 0) + Number(item.amount || 0);
      }
    });
    return result;
  }

  function getBudgetSpent(data, budget) {
    return sum(data.transactions.filter(function (item) {
      return item.type === "expense" && item.category === budget.category && monthKey(item.date) === budget.month;
    }), "expense");
  }

  function saveSettings(settings) {
    update(function (data) { data.settings = Object.assign({}, data.settings, settings); });
  }

  function saveTransaction(transaction) {
    let result;
    update(function (data) {
      if (transaction.id) {
        const index = data.transactions.findIndex(function (item) { return item.id === transaction.id; });
        if (index < 0) throw new Error("This transaction no longer exists.");
        result = Object.assign({}, data.transactions[index], transaction);
        data.transactions[index] = result;
      } else {
        result = Object.assign({}, transaction, { id: makeId(), description: transaction.description || "" });
        data.transactions.push(result);
      }
    });
    return result;
  }

  function deleteTransaction(id) {
    update(function (data) {
      const before = data.transactions.length;
      data.transactions = data.transactions.filter(function (item) { return item.id !== id; });
      if (before === data.transactions.length) throw new Error("This transaction no longer exists.");
    });
  }

  function saveBudget(budget) {
    let result;
    update(function (data) {
      const duplicate = data.budgets.find(function (item) {
        return item.month === budget.month && item.category === budget.category && item.id !== budget.id;
      });
      if (duplicate) throw new Error("A budget already exists for this category and month.");
      if (budget.id) {
        const index = data.budgets.findIndex(function (item) { return item.id === budget.id; });
        if (index < 0) throw new Error("This budget no longer exists.");
        result = Object.assign({}, data.budgets[index], budget);
        data.budgets[index] = result;
      } else {
        result = Object.assign({}, budget, { id: makeId() });
        data.budgets.push(result);
      }
    });
    return result;
  }

  function deleteBudget(id) {
    update(function (data) {
      const before = data.budgets.length;
      data.budgets = data.budgets.filter(function (item) { return item.id !== id; });
      if (before === data.budgets.length) throw new Error("This budget no longer exists.");
    });
  }

  function saveGoal(goal) {
    let result;
    update(function (data) {
      if (goal.id) {
        const index = data.goals.findIndex(function (item) { return item.id === goal.id; });
        if (index < 0) throw new Error("This goal no longer exists.");
        result = Object.assign({}, data.goals[index], goal);
        data.goals[index] = result;
      } else {
        result = Object.assign({ saved: 0, description: "" }, goal, { id: makeId() });
        data.goals.push(result);
      }
    });
    return result;
  }

  function deleteGoal(id) {
    update(function (data) {
      const before = data.goals.length;
      data.goals = data.goals.filter(function (item) { return item.id !== id; });
      if (before === data.goals.length) throw new Error("This goal no longer exists.");
    });
  }

  function reset() {
    localStorage.removeItem(KEY);
    write(structuredCopy(defaults));
  }

  window.SpendWiseStore = {
    key: KEY,
    incomeCategories: INCOME_CATEGORIES,
    expenseCategories: EXPENSE_CATEGORIES,
    read: read,
    write: write,
    monthKey: monthKey,
    formatMoney: formatMoney,
    sum: sum,
    totalsForMonth: totalsForMonth,
    categorySpending: categorySpending,
    getBudgetSpent: getBudgetSpent,
    saveSettings: saveSettings,
    saveTransaction: saveTransaction,
    deleteTransaction: deleteTransaction,
    saveBudget: saveBudget,
    deleteBudget: deleteBudget,
    saveGoal: saveGoal,
    deleteGoal: deleteGoal,
    reset: reset
  };
}());
