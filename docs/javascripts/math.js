document.querySelectorAll(".arithmatex").forEach(element => {
  const source = element.textContent;
  // arithmatex wraps inline math in \( \) and display math in \[ \].
  katex.render(source.slice(2, -2), element, {
    displayMode: source.startsWith("\\["),
    throwOnError: false
  });
});
