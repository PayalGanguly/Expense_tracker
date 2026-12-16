(function () {
  "use strict";
  const store = window.SpendWiseStore;
  let profileGate = null;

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

  function updateAppState() {
    updateShell();
    syncProfileGate();
  }

  function syncProfileGate() {
    if (store.read().settings.profileComplete) {
      if (profileGate) profileGate.remove();
      profileGate = null;
      return;
    }
    if (profileGate) return;

    profileGate = document.createElement("section");
    profileGate.className = "profile-gate";
    profileGate.setAttribute("role", "dialog");
    profileGate.setAttribute("aria-modal", "true");
    profileGate.setAttribute("aria-labelledby", "profile-gate-title");
    profileGate.innerHTML = '<div class="profile-gate-card"><a class="brand profile-gate-brand" href="index.html"><span class="brand-mark">S</span><span>Spend<span class="brand-light">Wise</span></span></a><p class="eyebrow">YOUR FINANCES, YOUR WAY</p><h1 id="profile-gate-title">Create your local profile</h1><p class="profile-gate-intro">Add your name and email so SpendWise can personalize this browser.</p><form id="local-profile-form"><label class="field">Your name<input id="local-profile-name" name="name" type="text" maxlength="50" autocomplete="name" required></label><label class="field">Email address<input id="local-profile-email" name="email" type="email" maxlength="254" autocomplete="email" required></label><p class="profile-privacy-note">This is a local profile, not secure authentication. There is no password or email verification. Your profile and financial data stay in this browser and are not synced to other devices. Anyone using this browser can access them.</p><button class="button button-primary" type="submit">Continue to SpendWise <span>→</span></button></form></div>';
    document.body.appendChild(profileGate);
    const form = profileGate.querySelector("#local-profile-form");
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const name = profileGate.querySelector("#local-profile-name").value.trim();
      const email = profileGate.querySelector("#local-profile-email").value.trim().toLowerCase();
      if (!name || !email) {
        form.reportValidity();
        return;
      }
      try {
        store.saveSettings({ name: name, email: email, profileComplete: true });
        toast("Your local profile is ready.");
      } catch (error) {
        toast(error.message || "Could not save your profile.", "error");
      }
    });
    profileGate.querySelector("#local-profile-name").focus();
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
    syncProfileGate();
    const pendingToast = sessionStorage.getItem("spendwise_flash");
    if (pendingToast) {
      sessionStorage.removeItem("spendwise_flash");
      const notice = JSON.parse(pendingToast);
      toast(notice.message, notice.kind);
    }
  });
  window.addEventListener("spendwise:datachange", updateAppState);
  window.addEventListener("storage", function (event) {
    if (event.key === store.key) {
      updateAppState();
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
