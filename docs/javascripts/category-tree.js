(() => {
  const initializeCategoryControls = () => {
    document.querySelectorAll("[data-category-controls]").forEach(controls => {
      if (controls.dataset.initialized === "true") return;

      const tree = controls.closest("[data-category-tree]");
      if (!tree) return;

      const setExpanded = expanded => {
        tree.querySelectorAll("details[data-category-branch]").forEach(branch => {
          branch.open = expanded;
        });
      };

      controls.querySelector("[data-category-expand]")?.addEventListener("click", () => {
        setExpanded(true);
      });
      controls.querySelector("[data-category-collapse]")?.addEventListener("click", () => {
        setExpanded(false);
      });
      controls.dataset.initialized = "true";
    });
  };

  const showCurrentArticle = () => {
    const current = document.querySelector(".site-sidebar .tree-group [aria-current=page]");
    const sidebar = current?.closest(".site-sidebar");
    // The narrow drawer starts with the site sections, so leave it at the top.
    if (!sidebar || matchMedia("(max-width: 60.99em)").matches) return;
    const offset = current.getBoundingClientRect().top - sidebar.getBoundingClientRect().top;
    if (offset > sidebar.clientHeight * 0.8) sidebar.scrollTop += offset - sidebar.clientHeight / 2;
  };
  document.addEventListener("DOMContentLoaded", showCurrentArticle);

  if (typeof document$ !== "undefined") {
    document$.subscribe(initializeCategoryControls);
  } else {
    document.addEventListener("DOMContentLoaded", initializeCategoryControls);
  }
})();
