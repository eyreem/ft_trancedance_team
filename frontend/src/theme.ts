export type Theme = 'blue' | 'brown' | 'green' | 'coral' | 'dark';

export const themes: Theme[] = ['blue', 'brown', 'green', 'coral', 'dark'];

export function savedTheme(): Theme
{
  const value = localStorage.getItem('bookit-theme');

  for (let i = 0; i < themes.length; i++)
  {
    if (themes[i] === value)
      return themes[i];
  }
  return 'blue';
}

export function applyTheme(theme: Theme): void
{
  document.documentElement.dataset.theme = theme;

  if (theme === 'dark')
    document.documentElement.dataset.bsTheme = 'dark';
  else
    document.documentElement.dataset.bsTheme = 'light';

  localStorage.setItem('bookit-theme', theme);
}
