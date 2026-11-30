(() => {
  const initializePostFilter = () => {
    const feed = document.querySelector(".home-feed");
    const control = feed?.querySelector("[data-post-category]");
    if (!control || !control.hidden) return;

    const posts = Array.from(feed.querySelectorAll(":scope > .md-post--excerpt"));
    const status = feed.querySelector("[data-post-status]");
    const categoryLabels = new Map();
    const categoriesByPost = posts.map(post =>
      Array.from(post.querySelectorAll("[data-post-category-key]"), link => {
        const key = link.dataset.postCategoryKey;
        categoryLabels.set(key, link.textContent.trim());
        return key;
      })
    );

    const options = Array.from(categoryLabels)
      .sort(([, first], [, second]) => first.localeCompare(second, "zh-CN"));
    options.forEach(([key, label]) => control.add(new Option(label, key)));

    const update = () => {
      let visible = 0;
      posts.forEach((post, index) => {
        post.hidden = Boolean(control.value) && !categoriesByPost[index].includes(control.value);
        if (!post.hidden) visible += 1;
      });
      status.classList.toggle("home-feed-status--empty", visible === 0);
      status.textContent = visible ? `显示 ${visible} 篇文章` : "暂时没有文章。";
    };

    control.addEventListener("change", update);
    control.hidden = options.length === 0;
    update();
  };

  if (typeof document$ !== "undefined") {
    document$.subscribe(initializePostFilter);
  } else {
    document.addEventListener("DOMContentLoaded", initializePostFilter);
  }
})();
