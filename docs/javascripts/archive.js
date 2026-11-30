const months = Array.from(document.querySelectorAll(".archive-month"));
const archiveState = history.state?.archiveMonths;
if (archiveState) months.forEach(month => {
  month.open = archiveState.includes(month.id);
});

function revealArchiveAnchor() {
  const target = document.getElementById(location.hash.slice(1));
  if (target?.matches(".archive-month")) {
    target.open = true;
    target.scrollIntoView();
  }
}

revealArchiveAnchor();
window.addEventListener("hashchange", revealArchiveAnchor);
months.forEach(month => month.addEventListener("toggle", () => {
  history.replaceState({
    ...history.state,
    archiveMonths: months.filter(item => item.open).map(item => item.id)
  }, "");
}));
