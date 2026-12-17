export const THEME_STORAGE_KEY = "theme";
export const THEME_CHANGE_EVENT = "themechange";

/**
 * Runs in <head> before the first paint, so the page never flashes the wrong theme.
 * It also follows the operating system while the choice is "system".
 */
export const themeScript = `(() => {
  const media = matchMedia("(prefers-color-scheme: dark)");
  const apply = () => {
    let t = null;
    try { t = localStorage.getItem("${THEME_STORAGE_KEY}"); } catch {}
    const dark = t === "dark" || (t !== "light" && media.matches);
    document.documentElement.classList.toggle("dark", dark);
  };
  apply();
  media.addEventListener("change", apply);
  addEventListener("${THEME_CHANGE_EVENT}", apply);
})();`;
