const THEME_STORAGE_KEY = "grocery_theme_preference";

const THEME_ICONS = {
  auto: `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3v18"/><path d="M12 12l6.36-6.36"/><path d="M12 17l4.95-4.95"/></svg>`,
  light: `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`,
  dark: `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`
};

const THEME_LABELS = {
  auto: "ערכת נושא: אוטומטי (מערכת)",
  light: "ערכת נושא: בהיר",
  dark: "ערכת נושא: כהה"
};

export function createGroceryTheme({ root, icon, label, toggle, getStorage }) {
  let modeInUse = "auto";

  function applyThemePreference(mode) {
    const validMode = ["auto", "light", "dark"].includes(mode) ? mode : "auto";
    modeInUse = validMode;
    root.dataset.theme = validMode;
    icon.innerHTML = THEME_ICONS[validMode];
    label.textContent = THEME_LABELS[validMode].split(": ")[1];
    toggle.title = THEME_LABELS[validMode];
    toggle.setAttribute("aria-label", THEME_LABELS[validMode]);
    try {
      getStorage()?.setItem(THEME_STORAGE_KEY, validMode);
    } catch (_) {}
  }

  function initThemePreference() {
    let saved = "auto";
    try {
      saved = getStorage()?.getItem(THEME_STORAGE_KEY) || "auto";
    } catch (_) {}
    applyThemePreference(saved);
  }

  function cycleThemePreference() {
    const order = ["auto", "light", "dark"];
    const next = order[(order.indexOf(modeInUse) + 1) % order.length];
    applyThemePreference(next);
  }

  return { init: initThemePreference, cycle: cycleThemePreference };
}
