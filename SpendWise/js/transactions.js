(function () {
  "use strict";
  const store = window.SpendWiseStore;
  const ui = window.SpendWise;
  const page = document.body.dataset.page;

  if (page === "add") {
    initializeForm();
    return;
  }
  initializeList();

  function initializeForm() {
    const form = document.getElementById("transaction-form");
    const params = new URLSearchParams(window.location.search);
    const transactionId = params.get("edit");
    const typeRadios = Array.from(form.querySelectorAll('input[name="type"]'));
    const categorySelect = document.getElementById("category");
    const dateInput = document.getElementById("date");
    const today = new Date();
    dateInput.value = today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0") + "-" + String(today.getDate()).padStart(2, "0");

    function updateCategories(selected) {
      const type = form.querySelector('input[name="type"]:checked').value;
      const categories = type === "income" ? store.incomeCategories : store.expenseCategories;
      categorySelect.innerHTML = '<option value="">Select a category</option>' + categories.map(function (item) {
        return '<option value="' + ui.escapeHtml(item) + '">' + ui.escapeHtml(item) + "</option>";
      }).join("");
      if (selected && categories.indexOf(selected) !== -1) categorySelect.value = selected;
    }

    typeRadios.forEach(function (radio) { radio.addEventListener("change", function () { updateCategories(""); }); });
    updateCategories("");
    ui.setAmountCurrency(["#amount-currency"]);

    if (transactionId) {
      const existing = store.read().transactions.find(function (item) { return item.id === transactionId; });
      if (!existing) {
        ui.toast("That transaction could not be found.", "error");
        window.setTimeout(function () { window.location.href = "transactions.html"; }, 900);
        return;
      }
      document.getElementById("transaction-heading").textContent = "Edit transaction";
      document.getElementById("transaction-id").value = existing.id;
      document.getElementById("title").value = existing.title;
      document.getElementById("amount").value = existing.amount;
      document.getElementById("date").value = existing.date;
      document.getElementById("description").value = existing.description || "";
      typeRadios.forEach(function (radio) { radio.checked = radio.value === existing.type; });
      updateCategories(existing.category);
      document.getElementById("save-transaction").innerHTML = "Save changes <span>→</span>";
    } else if (params.get("type") === "income") {
      typeRadios.forEach(function (radio) { radio.checked = radio.value === "income"; });
      updateCategories("");
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      clearErrors();
      const title = document.getElementById("title").value.trim();
      const amount = Number(document.getElementById("amount").value);
      const type = form.querySelector('input[name="type"]:checked').value;
      const category = categorySelect.value;
      const date = dateInput.value;
      let valid = true;
      if (!title) { fieldError("title", "Enter a transaction title."); valid = false; }
      if (!Number.isFinite(amount) || amount <= 0) { fieldError("amount", "Amount must be greater than zero."); valid = false; }
      if (!category || (type === "income" ? store.incomeCategories : store.expenseCategories).indexOf(category) < 0) { fieldError("category", "Choose a valid category."); valid = false; }
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(new Date(date + "T00:00:00").getTime())) { fieldError("date", "Choose a valid transaction date."); valid = false; }
      if (!valid) return;
      try {
        store.saveTransaction({
          id: document.getElementById("transaction-id").value || undefined,
          title: title,
          amount: amount,
          type: type,
          category: category,
          date: date,
          description: document.getElementById("description").value.trim()
        });
        ui.flash(transactionId ? "Transaction updated." : "Transaction saved.");
        window.location.href = "transactions.html";
      } catch (error) {
        ui.toast(error.message || "Could not save this transaction.", "error");
      }
    });

    function fieldError(field, message) {
      document.getElementById(field + "-error").textContent = message;
      document.getElementById(field).setAttribute("aria-invalid", "true");
    }
    function clearErrors() {
      ["title", "amount", "category", "date"].forEach(function (field) {
        document.getElementById(field + "-error").textContent = "";
        document.getElementById(field).removeAttribute("aria-invalid");
      });
    }
  }

  function initializeList() {
    const search = document.getElementById("search-input");
    if (!search) return;
    const categorySelect = document.getElementById("category-filter");
    const allCategories = Array.from(new Set(store.incomeCategories.concat(store.expenseCategories)));
    categorySelect.innerHTML += allCategories.map(function (item) { return '<option value="' + ui.escapeHtml(item) + '">' + ui.escapeHtml(item) + "</option>"; }).join("");
    ["search-input", "type-filter", "category-filter", "date-from", "date-to", "sort-filter"].forEach(function (id) {
      const element = document.getElementById(id);
      element.addEventListener("input", render);
      element.addEventListener("change", render);
    });
    document.getElementById("clear-filters").addEventListener("click", function () {
      search.value = "";
      document.getElementById("type-filter").value = "all";
      categorySelect.value = "all";
      document.getElementById("date-from").value = "";
      document.getElementById("date-to").value = "";
      document.getElementById("sort-filter").value = "newest";
      render();
    });
    document.getElementById("transaction-table-body").addEventListener("click", function (event) {
      const action = event.target.closest("[data-action]");
      if (!action) return;
      const id = action.dataset.id;
      if (action.dataset.action === "edit") window.location.href = "add-transaction.html?edit=" + encodeURIComponent(id);
      if (action.dataset.action === "delete" && window.confirm("Delete this transaction? This action cannot be undone.")) {
        try { store.deleteTransaction(id); ui.toast("Transaction deleted."); }
        catch (error) { ui.toast(error.message || "Could not delete the transaction.", "error"); }
      }
    });
    render();
    window.addEventListener("spendwise:datachange", render);
    window.addEventListener("spendwise:externalchange", render);

    function render() {
      const data = store.read();
      const from = document.getElementById("date-from").value;
      const to = document.getElementById("date-to").value;
      const type = document.getElementById("type-filter").value;
      const category = categorySelect.value;
      const query = search.value.trim().toLocaleLowerCase();
      let filtered = data.transactions.filter(function (item) {
        return (!query || item.title.toLocaleLowerCase().includes(query)) &&
          (type === "all" || item.type === type) &&
          (category === "all" || item.category === category) &&
          (!from || item.date >= from) && (!to || item.date <= to);
      });
      const sort = document.getElementById("sort-filter").value;
      filtered.sort(function (a, b) {
        if (sort === "oldest") return a.date.localeCompare(b.date);
        if (sort === "highest") return Number(b.amount) - Number(a.amount);
        if (sort === "lowest") return Number(a.amount) - Number(b.amount);
        return b.date.localeCompare(a.date);
      });
      const expenses = store.sum(filtered, "expense");
      const income = store.sum(filtered, "income");
      document.getElementById("filtered-income").textContent = store.formatMoney(income);
      document.getElementById("filtered-expenses").textContent = store.formatMoney(expenses);
      document.getElementById("result-count").textContent = filtered.length + (filtered.length === 1 ? " transaction" : " transactions");
      const body = document.getElementById("transaction-table-body");
      const empty = document.getElementById("transaction-empty");
      body.innerHTML = filtered.map(function (item) {
        const isIncome = item.type === "income";
        const desc = item.description ? '<small class="table-description">' + ui.escapeHtml(item.description) + "</small>" : "";
        return '<tr><td><div class="table-title"><span class="category-icon ' + (isIncome ? "category-income" : "") + '">' + (isIncome ? "↙" : "•") + '</span><div><strong>' + ui.escapeHtml(item.title) + "</strong>" + desc + '</div></div></td><td>' + ui.escapeHtml(item.category) + '</td><td>' + ui.formatDate(item.date) + '</td><td><span class="type-badge ' + (isIncome ? "income-badge" : "expense-badge") + '">' + (isIncome ? "Income" : "Expense") + '</span></td><td class="align-right amount-cell ' + (isIncome ? "positive-text" : "") + '">' + (isIncome ? "+" : "−") + store.formatMoney(item.amount) + '</td><td class="align-right action-cell"><button class="icon-button" data-action="edit" data-id="' + ui.escapeHtml(item.id) + '" aria-label="Edit ' + ui.escapeHtml(item.title) + '">✎</button><button class="icon-button delete-icon" data-action="delete" data-id="' + ui.escapeHtml(item.id) + '" aria-label="Delete ' + ui.escapeHtml(item.title) + '">×</button></td></tr>';
      }).join("");
      empty.classList.toggle("hidden", filtered.length > 0);
    }
  }
}());
