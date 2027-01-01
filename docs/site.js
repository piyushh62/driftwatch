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

for (const block of document.querySelectorAll('.install')) {
  const choices = block.querySelectorAll('.managers button');
  for (const button of choices) button.onclick = () => {
    for (const it of choices) it.setAttribute('aria-pressed', String(it === button));
    const manager = button.textContent;
    block.querySelector('code').textContent = manager + (manager === 'npm' ? ' i ' : ' add ') + '@piyushh62/driftwatch';
  };
}
for (const button of document.querySelectorAll('.copy')) {
  button.onclick = async () => {
    const code = button.closest('.snippet, .command').querySelector('code');
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = 'Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      button.textContent = 'Selected';
    }
    setTimeout(() => { button.textContent = 'Copy'; }, 1600);
  };
}

const modal = document.querySelector('dialog');
const query = modal.querySelector('input');
const matches = document.getElementById('matches');
function renderResults() {
  const terms = query.value.trim().toLowerCase().split(/\s+/);
  matches.replaceChildren();
  const rows = (window.dwIndex || []).map(([title, heading, href, body]) => {
    const parts = [heading === 'All options' ? heading + ' ' + body : heading, title, body].map(x => x.toLowerCase());
    const scores = terms.map(t => parts.findIndex(part => part.includes(t)));
    return {title, heading, href, score: scores.includes(-1) ? -1 : scores.reduce((a,b) => a+b,0)};
  }).filter(r => r.score >= 0).sort((a,b) => a.score-b.score);
  for (const row of rows) {
    const a = document.createElement('a');
    a.href = row.href;
    a.textContent = row.title + '  /  ' + row.heading;
    a.onclick = () => modal.close();
    matches.append(a);
  }
  if (!rows.length) matches.textContent = 'No matches. Try “routes”, “Axios” or “storage”.';
}
function openSearch() {
  if (!modal.open) modal.showModal();
  query.value = '';
  renderResults();
  query.focus();
}
document.getElementById('search').onclick = openSearch;
document.getElementById('close').onclick = () => modal.close();
query.oninput = renderResults;
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openSearch();
  }
  if (!modal.open) return;
  if (e.key === 'Enter' && e.target === query) {
    e.preventDefault();
    matches.firstElementChild?.click();
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const down = e.key === 'ArrowDown';
    const next = e.target === query ? (down ? matches.firstElementChild : matches.lastElementChild)
      : (down ? e.target.nextElementSibling : e.target.previousElementSibling);
    (next || query).focus();
  }
});
const sections = [...document.querySelectorAll('.toc a[href^="#"]')];
function markSection() {
  const current = sections.filter(a => document.getElementById(a.hash.slice(1)).getBoundingClientRect().top <= 140).pop();
  for (const a of sections) a.classList.toggle('active', a === current);
}
if (sections.length) {
  markSection();
  document.addEventListener('scroll', markSection, {passive:true});
}

// Color source tokens without parsing or executing the examples.
for (const node of document.querySelectorAll('.snippet code')) {
  const parts = node.textContent.split(/('[^'\n]*'|"[^"\n]*"|\b(?:async|function|await|export|import|from|const|let|return|if|throw|new|try|finally|interface|type|true|false|number|string|void)\b|\b\d+\b)/g);
  node.replaceChildren(...parts.map((text, i) => {
    if (i % 2 === 0) return text;
    const token = document.createElement('span');
    token.textContent = text;
    token.className = /^['"]/.test(text) ? 'quoted' : 'keyword';
    return token;
  }));
}
