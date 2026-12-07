// The Pike house (Morgan's home), 211 5th Ave: our own plan, built by
// world/builders/home.js (owner, 2026-12-06: no downloaded house models; real size).
//
// Size and roof from the 2016 lidar: a 20.6 x 9.1 m outline, eaves at 4.0 m, ridge at
// 8.1 m, a gable along the street: a story-and-a-half house, the upstairs under the
// roof (knee walls, sloped ceilings) with dormers front and back.
//
// House frame, metres: x along the street (east +), z toward the street (front +z),
// y up from the house's base (the highest ground under it). The outer wall faces are
// at x = +-10.3 and z = +-4.55; the rooms below are measured to the inside faces
// (x +-10.05, z +-4.3). Interior walls are centrelines, 0.12 m thick.
//
// E1 needs (docs/story/E1_MAKE_DINNER.md): the yellow kitchen with its window on the
// street, the wall phone by the fridge and the back door with the flashlight drawer;
// the den (wood panelling, recliner, TV); the dining room; the hall closet (candles)
// under the stairs; the basement door; the front door; upstairs, Abel's room at the
// top of the stairs, Morgan's, Mom's, the bathroom and the up hall.

export const HOME_PLAN = {
  outer: [20.6, 9.1],
  wall: 0.25,          // outside walls
  part: 0.12,          // inside walls
  floor1: 0.55,        // ground floor, above the base
  ceil1: 3.15,         // ground floor ceiling (2.6 m rooms)
  floor2: 3.40,        // upstairs floor
  eave: 4.0,           // outside, where the roof meets the wall
  ridge: 8.1,
  roofThick: 0.25,     // roof deck + rafters: the ceiling under it sits this much lower
  ceil2: 5.8,          // upstairs flat ceiling (2.4 m)
  knee: 3.6,           // upstairs knee walls (z = +-3.6, about 1.2 m tall)

  colors: { siding: '#c9c2ad', trim: '#efe9da', roof: '#3b3836', door: '#5a1e1a', foundation: '#77736b', shutter: '#2c3a2c' },

  // Rooms: rects [x0, z0, x1, z1] on a floor. Finishes: wall colour and surface,
  // floor colour and surface, ceiling colour. `lamp`: a ceiling light [x, z] (on at
  // dusk unless `off`); `glow`: the window glow seen from outside when it's on.
  rooms: [
    // ground floor
    { id: 'kitchen', floor: 1, rects: [[5.6, -4.3, 10.05, 4.3], [2.6, -4.3, 5.6, 0]], wall: ['#d9b84a', 'plain'], floorc: ['#c9b27a', 'plain'], lamp: [7.6, 0.4], glow: '#ffd27a' },
    { id: 'dining', floor: 1, rects: [[2.6, 0, 5.6, 4.3]], wall: ['#7a5a48', 'plain'], floorc: ['#5a3a24', 'planks'], lamp: [4.1, 2.15], glow: '#ffbe78' },
    { id: 'hall', floor: 1, rects: [[-2.4, -4.3, 2.6, 4.3]], wall: ['#b7ab8e', 'plain'], floorc: ['#8f8570', 'plain'], lamp: [0.1, 2.9], glow: '#ffc58a' },
    { id: 'den', floor: 1, rects: [[-6.2, 0, -2.4, 4.3]], wall: ['#5b3a22', 'planks'], floorc: ['#4a3b2c', 'plain'], lamp: [-4.3, 2.1], glow: '#ffae66', tv: true },
    { id: 'front', floor: 1, rects: [[-10.05, 0, -6.2, 4.3]], wall: ['#8c8a6e', 'plain'], floorc: ['#5e4a34', 'planks'], lamp: [-8.1, 2.1], off: true },
    { id: 'sewing', floor: 1, rects: [[-10.05, -4.3, -5.0, 0]], wall: ['#9b8f7a', 'plain'], floorc: ['#6a5a44', 'planks'], lamp: [-7.5, -2.1], off: true },
    { id: 'bath1', floor: 1, rects: [[-5.0, -4.3, -2.4, 0]], wall: ['#a9c0b4', 'plain'], floorc: ['#d8d4c4', 'plain'], lamp: [-3.7, -2.1], off: true },
    { id: 'cellar', floor: 1, rects: [[0.6, -1.6, 2.6, 0.5]], wall: ['#6e6a60', 'plain'], floorc: ['#5a5650', 'concrete'], dark: true },
    // upstairs
    { id: 'uphall', floor: 2, rects: [[-5.6, -0.5, 5.6, 0.5], [-5.6, 0.5, -2.2, 1.5]], wall: ['#b7ab8e', 'plain'], floorc: ['#6e5c48', 'plain'], lamp: [-3.4, 0.4], glow: '#ffc58a' },
    { id: 'abel', floor: 2, rects: [[-5.6, -3.6, -1.0, -0.5]], wall: ['#8a9a8a', 'plain'], floorc: ['#5a4a3a', 'planks'], lamp: [-3.3, -2.0], glow: '#ffb066' },
    { id: 'bath2', floor: 2, rects: [[-1.0, -3.6, 1.8, -0.5]], wall: ['#c7d6cf', 'plain'], floorc: ['#e2ddd0', 'plain'], lamp: [0.4, -2.0], off: true },
    { id: 'spare', floor: 2, rects: [[1.8, -3.6, 5.6, -0.5]], wall: ['#a39684', 'plain'], floorc: ['#5e4a34', 'planks'], lamp: [3.7, -2.0], off: true },
    { id: 'morgan', floor: 2, rects: [[1.55, 0.5, 5.6, 3.6]], wall: ['#5e6f8a', 'plain'], floorc: ['#7a6a5a', 'plain'], lamp: [3.6, 2.0], glow: '#ffc890' },
    { id: 'storage', floor: 2, rects: [[-5.6, 1.5, -2.2, 3.6]], wall: ['#8a8070', 'planks'], floorc: ['#6a5a44', 'planks'], dark: true },
    { id: 'mom', floor: 2, rects: [[-10.05, -3.6, -5.6, 3.6]], wall: ['#b49a9a', 'plain'], floorc: ['#7a6a5a', 'plain'], lamp: [-7.8, 0], off: true },
    { id: 'attic', floor: 2, rects: [[5.6, -3.6, 10.05, 3.6]], wall: ['#6a5a44', 'planks'], floorc: ['#5a4a36', 'planks'], dark: true },
  ],

  // Inside walls: centreline a -> b (axis-aligned), openings along it measured from a.
  // `leaf`: a door that swings (hinge at the opening's start or end, opening into +n
  // or -n side); `static`: a closed leaf the player can't open (yet).
  walls: [
    // ground floor
    { floor: 1, a: [-6.2, 0], b: [-6.2, 4.3], open: [{ at: 1.5, w: 1.4, cased: true }] },
    { floor: 1, a: [-10.05, 0], b: [-2.4, 0], open: [{ at: 2.0, w: 0.8, leaf: 'start', into: -1, name: 'sewing' }] },
    { floor: 1, a: [-5.0, -4.3], b: [-5.0, 0] },
    { floor: 1, a: [-2.4, -4.3], b: [-2.4, 4.3], open: [{ at: 1.3, w: 0.76, leaf: 'end', into: -1, name: 'bath1' }, { at: 7.2, w: 1.4, cased: true }] },
    { floor: 1, a: [2.6, -4.3], b: [2.6, 4.3], open: [{ at: 1.45, w: 0.9, cased: true }, { at: 6.2, w: 1.4, cased: true }] },
    { floor: 1, a: [2.6, 0], b: [5.6, 0], open: [{ at: 0.7, w: 1.6, cased: true }] },
    { floor: 1, a: [5.6, 0], b: [5.6, 4.3] },
    // the stair wall (the stair runs along its front) and the cellar door's box
    { floor: 1, a: [-2.4, 0.5], b: [2.6, 0.5] },
    { floor: 1, a: [0.6, -1.6], b: [0.6, 0.5], open: [{ at: 0.65, w: 0.8, leaf: 'end', into: 1, static: true, name: 'basement' }] },
    { floor: 1, a: [0.6, -1.6], b: [2.6, -1.6] },
    // upstairs
    { floor: 2, a: [-5.6, -0.5], b: [5.6, -0.5], open: [{ at: 2.3, w: 0.8, leaf: 'start', into: -1, name: 'abel' }, { at: 5.65, w: 0.7, leaf: 'start', into: -1, name: 'bath2' }, { at: 8.9, w: 0.8, leaf: 'start', into: -1, name: 'spare' }] },
    { floor: 2, a: [1.55, 0.5], b: [5.6, 0.5], open: [{ at: 0.5, w: 0.8, leaf: 'start', into: 1, name: 'morgan' }] },
    { floor: 2, a: [-5.6, 1.5], b: [-2.2, 1.5], open: [{ at: 1.2, w: 0.7, leaf: 'start', into: 1, name: 'storage' }] },
    { floor: 2, a: [-2.2, 1.5], b: [1.55, 1.5] },
    { floor: 2, a: [-5.6, -3.6], b: [-5.6, 3.6], open: [{ at: 3.6, w: 0.8, leaf: 'start', into: -1, name: 'mom' }] },
    { floor: 2, a: [5.6, -3.6], b: [5.6, 3.6], open: [{ at: 3.6, w: 0.8, leaf: 'end', into: 1, name: 'attic' }] },
    { floor: 2, a: [-1.0, -3.6], b: [-1.0, -0.5] },
    { floor: 2, a: [1.8, -3.6], b: [1.8, -0.5] },
    { floor: 2, a: [1.55, 0.5], b: [1.55, 3.6] },
    { floor: 2, a: [-2.2, 1.5], b: [-2.2, 3.6] },
  ],

  // The stair: along the stair wall, from the foyer (bottom at x1) up to the upstairs
  // landing (top at x0); a closet under its high end (the hall closet).
  stair: { x0: -2.2, x1: 1.55, z0: 0.56, z1: 1.5, risers: 15, closet: { x0: -2.4, x1: -0.5, door: [-1.9, -1.2] } },

  // Outside openings. wall: front (+z), back, west (-x), east (+x); at: the centre along
  // the wall (x for front/back, z for the gable ends); floor 1 or 2; sill above that
  // floor; w x h. door: true for doors (sill 0).
  openings: [
    // front
    { wall: 'front', at: -8.1, floor: 1, sill: 0.85, w: 1.0, h: 1.45, room: 'front' },
    { wall: 'front', at: -4.3, floor: 1, sill: 0.85, w: 1.8, h: 1.45, room: 'den' },
    { wall: 'front', at: 0.0, floor: 1, door: true, w: 0.92, h: 2.03, room: 'hall', name: 'front' },
    { wall: 'front', at: 4.1, floor: 1, sill: 0.85, w: 1.0, h: 1.45, room: 'dining' },
    { wall: 'front', at: 7.8, floor: 1, sill: 1.05, w: 1.3, h: 1.05, room: 'kitchen' },
    // back
    { wall: 'back', at: -8.5, floor: 1, sill: 0.85, w: 1.0, h: 1.4, room: 'sewing' },
    { wall: 'back', at: -3.7, floor: 1, sill: 1.45, w: 0.6, h: 0.6, room: 'bath1' },
    { wall: 'back', at: -0.9, floor: 1, sill: 0.85, w: 0.8, h: 1.3, room: 'hall' },
    { wall: 'back', at: 4.1, floor: 1, sill: 0.95, w: 1.0, h: 1.2, room: 'kitchen' },
    { wall: 'back', at: 6.9, floor: 1, sill: 0.95, w: 1.0, h: 1.2, room: 'kitchen' },
    { wall: 'back', at: 8.9, floor: 1, door: true, w: 0.86, h: 2.03, room: 'kitchen', name: 'back' },
    // gable ends
    { wall: 'west', at: 2.2, floor: 1, sill: 0.85, w: 1.0, h: 1.45, room: 'front' },
    { wall: 'west', at: -2.2, floor: 1, sill: 0.85, w: 1.0, h: 1.4, room: 'sewing' },
    { wall: 'west', at: 0.0, floor: 2, sill: 0.8, w: 1.0, h: 1.3, room: 'mom' },
    { wall: 'east', at: -1.6, floor: 1, sill: 0.95, w: 1.0, h: 1.2, room: 'kitchen' },
    { wall: 'east', at: 0.0, floor: 2, sill: 1.0, w: 0.7, h: 0.9, room: 'attic' },
  ],

  // Wall dormers (the house wall carries on up into them): the centre along the wall.
  dormers: [
    { wall: 'front', at: -7.8, room: 'mom' }, { wall: 'front', at: -3.9, room: 'storage' }, { wall: 'front', at: 3.6, room: 'morgan' },
    { wall: 'back', at: -7.8, room: 'mom' }, { wall: 'back', at: -3.3, room: 'abel' }, { wall: 'back', at: 0.4, room: 'bath2' }, { wall: 'back', at: 3.7, room: 'spare' },
  ],
  dormer: { half: 0.8, eave: 5.45, ridge: 6.2, ceil: 5.25, sill: 0.75, w: 0.8, h: 0.95 },
};
