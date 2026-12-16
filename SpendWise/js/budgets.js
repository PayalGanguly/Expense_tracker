(function () {
  "use strict";
  const store = window.SpendWiseStore;
  const ui = window.SpendWise;
  const monthInput = document.getElementById("budget-month");
  const dialog = document.getElementById("budget-dialog");
  const form = document.getElementById("budget-form");
  const categorySelect = document.getElementById("budget-category");
  const today = new Date();
  const thisMonth = today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0");
  monthInput.value = thisMonth;
  document.getElementById("budget-form-month").value = thisMonth;
  categorySelect.innerHTML = '<option value="">Select a category</option>' + store.expenseCategories.map(function (category) {
    return '<option value="' + ui.escapeHtml(category) + '">' + ui.escapeHtml(category) + "</option>";
  }).join("");
  ui.setAmountCurrency(["#budget-currency"]);
  document.getElementById("new-budget").addEventListener("click", openNew);
  document.getElementById("empty-new-budget").addEventListener("click", openNew);
  monthInput.addEventListener("change", render);
  document.querySelectorAll("[data-close-dialog]").forEach(function (button) { button.addEventListener("click", function () { dialog.close(); }); });
  document.getElementById("budget-list").addEventListener("click", function (event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const id = button.dataset.id;
    const budget = store.read().budgets.find(function (item) { return item.id === id; });
    if (!budget) return;
    if (button.dataset.action === "edit") openEdit(budget);
    if (button.dataset.action === "delete" && window.confirm("Delete this budget? Your transactions will not be affected.")) {
      try { store.deleteBudget(id); ui.toast("Budget deleted."); }
      catch (error) { ui.toast(error.message || "Could not delete the budget.", "error"); }
    }
  });
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    document.getElementById("budget-error").textContent = "";
    const amount = Number(document.getElementById("budget-amount").value);
    if (!Number.isFinite(amount) || amount <= 0) {
      document.getElementById("budget-error").textContent = "Budget amount must be greater than zero.";
      return;
    }
    try {
      store.saveBudget({
        id: document.getElementById("budget-id").value || undefined,
        month: document.getElementById("budget-form-month").value,
        category: categorySelect.value,
        amount: amount
      });
      dialog.close();
      monthInput.value = document.getElementById("budget-form-month").value;
      ui.toast("Budget saved.");
    } catch (error) {
      document.getElementById("budget-error").textContent = error.message || "Could not save this budget.";
    }
  });
  window.addEventListener("spendwise:datachange", render);
  window.addEventListener("spendwise:externalchange", render);
  render();

  function openNew() {
    form.reset();
    document.getElementById("budget-id").value = "";
    document.getElementById("budget-form-month").value = monthInput.value || thisMonth;
    document.getElementById("budget-dialog-title").textContent = "Create budget";
    document.getElementById("budget-error").textContent = "";
    dialog.showModal();
  }
  function openEdit(budget) {
    document.getElementById("budget-id").value = budget.id;
    document.getElementById("budget-form-month").value = budget.month;
    categorySelect.value = budget.category;
    document.getElementById("budget-amount").value = budget.amount;
    document.getElementById("budget-dialog-title").textContent = "Edit budget";
    document.getElementById("budget-error").textContent = "";
    dialog.showModal();
  }
  function render() {
    const data = store.read();
    const month = monthInput.value || thisMonth;
    const budgets = data.budgets.filter(function (item) { return item.month === month; }).sort(function (a, b) { return a.category.localeCompare(b.category); });
    const planned = budgets.reduce(function (total, item) { return total + Number(item.amount); }, 0);
    const spent = budgets.reduce(function (total, item) { return total + store.getBudgetSpent(data, item); }, 0);
    document.getElementById("budget-summary").innerHTML = '<article class="budget-summary-card"><span>Planned budget</span><strong>' + store.formatMoney(planned) + '</strong></article><article class="budget-summary-card"><span>Spent in budgeted categories</span><strong>' + store.formatMoney(spent) + '</strong></article><article class="budget-summary-card"><span>Remaining</span><strong class="' + (spent > planned ? "negative-text" : "") + '">' + store.formatMoney(planned - spent) + "</strong></article>";
    const list = document.getElementById("budget-list");
    list.innerHTML = budgets.map(function (budget) {
      const actual = store.getBudgetSpent(data, budget);
      const ratio = actual / Number(budget.amount);
      const remaining = Number(budget.amount) - actual;
      const level = ratio >= 1 ? "over" : ratio >= .8 ? "warning" : "";
      const pct = Math.round(ratio * 100);
      return '<article class="budget-card panel"><div class="budget-card-heading"><div><span class="category-icon">' + icon(budget.category) + '</span><div><h3>' + ui.escapeHtml(budget.category) + '</h3><small>' + ui.formatDate(budget.month + "-01").replace(/ 1,/, " 1,") + '</small></div></div><div class="card-actions"><button class="icon-button" data-action="edit" data-id="' + ui.escapeHtml(budget.id) + '" aria-label="Edit ' + ui.escapeHtml(budget.category) + ' budget">✎</button><button class="icon-button delete-icon" data-action="delete" data-id="' + ui.escapeHtml(budget.id) + '" aria-label="Delete ' + ui.escapeHtml(budget.category) + ' budget">×</button></div></div><div class="budget-card-numbers"><div><strong>' + store.formatMoney(actual) + '</strong><span>spent</span></div><div class="budget-remaining ' + (remaining < 0 ? "negative-text" : "") + '"><strong>' + store.formatMoney(Math.abs(remaining)) + '</strong><span>' + (remaining < 0 ? "over budget" : "remaining") + '</span></div></div><div class="progress-track large-progress"><span class="' + level + '" style="width:' + Math.min(100, pct) + '%"></span></div><div class="budget-card-footer"><span>' + pct + '% used</span><span>of ' + store.formatMoney(budget.amount) + '</span></div></article>';
    }).join("");
    document.getElementById("budget-empty").classList.toggle("hidden", budgets.length > 0);
  }
  function icon(category) {
    const icons = { Food: "◉", Shopping: "▣", Transportation: "↗", Rent: "⌂", Bills: "▤", Healthcare: "✚", Entertainment: "♪", Education: "▱", Travel: "✈", Groceries: "⌑" };
    return icons[category] || "·";
  }
}());
