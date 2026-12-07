// Slims downloaded models for the game (dev tool, one-off per model):
//
//   node tools/models/optimize.mjs   (and node serve.mjs 5180), then open
//   http://localhost:5180/tools/models/optimize.html
//
// The page loads each assets/models/<id>/model.glb, keeps only what the game draws
// (geometry, colour, the colour texture, transparency), shrinks the colour textures,
// and posts back two files the game loads by tier (world/Models.js):
//   model.hi.glb   textures up to 1024 px (High, Ultra)
//   model.lo.glb   textures up to 512 px (Chromebook, Low, Medium)
// Opaque textures become JPEG, cut-out ones stay PNG. The originals are kept.
//
// The page does the image work because the browser can decode and encode JPEG and PNG
// with no packages. This server is the dev server plus one write: POST /save, which
// only writes model.hi.glb or model.lo.glb inside an existing assets/models/<id>/.

import { createServer } from 'node:http';
import { readFile, writeFile, stat, readdir } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const MODELS = join(ROOT, 'assets', 'models');
const PORT = Number(process.argv[2] || 5181);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.glb': 'model/gltf-binary' };

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    // the page runs on the game's dev server; only it may call this one
    res.setHeader('Access-Control-Allow-Origin', 'http://localhost:5180');
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'content-type' }).end(); return; }
    if (req.method === 'GET' && url.pathname === '/list') {
      const ids = [];
      for (const d of await readdir(MODELS, { withFileTypes: true })) {
        if (d.isDirectory()) { try { await stat(join(MODELS, d.name, 'model.glb')); ids.push(d.name); } catch { /* no model */ } }
      }
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(ids));
      return;
    }
    if (req.method === 'POST' && url.pathname === '/save') {
      const id = url.searchParams.get('id') || '', which = url.searchParams.get('which');
      if (!/^[a-z0-9_]+$/.test(id) || !['hi', 'lo'].includes(which)) { res.writeHead(400).end('bad id'); return; }
      await stat(join(MODELS, id, 'model.glb'));
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const buf = Buffer.concat(chunks);
      if (buf.toString('ascii', 0, 4) !== 'glTF') { res.writeHead(400).end('not a glb'); return; }
      await writeFile(join(MODELS, id, `model.${which}.glb`), buf);
      res.writeHead(200).end(String(buf.length));
      return;
    }
    let path = decodeURIComponent(url.pathname);
    const file = normalize(join(ROOT, path));
    if (!file.startsWith(ROOT + sep)) { res.writeHead(403).end(); return; }
    const info = await stat(file);
    if (!info.isFile()) throw new Error('not a file');
    res.writeHead(200, { 'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(await readFile(file));
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(PORT, '127.0.0.1', () => console.log(`model optimiser API on ${PORT}; open http://localhost:5180/tools/models/optimize.html`));
