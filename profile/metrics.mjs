import { readFile } from 'node:fs/promises';

// Stable fixtures keep offline renders reproducible. The caller labels all three cards.
function sample(login) {
  const days = Array.from({ length: 365 }, (_, i) => {
    const date = new Date(Date.UTC(2025, 0, i + 1)).toISOString().slice(0, 10);
    const count = (i * 13 + i * i * 11) % 37 < 15 ? 0 : (i * 7) % 9 + 1;
    return { date, count, level: Math.ceil(count / 2.5) };
  });
  return {
    login, sample: true, days,
    stats: { commits: 317, prs: 32, issues: 18, stars: 6, repos: 12, followers: 8 },
    languages: [
      { name: 'TypeScript', size: 420 }, { name: 'Java', size: 280 },
      { name: 'Python', size: 214 }, { name: 'CSS', size: 86 }
    ]
  };
}

export async function loadData(login, url = new URL('data/github.json', import.meta.url)) {
  try {
    const data = JSON.parse(await readFile(url, 'utf8'));
    if (data.login !== login) return sample(login);
    if (!data.days?.length || !Array.isArray(data.languages) ||
        !['commits', 'prs', 'issues', 'stars', 'repos', 'followers'].every(
          key => Number.isSafeInteger(data.stats?.[key]) && data.stats[key] >= 0)) {
      throw new Error('Invalid cached data. Run npm run fetch with GITHUB_TOKEN.');
    }
    return data;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return sample(login);
  }
}

// Use largest remainders so the legend and the 100 cells always agree.
export function shares(languages) {
  const rows = languages.filter(l => l.size > 0).sort((a, b) => b.size - a.size);
  const total = rows.reduce((sum, l) => sum + l.size, 0);
  if (!total) return [];
  if (rows.length > 6) {
    const size = rows.splice(5).reduce((sum, l) => sum + l.size, 0);
    rows.push({ name: 'Other', size });
  }
  const parts = rows.map(({ name, size }) => ({
    name, percent: Math.floor(100 * size / total), remainder: (100 * size) % total
  }));
  const left = 100 - parts.reduce((sum, l) => sum + l.percent, 0);
  const sorted = [...parts].sort((a, b) => b.remainder - a.remainder);
  for (let i = 0; i < left; i++) sorted[i].percent++;
  return parts.filter(l => l.percent);
}

export function streaks(days) {
  let longest = [], run = [], total = 0;
  for (const { date, count } of days) {
    total += count;
    if (!count || Date.parse(date) - Date.parse(run.at(-1)) !== 86400000) run = [];
    if (count) run.push(date);
    if (run.length > longest.length) longest = run;
  }
  // The current streak ends on the latest date returned by the API.
  return { longest, current: run, total };
}
