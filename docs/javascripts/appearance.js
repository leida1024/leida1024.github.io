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
    const header = document.querySelector(".site-header");
    const search = header.querySelector("[data-open-search]");
    const pin = header.querySelector("[data-site-pin]");
    const dialog = document.querySelector(".site-quick-search");
    const menu = header.querySelector(".site-menu");
    const pinKey = "leida-nav-mode";

    function setPinned(pinned) {
      header.dataset.pinned = String(pinned);
      pin.setAttribute("aria-pressed", String(pinned));
    }

    try {
      setPinned(localStorage.getItem(pinKey) === "fixed");
    } catch {
      setPinned(false);
    }
    pin.addEventListener("click", () => {
      const pinned = pin.getAttribute("aria-pressed") === "false";
      setPinned(pinned);
      try {
        localStorage.setItem(pinKey, pinned ? "fixed" : "auto");
      } catch {
        // Apply the setting for this page even without storage.
      }
    });

    function openSearch() {
      const input = document.querySelector(".md-main .site-search-form input");
      if (input) {
        input.focus();
      } else if (!dialog.open) {
        menu.open = false;
        dialog.showModal();
      }
    }

    search.setAttribute("aria-haspopup", "dialog");
    search.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openSearch();
    });
    dialog.querySelector("[data-close-search]").addEventListener("click", () => dialog.close());
    dialog.addEventListener("keydown", event => {
      if (event.key === "Escape" && !event.isComposing) {
        event.preventDefault();
        event.stopPropagation();
        dialog.close();
      }
    });
    dialog.addEventListener("click", event => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
    });
    dialog.addEventListener("close", () => search.focus({preventScroll: true}));
    document.addEventListener("keydown", event => {
      if (event.defaultPrevented || event.key !== "/" || event.ctrlKey || event.metaKey
          || event.altKey || dialog.open || event.target.closest("input, textarea, select, [contenteditable]")) return;
      event.preventDefault();
      openSearch();
    });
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
