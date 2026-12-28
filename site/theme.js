(() => {
  const root = document.documentElement,
    key = "noetica-theme";
  function apply(value) {
    const dark = value === "dark";
    root.dataset.theme = dark ? "dark" : "light";
    const button = document.getElementById("theme");
    if (!button) return;
    button.title = dark ? "Switch to light mode" : "Switch to dark mode";
    button.setAttribute("aria-label", button.title);
    button.innerHTML =
      '<svg width="19" height="19" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' +
      (dark
        ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>'
        : '<path d="M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z"/>') +
      "</svg>";
    window.dispatchEvent(new Event("themechange"));
  }
  function restore() {
    let value = "light";
    try {
      value = localStorage.getItem(key);
    } catch {}
    apply(value);
  }
  restore();
  document.addEventListener("DOMContentLoaded", () => {
    restore();
    document.getElementById("theme").onclick = () => {
      apply(root.dataset.theme === "dark" ? "light" : "dark");
      try {
        localStorage.setItem(key, root.dataset.theme);
      } catch {}
    };
  });
  window.addEventListener("storage", (e) => {
    if (!e.key || e.key === key) restore();
  });
  window.addEventListener("pageshow", restore);
})();
