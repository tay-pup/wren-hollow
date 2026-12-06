// Dev-mode map (ui/DevMode.js): a corner minimap and, with M, a full map you can
// zoom, drag and click to teleport. Drawn from the real map data (world.map) so
// it looks like the game's own winter: snow-covered ground shaded by the lidar
// relief, the measured canopy, water, every road at its width, every building
// on its footprint, with street and place names. Players never see this.
//
// Tiles of TILE px are drawn once per zoom level and cached, a few per frame.

const TILE = 256;
const LEVELS = [0.5, 1, 2, 4, 8, 16, 32];          // metres per pixel
const MINI_LEVEL = 2;                               // 2 m/px in the corner map
const MAX_TILES_PER_FRAME = 2;
const AREA_KEY = 'wren.playArea';

const ROAD = {
  highway: ['#2a2a2c', '#77746c'], ramp: ['#2a2a2c', '#77746c'], main: ['#2e2e31', '#8a877f'],
  street: ['#343437', '#8a877f'], drive: ['#4a4845', null], track: ['#6b6052', null], path: ['#7d776a', null],
};
const PLACE_NAMES = {
  start: '211 5th Ave (home)', high_school: 'Fruitport High', calvary: 'Calvary Church', middle_school: 'Middle school',
  elementary: 'Elementary school', pomona_park: 'Pomona Park', library: 'Library', gas_village_a: 'Gas station (village)',
  gas_village_b: 'Gas station (village 2)', gas_main: 'Gas station', gas_north: 'Gas station (north)', farr_park: 'Farr Park',
};

export class MiniMap {
  constructor(game) {
    this.game = game;
    this.map = game.world.map;
    this.tiles = new Map();
    this.queue = [];
    this.queued = new Set();

    this.mini = document.createElement('canvas');
    this.mini.className = 'minimap';
    this.mini.width = this.mini.height = 220;
    this.miniInfo = document.createElement('div');
    this.miniInfo.className = 'minimap-info';
    this.big = document.createElement('div');
    this.big.className = 'bigmap interactive';
    this.bigCanvas = document.createElement('canvas');
    this.bigInfo = document.createElement('div');
    this.bigInfo.className = 'bigmap-info';
    this.big.append(this.bigCanvas, this.bigInfo);
    game.uiRoot.append(this.mini, this.miniInfo, this.big);
    this.mctx = this.mini.getContext('2d');
    this.bctx = this.bigCanvas.getContext('2d');

    this.shown = false;
    this.expanded = false;
    this.level = 3;                 // big map zoom (index into LEVELS)
    this.cx = 0; this.cz = 0;       // big map centre
    this.mouse = { x: 0, y: 0, down: false, dragged: false, sx: 0, sy: 0 };
    this.near = {};
    this.infoTimer = 0;

    // The play area (assets/map/fruitport/play_area.json), editable here with B.
    // Edits stay in this browser (localStorage) until they're copied into the file.
    this.editing = false;
    this.drag = -1;
    this.area = null;
    if (this.map?.playArea) {
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(AREA_KEY) || 'null'); } catch { /* none */ }
      this.area = (saved && saved.length >= 3 ? saved : this.map.playArea.outline).map((p) => p.slice());
      this.edited = !!saved;
    }

    if (this.map) this.prepare();
    if (this.area) this.findCrossings();
    this.bindBig();
  }

  // Roads and buildings with their bounding boxes; street-name label spots.
  prepare() {
    const m = this.map;
    this.roads = m.roads.map((r) => {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const [x, z] of r.pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      return { r, x0: x0 - r.half, x1: x1 + r.half, z0: z0 - r.half, z1: z1 + r.half };
    });
    this.buildings = m.buildings.map((b) => {
      const fx = Math.cos(b.face), fz = Math.sin(b.face), hd = b.d / 2, hw = b.w / 2;
      const pts = [[-hd, -hw], [hd, -hw], [hd, hw], [-hd, hw]].map(([a, c]) => [b.cx + fx * a - fz * c, b.cz + fz * a + fx * c]);
      const rad = Math.hypot(hd, hw);
      return { pts, x0: b.cx - rad, x1: b.cx + rad, z0: b.cz - rad, z1: b.cz + rad, big: b.area > 900 };
    });
    // a label per street: on its longest straight piece, kept apart from the same name
    const best = new Map();
    for (const r of m.roads) {
      if (!r.street || !(r.kind === 'street' || r.kind === 'main' || r.kind === 'highway')) continue;
      for (let i = 1; i < r.pts.length; i++) {
        const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], L = Math.hypot(bx - ax, bz - az);
        if (L < 60) continue;
        const list = best.get(r.street) || [];
        const x = (ax + bx) / 2, z = (az + bz) / 2;
        if (list.some((p) => Math.hypot(p.x - x, p.z - z) < 500)) continue;
        let ang = Math.atan2(bz - az, bx - ax);
        if (ang > Math.PI / 2) ang -= Math.PI; else if (ang < -Math.PI / 2) ang += Math.PI;
        list.push({ x, z, ang, name: r.street });
        best.set(r.street, list);
      }
    }
    this.labels = [...best.values()].flat();
    this.places = Object.entries(m.named).map(([id, p]) => ({ id, name: PLACE_NAMES[id] || id, x: p.x, z: p.z }));
  }

  // ---- tiles ----------------------------------------------------------------------
  tile(li, tx, tz) {
    const key = `${li}:${tx}:${tz}`;
    const t = this.tiles.get(key);
    if (t) return t;
    if (!this.queued.has(key)) { this.queued.add(key); this.queue.push([li, tx, tz, key]); }
    return null;
  }

  renderTile(li, tx, tz) {
    const m = this.map, mpp = LEVELS[li], span = TILE * mpp;
    const X0 = tx * span, Z0 = tz * span;
    const c = document.createElement('canvas');
    c.width = c.height = TILE;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(TILE, TILE), d = img.data;
    const e = Math.max(1, mpp);
    for (let j = 0; j < TILE; j++) {
      const z = Z0 + (j + 0.5) * mpp;
      for (let i = 0; i < TILE; i++) {
        const x = X0 + (i + 0.5) * mpp;
        const k = (j * TILE + i) * 4;
        if (!m.inside(x, z)) { d[k] = d[k + 1] = d[k + 2] = 18; d[k + 3] = 255; continue; }
        // relief: light from the north-west, like a printed topo map
        const h = m.heightAt(x, z);
        const dx = m.heightAt(x + e, z) - h, dz = m.heightAt(x, z + e) - h;
        const shade = Math.max(0.55, Math.min(1.25, 1 - (dx + dz) / e * 1.6));
        let r, g, b;
        const cover = m.coverAt(x, z);
        if (m.waterAt(x, z) > 0.5) { r = 34; g = 46; b = 58; }
        else {
          const cv = m.canopyAt(x, z);
          const wood = cv >= 0 ? Math.min(1, Math.max(0, (cv - 3) / 8)) : (cover === 41 || cover === 42 || cover === 43 || cover === 90) ? 0.8 : 0;
          const ever = cover === 42 ? 1 : cover === 43 ? 0.5 : cover === 90 ? 0.35 : 0.12;
          // snow ground, a little grey in town, then bare woods (grey-brown) or pines (dark green)
          const dev = cover >= 21 && cover <= 24 ? 0.08 : 0;
          r = 214 - dev * 120; g = 218 - dev * 110; b = 224 - dev * 90;
          const wr = 92 * (1 - ever) + 40 * ever, wg = 88 * (1 - ever) + 62 * ever, wb = 84 * (1 - ever) + 48 * ever;
          r += (wr - r) * wood; g += (wg - g) * wood; b += (wb - b) * wood;
        }
        d[k] = Math.min(255, r * shade); d[k + 1] = Math.min(255, g * shade); d[k + 2] = Math.min(255, b * shade); d[k + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const X1 = X0 + span, Z1 = Z0 + span;
    const P = (x, z) => [(x - X0) / mpp, (z - Z0) / mpp];
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // roads: edge colour under, surface on top
    for (const pass of [0, 1]) {
      for (const o of this.roads) {
        if (o.x1 < X0 || o.x0 > X1 || o.z1 < Z0 || o.z0 > Z1) continue;
        const col = ROAD[o.r.kind] || ROAD.street;
        if (pass === 0 && !col[1]) continue;
        const w = Math.max(pass === 0 ? 2 : 1, o.r.w / mpp + (pass === 0 ? Math.max(1.5, 1.4 / mpp) : 0));
        if (mpp >= 16 && (o.r.kind === 'drive' || o.r.kind === 'path' || o.r.kind === 'track')) continue;
        ctx.strokeStyle = pass === 0 ? col[1] : col[0];
        ctx.lineWidth = w;
        if (o.r.kind === 'path' || o.r.kind === 'track') ctx.setLineDash([3, 3]); else ctx.setLineDash([]);
        ctx.beginPath();
        o.r.pts.forEach(([x, z], i) => { const [px, pz] = P(x, z); if (i) ctx.lineTo(px, pz); else ctx.moveTo(px, pz); });
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    // buildings: roofs, darker for the big commercial ones
    if (mpp <= 8) {
      ctx.lineWidth = 1;
      for (const o of this.buildings) {
        if (o.x1 < X0 || o.x0 > X1 || o.z1 < Z0 || o.z0 > Z1) continue;
        ctx.fillStyle = o.big ? '#4b4a4d' : '#5e5853';
        ctx.strokeStyle = '#2b2927';
        ctx.beginPath();
        o.pts.forEach(([x, z], i) => { const [px, pz] = P(x, z); if (i) ctx.lineTo(px, pz); else ctx.moveTo(px, pz); });
        ctx.closePath();
        ctx.fill();
        if (mpp <= 2) ctx.stroke();
      }
    }
    return c;
  }

  pump() {
    // coarse tiles first (they stand in for the fine ones), more per frame with the big map open
    if (this.queue.length > 1) this.queue.sort((a, b) => b[0] - a[0]);
    const per = this.expanded ? MAX_TILES_PER_FRAME * 3 : MAX_TILES_PER_FRAME;
    for (let n = 0; n < per && this.queue.length; n++) {
      const [li, tx, tz, key] = this.queue.shift();
      this.tiles.set(key, this.renderTile(li, tx, tz));
      this.queued.delete(key);
    }
  }

  // Draws the area around (cx, cz) at level li into ctx (w x h px).
  drawArea(ctx, w, h, cx, cz, li) {
    const mpp = LEVELS[li], span = TILE * mpp;
    ctx.fillStyle = '#121214';
    ctx.fillRect(0, 0, w, h);
    const left = cx - (w / 2) * mpp, top = cz - (h / 2) * mpp;
    const t0x = Math.floor(left / span), t1x = Math.floor((left + w * mpp) / span);
    const t0z = Math.floor(top / span), t1z = Math.floor((top + h * mpp) / span);
    for (let tz = t0z; tz <= t1z; tz++) for (let tx = t0x; tx <= t1x; tx++) {
      const dx = Math.round((tx * span - left) / mpp), dy = Math.round((tz * span - top) / mpp);
      const t = this.tile(li, tx, tz);
      if (t) { ctx.drawImage(t, dx, dy); continue; }
      // not drawn yet: the same ground from the nearest coarser tile that is, scaled up
      for (let L = li + 1; L < LEVELS.length; L++) {
        const span2 = TILE * LEVELS[L], ux = Math.floor(tx * span / span2), uz = Math.floor(tz * span / span2);
        const t2 = this.tile(L, ux, uz);
        if (!t2) continue;
        const k = LEVELS[L];
        ctx.drawImage(t2, (tx * span - ux * span2) / k, (tz * span - uz * span2) / k, span / k, span / k, dx, dy, TILE + 1, TILE + 1);
        break;
      }
    }
    return { left, top, mpp };
  }

  arrow(ctx, x, y, yaw, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-yaw);
    ctx.fillStyle = '#ff5a3c';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -size); ctx.lineTo(size * 0.65, size * 0.75); ctx.lineTo(0, size * 0.35); ctx.lineTo(-size * 0.65, size * 0.75);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // ---- the big map ---------------------------------------------------------------------
  bindBig() {
    const c = this.bigCanvas, M = this.mouse;
    c.addEventListener('mousemove', (e) => {
      if (this.drag >= 0) {
        const w = this.toWorld(e.clientX, e.clientY);
        this.area[this.drag][0] = Math.round(w.x); this.area[this.drag][1] = Math.round(w.z);
        M.x = e.clientX; M.y = e.clientY; M.dragged = true;
        return;
      }
      if (M.down) {
        const mpp = LEVELS[this.level];
        this.cx -= (e.clientX - M.x) * mpp; this.cz -= (e.clientY - M.y) * mpp;
        if (Math.hypot(e.clientX - M.sx, e.clientY - M.sy) > 4) M.dragged = true;
      }
      M.x = e.clientX; M.y = e.clientY;
    });
    c.addEventListener('mousedown', (e) => {
      M.sx = M.x = e.clientX; M.sy = M.y = e.clientY; M.dragged = false;
      if (this.editing && e.button === 0) {
        const v = this.vertexAt(e.clientX, e.clientY);
        if (v >= 0) { this.drag = v; return; }
        const m = this.midpointAt(e.clientX, e.clientY);
        if (m >= 0) {           // a new point on that edge
          const a = this.area[m], b = this.area[(m + 1) % this.area.length];
          this.area.splice(m + 1, 0, [Math.round((a[0] + b[0]) / 2), Math.round((a[1] + b[1]) / 2)]);
          this.drag = m + 1;
          return;
        }
      }
      if (e.button === 0) M.down = true;
    });
    c.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (!this.editing || this.area.length <= 3) return;
      const v = this.vertexAt(e.clientX, e.clientY);
      if (v >= 0) { this.area.splice(v, 1); this.saveArea(); }
    });
    window.addEventListener('mouseup', (e) => {
      if (this.drag >= 0) { this.drag = -1; this.saveArea(); return; }
      if (!M.down) return;
      M.down = false;
      if (!M.dragged && this.expanded && !this.editing && e.target === c) {
        const p = this.toWorld(e.clientX, e.clientY);
        this.game.devMode?.teleport(p.x, p.z);
      }
    });
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      const before = this.toWorld(e.clientX, e.clientY);
      this.level = Math.max(0, Math.min(LEVELS.length - 1, this.level + Math.sign(e.deltaY)));
      const after = this.toWorld(e.clientX, e.clientY);
      this.cx += before.x - after.x; this.cz += before.z - after.z;
    }, { passive: false });
  }

  toScreen(x, z) {
    const r = this.bigCanvas.getBoundingClientRect(), mpp = LEVELS[this.level];
    return [r.left + r.width / 2 + (x - this.cx) / mpp, r.top + r.height / 2 + (z - this.cz) / mpp];
  }

  vertexAt(sx, sy) {
    for (let i = 0; i < this.area.length; i++) {
      const [px, py] = this.toScreen(this.area[i][0], this.area[i][1]);
      if (Math.hypot(px - sx, py - sy) < 9) return i;
    }
    return -1;
  }

  midpointAt(sx, sy) {
    for (let i = 0; i < this.area.length; i++) {
      const a = this.area[i], b = this.area[(i + 1) % this.area.length];
      const [px, py] = this.toScreen((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      if (Math.hypot(px - sx, py - sy) < 8) return i;
    }
    return -1;
  }

  saveArea() {
    try { localStorage.setItem(AREA_KEY, JSON.stringify(this.area)); } catch { /* storage blocked */ }
    this.edited = true;
    this.findCrossings();
  }

  resetArea() {
    try { localStorage.removeItem(AREA_KEY); } catch { /* storage blocked */ }
    this.area = this.map.playArea.outline.map((p) => p.slice());
    this.edited = false;
    this.findCrossings();
  }

  // Every place a road crosses the line: each needs a closure in the world.
  findCrossings() {
    const A = this.area, out = [];
    for (const r of this.map.roads) {
      if (r.kind === 'path' || r.kind === 'track') continue;
      for (let k = 1; k < r.pts.length; k++) {
        const [px, pz] = r.pts[k - 1], [qx, qz] = r.pts[k];
        for (let i = 0; i < A.length; i++) {
          const [ax, az] = A[i], [bx, bz] = A[(i + 1) % A.length];
          const d = (qx - px) * (bz - az) - (qz - pz) * (bx - ax);
          if (!d) continue;
          const t = ((ax - px) * (bz - az) - (az - pz) * (bx - ax)) / d;
          const u = ((ax - px) * (qz - pz) - (az - pz) * (qx - px)) / d;
          if (t >= 0 && t <= 1 && u >= 0 && u <= 1) out.push({ x: px + (qx - px) * t, z: pz + (qz - pz) * t, kind: r.kind, name: r.street || r.ref || '' });
        }
      }
    }
    this.crossings = out;
    let a = 0;
    for (let i = 0; i < A.length; i++) { const [p, q] = A[i], [u, v] = A[(i + 1) % A.length]; a += p * v - u * q; }
    this.areaKm2 = Math.abs(a) / 2e6;
  }

  insideArea(x, z) {
    const A = this.area;
    let inside = false;
    for (let i = 0, j = A.length - 1; i < A.length; j = i++) {
      const [xi, zi] = A[i], [xj, zj] = A[j];
      if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  }

  drawArea2(ctx, W, H, S, big) {
    if (!this.area) return;
    // outside the play area dimmed
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    this.area.forEach(([x, z], i) => { const [px, py] = S(x, z); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
    ctx.closePath();
    ctx.fillStyle = 'rgba(8,6,14,0.45)';
    ctx.fill('evenodd');
    ctx.restore();
    // the official village limits, dotted
    const V = this.map.playArea.village;
    if (big && V) {
      ctx.setLineDash([4, 5]); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,220,120,0.8)';
      ctx.beginPath();
      V.forEach(([x, z], i) => { const [px, py] = S(x, z); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
      ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
    }
    // the line
    ctx.lineWidth = big ? 2.5 : 2; ctx.strokeStyle = '#ff4a3a';
    ctx.beginPath();
    this.area.forEach(([x, z], i) => { const [px, py] = S(x, z); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
    ctx.closePath(); ctx.stroke();
    if (!big) return;
    // road crossings: the closures to build
    for (const c of this.crossings) {
      const [px, py] = S(c.x, c.z);
      ctx.fillStyle = c.kind === 'drive' ? '#d08a3a' : '#ffb020';
      ctx.strokeStyle = '#000'; ctx.lineWidth = 1;
      const r = c.kind === 'drive' ? 3 : 5;
      ctx.fillRect(px - r, py - r, r * 2, r * 2); ctx.strokeRect(px - r, py - r, r * 2, r * 2);
    }
    if (this.editing) {
      for (let i = 0; i < this.area.length; i++) {
        const a = this.area[i], b = this.area[(i + 1) % this.area.length];
        const [px, py] = S(a[0], a[1]);
        ctx.fillStyle = '#fff'; ctx.strokeStyle = '#ff4a3a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        const [mx, my] = S((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath(); ctx.arc(mx, my, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  toWorld(sx, sy) {
    const r = this.bigCanvas.getBoundingClientRect(), mpp = LEVELS[this.level];
    return { x: this.cx + (sx - r.left - r.width / 2) * mpp, z: this.cz + (sy - r.top - r.height / 2) * mpp };
  }

  setShown(on) {
    this.shown = on && !!this.map;
    this.mini.classList.toggle('on', this.shown && !this.expanded);
    this.miniInfo.classList.toggle('on', this.shown && !this.expanded);
    if (!this.shown) this.setExpanded(false);
  }

  setExpanded(on) {
    this.expanded = on && this.shown;
    this.big.classList.toggle('on', this.expanded);
    this.mini.classList.toggle('on', this.shown && !this.expanded);
    this.miniInfo.classList.toggle('on', this.shown && !this.expanded);
    if (this.expanded) {
      const p = this.game.player.position;
      this.cx = p.x; this.cz = p.z;
      this.bigCanvas.width = window.innerWidth; this.bigCanvas.height = window.innerHeight;
    }
  }

  // Where a point is, in words: the street and the real coordinates.
  describe(x, z) {
    const m = this.map, o = m.json.origin;
    const r = m.nearestRoad(x, z, { kinds: ['street', 'main', 'highway', 'ramp'], radius: 2 }, this.near);
    const lat = o.lat - z / 111070, lon = o.lon + x / (111320 * Math.cos(o.lat * Math.PI / 180));
    const street = r.road && r.d < 60 ? (r.road.street || r.road.ref || 'unnamed road') : 'off road';
    return `${street}   ${lat.toFixed(5)}, ${lon.toFixed(5)}   x ${x.toFixed(0)} z ${z.toFixed(0)}   ground ${(m.json.origin.ground + m.heightAt(x, z)).toFixed(1)} m`;
  }

  update(dt) {
    if (!this.shown) return;
    this.pump();
    const p = this.game.player.position, yaw = this.game.player.yaw;
    if (!this.expanded) {
      const ctx = this.mctx, W = this.mini.width;
      this.drawArea(ctx, W, W, p.x, p.z, MINI_LEVEL);
      const mpp = LEVELS[MINI_LEVEL];
      this.drawArea2(ctx, W, W, (x, z) => [W / 2 + (x - p.x) / mpp, W / 2 + (z - p.z) / mpp], false);
      this.arrow(ctx, W / 2, W / 2, yaw, 8);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px ui-monospace, Consolas, monospace';
      ctx.fillText('N', W / 2 - 4, 12);
      this.infoTimer -= dt;
      if (this.infoTimer <= 0) { this.infoTimer = 0.4; this.miniInfo.textContent = this.describe(p.x, p.z); }
      return;
    }
    const c = this.bigCanvas, ctx = this.bctx, W = c.width, H = c.height;
    const { left, top, mpp } = this.drawArea(ctx, W, H, this.cx, this.cz, this.level);
    const S = (x, z) => [(x - left) / mpp, (z - top) / mpp];
    if (this.game.input.pressedKeys.has('KeyB') && this.area) this.editing = !this.editing;
    if (this.editing && this.game.input.pressedKeys.has('KeyR')) this.resetArea();
    this.drawArea2(ctx, W, H, S, true);
    // street names
    if (mpp <= 4) {
      ctx.font = `${mpp <= 1 ? 13 : 11}px ui-sans-serif, Segoe UI, sans-serif`;
      ctx.textAlign = 'center';
      for (const l of this.labels) {
        const [sx, sy] = S(l.x, l.z);
        if (sx < -100 || sy < -20 || sx > W + 100 || sy > H + 20) continue;
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(l.ang);
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(l.name, 0, 4);
        ctx.fillStyle = '#e8e4da'; ctx.fillText(l.name, 0, 4);
        ctx.restore();
      }
    }
    // named places
    ctx.font = 'bold 12px ui-sans-serif, Segoe UI, sans-serif';
    ctx.textAlign = 'left';
    for (const pl of this.places) {
      const [sx, sy] = S(pl.x, pl.z);
      if (sx < -10 || sy < -10 || sx > W + 10 || sy > H + 10) continue;
      ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.arc(sx, sy, 5, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.strokeText(pl.name, sx + 8, sy + 4);
      ctx.fillStyle = '#fff3c4'; ctx.fillText(pl.name, sx + 8, sy + 4);
    }
    const [px, py] = S(p.x, p.z);
    this.arrow(ctx, px, py, yaw, 10);
    // scale bar
    const bar = mpp * 120;
    ctx.fillStyle = '#fff'; ctx.fillRect(20, H - 30, 120, 3);
    ctx.font = '11px ui-monospace, Consolas, monospace';
    ctx.fillText(`${bar >= 1000 ? (bar / 1000).toFixed(1) + ' km' : bar.toFixed(0) + ' m'}`, 20, H - 38);
    this.infoTimer -= dt;
    if (this.infoTimer <= 0) {
      this.infoTimer = 0.15;
      const w = this.toWorld(this.mouse.x, this.mouse.y);
      const area = this.area ? `play area ${this.areaKm2.toFixed(2)} km², ${this.crossings.filter((c) => c.kind !== 'drive').length} road + ${this.crossings.filter((c) => c.kind === 'drive').length} driveway crossings${this.edited ? ' (edited, saved in this browser)' : ''}` : '';
      this.bigInfo.textContent = this.editing
        ? `EDITING THE PLAY AREA · drag a point · drag a small dot to add one · right-click a point to remove · R reset · B done      ${area}`
        : `${this.describe(w.x, w.z)}   ${area}      wheel zoom · drag pan · click teleport · B edit area · M close`;
    }
  }
}
