const DEV = new URLSearchParams(location.search).has('dev');

// F3 / ` : frame timing, draw calls, triangles, lights, position, AI state.
export class DebugOverlay {
  constructor(game) {
    this.game = game;
    this.el = document.createElement('div');
    this.el.className = 'debug';
    game.uiRoot.append(this.el);
    this.on = game.settings.get('showFps');
    this.el.classList.toggle('on', this.on);
    this.acc = 0;
    this.frames = 0;
    this.fps = 0;
    this.worst = 0;
    game.settings.onChange((k, v) => { if (k === 'showFps') { this.on = v; this.el.classList.toggle('on', v); } });
  }

  update() {
    const g = this.game;
    if (g.input.pressed('debug')) g.settings.set('showFps', !this.on);
    const dt = g.realDt || 0;
    this.acc += dt;
    this.frames++;
    this.worst = Math.max(this.worst, dt);
    if (this.acc < 0.5) return;
    this.fps = this.frames / this.acc;
    const worstMs = this.worst * 1000;
    this.acc = 0;
    this.frames = 0;
    this.worst = 0;
    if (!this.on) return;
    const r = g.renderer, p = g.player.position, lm = g.entities.get('leaning_man');
    this.el.textContent = [
      `${this.fps.toFixed(0)} fps   worst ${worstMs.toFixed(1)} ms   cpu(render) ${r.stats.cpuMs.toFixed(2)} ms`,
      `draws ${r.stats.calls}   tris ${(r.stats.triangles / 1000).toFixed(0)}k   lamps ${g.lights.uniforms.uLampCount.value}/${g.lights.lamps.length}`,
      `pos ${p.x.toFixed(1)} ${p.y.toFixed(1)} ${p.z.toFixed(1)}   state ${g.state}   atmo ${r.atmosphere.targetId}`,
      `fear ${g.director.fear.toFixed(2)}   stalker ${lm ? `${lm.mode} ${lm.distance.toFixed(0)}m${lm.observed ? ' seen' : ''}${lm.lit ? ' lit' : ''}` : '-'}`,
      `tier ${g.settings.tier}${g.settings.get('quality') === 'auto' ? ' (auto)' : ''}   scale ${(g.settings.get('renderScale') * (g.settings.get('dynamicRes') ? r.dynScale : 1)).toFixed(2)}   view ${g.settings.get('viewDistance')}m   terrain ${g.world.terrain.stats.shown}/${g.world.terrain.stats.tiles}${g.world.terrain.stats.queued ? ` +${g.world.terrain.stats.queued}` : ''}   trees ${g.world.vegetation.stats.near}+${g.world.vegetation.stats.far}`,
      // The woods timer is dev-only (add ?dev to the URL): players never see it.
      ...(DEV ? [`wild ${g.wilderness.exposure.toFixed(2)} stage ${g.wilderness.stage}   depth ${g.wilderness.depth.toFixed(0)}m`] : []),
    ].join('\n');
  }
}
