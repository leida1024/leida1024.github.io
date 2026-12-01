(() => {
  const root = document.querySelector("[data-moments]");
  const dialog = document.querySelector(".lightbox");
  const photos = Array.from(root.querySelectorAll("[data-photo]"));
  const picture = dialog.querySelector("img");
  const [previous, next] = dialog.querySelectorAll("[data-step]");
  let set = [];
  let at = 0;
  let opener;

  root.querySelectorAll("[data-view-button]").forEach(button => button.addEventListener("click", () => {
    root.dataset.view = button.dataset.viewButton;
    root.querySelectorAll("[data-view-button]").forEach(other => {
      other.setAttribute("aria-pressed", String(other === button));
    });
  }));

  function show(index) {
    at = Math.max(0, Math.min(index, set.length - 1));
    const link = set[at];
    picture.src = link.href;
    picture.alt = link.querySelector("img").alt;
    dialog.querySelector("span[data-caption]").textContent = link.dataset.caption;
    dialog.querySelector("[data-position]").textContent = `${link.dataset.date} · ${at + 1} / ${set.length}`;
    previous.hidden = at === 0;
    next.hidden = at === set.length - 1;
  }

  // The feed steps through one entry. The wall steps through every photo.
  root.addEventListener("click", event => {
    const link = event.target.closest("[data-photo]");
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    opener = link;
    set = root.dataset.view === "wall" ? photos : photos.filter(other => other.parentNode === link.parentNode);
    show(set.indexOf(link));
    dialog.showModal();
  });

  dialog.querySelectorAll("[data-step]").forEach(button => {
    button.addEventListener("click", () => show(at + Number(button.dataset.step)));
  });
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft") show(at - 1);
    if (event.key === "ArrowRight") show(at + 1);
  });
  dialog.addEventListener("close", () => opener?.focus({preventScroll: true}));

  let startX;
  let startY;
  dialog.addEventListener("touchstart", event => { [startX, startY] = [event.touches[0].clientX, event.touches[0].clientY]; }, {passive: true});
  dialog.addEventListener("touchend", event => {
    const x = event.changedTouches[0].clientX - startX;
    const y = event.changedTouches[0].clientY - startY;
    if (Math.abs(x) > 48 && Math.abs(x) > Math.abs(y)) show(at + (x < 0 ? 1 : -1));
  });
})();
