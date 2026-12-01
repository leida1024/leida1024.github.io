// Mark the section being read in the table of contents beside the article.
(() => {
  const toc = document.querySelector(".site-desktop-toc");
  if (!toc) return;

  const sections = Array.from(toc.querySelectorAll("a"), link => ({
    link,
    heading: document.getElementById(decodeURIComponent(link.hash.slice(1)))
  })).filter(section => section.heading);
  let current;
  let queued = false;

  function update() {
    queued = false;
    const line = 120;
    const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
    const passed = sections.filter(section => section.heading.getBoundingClientRect().top <= line);
    const next = atEnd ? sections.at(-1) : passed.at(-1);
    if (next === current) return;
    current?.link.removeAttribute("aria-current");
    current = next;
    if (!current) return;
    current.link.setAttribute("aria-current", "location");
    const box = toc.getBoundingClientRect();
    const item = current.link.getBoundingClientRect();
    if (item.top < box.top) toc.scrollTop -= box.top - item.top;
    if (item.bottom > box.bottom) toc.scrollTop += item.bottom - box.bottom;
  }

  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  }

  addEventListener("scroll", queue, {passive: true});
  addEventListener("resize", queue);
  update();
})();
