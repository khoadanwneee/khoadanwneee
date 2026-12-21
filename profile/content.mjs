import { createHash } from 'node:crypto';
import { box, fit, icon, mix, rect, square } from './svg.mjs';

export function about(c, entries) {
  const { title, group, text, p } = c;
  let out = title('log', 'About', 'git log --graph');
  entries.forEach(({ message, date }, i) => {
    const y = 130 + 58 * i, delay = 220 + i * 290;
    const hash = createHash('sha1').update(message).digest('hex').slice(0, 7);
    if (i) out += group(rect(55, y - 57, 4, 58, p.squares[2]), delay - 240, 'grow');
    let row = box(47, y - 10, 20, 20, i ? p.card : p.accent, p.accent, 4);
    if (i) row += square(53, y - 4, 8, p.squares[2], 1);
    row += text(94, y + 8, hash, 23, p.accent);
    if (!i) {
      row += rect(217, y - 20, 201, 40, p.empty, 7) +
        text(317, y + 7, '(HEAD -> main)', 21, p.accent, 'middle');
    }
    const x = i ? 219 : 440;
    row += text(x, y + 8, message, fit(message, 25, 1065 - x));
    row += text(1237, y + 8, date, fit(date, 22, 158), p.secondary, 'end');
    out += group(row, delay);
  });
  return out;
}

export function stack(c, tools) {
  const { p, text, title, group } = c;
  let out = title('stack', 'Tech stack');
  tools.forEach(([label, slug], i) => {
    const x = 40 + (i % 8) * 152, y = 100 + Math.floor(i / 8) * 152;
    const tile = box(x, y, 136, 136, mix(p.card, p.empty, .52), p.border, 14) +
      icon(slug, x + 42, y + 22, 52, p.accent) +
      text(x + 68, y + 111, label, fit(label, 20, 122), p.text, 'middle');
    out += group(tile, 80 + i * 90, 'flip');
  });
  return out;
}

export function projectHeading({ title, p, anim }) {
  let out = title('repos', 'Selected projects');
  for (let i = 0; i < 41; i++) {
    const level = Math.floor(i / 9);
    out += square(446 + i * 19.4, 45, 15, p.squares[level], 3, anim('pop', i * 30));
  }
  return out;
}

function wrap(description) {
  for (let size = 24; size >= 16; size--) {
    const lines = [''];
    for (const word of description.split(/\s+/)) {
      const candidate = (lines.at(-1) + ' ' + word).trim();
      if (candidate.length * size * .6 <= 554) lines[lines.length - 1] = candidate;
      else lines.push(word);
    }
    if (lines.length <= 3 && lines.every(l => l.length * size * .6 <= 554)) return { size, lines };
  }
  throw new Error(`Shorten the project description: ${description}`);
}

export function project(c, item, index) {
  const { text, group, p, pixel } = c;
  const { name, description, language, tags } = item;
  const offset = index * 100;
  let out = pixel(item.icon, 38, 35, 45, p.accent, offset) +
    group(text(102, 68, name, fit(name, 31, 435)) + icon('arrow', 559, 40, 32, p.accent), offset + 180);
  const { size, lines } = wrap(description);
  lines.forEach((s, i) => {
    out += group(text(38, 127 + i * 33, s, size, p.secondary), offset + 310 + 110 * i);
  });
  const tagSize = fit([language, ...tags].join(''), 20, 550 - 28 - 36 * tags.length);
  let x = 38 + 30 + language.length * tagSize * .6 + 22;
  out += group(square(38, 231, 17, p.squares[[3, 4, 2, 3][index]], 4) +
    text(68, 247, language, tagSize), offset + 640);
  tags.forEach((tag, i) => {
    const w = tag.length * tagSize * .6 + 24;
    const badge = rect(x, 220, w, 39, p.empty, 7) + text(x + w / 2, 247, tag, tagSize, p.accent, 'middle');
    out += group(badge, offset + 760 + i * 130, 'pop');
    x += w + 12;
  });
  return out;
}

export function button({ text, group, p, anim }, link, index) {
  const offset = index * 210;
  let out = group(icon(link.icon, 27, 33, 35, p.accent), offset, 'flip');
  out += group(text(82, 60, link.name, fit(link.name, 26, 155)), offset + 140);
  for (let i = 0; i < 3; i++) {
    out += square(246 + i * 9, 47, 7, p.squares[i + 1], 1, anim('pop', offset + 320 + i * 110));
  }
  return out;
}

export function footer({ text, group, p, anim, pixel }) {
  let out = group(text(40, 67, '$', 29, p.accent) + text(74, 66, 'git push origin main', 25));
  for (let i = 0; i < 27; i++) {
    out += square(414 + i * 17.7, 49, 14, p.squares[1 + Math.floor(i / 7)], 2.5, anim('pop', i * 52));
  }
  out += pixel('ok', 919, 44, 32, p.accent, 1320);
  return out + group(text(1238, 66, 'Everything up-to-date', 22, p.accent, 'end'), 1630);
}
