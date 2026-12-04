// Achievements: { title, desc, hidden?, on: 'event', when(data, game)?, check(game)? }.
// Ids match docs/STORY.md. Entries without a trigger belong to later chapters;
// they show as locked until that content lands.
const LIST = [
  ['first_night', 'First Night', 'Start a new game.', { on: 'game:new' }],
  ['trash_day', 'Trash Day', 'Take out the trash.', { on: 'quest:step', when: (d) => d.step === 'trash' }],
  ['neighborly', 'Neighborly', 'Check on Walt.', { on: 'npc:talked', when: (d) => d.id === 'walt' }],
  ['dont_blink', "Don't Blink", 'See the Leaning Man.', { on: 'stalker:sighted' }],
  ['lights_on', 'Lights On', 'Finish the prologue.', { on: 'quest:complete', when: (d) => d.id === 'prologue' }],
  ['night_walker', 'Night Walker', 'Walk 5 kilometers in Wren Hollow.', { check: (g) => g.stats.distance > 5000 }],
  ['chicken', 'Chicken', 'Sprint for a total of two minutes.', { check: (g) => g.stats.sprintTime > 120 }],
  ['caught', 'Caught', 'Get caught.', { hidden: true, on: 'player:caught' }],
  ['untouchable', 'Untouchable', 'Finish the prologue without being caught.', { on: 'quest:complete', when: (d, g) => d.id === 'prologue' && g.stats.caught === 0 }],
  ['battery_saver', 'Battery Saver', 'Finish the prologue with more than 90% battery.', {
    on: 'quest:complete', when: (d, g) => d.id === 'prologue' && (g.tools.get('flashlight')?.battery ?? 0) > 0.9,
  }],
  ['curious', 'Curious', 'Hold the Leaning Man in your flashlight beam.', {
    hidden: true, on: 'stalker:frozen', when: (d, g) => !!g.entities.get('leaning_man')?.beamed,
  }],
  ['tourist', 'Tourist', 'Wander past the edge of town.', { on: 'zone:exit', when: (d) => d.id === 'alder_town' }],
  ['copper_king', 'Copper King', 'Repair every line on the north grid.', {}],
  ['upgrade_1', 'Tinkerer', 'Upgrade the truck for the first time.', {}],
  ['shh', 'Shh', 'Sneak past a Pale One without waking it.', { hidden: true }],
  ['found_footage', 'Found Footage', 'Find every camcorder tape.', {}],
  ['dont_answer', "Don't Answer", 'Ignore a Caller until it gives up.', { hidden: true }],
  ['stand_still', 'Stand Still', 'Let Old Hush pass you by.', { hidden: true }],
  ['full_grid', 'Full Grid', 'Restore power to all of Wren Hollow.', {}],
  ['daybreak', 'Daybreak', 'See the sun rise.', {}],
];

export function register(game) {
  for (const [id, title, desc, extra] of LIST) {
    game.registry.register('achievement', id, { title, desc, ...extra });
  }
}
