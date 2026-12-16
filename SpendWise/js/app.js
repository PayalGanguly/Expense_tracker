(function () {
  "use strict";
  const store = window.SpendWiseStore;

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }

  function toast(message, kind) {
    const region = document.getElementById("toast-region");
    if (!region) return;
    const item = document.createElement("div");
    item.className = "toast " + (kind || "success");
    item.textContent = message;
    region.appendChild(item);
    window.setTimeout(function () {
      item.classList.add("toast-out");
      window.setTimeout(function () { item.remove(); }, 250);
    }, 3200);
  }

  function updateShell() {
    const data = store.read();
    const name = data.settings.name || "Your account";
    const profileName = document.getElementById("profile-name");
    const avatar = document.getElementById("profile-avatar");
    if (profileName) profileName.textContent = name;
    if (avatar) avatar.textContent = (data.settings.name || "Y").trim().charAt(0).toUpperCase();
    document.body.dataset.theme = data.settings.theme === "dark" ? "dark" : "light";
    const dateEl = document.getElementById("today-label");
    if (dateEl) dateEl.textContent = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(new Date());
    document.querySelectorAll("[data-nav]").forEach(function (link) {
      if (link.dataset.nav === document.body.dataset.page) link.classList.add("active");
      else link.classList.remove("active");
    });
    const menu = document.getElementById("menu-toggle");
    const sidebar = document.getElementById("sidebar");
    const scrim = document.getElementById("mobile-scrim");
    if (menu && sidebar && scrim) {
      menu.onclick = function () { sidebar.classList.toggle("sidebar-open"); scrim.classList.toggle("scrim-open"); };
      scrim.onclick = function () { sidebar.classList.remove("sidebar-open"); scrim.classList.remove("scrim-open"); };
    }
  }

  function setAmountCurrency(selectors) {
    const symbol = new Intl.NumberFormat(undefined, { style: "currency", currency: store.read().settings.currency, maximumFractionDigits: 0 })
      .formatToParts(0).find(function (part) { return part.type === "currency"; });
    selectors.forEach(function (selector) {
      const element = document.querySelector(selector);
      if (element && symbol) element.textContent = symbol.value;
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    updateShell();
    const pendingToast = sessionStorage.getItem("spendwise_flash");
    if (pendingToast) {
      sessionStorage.removeItem("spendwise_flash");
      const notice = JSON.parse(pendingToast);
      toast(notice.message, notice.kind);
    }
  });
  window.addEventListener("spendwise:datachange", updateShell);
  window.addEventListener("storage", function (event) {
    if (event.key === store.key) {
      updateShell();
      window.dispatchEvent(new CustomEvent("spendwise:externalchange"));
    }
  });
  window.SpendWise = {
    escapeHtml: escapeHtml,
    toast: toast,
    flash: function (message, kind) {
      sessionStorage.setItem("spendwise_flash", JSON.stringify({ message: message, kind: kind || "success" }));
    },
    updateShell: updateShell,
    setAmountCurrency: setAmountCurrency,
    formatDate: function (value) {
      if (!value) return "—";
      const parts = value.split("-").map(Number);
      return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(new Date(parts[0], parts[1] - 1, parts[2]));
    }
  };
}());
