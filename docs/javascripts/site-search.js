let catalog;

document.querySelectorAll("[data-site-search]").forEach(ui => {
  const form = ui.querySelector("form");
  const input = form.elements.q;
  const scope = ui.querySelector("[name=all]");
  const results = ui.querySelector("[data-search-results]");
  const status = ui.querySelector("[data-search-status]");
  const retry = ui.querySelector("[data-search-retry]");
  const english = ui.dataset.language === "en";
  const base = new URL(ui.dataset.base, location.href);
  const allResults = ui.querySelector("[data-search-all]");
  let timer;
  let revision = 0;

  const normalize = text => text.normalize("NFKC").toLowerCase();

  function loadCatalog() {
    catalog ??= fetch(ui.dataset.catalog).then(response => {
      if (!response.ok) throw new Error(response.statusText);
      return response.json();
    }).then(pages => pages.map(page => ({
      ...page,
      titleKey: normalize(page.title),
      categoryKey: normalize(page.category),
      sections: page.sections.map(section => ({
        ...section, key: normalize(section.heading + " " + section.text)
      }))
    }))).catch(error => {
      catalog = undefined;
      throw error;
    });
    return catalog;
  }

  function match(page, words) {
    let score = 0;
    let bestSection;
    let bestScore = 0;
    for (const word of words) {
      const title = page.titleKey.includes(word);
      const category = page.categoryKey.includes(word);
      const found = page.sections.some(section => section.key.includes(word));
      if (!title && !category && !found) return null;
      score += title ? 10 : category ? 5 : 1;
    }
    for (const section of page.sections) {
      const hits = words.filter(word => section.key.includes(word)).length;
      if (hits > bestScore) {
        bestSection = section;
        bestScore = hits;
      }
    }
    return {page, score, section: bestSection};
  }

  function snippet(text, words) {
    const key = normalize(text);
    const matchAt = words.map(word => key.indexOf(word)).filter(index => index >= 0);
    const start = Math.max(0, (matchAt.length ? Math.min(...matchAt) : 0) - 28);
    const excerpt = text.slice(start, start + 150).trim();
    return (start ? "…" : "") + excerpt + (start + 150 < text.length ? "…" : "");
  }

  function render({page, section}, words) {
    const item = document.createElement("li");
    const heading = document.createElement("h2");
    const link = document.createElement("a");
    link.href = new URL(section?.anchor && !words.some(word => page.titleKey.includes(word))
      ? page.url + section.anchor : page.url, base);
    link.textContent = page.title;
    link.lang = page.language;
    heading.append(link);
    item.append(heading);

    const meta = document.createElement("p");
    meta.className = "search-result-meta";
    meta.textContent = [page.date, page.category, scope.checked && (page.language === "en" ? "English" : "中文")]
      .filter(Boolean).join(" · ");
    if (meta.textContent) item.append(meta);

    const description = document.createElement("p");
    description.textContent = snippet(section?.text || page.sections[0]?.text || "", words);
    if (description.textContent) item.append(description);
    return item;
  }

  async function search() {
    const request = ++revision;
    const words = normalize(input.value.trim()).split(/\s+/).filter(Boolean);
    results.replaceChildren();
    if (allResults) allResults.hidden = true;
    retry.hidden = true;
    if (!words.length) {
      status.textContent = "";
      return;
    }
    status.textContent = english ? "Searching…" : "正在搜索…";
    try {
      const pages = await loadCatalog();
      if (request !== revision) return;
      const matches = pages.filter(page => scope.checked || page.language === ui.dataset.language)
        .map(page => match(page, words)).filter(Boolean)
        .sort((a, b) => b.score - a.score || b.page.date.localeCompare(a.page.date));
      status.textContent = matches.length
        ? (english ? `${matches.length} results` : `找到 ${matches.length} 条结果`)
        : (english ? "No results. Try a shorter query." : "没有找到结果。试试更短的关键词。");
      const visible = allResults ? matches.slice(0, 6) : matches;
      results.replaceChildren(...visible.map(item => render(item, words)));
      if (allResults && matches.length) {
        const url = new URL(form.action);
        url.searchParams.set("q", input.value.trim());
        allResults.href = url.href;
        allResults.hidden = false;
      }
    } catch {
      if (request !== revision) return;
      status.textContent = english ? "Could not load the search index." : "搜索索引加载失败。";
      retry.hidden = false;
    }
  }

  function saveQuery() {
    if (allResults) return;
    const url = new URL(location.href);
    url.search = new URLSearchParams([
      ...(input.value.trim() ? [["q", input.value.trim()]] : []),
      ...(scope.checked ? [["all", "1"]] : [])
    ]);
    history.replaceState(history.state, "", url);
  }

  function schedule() {
    clearTimeout(timer);
    revision += 1;
    saveQuery();
    timer = setTimeout(search, 200);
  }

  input.addEventListener("input", event => {
    if (!event.isComposing) schedule();
  });
  input.addEventListener("compositionend", schedule);
  scope.addEventListener("change", schedule);
  form.addEventListener("submit", event => {
    event.preventDefault();
    clearTimeout(timer);
    saveQuery();
    search();
  });
  form.addEventListener("reset", () => {
    scope.checked = false;
    setTimeout(schedule, 0);
  });
  retry.addEventListener("click", search);
  if (allResults) return;
  const query = new URLSearchParams(location.search);
  input.value = query.get("q") || "";
  scope.checked = query.get("all") === "1";
  if (matchMedia("(pointer: fine)").matches && !input.value) input.focus();
  search();
});
