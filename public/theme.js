/* Light / dark mode. Dark is the default; the choice is remembered on this device.
   Loaded in <head> so the right theme is set before anything is drawn. */
(function () {
  "use strict";
  const KEY = "fridgi-theme";
  const root = document.documentElement;
  let theme = "dark";
  try { if (localStorage.getItem(KEY) === "light") theme = "light"; } catch (e) {}

  const SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4"/></svg>';
  const MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>';
  // The button shows what you'll switch TO.
  const label = () => (theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
  const inner = (withText) => (theme === "dark" ? SUN : MOON) + (withText ? `<span>${theme === "dark" ? "Light mode" : "Dark mode"}</span>` : "");

  function apply() {
    root.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === "dark" ? "#000000" : "#f2f2f7";
    document.querySelectorAll("[data-theme-toggle]").forEach((b) => {
      b.innerHTML = inner(b.dataset.themeToggle === "text");
      b.setAttribute("aria-label", label());
      b.title = label();
    });
  }
  window.FridgiTheme = {
    button: () => `<button type="button" class="themebtn" data-theme-toggle="icon" aria-label="${label()}" title="${label()}">${inner(false)}</button>`,
    toggle() {
      theme = theme === "dark" ? "light" : "dark";
      try { localStorage.setItem(KEY, theme); } catch (e) {}
      apply();
    },
  };
  document.addEventListener("click", (e) => { if (e.target.closest("[data-theme-toggle]")) window.FridgiTheme.toggle(); });
  document.addEventListener("DOMContentLoaded", apply);
  apply();
})();
