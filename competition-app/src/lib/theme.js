export function readTheme() {
  try {
    return localStorage.getItem('theme') || localStorage.getItem('comp_theme') || 'light';
  } catch {
    return 'light';
  }
}

export function writeTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'light';
  try {
    localStorage.setItem('theme', next);
    localStorage.setItem('comp_theme', next);
  } catch {
    /* private mode */
  }
  document.documentElement.classList.toggle('dark', next === 'dark');
  document.body.classList.toggle('dark-theme', next === 'dark');
  return next;
}
