// Maps game events to sounds from assets/audio/manifest.json. Gameplay code
// never names sound files; it emits events, and this file decides what plays.
// Missing files are skipped silently, so this works before the library is filled.
export function register(game) {
  const { bus, audio } = game;
  const lm = () => game.entities.get('leaning_man');

  bus.on('footstep', ({ surface, sprint, crouch }) => {
    audio.play(`footstep.${surface}`, { volume: crouch ? 0.35 : sprint ? 1 : 0.7 });
  });
  bus.on('player:jump', () => audio.play('player.jump'));
  bus.on('player:land', ({ speed }) => audio.play('player.land', { volume: Math.min(1, speed / 10) }));
  bus.on('player:caught', () => audio.play('player.caught'));

  bus.on('flashlight', ({ on }) => audio.play(on ? 'tool.flashlight_on' : 'tool.flashlight_off'));
  bus.on('tool:equip', ({ id }) => { if (id !== 'flashlight' || game.state === 'playing') audio.play('tool.equip', { volume: 0.6 }); });

  bus.on('stalker:appear', ({ position }) => audio.play('stalker.appear', { position: position.clone().setY(position.y + 2) }));
  bus.on('stalker:step', ({ position }) => audio.play('stalker.step', { position }));
  bus.on('stalker:vanish', () => { const e = lm(); if (e) audio.play('stalker.vanish', { position: e.position.clone().setY(e.position.y + 2) }); });
  bus.on('stalker:sighted', () => audio.play('stinger.sighting'));

  // The woods (story/Wilderness.js): the deeper the stage, the quieter it gets.
  // Stage 1 thins the bed, stage 4 is dead air. No stingers, no text.
  let wild = 0;
  bus.on('wild:stage', ({ stage }) => { wild = stage; bed(); });
  bus.on('wild:sound', ({ id, position }) => audio.play(id, { position, volume: 0.8 }));
  bus.on('wild:lightdies', () => audio.play('tool.flashlight_die'));

  // Ambience beds follow the zone the player is in.
  const bed = () => {
    if (game.state !== 'playing' && game.state !== 'cutscene') return;
    const inTown = game.world.zones.inside.has('alder_town');
    const hush = wild >= 4 ? 0 : wild >= 1 ? 0.45 : 1;
    audio.setLoop('amb', hush > 0 ? (inTown ? 'amb.night_town' : 'amb.woods_night') : null, { fade: wild >= 4 ? 6 : 4, volume: hush });
    audio.setLoop('wind', 'amb.wind_light', { fade: 4, volume: (inTown ? 0.5 : 1) * (wild >= 4 ? 0.12 : 1) });
    const weather = game.renderer.atmosphere.current.weather;
    audio.setLoop('rain', weather === 'rain' ? 'amb.rain' : null, { fade: 4 });
  };
  bus.on('zone:enter', bed);
  bus.on('zone:exit', bed);
  bus.on('state', ({ to }) => {
    if (to === 'playing') bed();
    if (to === 'title') { audio.setLoop('wind', null); audio.setLoop('rain', null); audio.setLoop('heart', null); }
  });

  // Small background system: tired breathing, distant dogs, the creature's breath.
  let dogTimer = 25, breathTimer = 0, lmBreath = 0;
  game.addSystem({
    update(dt) {
      if (game.state !== 'playing') return;
      const p = game.player;
      breathTimer -= dt;
      if (p.stamina < 0.25 && breathTimer <= 0) { audio.play('player.breath_tired', { volume: 0.7 }); breathTimer = 2.6; }
      dogTimer -= dt;
      if (dogTimer <= 0) {
        dogTimer = 30 + Math.random() * 50;
        const a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 80;
        audio.play('amb.dog_far', { position: p.position.clone().set(p.position.x + Math.cos(a) * d, p.position.y + 2, p.position.z + Math.sin(a) * d), volume: 0.6 });
      }
      const e = lm();
      lmBreath -= dt;
      if (e?.object.visible && e.distance < 14 && lmBreath <= 0) {
        lmBreath = 3.5 + Math.random() * 2;
        audio.play('stalker.breath', { follow: e.chest });
      }
    },
  }, 85, ['playing']);
}
