import { readFile } from 'node:fs/promises';
import * as icons from 'simple-icons';
import subsetFont from 'subset-font';

export const escape = value => String(value).replace(/[<>&"']/g, ch => ({
  '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;'
})[ch]);
const logos = new Map(Object.values(icons).map(icon => [icon.slug, icon.path]));
const fonts = new Map();

async function fontCSS(chars) {
  const css = [];
  const vietnamese = /[ĂăĐđĨĩŨũƠơƯư\u1ea0-\u1ef9]/u;
  const groups = { latin: [], vietnamese: [], 'latin-ext': [] };
  for (const ch of chars) {
    const group = vietnamese.test(ch) ? 'vietnamese' :
      /[\u0100-\u024f]/u.test(ch) ? 'latin-ext' : 'latin';
    groups[group].push(ch);
  }
  for (const [group, glyphs] of Object.entries(groups)) {
    if (!glyphs.length) continue;
    const text = glyphs.sort().join('');
    if (!fonts.has(text)) {
      const source = `@fontsource/jetbrains-mono/files/jetbrains-mono-${group}-600-normal.woff2`;
      const font = await readFile(new URL(import.meta.resolve(source)));
      const subset = await subsetFont(font, text, {
        targetFormat: 'woff2', keepFeatures: [], noHinting: true
      });
      const range = glyphs.map(c => `U+${c.codePointAt(0).toString(16)}`).join(',');
      fonts.set(text, `@font-face{font-family:'JetBrains Mono';font-weight:600;src:url(data:font/woff2;base64,${subset.toString('base64')}) format('woff2');unicode-range:${range}}`);
    }
    css.push(fonts.get(text));
  }
  return css.join('\n');
}

export const round = n => Math.round(n * 100) / 100;
export const fit = (text, size, width) => Math.min(size, Math.floor(width / ([...text].length * 0.6)));
export const rect = (x, y, w, h, fill, r = 0, extra = '') =>
  `<rect x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" rx="${r}" fill="${fill}"${extra}/>`;
export const square = (x, y, s, fill, r = 2, extra) => rect(x, y, s, s, fill, r, extra);
export const box = (x, y, w, h, fill, border, r = 12) =>
  rect(x, y, w, h, fill, r, ` stroke="${border}" stroke-width="2"`);
export const line = (d, color, width = 2) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

export function mix(a, b, fraction) {
  const rgb = color => color.match(/../g);
  return '#' + rgb(a.slice(1)).map((v, i) => {
    const from = parseInt(v, 16), to = parseInt(rgb(b.slice(1))[i], 16);
    return Math.round(from + (to - from) * fraction).toString(16).padStart(2, '0');
  }).join('');
}

const outlines = {
  email: 'M2 5h20v14H2z M2 5l10 8L22 5',
  portfolio: 'M2 4h20v16H2z M2 9h20 M5 6.5h.2 M8 6.5h.2 M11 17l4-5 M10 12l-3 2.5 2 1.5 M16 13l2 1.5-3 2.5',
  linkedin: 'M2 2h20v20H2z M7 10v7 M7 6.7V7 M11 10v7 M11 13a3 3 0 0 1 6 0v4',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0z M10 8h4v4h-4z',
  arrow: 'M5 19L19 5 M6 5h13v13',
  code: 'M8 6l-6 6 6 6 M16 6l6 6-6 6 M14 3l-4 18'
};

export function icon(slug, x, y, size, color) {
  const path = logos.get(slug);
  const body = path ? `<path fill="${color}" d="${path}"/>` : line(outlines[slug] ?? outlines.code, color, 1.9);
  return `<g transform="translate(${x} ${y}) scale(${round(size / 24)})">${body}</g>`;
}

const glyphs = {
  log:   ['11011','11011','01000','01110','01010','11011','11011'],
  stack: ['11011','11011','00000','11011','11011'],
  stats: ['00001','00101','00101','10101','10101'],
  langs: ['11100','11101','11101','00001','11111'],
  year:  ['01010','11111','10001','10111','11111'],
  repos: ['11000','11111','10001','10001','11111'],
  cross: ['0011100','0011100','1111111','1111111','1111111','0011100','0011100'],
  trend: ['0001111','0000011','0000101','0101001','1010000','1000000','0000000'],
  qr:    ['1110111','1010101','1110111','0000000','1110101','1010010','1110111'],
  paw:   ['0010100','1010101','1000001','0001000','0011100','0111110','0110110'],
  ok:    ['00001','00010','10100','01000']
};

// Single clock per image. Positive delays use backwards fill during the first build.
// All motion is opt-in so a static viewer always gets the finished frame.
const frames = {
  pop: ['opacity:0;transform:scale(.25)', '2.5%{opacity:1;transform:scale(1.08)}', 'scale(1)'],
  rise: ['opacity:0;transform:translateY(8px)', '', 'translateY(0)'],
  flip: ['opacity:0;transform:scaleX(0) skewY(8deg)', '4%{opacity:1;transform:scaleX(1.04)}', 'scaleX(1) skewY(0)'],
  drop: ['opacity:0;transform:translateY(-46px)', '3%{opacity:1;transform:translateY(2px)}', 'translateY(0)'],
  grow: ['opacity:0;transform:scaleY(0)', '', 'scaleY(1)'],
  glow: ['opacity:0;transform:scale(.82)', '5%{opacity:1;filter:brightness(1)}10%{filter:brightness(1.6)}17%{filter:brightness(1)}', 'scale(1)'],
  trace: ['opacity:0', '3%{opacity:1;filter:brightness(1.45)}8%{filter:brightness(1)}', 'none']
};

export function canvas(width, height, palette) {
  const p = { ...palette, accent: palette.squares[3], empty: palette.squares[0] };
  const chars = new Set(), effects = new Set(), delays = new Set();
  function anim(effect = 'pop', ms = 0) {
    const delay = Math.round(ms / 10);
    effects.add(effect);
    delays.add(delay);
    return ` class="${effect} d${delay}"`;
  }
  const group = (body, delay = 0, effect = 'rise') => `<g${anim(effect, delay)}>${body}</g>`;
  function text(x, y, value, size = 24, color = p.text, anchor = 'start') {
    const label = String(value).normalize('NFC');
    for (const ch of label) chars.add(ch);
    return `<text x="${round(x)}" y="${round(y)}" font-size="${size}" fill="${color}" text-anchor="${anchor}">${escape(label)}</text>`;
  }
  function pixel(name, x, y, size, color = p.accent, delay = 0) {
    const rows = glyphs[name] ?? glyphs.repos;
    const step = size / Math.max(rows.length, rows[0].length);
    return rows.map((row, j) => [...row].map((v, i) => v === '1' ?
      square(x + step * i, y + step * j, step * .84, color, 1, anim('pop', delay + 35 * (i + j))) : ''
    ).join('')).join('');
  }
  function title(symbol, label, side = '') {
    return pixel(symbol, 40, 36, 34) + group(text(91, 64, label, 32), 80) +
      (side ? group(text(width - 40, 61, side, 21, p.secondary, 'end'), 120) : '');
  }
  async function svg(alt, body) {
    const styles = [...effects].map(effect => {
      const [from, middle, to] = frames[effect];
      return `.${effect}{animation:${effect} 12s ease-in-out infinite backwards;transform-box:fill-box;transform-origin:${effect === 'grow' ? 'center top' : 'center'}}
@keyframes ${effect}{0%,84%,100%{${from}}${middle}6%,80%{opacity:1;transform:${to}}}`;
    }).join('\n');
    const timing = [...delays].map(d => `.d${d}{animation-delay:${d * 10}ms}`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" id="still" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img">
<title>${escape(alt)}</title>
<style>
${await fontCSS(chars)}
text{font-family:'JetBrains Mono',monospace;font-weight:600;font-variant-ligatures:none}
@media (prefers-reduced-motion:no-preference){
${styles}
${timing}
}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
svg:target *{animation:none!important}
</style>
${box(1, 1, width - 2, height - 2, p.card, p.border, 22)}
${body}
</svg>\n`;
  }
  return { p, text, anim, group, title, pixel, svg };
}
