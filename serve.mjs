// Zero-dependency static server for local development:  node serve.mjs [port]
// The game is plain ES modules + an import map, so no build step is needed.
import { createServer } from 'node:http';
import { readFile, stat, writeFile, mkdir } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const PORT = Number(process.argv[2] || process.env.PORT || 5180);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.webm': 'audio/webm',
  '.woff2': 'font/woff2', '.glb': 'model/gltf-binary',
};

// Dev tools save their output here (tools/loadscene/export.js): PUT /__save/<path>,
// only from this machine and only under the folders listed.
const SAVE_DIRS = ['assets/loadscene/'];

async function save(req, res) {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice('/__save/'.length);
  const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
  const file = normalize(join(ROOT, path));
  const ok = local && SAVE_DIRS.some((d) => file.startsWith(join(ROOT, d))) && !path.includes('..');
  if (!ok) { res.writeHead(403).end(); return; }
  const parts = [];
  for await (const c of req) parts.push(c);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, Buffer.concat(parts));
  res.writeHead(200, { 'Content-Type': 'text/plain' }).end('saved');
}

createServer(async (req, res) => {
  if (req.method === 'PUT' && req.url.startsWith('/__save/')) { save(req, res).catch(() => res.writeHead(500).end()); return; }
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(ROOT, path));
    if (file !== ROOT && !file.startsWith(ROOT + sep)) { res.writeHead(403).end(); return; }
    const info = await stat(file);
    if (!info.isFile()) throw new Error('not a file');
    res.writeHead(200, { 'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(await readFile(file));
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
  }
}).listen(PORT, () => console.log(`Wren Hollow running at http://localhost:${PORT}/`));
