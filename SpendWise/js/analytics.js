(function () {
  "use strict";
  const store = window.SpendWiseStore;
  const ui = window.SpendWise;
  const colors = ["#6e63d9", "#36a58a", "#e7a34e", "#d66c80", "#4b8ac6", "#9b6ac1", "#59a7a5", "#e17b4f", "#718096", "#d2b445", "#8b91a3"];
  const periodSelect = document.getElementById("analytics-period");
  const monthInput = document.getElementById("analytics-month");
  const fromInput = document.getElementById("analytics-from");
  const toInput = document.getElementById("analytics-to");
  let charts = [];
  const now = new Date();
  monthInput.value = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");

  [periodSelect, monthInput, fromInput, toInput].forEach(function (element) {
    element.addEventListener("change", render);
  });
  window.addEventListener("spendwise:datachange", render);
  window.addEventListener("spendwise:externalchange", render);
  render();

  function getRange() {
    const type = periodSelect.value;
    if (type === "all") return { start: "", end: "", label: "All time" };
    if (type === "year") {
      const year = new Date().getFullYear();
      return { start: year + "-01-01", end: year + "-12-31", label: String(year) };
    }
    if (type === "custom") return { start: fromInput.value, end: toInput.value, label: "Selected range" };
    const month = monthInput.value || store.monthKey(new Date().toISOString());
    const parts = month.split("-").map(Number);
    const lastDay = new Date(parts[0], parts[1], 0).getDate();
    return { start: month + "-01", end: month + "-" + String(lastDay).padStart(2, "0"), label: new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(new Date(parts[0], parts[1] - 1, 1)) };
  }

  function render() {
    const type = periodSelect.value;
    document.getElementById("month-field").classList.toggle("hidden", type !== "month");
    document.getElementById("from-field").classList.toggle("hidden", type !== "custom");
    document.getElementById("to-field").classList.toggle("hidden", type !== "custom");
    const range = getRange();
    const data = store.read();
    const filtered = data.transactions.filter(function (item) {
      return (!range.start || item.date >= range.start) && (!range.end || item.date <= range.end);
    });
    const income = store.sum(filtered, "income");
    const expenses = store.sum(filtered, "expense");
    const savings = income - expenses;
    document.getElementById("report-income").textContent = store.formatMoney(income);
    document.getElementById("report-expenses").textContent = store.formatMoney(expenses);
    document.getElementById("report-savings").textContent = store.formatMoney(savings);
    document.getElementById("report-savings").classList.toggle("negative-text", savings < 0);
    document.getElementById("report-rate").textContent = income ? (savings / income * 100).toFixed(1) + "%" : "—";
    renderCharts(filtered, range);
    renderCategoryList(filtered);
    renderInsights(data.transactions, filtered, range, type);
  }

  function renderCharts(filtered, range) {
    if (typeof Chart === "undefined") return;
    charts.forEach(function (chart) { chart.destroy(); });
    charts = [];
    const grouped = groupMonths(filtered);
    const keys = monthKeysForPeriod(range, grouped);
    const labels = keys.map(labelMonth);
    const monthlyIncome = keys.map(function (key) { return grouped[key] ? grouped[key].income : 0; });
    const monthlyExpenses = keys.map(function (key) { return grouped[key] ? grouped[key].expense : 0; });
    const cashHasData = monthlyIncome.some(Boolean) || monthlyExpenses.some(Boolean);
    showChart("analytics-cashflow", "cashflow-empty", cashHasData);
    if (cashHasData) charts.push(new Chart(document.getElementById("analytics-cashflow"), {
      type: "bar",
      data: { labels: labels, datasets: [{ label: "Income", data: monthlyIncome, backgroundColor: "#4b8f79", borderRadius: 5 }, { label: "Expenses", data: monthlyExpenses, backgroundColor: "#7770d8", borderRadius: 5 }] },
      options: chartOptions()
    }));
    const categories = store.categorySpending(filtered);
    const names = Object.keys(categories);
    showChart("analytics-categories", "analytics-category-empty", names.length > 0);
    if (names.length) charts.push(new Chart(document.getElementById("analytics-categories"), {
      type: "doughnut",
      data: { labels: names, datasets: [{ data: names.map(function (name) { return categories[name]; }), backgroundColor: colors, borderWidth: 0 }] },
      options: { responsive: true, maintainAspectRatio: false, cutout: "68%", plugins: { legend: { position: "bottom", labels: { usePointStyle: true, boxWidth: 7 } } } }
    }));
    const trendHasData = monthlyExpenses.some(Boolean);
    showChart("analytics-trend", "analytics-trend-empty", trendHasData);
    if (trendHasData) charts.push(new Chart(document.getElementById("analytics-trend"), {
      type: "line",
      data: { labels: labels, datasets: [{ label: "Expenses", data: monthlyExpenses, borderColor: "#7770d8", backgroundColor: "rgba(119,112,216,.12)", fill: true, tension: .35, pointRadius: 3 }] },
      options: chartOptions()
    }));
  }

  function renderCategoryList(filtered) {
    const categories = store.categorySpending(filtered);
    const names = Object.keys(categories).sort(function (a, b) { return categories[b] - categories[a]; });
    const total = names.reduce(function (sum, name) { return sum + categories[name]; }, 0);
    document.getElementById("analytics-category-list").innerHTML = names.slice(0, 6).map(function (name, index) {
      const percent = total ? categories[name] / total * 100 : 0;
      return '<div class="analytics-category-row"><span class="category-color" style="background:' + colors[index % colors.length] + '"></span><span>' + ui.escapeHtml(name) + '</span><strong>' + store.formatMoney(categories[name]) + '</strong><small>' + percent.toFixed(0) + '%</small></div>';
    }).join("");
  }

  function renderInsights(allTransactions, filtered, range, period) {
    const categories = store.categorySpending(filtered);
    const ranked = Object.keys(categories).sort(function (a, b) { return categories[b] - categories[a]; });
    const income = store.sum(filtered, "income");
    const expense = store.sum(filtered, "expense");
    let comparison = "Add more history to compare periods.";
    const previous = previousPeriod(allTransactions, range, period);
    if (previous) {
      const previousExpense = store.sum(previous, "expense");
      if (previousExpense === 0 && expense === 0) comparison = "No expenses in either period.";
      else if (previousExpense === 0) comparison = "Expenses were " + store.formatMoney(expense) + " in this period; there were none in the previous period.";
      else {
        const change = (expense - previousExpense) / previousExpense * 100;
        comparison = Math.abs(change) < .05 ? "Spending was about the same as the previous period." : Math.abs(change).toFixed(1) + "% " + (change > 0 ? "higher" : "lower") + " in spending than the previous period.";
      }
    }
    const highlight = ranked.length ? "<strong>" + ui.escapeHtml(ranked[0]) + "</strong><span>" + store.formatMoney(categories[ranked[0]]) + " spent</span>" : "<strong>No spending yet</strong><span>Expenses will appear here.</span>";
    document.getElementById("analytics-insights").innerHTML = '<div class="insight-item"><span class="insight-icon">⌑</span><div><small>Highest spending category</small>' + highlight + '</div></div><div class="insight-item"><span class="insight-icon">↕</span><div><small>Month-on-month comparison</small><strong>' + ui.escapeHtml(comparison) + '</strong><span>' + ui.escapeHtml(range.label) + '</span></div></div><div class="insight-item"><span class="insight-icon">✦</span><div><small>Net result</small><strong class="' + (income - expense < 0 ? "negative-text" : "positive-text") + '">' + store.formatMoney(income - expense) + '</strong><span>Income less expenses</span></div></div>';
  }

  function previousPeriod(all, range, period) {
    if (period === "all" || !range.start || !range.end || range.start > range.end) return null;
    const start = new Date(range.start + "T00:00:00");
    const end = new Date(range.end + "T00:00:00");
    if (period === "month") {
      const previousStart = new Date(start.getFullYear(), start.getMonth() - 1, 1);
      const previousEnd = new Date(start.getFullYear(), start.getMonth(), 0);
      start.setTime(previousStart.getTime());
      end.setTime(previousEnd.getTime());
    } else {
      const length = Math.round((end - start) / 86400000) + 1;
      end.setDate(start.getDate() - 1);
      start.setDate(start.getDate() - length);
    }
    const startKey = dateKey(start);
    const endKey = dateKey(end);
    return all.filter(function (item) { return item.date >= startKey && item.date <= endKey; });
  }

  function monthKeysForPeriod(range, grouped) {
    if (!range.start || !range.end || range.start > range.end) return Object.keys(grouped).sort().slice(-12);
    const start = new Date(range.start.slice(0, 7) + "-01T00:00:00");
    const end = new Date(range.end.slice(0, 7) + "-01T00:00:00");
    const keys = [];
    while (start <= end && keys.length < 24) {
      keys.push(store.monthKey(dateKey(start)));
      start.setMonth(start.getMonth() + 1);
    }
    return keys;
  }

  function groupMonths(items) {
    return items.reduce(function (groups, item) {
      const key = store.monthKey(item.date);
      if (!groups[key]) groups[key] = { income: 0, expense: 0 };
      groups[key][item.type] += Number(item.amount || 0);
      return groups;
    }, {});
  }
  function labelMonth(key) {
    const parts = key.split("-").map(Number);
    return new Intl.DateTimeFormat(undefined, { month: "short", year: "2-digit" }).format(new Date(parts[0], parts[1] - 1, 1));
  }
  function dateKey(date) {
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
  }
  function showChart(canvasId, emptyId, hasData) {
    document.getElementById(canvasId).classList.toggle("hidden", !hasData);
    document.getElementById(emptyId).classList.toggle("hidden", hasData);
  }
  function chartOptions() {
    return { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom", labels: { usePointStyle: true, boxWidth: 7, padding: 18 } } }, scales: { x: { grid: { display: false }, border: { display: false } }, y: { beginAtZero: true, grid: { color: "rgba(130,140,160,.12)" }, border: { display: false }, ticks: { maxTicksLimit: 5, callback: function (value) { return Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(value); } } } } };
  }
}());
