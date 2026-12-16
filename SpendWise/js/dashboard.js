(function () {
  "use strict";
  const store = window.SpendWiseStore;
  const ui = window.SpendWise;
  const colors = ["#6e63d9", "#36a58a", "#e7a34e", "#d66c80", "#4b8ac6", "#9b6ac1", "#59a7a5", "#e17b4f", "#718096", "#d2b445", "#8b91a3"];
  let charts = [];

  function render() {
    const data = store.read();
    const now = new Date();
    const month = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
    const current = store.totalsForMonth(data.transactions, month);
    const monthLabel = new Intl.DateTimeFormat(undefined, { month: "long" }).format(now);
    const currentMonth = document.getElementById("current-month");
    if (currentMonth) currentMonth.textContent = monthLabel;
    const greeting = document.getElementById("greeting-name");
    if (greeting) greeting.textContent = data.settings.name ? data.settings.name.split(/\s+/)[0] : "there";
    const incomeEl = document.getElementById("total-income");
    if (incomeEl) incomeEl.textContent = store.formatMoney(current.income);
    document.getElementById("total-expenses").textContent = store.formatMoney(current.expenses);
    document.getElementById("available-balance").textContent = store.formatMoney(store.sum(data.transactions, "income") - store.sum(data.transactions, "expense"));
    document.getElementById("total-savings").textContent = store.formatMoney(data.goals.reduce(function (sum, goal) { return sum + Number(goal.saved || 0); }, 0));
    renderRecent(data);
    renderBudgets(data, month);
    renderCharts(data, month);
  }

  function renderRecent(data) {
    const container = document.getElementById("recent-transactions");
    const list = data.transactions.slice().sort(function (a, b) { return b.date.localeCompare(a.date) || String(b.id).localeCompare(String(a.id)); }).slice(0, 5);
    if (!list.length) {
      container.innerHTML = '<div class="inline-empty"><span>↔</span><p>Your recent transactions will show up here.</p><a href="add-transaction.html">Add your first transaction →</a></div>';
      return;
    }
    container.innerHTML = list.map(function (item) {
      const income = item.type === "income";
      return '<div class="recent-row"><span class="category-icon ' + (income ? "category-income" : "") + '">' + (income ? "↙" : categoryIcon(item.category)) + '</span><div class="recent-description"><strong>' + ui.escapeHtml(item.title) + '</strong><small>' + ui.escapeHtml(item.category) + ' · ' + ui.formatDate(item.date) + '</small></div><strong class="recent-amount ' + (income ? "positive-text" : "") + '">' + (income ? "+" : "−") + store.formatMoney(item.amount) + '</strong></div>';
    }).join("");
  }

  function categoryIcon(category) {
    const icons = { Food: "◉", Shopping: "▣", Transportation: "↗", Rent: "⌂", Bills: "▤", Healthcare: "✚", Entertainment: "♪", Education: "▱", Travel: "✈", Groceries: "⌑", Other: "·" };
    return icons[category] || "·";
  }

  function renderBudgets(data, month) {
    const container = document.getElementById("dashboard-budgets");
    const budgets = data.budgets.filter(function (item) { return item.month === month; }).slice(0, 4);
    if (!budgets.length) {
      container.innerHTML = '<div class="inline-empty"><span>◷</span><p>No budgets set for this month.</p><a href="budgets.html">Create a monthly budget →</a></div>';
      return;
    }
    container.innerHTML = budgets.map(function (budget) {
      const spent = store.getBudgetSpent(data, budget);
      const ratio = budget.amount > 0 ? spent / budget.amount : 0;
      const percent = Math.min(100, Math.round(ratio * 100));
      const status = ratio >= 1 ? "over" : ratio >= 0.8 ? "warning" : "";
      const remaining = Number(budget.amount) - spent;
      return '<div class="budget-row"><div class="budget-row-top"><strong>' + ui.escapeHtml(budget.category) + '</strong><span class="' + (remaining < 0 ? "negative-text" : "") + '">' + (remaining < 0 ? "Over by " + store.formatMoney(Math.abs(remaining)) : store.formatMoney(remaining) + " left") + '</span></div><div class="progress-track"><span class="' + status + '" style="width:' + percent + '%"></span></div><small>' + store.formatMoney(spent) + ' of ' + store.formatMoney(budget.amount) + '</small></div>';
    }).join("");
  }

  function renderCharts(data, month) {
    if (typeof Chart === "undefined") return;
    charts.forEach(function (chart) { chart.destroy(); });
    charts = [];
    const labels = [];
    const income = [];
    const expenses = [];
    const trends = [];
    for (let offset = 5; offset >= 0; offset -= 1) {
      const date = new Date();
      date.setDate(1);
      date.setMonth(date.getMonth() - offset);
      const key = date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
      const totals = store.totalsForMonth(data.transactions, key);
      labels.push(new Intl.DateTimeFormat(undefined, { month: "short" }).format(date));
      income.push(totals.income);
      expenses.push(totals.expenses);
      trends.push(totals.expenses);
    }
    const hasCashflow = income.some(Boolean) || expenses.some(Boolean);
    document.getElementById("income-expense-chart").classList.toggle("hidden", !hasCashflow);
    document.getElementById("income-expense-empty").classList.toggle("hidden", hasCashflow);
    if (hasCashflow) charts.push(new Chart(document.getElementById("income-expense-chart"), {
      type: "bar",
      data: { labels: labels, datasets: [{ label: "Income", data: income, backgroundColor: "#4b8f79", borderRadius: 5 }, { label: "Expenses", data: expenses, backgroundColor: "#7770d8", borderRadius: 5 }] },
      options: chartOptions()
    }));
    const byCategory = store.categorySpending(data.transactions, month);
    const categoryNames = Object.keys(byCategory);
    document.getElementById("category-chart").classList.toggle("hidden", !categoryNames.length);
    document.getElementById("category-empty").classList.toggle("hidden", Boolean(categoryNames.length));
    if (categoryNames.length) {
      charts.push(new Chart(document.getElementById("category-chart"), { type: "doughnut", data: { labels: categoryNames, datasets: [{ data: categoryNames.map(function (name) { return byCategory[name]; }), backgroundColor: colors, borderWidth: 0, hoverOffset: 4 }] }, options: { responsive: true, maintainAspectRatio: false, cutout: "72%", plugins: { legend: { display: false } } } }));
      document.getElementById("category-legend").innerHTML = categoryNames.slice(0, 5).map(function (name, index) {
        return '<div><span style="background:' + colors[index % colors.length] + '"></span>' + ui.escapeHtml(name) + '<strong>' + store.formatMoney(byCategory[name]) + '</strong></div>';
      }).join("");
    } else document.getElementById("category-legend").innerHTML = "";
    const hasTrend = trends.some(Boolean);
    document.getElementById("spending-trend-chart").classList.toggle("hidden", !hasTrend);
    document.getElementById("trend-empty").classList.toggle("hidden", hasTrend);
    if (hasTrend) charts.push(new Chart(document.getElementById("spending-trend-chart"), { type: "line", data: { labels: labels, datasets: [{ label: "Expenses", data: trends, borderColor: "#7770d8", backgroundColor: "rgba(119,112,216,.12)", fill: true, tension: .35, pointRadius: 3 }] }, options: chartOptions() }));
  }

  function chartOptions() {
    return { responsive: true, maintainAspectRatio: false, interaction: { intersect: false, mode: "index" }, plugins: { legend: { position: "bottom", labels: { usePointStyle: true, boxWidth: 7, padding: 18 } } }, scales: { x: { grid: { display: false }, border: { display: false } }, y: { beginAtZero: true, grid: { color: "rgba(130,140,160,.12)" }, border: { display: false }, ticks: { maxTicksLimit: 5, callback: function (value) { return Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(value); } } } } };
  }

  document.addEventListener("DOMContentLoaded", render);
  window.addEventListener("spendwise:datachange", render);
  window.addEventListener("spendwise:externalchange", render);
}());
