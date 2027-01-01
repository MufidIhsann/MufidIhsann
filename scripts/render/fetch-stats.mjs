import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'scripts/render/.data/stats.json');
const token = process.env.GITHUB_TOKEN;
const user = process.env.PROFILE_USER || 'MufidIhsann';

if (!token) {
  console.error('GITHUB_TOKEN wajib diisi');
  process.exit(1);
}

async function api(url) {
  const res = await fetch(url, {
    headers: {
      Authorization: `bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'profile-desk-render',
    },
  });
  if (!res.ok) throw new Error(`${res.status} ${url}: ${await res.text()}`);
  return res.json();
}

const query = `query($u:String!){user(login:$u){contributionsCollection{contributionCalendar{
  totalContributions weeks{contributionDays{date weekday contributionCount}}}}}}`;

const graph = await (
  await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-desk-render',
    },
    body: JSON.stringify({ query, variables: { u: user } }),
  })
).json();
if (graph.errors) throw new Error(JSON.stringify(graph.errors));

const cal = graph.data.user.contributionsCollection.contributionCalendar;
const repos = await api(`https://api.github.com/users/${user}/repos?per_page=100`);
const langBytes = {};
for (const repo of repos) {
  if (repo.fork || repo.name.toLowerCase() === user.toLowerCase()) continue;
  const langs = await api(`https://api.github.com/repos/${user}/${repo.name}/languages`);
  for (const [name, bytes] of Object.entries(langs)) {
    langBytes[name] = (langBytes[name] || 0) + bytes;
  }
}
const languages = Object.entries(langBytes)
  .map(([name, bytes]) => ({ name, bytes }))
  .sort((a, b) => b.bytes - a.bytes);
if (!languages.length) throw new Error('Tidak ada data bahasa dari repo publik');

const allDays = cal.weeks.flatMap((w) => w.contributionDays);
const stats = {
  generatedAt: new Date().toISOString(),
  total: cal.totalContributions,
  active: allDays.filter((d) => d.contributionCount > 0).length,
  peak: Math.max(1, ...allDays.map((d) => d.contributionCount)),
  weeks: cal.weeks.map((w) => w.contributionDays),
  languages,
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(stats, null, 2));
console.log(
  `stats: ${stats.total} kontribusi, ${stats.active} hari aktif, puncak ${stats.peak}, ${languages.length} bahasa`
);
