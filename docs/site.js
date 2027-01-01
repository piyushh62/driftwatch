const toggle = document.getElementById('theme');
function setTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  toggle.textContent = dark ? '☀' : '☾';
  toggle.setAttribute('aria-pressed', String(dark));
}
let saved;
try { saved = localStorage.getItem('driftwatch-theme'); } catch {}
setTheme(saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
toggle.onclick = () => {
  setTheme(document.documentElement.dataset.theme !== 'dark');
  try { localStorage.setItem('driftwatch-theme', document.documentElement.dataset.theme); } catch {}
};

async function stat(id, url, field, label) {
  const link = document.getElementById(id);
  if (!link) return;
  try {
    const res = await fetch(url, {referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(6000)});
    if (!res.ok) return;
    const count = (await res.json())[field];
    if (Number.isSafeInteger(count) && count >= 0) link.textContent = count.toLocaleString() + ' ' + label;
  } catch { /* Keep the direct link when offline or rate limited. */ }
}
stat('stars', 'https://api.github.com/repos/piyushh62/driftwatch', 'stargazers_count', 'GitHub stars');
stat('downloads', 'https://api.npmjs.org/downloads/point/last-week/@piyushh62%2Fdriftwatch', 'downloads', 'weekly downloads');
