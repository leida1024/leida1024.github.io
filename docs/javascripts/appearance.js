(() => {
  const system = matchMedia("(prefers-color-scheme: dark)");
  const key = "leida-appearance";
  let preference = "system";
  try {
    preference = localStorage.getItem(key) || preference;
  } catch {
    // The page can still follow the system with storage disabled.
  }

  function apply() {
    const dark = preference === "dark" || (preference === "system" && system.matches);
    document.body.dataset.mdColorScheme = dark ? "slate" : "default";
    document.querySelectorAll("[data-appearance]").forEach(select => {
      select.value = preference;
    });
  }

  apply();
  document.addEventListener("DOMContentLoaded", apply);
  system.addEventListener("change", apply);
  document.addEventListener("change", event => {
    if (!event.target.matches("[data-appearance]")) return;
    preference = event.target.value;
    try {
      localStorage.setItem(key, preference);
    } catch {
      // The preference still applies until this page closes.
    }
    apply();
  });

  document.addEventListener("DOMContentLoaded", () => {
    const search = document.querySelector(".site-search");
    document.addEventListener("keydown", event => {
      if (event.defaultPrevented || event.key !== "/" || event.ctrlKey || event.metaKey
          || event.altKey || event.target.closest("input, textarea, select, [contenteditable]")) return;
      if (!search) return;
      event.preventDefault();
      const input = document.querySelector(".site-search-form input");
      if (input) input.focus();
      else location.href = search.href;
    });
    const menu = document.querySelector(".site-menu");
    if (!menu) return;
    const summary = menu.querySelector("summary");
    const close = () => {
      menu.open = false;
      summary.focus();
    };
    menu.querySelector("[data-close-menu]").addEventListener("click", close);
    menu.addEventListener("toggle", () => {
      if (menu.open) menu.querySelector(".site-menu__panel a").focus();
    });
    menu.addEventListener("keydown", event => {
      if (menu.open && event.key === "Escape") {
        event.preventDefault();
        close();
      }
    });
  });
})();
