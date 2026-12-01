// Scrolling down first moves the profile in from the right, over the opening photo.
// The page stays pinned by position: sticky. Only the sideways position follows the scroll.
(() => {
  const stage = document.querySelector("[data-profile-stage]");
  const opening = stage.querySelector(".profile-stage__opening");
  const profile = stage.querySelector(".profile");
  const travel = stage.querySelector(".profile-stage__travel");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let progress = 0;
  let queued = false;

  function update() {
    queued = false;
    const length = travel.offsetHeight;
    progress = length ? Math.min(1, Math.max(0, -stage.getBoundingClientRect().top / length)) : 1;
    stage.style.setProperty("--p", progress.toFixed(4));
    // Fully covered or moved away: keep it out of the way of printing and of slow devices.
    opening.style.visibility = length && progress === 1 ? "hidden" : "visible";
  }

  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  }

  function setMotion() {
    stage.dataset.motion = still.matches ? "off" : "on";
    update();
  }

  // A link or button reached with the keyboard must be on screen.
  profile.addEventListener("focusin", () => {
    if (progress < 1) scrollTo({top: scrollY + stage.getBoundingClientRect().top + travel.offsetHeight, behavior: "instant"});
  });
  addEventListener("scroll", queue, {passive: true});
  addEventListener("resize", queue);
  still.addEventListener("change", setMotion);
  setMotion();
})();
