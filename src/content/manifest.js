// Every content module the game loads, in order. Each file exports
// `register(game)` and adds definitions to the registry (atmospheres, tools,
// spawns, quests, achievements...). To add content: create a file, list it here.
export default [
  './atmospheres.js',
  './tools/flashlight.js',
  './sound_events.js',
  './entities/leaning_man.js',
  './doors.js',
  './npcs/alder_street.js',
  './achievements.js',
  './quests/prologue.js',
];
