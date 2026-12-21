import { fit, mix, rect, square } from './svg.mjs';
import { shares, streaks } from './metrics.mjs';

const format = value => value.toLocaleString('en-US');
const dateLabel = date => new Date(date).toLocaleDateString('en-US', {
  timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric'
});
const range = dates => dates.length < 2 ? dateLabel(dates[0]) :
  `${dateLabel(dates[0])} - ${dateLabel(dates.at(-1))}`;

export function stats(c, data) {
  const { text, group, title, p, anim } = c;
  const { commits, prs, issues, stars, repos, followers } = data.stats;
  const metrics = { Commits: commits, PRs: prs, Issues: issues, Stars: stars, Repos: repos };
  const max = Math.log1p(Math.max(1, ...Object.values(metrics)));
  const caption = `${format(followers)} follower${followers === 1 ? '' : 's'}`;
  let out = title('stats', 'GitHub stats', data.sample ? 'Sample data' : caption);
  Object.entries(metrics).forEach(([label, count], i) => {
    const x = 93 + i * 111;
    const rows = Math.ceil(9 * Math.log1p(count) / max);
    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 4; col++) {
        const x0 = x - 36 + col * 19, y = 303 - row * 19;
        if (row < rows) {
          const shade = mix(p.squares[2], p.squares[4], row / 9);
          out += square(x0, y, 15.6, shade, 2.5, anim('drop', 110 * i + 95 * row + col * 35));
        } else if (!count && !row) {
          out += square(x0, y, 15.6, p.empty, 2.5);
        }
      }
    }
    const number = format(count);
    out += group(text(x, 303 - Math.max(rows, 1) * 19, number, fit(number, 27, 105), p.text, 'middle'),
      280 + 110 * i + 95 * rows);
    out += group(text(x, 354, label, 21, p.text, 'middle'), 60 * i);
  });
  return out + group(text(315, 396, 'Commits, PRs and issues over the past year', 19, p.secondary, 'middle'), 220);
}

export function languages(c, data) {
  const { p, text, group, title, anim } = c;
  const parts = shares(data.languages);
  const [empty, low, medium, high, full] = p.squares;
  const palette = [full, high, medium, low, mix(medium, high, .52), mix(low, empty, .48)];
  const cells = parts.flatMap(({ percent }, i) => Array(percent).fill(palette[i]));
  let out = title('langs', 'Languages', data.sample ? 'Sample data' : 'By code size');
  for (let i = 0; i < 100; i++) {
    out += square(40 + (i % 10) * 25.5, 110 + Math.floor(i / 10) * 25.5, 21.5,
      cells[i] ?? empty, 3.5, anim('pop', i * 16));
  }
  if (!parts.length) out += text(322, 240, 'No language data', 21, p.secondary);
  parts.forEach(({ name, percent }, i) => {
    const y = 236 + (i - (parts.length - 1) / 2) * 44;
    const row = square(322, y - 9, 18, palette[i], 3) +
      text(353, y + 7, name, fit(name, 21, 170)) +
      text(590, y + 7, percent + '%', 22, p.text, 'end');
    out += group(row, 150 + i * 155);
  });
  return out;
}

export function calendar(c, data) {
  const { p, text, group, title, anim } = c;
  const { days } = data;
  const { longest, current, total } = streaks(days);
  const first = days[0].date, last = days.at(-1).date;
  const dayOffset = new Date(first).getUTCDay();
  const columns = Math.ceil((dayOffset + days.length) / 7);
  const step = 782 / columns;
  let out = title('year', 'Contribution streak', data.sample ? 'Sample data' : '');
  const left = 102, top = 151;
  const streakIndex = new Map(longest.map((date, i) => [date, i]));
  let monthCol = -4;
  days.forEach(({ date, level }, i) => {
    const col = Math.floor((dayOffset + i) / 7), row = (dayOffset + i) % 7;
    const x = left + col * step, y = top + row * step;
    if (((!i && Number(date.slice(-2)) < 14) || date.endsWith('-01')) &&
        col - monthCol >= 3 && col < columns - 1) {
      const label = dateLabel(date).slice(0, 3);
      out += text(x, top - 17, label, 18, p.secondary);
      monthCol = col;
    }
    out += square(x, y, step - 2.3, p.squares[level], 2.3, anim('pop', col * 16 + row * 16));
    if (streakIndex.has(date)) {
      const delay = 1070 + (streakIndex.get(date) * 720) / longest.length;
      out += group(square(x, y, step - 2.3, p.text, 2) + square(x + 2.8, y + 2.8, step - 7.9, p.accent, 1), delay, 'trace');
    }
  });
  for (const [i, label] of [[1, 'Mon'], [3, 'Wed'], [5, 'Fri']]) {
    out += text(40, top + i * step + 12, label, 18, p.secondary);
  }
  out += group(square(42, 299, 17, p.text, 2) + square(46, 303, 9, p.accent, 1) +
    text(72, 315, 'Longest streak', 19, p.secondary), 1050);
  out += text(621, 315, 'Less', 19, p.secondary);
  p.squares.forEach((color, i) => {
    out += square(684 + i * 25, 299, 18, color, 3, anim('pop', 60 * i));
  });
  out += text(824, 315, 'More', 19, p.secondary);
  out += rect(914, 94, 2, 238, p.border);
  const summary = [
    [format(total), 'contributions', range([first, last])],
    [current.length, 'current streak', current.length ? range(current) : 'As of ' + dateLabel(last)],
    [longest.length, 'longest streak', longest.length ? range(longest) : 'As of ' + dateLabel(last)]
  ];
  summary.forEach(([value, label, dates], i) => {
    const y = 120 + i * 84;
    const number = i ? `${value}d` : value;
    const x = 946 + number.length * 19.2 + 14;
    out += group(text(946, y, number, 32, p.accent) + text(x, y, label, fit(label, 20, 1242 - x)) +
      text(946, y + 30, dates, fit(dates, 18, 300), p.secondary), 420 + i * 350);
  });
  return out;
}
