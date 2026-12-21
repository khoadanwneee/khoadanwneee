import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { SaxesParser } from 'saxes';
import sharp from 'sharp';
import { escape } from './svg.mjs';

const file = path => new URL(path, import.meta.url);
const readme = await readFile(file('../README.md'), 'utf8');
const config = JSON.parse(await readFile(file('config.json'), 'utf8'));
const pictures = [...readme.matchAll(/<picture>([\s\S]+?)<\/picture>/g)];
const cards = (await readdir(file('cards/'))).filter(f => f.endsWith('.svg'));
assert.equal(pictures.length, 16);
assert.equal(cards.length, pictures.length * 2);
const sample = readme.includes('Sample data');
const references = new Set();

for (const [, picture] of pictures) {
  const [, id, percent, alt] = picture.match(/<img src="profile\/cards\/([a-z0-9-]+)-light\.svg" width="(\d+)%" alt="([^"]+)">/) ?? [];
  assert.ok(id && alt.trim(), `Image needs a path, width and alt text: ${picture}`);
  const size = id.startsWith('link-') ? 23 : /^(stats|languages|project-\d)$/.test(id) ? 49 : 100;
  assert.equal(+percent, size, id);
  for (const mode of ['light', 'dark']) {
    const name = `${id}-${mode}.svg`;
    assert(picture.includes(`(prefers-color-scheme: ${mode})" srcset="profile/cards/${name}"`));
    assert(picture.includes(`profile/cards/${name}#still`));
    references.add(name);
    const svg = await readFile(file('cards/' + name), 'utf8');
    const parser = new SaxesParser({ xmlns: true, fileName: name });
    let depth = 0;
    parser.on('opentag', node => {
      if (!depth++) {
        assert.equal(node.name, 'svg', name);
        assert.equal(node.uri, 'http://www.w3.org/2000/svg', name);
      }
      assert(['svg', 'title', 'style', 'rect', 'path', 'g', 'text'].includes(node.name), name);
      for (const key in node.attributes) assert(!/^on|href|^style$/i.test(key), name);
    });
    parser.on('closetag', () => depth--);
    parser.write(svg).close();
    const meta = await sharp(Buffer.from(svg)).metadata();
    assert.equal(meta.width, { 100: 1280, 49: 630, 23: 296 }[size], name);
    if (id === 'header') assert.equal(meta.height, 420);
    assert(svg.includes(`<title>${alt}</title>`), name);
    assert.equal(svg.includes('Sample data'), sample && ['stats', 'languages', 'streak'].includes(id), name);
    assert.match(svg, /font-family:'JetBrains Mono'/, name);
    assert.match(svg, /url\(data:font\/woff2;base64,d09GMg/, name);
    // A WOFF2 payload can contain the letters "NAN" by chance. Only scan markup
    // and CSS for invalid values, removing complete inline font URLs first.
    const markup = svg.replace(/url\(data:font\/woff2;base64,[A-Za-z0-9+/]+={0,2}\)/g, '');
    assert.doesNotMatch(markup, /url\(|@import|:hover|\b(?:NaN|undefined|Infinity)\b/i, name);
    assert.match(svg, /@keyframes /, name);
    assert.match(svg, /12s ease-in-out infinite/, name);
    assert.match(svg, /prefers-reduced-motion:reduce/, name);
  }
}
assert.deepEqual(references, new Set(cards));
const links = [...readme.matchAll(/<a href="([^"]+)"><picture>/g)].map(m => m[1]);
assert.deepEqual(links, [...config.projects, ...config.links].map(item => escape(item.url)));
console.log(`Verified ${cards.length} SVGs, ${pictures.length} theme pairs and ${links.length} linked cards.`);
