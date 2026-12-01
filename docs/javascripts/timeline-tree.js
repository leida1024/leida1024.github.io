(() => {
  const initializeTimelineControls = () => {
    document.querySelectorAll("[data-timeline-controls]").forEach(controls => {
      if (controls.dataset.initialized === "true") return;

      const tree = controls.nextElementSibling;
      if (!tree?.matches("[data-timeline-tree]")) return;

      const revealTarget = () => {
        const target = document.getElementById(location.hash.slice(1));
        if (!target?.matches("details") || !tree.contains(target)) return;
        target.open = true;
        const year = target.closest(".timeline-tree__year");
        if (year) year.open = true;
        target.scrollIntoView();
      };
      revealTarget();
      window.addEventListener("hashchange", revealTarget);

      const setExpanded = expanded => {
        tree.querySelectorAll("details").forEach(branch => {
          branch.open = expanded;
        });
      };

      controls.querySelector("[data-timeline-expand]")?.addEventListener("click", () => {
        setExpanded(true);
      });
      controls.querySelector("[data-timeline-collapse]")?.addEventListener("click", () => {
        setExpanded(false);
      });
      controls.dataset.initialized = "true";
    });
  };

  if (typeof document$ !== "undefined") {
    document$.subscribe(initializeTimelineControls);
  } else {
    document.addEventListener("DOMContentLoaded", initializeTimelineControls);
  }
})();
