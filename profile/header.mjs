import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { fit, icon, line, mix, square } from './svg.mjs';

// Each row is a five-bit mask, most significant pixel first.
const letters = {
  A:[14,17,17,31,17,17,17], B:[30,17,17,30,17,17,30], C:[15,16,16,16,16,16,15],
  D:[30,17,17,17,17,17,30], E:[31,16,16,30,16,16,31], F:[31,16,16,30,16,16,16],
  G:[15,16,16,23,17,17,15], H:[17,17,17,31,17,17,17], I:[31,4,4,4,4,4,31],
  J:[7,2,2,2,2,18,12], K:[17,18,20,24,20,18,17], L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17], N:[17,25,25,21,19,19,17], O:[14,17,17,17,17,17,14],
  P:[30,17,17,30,16,16,16], Q:[14,17,17,17,21,18,13], R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30], T:[31,4,4,4,4,4,4], U:[17,17,17,17,17,17,14],
  V:[17,17,17,17,17,10,4], W:[17,17,17,21,21,21,10], X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4], Z:[31,1,2,4,8,16,31], ' ':[0,0,0,0,0,0,0]
};

export async function readPortrait(config) {
  let image = sharp(await readFile(new URL(config.photo, import.meta.url)));
  if (config.crop) image = image.extract(config.crop);
  const data = await image.resize(40, 40, { fit: 'cover', position: 'attention' })
    .toColourspace('srgb').ensureAlpha().raw().toBuffer();
  const gray = Array.from({ length: 1600 }, (_, i) => {
    const [r, g, b, alpha] = data.subarray(i * 4, i * 4 + 4);
    if (alpha < 128) return -1;
    return .299 * r + .587 * g + .114 * b;
  });
  // A small unsharp mask keeps glasses, eyes and mouth distinct after quantization.
  return gray.map((value, i) => {
    if (value < 0) return -1;
    const neighbors = [-41, -40, -39, -1, 1, 39, 40, 41]
      .map(delta => i + delta)
      .filter(j => gray[j] >= 0 && Math.abs(i % 40 - j % 40) <= 1);
    const avg = neighbors.length ? neighbors.reduce((s, j) => s + gray[j], 0) / neighbors.length : value;
    const tone = value + 1.6 * (value - avg);
    return [47, 87, 121, 155, 185, 221].filter(t => tone > t).length;
  });
}

function portrait({ p, anim }, values, dark) {
  // The two palettes run in opposite directions. Preserve dark hair and light skin.
  const [shadow, light] = dark ? [mix(p.card, '#000000', .67), p.text] : [p.text, p.card];
  const ramp = Array.from({ length: 7 }, (_, i) => {
    const mid = dark ? p.squares[2] : p.squares[3];
    return i < 3 ? mix(shadow, mid, i / 3) : mix(mid, light, (i - 3) / 3);
  });
  const cells = values.map((shade, i) => {
    const x = i % 40, y = Math.floor(i / 40);
    const fill = shade < 0 ? p.empty : ramp[shade];
    return square(49 + x * 8.2, 47 + y * 8.2, 7.05, fill, 1.5, anim('pop', 13 * (x + y)));
  });
  const corners = 'M36 62V34h28 M361 34h28v28 M36 358v28h28 M361 386h28v-28';
  return line(corners, p.accent, 4) + cells.join('');
}

export function header(c, config, photo, dark) {
  const { p, text, anim, group } = c;
  const name = config.name.toUpperCase().normalize('NFD').replace(/\p{Mark}/gu, '').replaceAll('Đ','D');
  if (!/^[A-Z ]{1,8}$/.test(name)) throw new Error('Use 1 to 8 letters for the pixel name.');
  const x0 = 447;
  let out = portrait(c, photo, dark);
  out += group(icon('github', x0, 41, 32, p.accent) + text(x0 + 46, 66, '@' + config.username, 24, p.accent) +
    text(1229, 66, config.fullName, 24, p.secondary, 'end'), 80);

  const cols = Math.max(29, 6 * name.length - 1);
  const pitch = 785 / cols, top = 187 - 3.5 * pitch;
  let seed = 1109;
  for (let col = 0; col < cols; col++) {
    const rows = letters[name[Math.floor(col / 6)]];
    for (let row = 0; row < 7; row++) {
      const x = x0 + col * pitch, y = top + row * pitch;
      const on = rows && (rows[row] & (16 >> (col % 6)));
      // Deterministic contribution-style noise keeps repeat renders byte-identical.
      seed = (seed * 16807) % 2147483647;
      const noise = seed % 11;
      const level = noise < 7 ? 0 : noise < 10 ? 1 : 2;
      const bg = mix(p.card, p.squares[level], .63);
      out += square(x, y, pitch * .88, bg, 4, anim('pop', (col + row) * 9));
      if (on) {
        const ink = mix(p.text, p.accent, .16 + .12 * row);
        out += square(x, y, pitch * .88, ink, 4, anim('glow', 480 + col * 970 / cols + 9 * row));
      }
    }
  }
  out += group(text(x0, 331, config.role, fit(config.role, 30, 783)), 710);
  out += group(icon('pin', x0, 356, 28, p.accent) + text(x0 + 40, 378, config.location, 24, p.secondary), 820);
  return out;
}
