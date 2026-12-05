// The title screen starts its ambience bed before the director's audio log is
// installed; put it back at t=0 so the mix matches what the game plays.
import fs from 'node:fs';
const [,, inp, out] = process.argv;
const log = JSON.parse(fs.readFileSync(inp, 'utf8'));
log.unshift({ t: 0, kind: 'loop', name: 'amb', id: 'amb.night_town', file: 'ambience/night_town_loop.ogg', gain: 0.7, fade: 3, bus: 'ambience' });
fs.writeFileSync(out, JSON.stringify(log));
console.log('events', log.length);
