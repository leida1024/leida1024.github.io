document.querySelectorAll("[data-profile-photos]").forEach(gallery => {
  const track = gallery.querySelector(".profile-photos__track");
  const slides = Array.from(track.children);
  const controls = gallery.querySelector(".profile-photos__controls");
  const previous = controls.querySelector("[data-photo-prev]");
  const next = controls.querySelector("[data-photo-next]");
  const position = controls.querySelector("[data-photo-position]");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let current = 0;

  function update() {
    current = slides.reduce((nearest, slide, index) => {
      const left = track.getBoundingClientRect().left;
      return Math.abs(slide.getBoundingClientRect().left - left) <
        Math.abs(slides[nearest].getBoundingClientRect().left - left) ? index : nearest;
    }, 0);
    position.textContent = `${current + 1} / ${slides.length}`;
    previous.setAttribute("aria-disabled", String(current === 0));
    next.setAttribute("aria-disabled", String(current === slides.length - 1));
  }

  function move(step) {
    const slide = slides[current + step];
    if (!slide) return;
    track.scrollTo({
      left: track.scrollLeft + slide.getBoundingClientRect().left - track.getBoundingClientRect().left,
      behavior: reducedMotion.matches ? "instant" : "smooth"
    });
  }

  previous.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));
  track.addEventListener("keydown", event => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    move(event.key === "ArrowLeft" ? -1 : 1);
  });
  track.addEventListener("scroll", update, { passive: true });
  controls.hidden = false;
  update();
});
