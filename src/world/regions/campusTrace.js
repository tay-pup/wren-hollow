// The front of Wren Hollow High, traced by hand from the NAIP aerial (USDA, public
// domain): the paved plaza, drop-off loop and east lot, and the planted islands in
// them. MapData paves FRONT_PAVE and leaves the islands unpaved (they hold snow);
// campus.js curbs each island and plants a young tree in it.
export const FRONT_PAVE = [[-224.6,-92.8],[-205,-111.7],[-141.3,-111.7],[-140.3,-20],[-234.4,-20],[-234.4,-62],[-231.6,-70.4]];
// x, z, half-width, half-depth (ellipses, axis-aligned)
export const FRONT_ISLANDS = [
  [-207.8,-78.8,3,2.2],
  [-216.9,-55,4,2],
  [-223.9,-33.3,3,3],
  [-166.5,-36.8,2.5,2.5],
  [-165.8,-63.4,2,3.5],
  [-153.5,-92.8,1.2,1.2],
  [-152.5,-37.5,1.6,2.2],
  [-175.6,-79.5,2.6,2.6],
  [-170.5,-99.6,19.5,1.4],
  [-171,-92,7,2.2],
  [-144,-62,2.6,27],
];

// The wide walk that cuts the front lot on the diagonal, from the plaza out to the
// south-east corner, and the lot's aisles: rows run parallel to the walk (two aisles
// west of it, one east), plus the straight north-south aisle along the east edge.
export const FRONT_WALK = [[-203, -71], [-164.6, -19]];
const WU = [0.594, 0.805], WN = [0.805, -0.594];   // along the walk; across it, to the north-east
const aisleAt = (off) => [
  [FRONT_WALK[0][0] + WN[0] * off - WU[0] * 30, FRONT_WALK[0][1] + WN[1] * off - WU[1] * 30],
  [FRONT_WALK[0][0] + WN[0] * off + WU[0] * 90, FRONT_WALK[0][1] + WN[1] * off + WU[1] * 90],
];
export const FRONT_AISLES = [
  { pts: aisleAt(11.2) }, { pts: aisleAt(-11.2) }, { pts: aisleAt(-28.8) },
  { pts: [[-159.5, -86], [-159.5, -22]] },
];
// stalls stay off the loop road (north of this line), the walk and the islands
export const FRONT_LOT_NORTH = -86;

// The stadium: a standard 400 m track (84.39 m straights, 36.5 m inner radius,
// eight 1.22 m lanes) laid around the OSM football pitch, its long axis along the
// pitch. The NAIP aerial shows it black asphalt; the infield (turf) holds snow.
export const STADIUM = { cx: -529, cz: -120, ux: 0.70, uz: 0.714, half: 42.2, r0: 36.5, lanes: 8, lane: 1.22 };
// distance from the track's inner curb line's centre spine (0 on the infield's long axis)
export function stadiumDist(x, z) {
  const S = STADIUM, dx = x - S.cx, dz = z - S.cz;
  const s = Math.max(Math.abs(dx * S.ux + dz * S.uz) - S.half, 0), t = -dx * S.uz + dz * S.ux;
  return Math.hypot(s, t);
}

// The fence across the open field behind the high school: four-foot chain-link
// between Edgewood Elementary's playground (north) and the high school's practice
// fields (south), turning down along the stadium side at its west end. Not in OSM.
export const BACK_FENCE = [[-448.4, -232.8], [-453.8, -249], [-372, -249.4], [-290, -249.2]];

// The service drive OSM doesn't have: from the high school's west side it curves up
// past the back field to a turnaround loop, with a spur north to Edgewood
// and a leg east to the high school's east lot. Map roads (kind 'drive', 7 m).
const loop = [];
for (let k = 0; k <= 16; k++) { const a = (k / 16) * Math.PI * 2 + Math.PI; loop.push([+(-247.5 + Math.cos(a) * 13.5).toFixed(1), +(-239.5 + Math.sin(a) * 13.5).toFixed(1)]); }
export const CAMPUS_DRIVES = [
  { kind: 'drive', cls: 'service', w: 7, pts: [[-360, -100], [-339, -136], [-312, -163], [-288, -184], [-270, -202], [-259.5, -217], [-261, -239.5]] },
  { kind: 'drive', cls: 'service', w: 7, pts: loop },
  { kind: 'drive', cls: 'service', w: 7, pts: [[-236, -232], [-225, -226.6], [-208.5, -226.6]] },
  { kind: 'drive', cls: 'service', w: 6, pts: [[-261, -252], [-264, -270], [-264, -304]] },
];

// The Edgewood Elementary playground behind the building (NAIP): wood-chip beds, each with
// a play structure or a swing set (the swing beams run north-south in the aerial).
export const ELEM_PLAY = [
  { kind: 'structure', x: -337.5, z: -296.5, rot: 0.2 }, { kind: 'structure', x: -354, z: -278.5, rot: 1.4 },
  { kind: 'structure', x: -272, z: -293.5, rot: -0.3 }, { kind: 'structure', x: -312, z: -266.5, rot: 0.9 },
  { kind: 'structure', x: -277.5, z: -265, rot: 2.6 },
  { kind: 'swings', x: -370.5, z: -272.5 }, { kind: 'swings', x: -383, z: -280 }, { kind: 'swings', x: -383, z: -264 },
  { kind: 'swings', x: -294, z: -274 }, { kind: 'swings', x: -295.5, z: -259 }, { kind: 'swings', x: -345.6, z: -266 },
];

// The high school's exterior doors: where a walk meets the wall in the NAIP aerial
// (school.js doorAt snaps each to the nearest wall). The main entrance is its own.
export const HS_DOORS = [
  { x: -285, z: -113 }, { x: -288, z: -95 }, { x: -319, z: -107 }, { x: -311, z: -71 },
  { x: -241, z: -61 }, { x: -236, z: -69 }, { x: -164, z: -112 }, { x: -157, z: -125 },
  { x: -205, z: -157 }, { x: -201, z: -176 }, { x: -254, z: -203 },
];

// Ground built over after the 2016 lidar (the new high school's front, the
// stadium and the service drive): no measured or seeded tree stands here.
export function campusClear(x, z) {
  if (x < -660 || x > -130 || z < -320 || z > -10) return false;
  for (const r of CAMPUS_DRIVES) for (let i = 0; i + 1 < r.pts.length; i++) {
    const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    if (Math.hypot(x - ax - dx * t, z - az - dz * t) < r.w / 2 + 1.5) return true;
  }
  if (stadiumDist(x, z) < STADIUM.r0 + STADIUM.lanes * STADIUM.lane + 4) return true;
  let c = false;
  for (let i = 0, j = FRONT_PAVE.length - 1; i < FRONT_PAVE.length; j = i++) {
    const [xi, zi] = FRONT_PAVE[i], [xj, zj] = FRONT_PAVE[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}
