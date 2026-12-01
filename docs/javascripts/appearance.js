(() => {
  const root = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)");
  const narrow = matchMedia("(max-width: 60.99em)");
  const text = root.lang.startsWith("en") ? {
    appearance: {system: "Following system. Switch to light", light: "Light. Switch to dark", dark: "Dark. Follow the system"},
    pin: {fixed: "Header is pinned. Switch to auto-hide", auto: "Header hides while scrolling down. Pin it"},
    open: "Show sidebar", close: "Hide sidebar"
  } : {
    appearance: {system: "外观跟随系统，点击切到浅色", light: "当前浅色，点击切到深色", dark: "当前深色，点击改为跟随系统"},
    pin: {fixed: "导航栏已固定，点击改为自动隐藏", auto: "导航栏向下滚动时自动隐藏，点击固定"},
    open: "展开侧栏", close: "收起侧栏"
  };

  // With storage disabled, choices last until the page closes.
  function read(key, allowed) {
    try {
      const value = localStorage.getItem(key);
      return allowed.includes(value) ? value : allowed[0];
    } catch {
      return allowed[0];
    }
  }
  function write(key, value) {
    try { localStorage.setItem(key, value); } catch { /* see read() */ }
  }

  let appearance = read("leida-appearance", ["system", "light", "dark"]);
  let pin = read("leida-nav-mode", ["auto", "fixed"]);
  // Wide screens remember the sidebar. Narrow screens use a drawer that starts closed.
  let wideSidebar = read("leida-sidebar", ["open", "closed"]);
  let drawerOpen = false;

  function paint() {
    const dark = appearance === "dark" || (appearance === "system" && system.matches);
    document.body.dataset.mdColorScheme = dark ? "slate" : "default";
    root.dataset.sidebar = narrow.matches ? (drawerOpen ? "open" : "closed") : wideSidebar;
    root.dataset.drawer = String(drawerOpen);
  }
  paint();

  document.addEventListener("DOMContentLoaded", () => {
    const header = document.querySelector(".site-header");
    const sidebar = document.querySelector(".site-sidebar");
    const toggle = document.querySelector("[data-sidebar-toggle]");
    const search = header.querySelector("[data-open-search]");
    const dialog = document.querySelector(".site-quick-search");

    function label(selector, state, title) {
      document.querySelectorAll(selector).forEach(button => {
        button.hidden = false;
        button.dataset.current = state;
        button.title = title;
        button.setAttribute("aria-label", title);
      });
    }

    function render() {
      paint();
      const open = root.dataset.sidebar === "open";
      label("[data-appearance]", appearance, text.appearance[appearance]);
      label("[data-site-pin]", pin, text.pin[pin]);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.title = open ? text.close : text.open;
      toggle.setAttribute("aria-label", toggle.title);
      if (pin === "fixed") root.dataset.headerHidden = "false";
    }

    render();
    system.addEventListener("change", render);
    narrow.addEventListener("change", () => {
      drawerOpen = false;
      render();
    });

    document.querySelectorAll("[data-appearance]").forEach(button => button.addEventListener("click", () => {
      appearance = {system: "light", light: "dark", dark: "system"}[appearance];
      write("leida-appearance", appearance);
      render();
    }));
    document.querySelectorAll("[data-site-pin]").forEach(button => button.addEventListener("click", () => {
      pin = pin === "fixed" ? "auto" : "fixed";
      write("leida-nav-mode", pin);
      render();
    }));

    function setSidebar(open) {
      if (narrow.matches) {
        drawerOpen = open;
      } else {
        wideSidebar = open ? "open" : "closed";
        write("leida-sidebar", wideSidebar);
      }
      render();
      if (narrow.matches) (open ? sidebar : toggle).focus({preventScroll: true});
    }

    toggle.addEventListener("click", () => setSidebar(root.dataset.sidebar !== "open"));
    document.querySelector("[data-sidebar-close]").addEventListener("click", () => setSidebar(false));
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && drawerOpen && !dialog.open) setSidebar(false);
    });

    // Offered when the reader turns back up. #top alone would leave a mark in the address.
    const toTop = document.querySelector(".site-top");
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    toTop.addEventListener("click", event => {
      scrollTo({top: 0, behavior: calm.matches ? "instant" : "smooth"});
      // A keyboard press has no click count. Continue from the start of the page.
      if (event.detail === 0) header.querySelector(".site-brand").focus({preventScroll: true});
    });

    let last = scrollY;
    addEventListener("scroll", () => {
      const now = scrollY;
      if (Math.abs(now - last) < 5) return;
      const busy = drawerOpen || dialog.open || header.querySelector(":focus-visible");
      root.dataset.headerHidden = String(pin === "auto" && !busy && now > 96 && now > last);
      toTop.hidden = !(now < last && now > 400);
      last = now;
    }, {passive: true});
    header.addEventListener("focusin", () => { root.dataset.headerHidden = "false"; });

    function openSearch() {
      const input = document.querySelector(".md-main .site-search-form input");
      if (input) {
        input.focus();
      } else if (!dialog.open) {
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
  });
})();
