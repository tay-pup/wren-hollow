import manifest from './manifest.js';

// Imports every module listed in manifest.js (in parallel), then calls each
// module's register(game) in manifest order. A broken content file is logged
// and skipped so it never takes the whole game down.
export async function loadContent(game) {
  const urls = manifest.map((p) => new URL(p, import.meta.url).href);
  const results = await Promise.allSettled(urls.map((u) => import(u)));
  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    if (r.status === 'rejected') {
      console.error(`[content] failed to import ${manifest[i]}`, r.reason);
      continue;
    }
    if (typeof r.value.register !== 'function') {
      console.warn(`[content] ${manifest[i]} has no register(game) export`);
      continue;
    }
    try {
      await r.value.register(game);
    } catch (err) {
      console.error(`[content] register() failed in ${manifest[i]}`, err);
    }
  }
  game.bus.emit('content:loaded');
}
