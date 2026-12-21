import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadData, shares, streaks } from './metrics.mjs';

test('a missing token is an offline no-op', () => {
  const output = execFileSync(process.execPath, [fileURLToPath(new URL('fetch.mjs', import.meta.url))], {
    env: { ...process.env, GITHUB_TOKEN: '' }, encoding: 'utf8'
  });
  assert.match(output, /No GITHUB_TOKEN/);
});

test('an absent cache returns clearly marked, repeatable sample data', async () => {
  const url = new URL('data/does-not-exist.json', import.meta.url);
  const data = await loadData('example', url);
  assert.equal(data.sample, true);
  assert.equal(data.days.length, 365);
  assert.deepEqual(data, await loadData('example', url));
});

test('a cache belonging to another profile is never presented as real data', async () => {
  const data = await loadData('someone-else', new URL('config.json', import.meta.url));
  assert.equal(data.sample, true);
});

test('percentage rounding allocates exactly 100 squares, including grouped languages', () => {
  const langs = Array.from({ length: 8 }, (_, i) => ({ name: String(i), size: 1 }));
  assert.deepEqual(shares(langs.slice(0, 3)).map(l => l.percent), [34, 33, 33]);
  const parts = shares(langs);
  assert.equal(parts.at(-1).name, 'Other');
  assert.equal(parts.reduce((sum, item) => sum + item.percent, 0), 100);
  assert.deepEqual(shares([]), []);
  assert.deepEqual(shares([{ name: 'Empty', size: 0 }]), []);
});

test('calendar runs cross month boundaries, stop on gaps and count each active day once', () => {
  const data = [
    { date: '2024-02-28', count: 1 }, { date: '2024-02-29', count: 5 },
    { date: '2024-03-01', count: 7 }, { date: '2024-03-03', count: 1 }
  ];
  const result = streaks(data);
  assert.deepEqual(result.longest, ['2024-02-28', '2024-02-29', '2024-03-01']);
  assert.deepEqual(result.current, ['2024-03-03']);
  assert.equal(result.total, 14);
  assert.deepEqual(streaks([...data, { date: '2024-03-04', count: 0 }]).current, []);
  assert.deepEqual(streaks([{ date: '2024-03-04', count: 0 }]), { longest: [], current: [], total: 0 });
});
