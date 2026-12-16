(function () {
  "use strict";
  const store = window.SpendWiseStore;
  const ui = window.SpendWise;
  const dialog = document.getElementById("goal-dialog");
  const form = document.getElementById("goal-form");
  const contributionDialog = document.getElementById("contribution-dialog");
  const contributionForm = document.getElementById("contribution-form");
  ui.setAmountCurrency(["#goal-target-currency", "#goal-saved-currency", "#contribution-currency"]);
  document.getElementById("new-goal").addEventListener("click", openNew);
  document.getElementById("empty-new-goal").addEventListener("click", openNew);
  document.querySelectorAll("[data-close-dialog]").forEach(function (button) {
    button.addEventListener("click", function () { button.closest("dialog").close(); });
  });
  ["active-goals", "completed-goals"].forEach(function (id) {
    document.getElementById(id).addEventListener("click", function (event) {
      const button = event.target.closest("[data-action]");
      if (!button) return;
      const goal = store.read().goals.find(function (item) { return item.id === button.dataset.id; });
      if (!goal) return;
      if (button.dataset.action === "edit") openEdit(goal);
      if (button.dataset.action === "contribute") openContribution(goal);
      if (button.dataset.action === "delete" && window.confirm("Delete this savings goal?")) {
        try { store.deleteGoal(goal.id); ui.toast("Savings goal deleted."); }
        catch (error) { ui.toast(error.message || "Could not delete the goal.", "error"); }
      }
    });
  });
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    const target = Number(document.getElementById("goal-target").value);
    const saved = Number(document.getElementById("goal-saved").value);
    const targetDate = document.getElementById("goal-date").value;
    if (!Number.isFinite(target) || target <= 0 || !Number.isFinite(saved) || saved < 0 || saved > target || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      ui.toast("Enter a valid target date, a target above zero, and savings between zero and the target.", "error");
      return;
    }
    try {
      store.saveGoal({
        id: document.getElementById("goal-id").value || undefined,
        name: document.getElementById("goal-name").value.trim(),
        target: target,
        saved: saved,
        targetDate: targetDate,
        description: document.getElementById("goal-description").value.trim()
      });
      dialog.close();
      ui.toast("Savings goal saved.");
    } catch (error) { ui.toast(error.message || "Could not save this goal.", "error"); }
  });
  contributionForm.addEventListener("submit", function (event) {
    event.preventDefault();
    const amount = Number(document.getElementById("contribution-amount").value);
    const id = document.getElementById("contribution-goal-id").value;
    const goal = store.read().goals.find(function (item) { return item.id === id; });
    if (!goal || !Number.isFinite(amount) || amount < 0 || amount > Number(goal.target)) {
      ui.toast("Enter a saved amount between zero and the goal target.", "error");
      return;
    }
    try {
      store.saveGoal(Object.assign({}, goal, { saved: amount }));
      contributionDialog.close();
      ui.toast("Savings progress updated.");
    } catch (error) { ui.toast(error.message || "Could not update savings.", "error"); }
  });
  window.addEventListener("spendwise:datachange", render);
  window.addEventListener("spendwise:externalchange", render);
  render();

  function openNew() {
    form.reset();
    document.getElementById("goal-id").value = "";
    document.getElementById("goal-saved").value = "0";
    document.getElementById("goal-dialog-title").textContent = "Create savings goal";
    dialog.showModal();
  }
  function openEdit(goal) {
    document.getElementById("goal-id").value = goal.id;
    document.getElementById("goal-name").value = goal.name;
    document.getElementById("goal-target").value = goal.target;
    document.getElementById("goal-saved").value = goal.saved;
    document.getElementById("goal-date").value = goal.targetDate || "";
    document.getElementById("goal-description").value = goal.description || "";
    document.getElementById("goal-dialog-title").textContent = "Edit savings goal";
    dialog.showModal();
  }
  function openContribution(goal) {
    document.getElementById("contribution-goal-id").value = goal.id;
    document.getElementById("contribution-goal-name").textContent = goal.name;
    document.getElementById("contribution-amount").value = goal.saved;
    document.getElementById("contribution-amount").max = goal.target;
    contributionDialog.showModal();
  }
  function render() {
    const goals = store.read().goals.slice().sort(function (a, b) {
      return (a.targetDate || "9999-12-31").localeCompare(b.targetDate || "9999-12-31");
    });
    const active = goals.filter(function (goal) { return Number(goal.saved) < Number(goal.target); });
    const completed = goals.filter(function (goal) { return Number(goal.saved) >= Number(goal.target); });
    const targetTotal = goals.reduce(function (sum, goal) { return sum + Number(goal.target); }, 0);
    const savedTotal = goals.reduce(function (sum, goal) { return sum + Math.min(Number(goal.saved), Number(goal.target)); }, 0);
    document.getElementById("goal-summary").innerHTML = '<div><span>Total saved toward goals</span><strong>' + store.formatMoney(savedTotal) + '</strong></div><div><span>Across ' + goals.length + (goals.length === 1 ? " goal" : " goals") + '</span><strong>' + store.formatMoney(targetTotal) + ' <small>targeted</small></strong></div><div class="goal-summary-progress"><span class="progress-track"><span style="width:' + (targetTotal ? Math.min(100, savedTotal / targetTotal * 100) : 0) + '%"></span></span><small>' + (targetTotal ? Math.round(savedTotal / targetTotal * 100) : 0) + '% of all targets</small></div>';
    document.getElementById("active-goal-count").textContent = active.length + (active.length === 1 ? " goal" : " goals");
    document.getElementById("completed-goal-count").textContent = completed.length + (completed.length === 1 ? " goal" : " goals");
    document.getElementById("active-goals").innerHTML = active.map(function (goal) { return card(goal, false); }).join("");
    document.getElementById("completed-goals").innerHTML = completed.map(function (goal) { return card(goal, true); }).join("");
    document.getElementById("goals-empty").classList.toggle("hidden", goals.length > 0);
    document.querySelector(".section-heading").classList.toggle("hidden", goals.length === 0);
    document.querySelector(".completed-heading").classList.toggle("hidden", completed.length === 0);
  }
  function card(goal, isComplete) {
    const percent = Math.min(100, Math.round(Number(goal.saved) / Number(goal.target) * 100));
    const remaining = Math.max(0, Number(goal.target) - Number(goal.saved));
    const dateLine = goal.targetDate ? "Target " + ui.formatDate(goal.targetDate) : "No target date";
    return '<article class="goal-card panel ' + (isComplete ? "goal-complete" : "") + '"><div class="goal-card-top"><span class="goal-symbol">' + (isComplete ? "✓" : "◎") + '</span><div class="card-actions"><button class="icon-button" data-action="edit" data-id="' + ui.escapeHtml(goal.id) + '" aria-label="Edit ' + ui.escapeHtml(goal.name) + '">✎</button><button class="icon-button delete-icon" data-action="delete" data-id="' + ui.escapeHtml(goal.id) + '" aria-label="Delete ' + ui.escapeHtml(goal.name) + '">×</button></div></div><h3>' + ui.escapeHtml(goal.name) + '</h3><p class="goal-description">' + (goal.description ? ui.escapeHtml(goal.description) : "A little progress, consistently.") + '</p><div class="goal-money"><strong>' + store.formatMoney(goal.saved) + '</strong><span>of ' + store.formatMoney(goal.target) + '</span></div><div class="progress-track large-progress"><span class="' + (isComplete ? "complete-progress" : "") + '" style="width:' + percent + '%"></span></div><div class="goal-progress-caption"><span>' + percent + '% complete</span><span>' + (isComplete ? "Goal reached" : store.formatMoney(remaining) + " to go") + '</span></div><div class="goal-card-footer"><span>' + ui.escapeHtml(dateLine) + '</span>' + (isComplete ? '<span class="complete-label">Completed</span>' : '<button class="text-link" data-action="contribute" data-id="' + ui.escapeHtml(goal.id) + '">Update saved amount ↗</button>') + '</div></article>';
  }
}());
