import { RNG, fbm2, smoothstep } from '../../core/rng.js';
import { makePine, makeSnag, makeBareTree, makeShrub } from '../builders/trees.js';

// Woods around the town: sparse yard trees inside, dense pine forest outside,
// thinning out on steep and high ground, snow-covered pines on the peaks.
export function buildForest(world, ctx) {
  const rng = new RNG(4242);
  const terrain = world.terrain;
  const tree = { material: world.treeMat };
  for (let i = 0; i < 4; i++) {
    const o = { height: 11 + i * 2.5, tiers: 7 + i };
    world.defineVariant(`pine_${i}`, makePine(100 + i, o), { ...tree, collider: 0.32, lod: makePine(100 + i, { ...o, lod: true }) });
  }
  const snowPine = { height: 12, tiers: 8, snow: true };
  world.defineVariant('pine_snow', makePine(300, snowPine), { ...tree, collider: 0.3, lod: makePine(300, { ...snowPine, lod: true }) });
  world.defineVariant('snag', makeSnag(77), { ...tree, collider: 0.25, lod: makeSnag(77, { lod: true }) });
  world.defineVariant('bare_c', makeBareTree(91, { height: 12, depth: 3 }), { ...tree, collider: 0.4, lod: makeBareTree(91, { height: 12, lod: true }) });
  world.defineVariant('shrub_b', makeShrub(17), { ...tree, lod: makeShrub(17, { lod: true }), maxDist: 90 });

  const occupied = (x, z, r) => {
    let hit = false;
    world.colliders.query(x - r, x + r, z - r, z + r, (s) => {
      if (hit) return;
      if (s.type === 'box') hit = x > s.minX - r && x < s.maxX + r && z > s.minZ - r && z < s.maxZ + r;
      else hit = Math.hypot(x - s.x, z - s.z) < s.r + r;
    });
    return hit;
  };

  // Real trees out past the tier's forest draw distance; beyond that the
  // terrain shader paints canopy (Terrain.forestAt).
  const R = Math.max(700, (world.game.settings.get('forestDistance') ?? 600) + 120), step = 7;
  for (let gz = -R; gz < R; gz += step) {
    for (let gx = -R; gx < R; gx += step) {
      const x = gx + rng.float(-3, 3), z = gz + rng.float(-3, 3);
      const r = Math.hypot(x, z);
      if (r > R) continue;
      const town = r < 235 && Math.abs(x) < 175;
      const density = town ? 0.05 : smoothstep(200, 300, r) * (0.35 + fbm2(x * 0.01, z * 0.01, 3) * 0.9);
      if (rng.next() > density) continue;
      if (world.nearRoad(x, z, 3)) continue;
      const y = terrain.heightAt(x, z);
      const slope = Math.abs(terrain.heightAt(x + 2, z) - terrain.heightAt(x - 2, z)) + Math.abs(terrain.heightAt(x, z + 2) - terrain.heightAt(x, z - 2));
      if (slope > 3.2) continue;
      if (occupied(x, z, town ? 4 : 1)) continue;
      let id;
      if (y > 85) id = rng.chance(0.75) ? 'pine_snow' : 'snag';
      else if (town) id = rng.pick(['bare_a', 'bare_c', 'pine_0', 'shrub_b', 'shrub_b']);
      else id = rng.chance(0.08) ? 'snag' : rng.chance(0.07) ? 'bare_c' : `pine_${rng.int(0, 3)}`;
      world.place(id, x, y - 0.2, z, rng.float(0, 6.28), rng.float(0.75, 1.3), rng.float(0.75, 1.15));
    }
  }
}
