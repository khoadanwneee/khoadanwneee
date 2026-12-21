import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const port = Number(process.env.PORT ?? 4173);
const modes = ['light', 'dark', 'both'];

async function page(mode) {
  const readme = await readFile(new URL('README.md', root), 'utf8');
  const themes = mode === 'both' ? modes.slice(0, 2) : [mode];
  const content = themes.map(theme => {
    const body = readme.replace(/<source [^>]*prefers-color-scheme[^>]*>/g, '')
      .replaceAll('-light.svg', `-${theme}.svg`);
    return `<section class="${theme}" aria-label="${theme}"><article>${body}</article></section>`;
  });
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Profile README preview</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#e7edf5;color:#112d4e;font:15px system-ui,sans-serif}
header,nav{display:flex;align-items:center;gap:5px}
header{justify-content:space-between;max-width:944px;margin:auto;padding:14px 16px}
nav{background:#dbe2ef;padding:4px;border-radius:9px}
nav a{padding:6px 12px;border-radius:6px;color:inherit;text-decoration:none;text-transform:capitalize}
nav a[aria-current=page]{background:#112d4e;color:#fff}
main{display:flex;justify-content:center;align-items:flex-start;gap:24px;flex-wrap:wrap}
section{width:min(914px,100%);padding:24px;border:1px solid #c9d3de;border-radius:12px;margin-bottom:24px}
.light{background:white;color:#1f2328}
.dark{background:#0d1117;color:#f0f6fc;border-color:#30363d}
article{font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
p{margin:0 0 16px}
p:last-child{margin-bottom:0}
img{max-width:100%;height:auto;vertical-align:middle}
@media(max-width:640px){header{font-size:13px}section{padding:10px}p{margin-bottom:8px}nav a{padding:6px 9px}}
</style></head>
<body><header><strong>README.md</strong><nav>${modes.map(m =>
    `<a ${m === mode ? 'aria-current="page"' : ''} href="/?theme=${m}">${m}</a>`).join('')}</nav></header>
<main>${content.join('')}</main></body></html>`;
}

createServer(async (req, res) => {
  try {
    const { pathname, searchParams } = new URL(req.url, 'http://localhost');
    const mode = searchParams.get('theme');
    res.setHeader('Cache-Control', 'no-store');
    if (pathname === '/') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(await page(modes.includes(mode) ? mode : 'both'));
    } else if (/^\/profile\/cards\/[a-z0-9-]+\.svg$/.test(pathname)) {
      const svg = await readFile(new URL(pathname.slice(1), root));
      res.setHeader('Content-Type', 'image/svg+xml');
      res.end(svg);
    } else {
      res.writeHead(404).end();
    }
  } catch (error) {
    res.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Profile preview at http://127.0.0.1:${port}/`);
});
