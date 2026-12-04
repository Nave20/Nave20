// Dessine assets/langs.svg : les langages les plus utilisés dans les dépôts publics de Nave20.
// Remplace le service github-readme-stats (souvent en pause). Lancé chaque nuit par
// .github/workflows/langs.yml ; en local :  GITHUB_TOKEN=$(gh auth token) node scripts/langs.mjs
import { writeFileSync } from 'node:fs';

const USER = process.env.GH_USER || 'Nave20';
const TOKEN = process.env.GITHUB_TOKEN;
const TOP = 6;
const IGNORE = new Set(['Makefile', 'Dockerfile', 'Shell', 'HTML', 'CSS', 'Handlebars', 'SCSS']);

const H = { 'User-Agent': 'profile-langs', Accept: 'application/vnd.github+json', ...(TOKEN && { Authorization: `Bearer ${TOKEN}` }) };
async function get(url) {
  const r = await fetch(url, { headers: H });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

// Couleurs de GitHub (linguist) pour les langages probables
const COLORS = {
  C: '#555555', 'C++': '#f34b7d', TypeScript: '#3178c6', JavaScript: '#f1e05a', Python: '#3572a5',
  Rust: '#dea584', Go: '#00add8', Java: '#b07219', 'C#': '#178600', PHP: '#4f5d95', Lua: '#000080',
};

const repos = (await get(`https://api.github.com/users/${USER}/repos?per_page=100&type=owner`))
  .filter((r) => !r.fork && !r.archived && r.name !== USER);
const total = {};
for (const r of repos) {
  const langs = await get(r.languages_url);
  for (const [l, b] of Object.entries(langs)) if (!IGNORE.has(l)) total[l] = (total[l] || 0) + b;
}
const sum = Object.values(total).reduce((a, b) => a + b, 0);
if (!sum) throw new Error('aucun langage trouvé');
const top = Object.entries(total).sort((a, b) => b[1] - a[1]).slice(0, TOP);
const topSum = top.reduce((a, [, b]) => a + b, 0);

// ---- Dessin (mêmes couleurs que le reste du profil) ----
const W = 495, Hh = 170, PAD = 25, BAR_W = W - PAD * 2;
const SANS = `'Segoe UI', -apple-system, 'Helvetica Neue', Ubuntu, Arial, sans-serif`;
let x = PAD, bar = '', legend = '';
top.forEach(([l, b], i) => {
  const w = (b / topSum) * BAR_W;
  bar += `<rect x="${x.toFixed(2)}" y="58" width="${w.toFixed(2)}" height="8" fill="${COLORS[l] || '#9aa3b2'}"/>`;
  x += w;
  const col = i % 2, row = Math.floor(i / 2);
  const lx = PAD + col * 225, ly = 96 + row * 25;
  legend += `<circle cx="${lx + 5}" cy="${ly - 4}" r="5" fill="${COLORS[l] || '#9aa3b2'}"/>`
    + `<text x="${lx + 17}" y="${ly}" font-family="${SANS}" font-size="13" fill="#f3f4f6">${l} <tspan fill="#9aa3b2">${((b / topSum) * 100).toFixed(1)}%</tspan></text>`;
});
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Hh}" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Most used languages: ${top.map(([l]) => l).join(', ')}">
<rect width="${W}" height="${Hh}" rx="14" fill="#12141a"/>
<text x="${PAD}" y="38" font-family="${SANS}" font-size="18" font-weight="600" fill="#ffb21e">Most Used Languages</text>
<clipPath id="b"><rect x="${PAD}" y="58" width="${BAR_W}" height="8" rx="4"/></clipPath>
<g clip-path="url(#b)">${bar}</g>
${legend}
</svg>
`;
writeFileSync('assets/langs.svg', svg);
console.log('langs.svg :', top.map(([l, b]) => `${l} ${((b / topSum) * 100).toFixed(1)}%`).join(', '));
