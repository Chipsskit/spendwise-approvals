// Runs before the first paint so a dark-theme visitor never sees a white flash.
// A separate file (not inline) because the Content-Security-Policy blocks inline scripts.
try {
  const saved = localStorage.getItem('spendwise.theme')
  const prefersDark = matchMedia('(prefers-color-scheme: dark)').matches
  document.documentElement.dataset.theme = saved ?? (prefersDark ? 'dark' : 'light')
} catch {
  document.documentElement.dataset.theme = 'light'
}
