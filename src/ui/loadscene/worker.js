// The loading screen's renderer runs here, off the main thread, so the scene keeps
// moving while the town builds (ui/LoadingScreen.js starts it; scene.js draws).
//
// Workers don't get the page's import map, so the game's modules (which import
// 'three' and 'three/addons/...') are linked here by hand: each module's source is
// fetched, its import specifiers are pointed at linked copies (blob URLs), and the
// result is imported. 'three' itself has no imports and is used as is.
// Nothing here may import a bare specifier.

const ROOT = new URL('../../../', import.meta.url).href;
const MAP = { three: ROOT + 'vendor/three/three.module.js' };
const ADDONS = ROOT + 'vendor/three/addons/';
const SPEC = /(\bimport\s*(?:[\w*{}\s,$]+?\s*from\s*)?|\bexport\s*(?:[\w*{}\s,$]+?)\s*from\s*)(['"])([^'"]+)\2/g;
const linked = new Map();

function resolve(spec, base) {
  if (MAP[spec]) return MAP[spec];
  if (spec.startsWith('three/addons/')) return ADDONS + spec.slice('three/addons/'.length);
  return new URL(spec, base).href;
}

function link(url) {
  if (url === MAP.three) return Promise.resolve(url);
  let p = linked.get(url);
  if (p) return p;
  p = (async () => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    const src = await res.text();
    const specs = new Set();
    for (const m of src.matchAll(SPEC)) specs.add(m[3]);
    const to = new Map();
    for (const s of specs) to.set(s, await link(resolve(s, url)));
    const out = src.replace(SPEC, (all, head, q, s) => head + q + to.get(s) + q);
    return URL.createObjectURL(new Blob([out + `\n//# sourceURL=${url}`], { type: 'text/javascript' }));
  })();
  linked.set(url, p);
  return p;
}

let scene = null;
const early = [];
self.onmessage = (e) => {
  if (scene) scene.message(e.data);
  else early.push(e.data);
};

(async () => {
  try {
    const mod = await import(await link(new URL('./scene.js', import.meta.url).href));
    scene = new mod.LoadScene(ROOT, (msg, transfer) => self.postMessage(msg, transfer || []));
    for (const m of early) scene.message(m);
  } catch (err) {
    self.postMessage({ type: 'error', message: String(err?.stack || err) });
  }
})();
