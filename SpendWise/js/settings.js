(function () {
  "use strict";
  const store = window.SpendWiseStore;
  const ui = window.SpendWise;
  populateSettings();

  document.getElementById("profile-form").addEventListener("submit", function (event) {
    event.preventDefault();
    const name = document.getElementById("display-name").value.trim();
    const email = document.getElementById("display-email").value.trim().toLowerCase();
    if (!name || !email) {
      document.getElementById("display-name").focus();
      ui.toast("Enter a name and a valid email address.", "error");
      return;
    }
    try { store.saveSettings({ name: name, email: email, profileComplete: true }); ui.toast("Profile updated."); }
    catch (error) { ui.toast(error.message || "Could not save your profile.", "error"); }
  });
  document.getElementById("preferences-form").addEventListener("submit", function (event) {
    event.preventDefault();
    try {
      store.saveSettings({
        currency: document.getElementById("currency-select").value,
        theme: document.getElementById("theme-select").value
      });
      ui.toast("Preferences saved.");
    } catch (error) { ui.toast(error.message || "Could not save preferences.", "error"); }
  });
  document.getElementById("export-csv").addEventListener("click", exportCsv);
  document.getElementById("export-json").addEventListener("click", exportJson);
  document.getElementById("reset-data").addEventListener("click", function () {
    if (!window.confirm("Reset SpendWise? All stored transactions, budgets, goals and settings will be permanently deleted.")) return;
    try {
      store.reset();
      document.getElementById("display-name").value = "";
      document.getElementById("currency-select").value = "INR";
      document.getElementById("theme-select").value = "light";
      ui.toast("All application data has been reset.");
    } catch (error) { ui.toast(error.message || "Could not reset application data.", "error"); }
  });
  window.addEventListener("spendwise:datachange", populateSettings);
  window.addEventListener("spendwise:externalchange", populateSettings);

  function populateSettings() {
    const current = store.read();
    document.getElementById("display-name").value = current.settings.name || "";
    document.getElementById("display-email").value = current.settings.email || "";
    document.getElementById("currency-select").value = current.settings.currency || "INR";
    document.getElementById("theme-select").value = current.settings.theme || "light";
  }

  function exportCsv() {
    const transactions = store.read().transactions;
    const headers = ["ID", "Title", "Amount", "Type", "Category", "Date", "Description"];
    const rows = transactions.map(function (item) {
      return [item.id, item.title, item.amount, item.type, item.category, item.date, item.description || ""];
    });
    const csv = [headers].concat(rows).map(function (row) { return row.map(csvCell).join(","); }).join("\r\n");
    download("\uFEFF" + csv, "spendwise-transactions.csv", "text/csv;charset=utf-8");
    ui.toast("Transaction CSV exported.");
  }

  function csvCell(value) {
    let text = String(value == null ? "" : value);
    if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }
  function exportJson() {
    download(JSON.stringify(store.read(), null, 2), "spendwise-data.json", "application/json");
    ui.toast("Application data exported.");
  }
  function download(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }
}());
