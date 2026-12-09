// To add a theme: add its name here, then add :root[data-theme='name'] in index.css.
export const themes = ['blue', 'brown', 'green', 'coral', 'dark'] as const;

export type Theme = (typeof themes)[number];

export function savedTheme(): Theme {
  const value = localStorage.getItem('bookit-theme');
  return themes.find((theme) => theme === value) ?? 'blue';
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  // Bootstrap needs this to draw its own icons (select arrows, close buttons) in dark mode.
  document.documentElement.dataset.bsTheme = theme === 'dark' ? 'dark' : 'light';
  localStorage.setItem('bookit-theme', theme);
}
