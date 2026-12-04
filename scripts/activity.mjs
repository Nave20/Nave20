// Dessine assets/activity.svg : langages les plus utilisés + série de jours actifs, côte à côte.
// Remplace github-readme-stats et streak-stats (services externes). Lancé par
// .github/workflows/activity.yml ; en local :  GITHUB_TOKEN=$(gh auth token) node scripts/activity.mjs
import { writeFileSync } from 'node:fs';

const USER = process.env.GH_USER || 'Nave20';
const TOKEN = process.env.GITHUB_TOKEN;
if (!TOKEN) throw new Error('GITHUB_TOKEN manquant');
const TOP = 6;
const IGNORE = new Set(['Makefile', 'Dockerfile', 'Shell', 'HTML', 'CSS', 'Handlebars', 'SCSS']);
const H = { 'User-Agent': 'profile-activity', Accept: 'application/vnd.github+json', Authorization: `Bearer ${TOKEN}` };

async function rest(url) {
  const r = await fetch(url, { headers: H });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}
async function gql(query, variables) {
  const r = await fetch('https://api.github.com/graphql', { method: 'POST', headers: H, body: JSON.stringify({ query, variables }) });
  const j = await r.json();
  if (j.errors) throw new Error(JSON.stringify(j.errors));
  return j.data;
}

// ---------- Langages ----------
const COLORS = {
  C: '#555555', 'C++': '#f34b7d', TypeScript: '#3178c6', JavaScript: '#f1e05a', Python: '#3572a5',
  Rust: '#dea584', Go: '#00add8', Java: '#b07219', 'C#': '#178600', PHP: '#4f5d95', Lua: '#000080',
};
const repos = (await rest(`https://api.github.com/users/${USER}/repos?per_page=100&type=owner`))
  .filter((r) => !r.fork && !r.archived && r.name !== USER);
const total = {};
for (const r of repos) {
  for (const [l, b] of Object.entries(await rest(r.languages_url))) if (!IGNORE.has(l)) total[l] = (total[l] || 0) + b;
}
const top = Object.entries(total).sort((a, b) => b[1] - a[1]).slice(0, TOP);
const topSum = top.reduce((a, [, b]) => a + b, 0);
if (!topSum) throw new Error('aucun langage trouvé');

// ---------- Contributions (calendrier GitHub, en jours UTC) ----------
const { user } = await gql(`query($u:String!){user(login:$u){createdAt contributionsCollection{contributionYears}}}`, { u: USER });
const days = new Map();
for (const y of user.contributionsCollection.contributionYears) {
  const from = `${y}-01-01T00:00:00Z`, to = `${y}-12-31T23:59:59Z`;
  const d = await gql(`query($u:String!,$f:DateTime!,$t:DateTime!){user(login:$u){contributionsCollection(from:$f,to:$t){contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}`, { u: USER, f: from, t: to });
  for (const w of d.user.contributionsCollection.contributionCalendar.weeks)
    for (const c of w.contributionDays) days.set(c.date, c.contributionCount);
}
const today = new Date().toISOString().slice(0, 10);
const dates = [...days.keys()].filter((d) => d <= today).sort();
const totalContrib = dates.reduce((a, d) => a + days.get(d), 0);

// plus longue série
let best = { len: 0 }, run = null;
for (const d of dates) {
  if (days.get(d) > 0) { run = run ? { ...run, end: d, len: run.len + 1 } : { start: d, end: d, len: 1 }; if (run.len > best.len) best = run; }
  else run = null;
}
// série en cours : un jour sans commit aujourd'hui ne la casse pas encore
let cur = { len: 0 }, i = dates.length - 1;
if (i >= 0 && days.get(dates[i]) === 0 && dates[i] === today) i--;
for (; i >= 0 && days.get(dates[i]) > 0; i--) cur = { start: dates[i], end: cur.end || dates[i], len: cur.len + 1 };

const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmt = (d, year) => { const [y, m, dd] = d.split('-'); return `${M[+m - 1]} ${+dd}${year ? `, ${y}` : ''}`; };
const range = (s) => (s.len ? (s.start === s.end ? fmt(s.start) : `${fmt(s.start)} - ${fmt(s.end)}`) : 'No streak yet');

// ---------- Dessin ----------
const W = 1200, Hh = 214, GAP = 20, PW = (W - GAP) / 2;
const SANS = `'Segoe UI', -apple-system, 'Helvetica Neue', Ubuntu, Arial, sans-serif`;
const C = { bg: '#12141a', ink: '#f3f4f6', muted: '#9aa3b2', dim: '#5d6573', line: '#2a2f3a', coral: '#ff5f45', amber: '#ffb21e' };
const t = (x, y, s, size, fill, extra = '') => `<text x="${x}" y="${y}" font-family="${SANS}" font-size="${size}" fill="${fill}" ${extra}>${s}</text>`;

// panneau gauche : langages
const P = 32, BW = PW - P * 2;
let x = P, bar = '', legend = '';
top.forEach(([l, b], k) => {
  const w = (b / topSum) * BW, col = COLORS[l] || C.muted;
  bar += `<rect x="${x.toFixed(2)}" y="74" width="${w.toFixed(2)}" height="10" fill="${col}"/>`;
  x += w;
  const lx = P + (k % 2) * (BW / 2), ly = 124 + Math.floor(k / 2) * 32;
  legend += `<circle cx="${lx + 7}" cy="${ly - 6}" r="7" fill="${col}"/>` + t(lx + 22, ly, `${l} <tspan fill="${C.muted}">${((b / topSum) * 100).toFixed(1)}%</tspan>`, 18, C.ink);
});
const left = `<rect width="${PW}" height="${Hh}" rx="16" fill="${C.bg}"/>
${t(P, 48, 'Most Used Languages', 24, C.amber, 'font-weight="600"')}
<clipPath id="bar"><rect x="${P}" y="74" width="${BW}" height="10" rx="5"/></clipPath>
<g clip-path="url(#bar)">${bar}</g>
${legend}`;

// panneau droit : série
const cx = PW / 2, col3 = PW / 3;
const right = `<g transform="translate(${PW + GAP} 0)">
<rect width="${PW}" height="${Hh}" rx="16" fill="${C.bg}"/>
<line x1="${col3}" x2="${col3}" y1="40" y2="${Hh - 40}" stroke="${C.line}" stroke-width="1.5"/>
<line x1="${col3 * 2}" x2="${col3 * 2}" y1="40" y2="${Hh - 40}" stroke="${C.line}" stroke-width="1.5"/>
${t(col3 / 2, 100, totalContrib.toLocaleString('en-US'), 40, C.ink, 'text-anchor="middle" font-weight="700"')}
${t(col3 / 2, 134, 'Total Contributions', 17, C.muted, 'text-anchor="middle"')}
${t(col3 / 2, 164, `${fmt(user.createdAt.slice(0, 10), true)} - Present`, 15, C.dim, 'text-anchor="middle"')}
<circle cx="${cx}" cy="88" r="42" fill="none" stroke="${C.coral}" stroke-width="5"/>
<rect x="${cx - 12}" y="36" width="24" height="16" fill="${C.bg}"/>
<path d="M${cx} 30c5 6 9 10 9 16a9 9 0 0 1-18 0c0-4 2-7 4-9 0 3 1 5 3 6 0-5 1-9 2-13z" fill="${C.amber}"/>
${t(cx, 102, String(cur.len), 38, C.ink, 'text-anchor="middle" font-weight="700"')}
${t(cx, 160, 'Current Streak', 18, C.amber, 'text-anchor="middle" font-weight="600"')}
${t(cx, 184, range(cur), 15, C.dim, 'text-anchor="middle"')}
${t(col3 * 2.5, 100, String(best.len), 40, C.ink, 'text-anchor="middle" font-weight="700"')}
${t(col3 * 2.5, 134, 'Longest Streak', 17, C.muted, 'text-anchor="middle"')}
${t(col3 * 2.5, 164, range(best), 15, C.dim, 'text-anchor="middle"')}
</g>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Hh}" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Most used languages: ${top.map(([l]) => l).join(', ')}. ${totalContrib} contributions, current streak ${cur.len} days, longest ${best.len} days.">
${left}
${right}
</svg>
`;
writeFileSync('assets/activity.svg', svg);
console.log(`activity.svg : ${top.map(([l, b]) => `${l} ${((b / topSum) * 100).toFixed(1)}%`).join(', ')} | ${totalContrib} contributions, série ${cur.len} (${range(cur)}), record ${best.len} (${range(best)})`);
