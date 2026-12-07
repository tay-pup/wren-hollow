// Rooms behind the windows of houses you can't enter (owner, 2026-12-06: every
// house decorated inside and out; full rooms only where the story goes).
//
// Interior mapping (van Dongen, "Interior Mapping", CGI 2008): the glass is a
// window onto a box room that exists only in the shader. The eye ray is traced
// from the glass into a grid of rooms (ROOM_W wide, a storey high, ROOM_D deep,
// in the window's own frame), and whichever face it reaches first (side walls,
// floor, ceiling, back wall) is shaded. Inside each room the ray can also hit one
// piece of furniture (a sofa, bed, dresser or table, a box against the back wall),
// and lit rooms have a lamp whose light falls off across the room. Every room
// picks its own wallpaper, floor, furniture and lamp from a hash of its cell, so a
// street of houses never repeats. Some windows have a sheer curtain.
//
// Inputs come from the window's geometry: N its normal, vColor the lamp's colour
// and surf.x how bright (0 = a dark room). Cheap: a few divides and one box test,
// and past 220 m just the room's average colour.
export const ROOMS = /* glsl */ `
const float ROOM_W = 4.2, ROOM_H = 2.8, ROOM_D = 3.6;

vec3 roomWallpaper(float h, vec2 uv) {
  // 1970s-90s wall finishes: cream, butter yellow, avocado, dusty blue, rose,
  // wood panelling; some with stripes or a small print
  vec3 c = h < 0.2 ? vec3(0.78, 0.72, 0.58) : h < 0.35 ? vec3(0.80, 0.70, 0.40)
         : h < 0.5 ? vec3(0.55, 0.58, 0.40) : h < 0.62 ? vec3(0.52, 0.58, 0.66)
         : h < 0.74 ? vec3(0.72, 0.56, 0.52) : vec3(0.42, 0.28, 0.17);
  if (h > 0.74) {
    // panelling: vertical boards with dark grooves
    c *= 0.85 + 0.15 * step(0.06, fract(uv.x * 3.3)) * (0.9 + 0.1 * hash12(floor(uv * vec2(3.3, 1.0))));
  } else if (fract(h * 7.0) < 0.5) {
    c *= 0.93 + 0.07 * step(0.5, fract(uv.x * 6.0));          // stripes
  } else {
    vec2 g = fract(uv * 5.0) - 0.5;
    c *= 0.95 + 0.05 * step(dot(g, g), 0.02);                // small print
  }
  return c;
}

vec3 roomFloor(float h, vec2 uv) {
  if (h < 0.45) {                                            // carpet: beige, rust, green, brown
    vec3 c = h < 0.12 ? vec3(0.62, 0.55, 0.44) : h < 0.24 ? vec3(0.50, 0.30, 0.20)
           : h < 0.34 ? vec3(0.36, 0.40, 0.28) : vec3(0.42, 0.34, 0.26);
    return c * (0.92 + 0.08 * hash12(floor(uv * 40.0)));
  }
  // wood boards
  float board = floor(uv.y * 6.0);
  return vec3(0.48, 0.32, 0.19) * (0.8 + 0.2 * hash12(vec2(board, floor(uv.x * 0.8 + board * 0.37))))
         * (0.85 + 0.15 * step(0.04, fract(uv.y * 6.0)));
}

// Ray (o, d) against a box (lo, hi): entry distance or -1.
float roomBox(vec3 o, vec3 d, vec3 lo, vec3 hi, out vec3 n) {
  vec3 inv = 1.0 / d;
  vec3 t0 = (lo - o) * inv, t1 = (hi - o) * inv;
  vec3 tn = min(t0, t1), tf = max(t0, t1);
  float a = max(max(tn.x, tn.y), tn.z), b = min(min(tf.x, tf.y), tf.z);
  if (a > b || b < 0.0) return -1.0;
  n = a == tn.x ? vec3(-sign(d.x), 0.0, 0.0) : a == tn.y ? vec3(0.0, -sign(d.y), 0.0) : vec3(0.0, 0.0, -sign(d.z));
  return a;
}

// P on the glass, N its normal (outward), V toward the eye, glow the lamp colour,
// lit its strength (0 = dark), dist the eye distance. Returns the room's colour.
vec3 windowRoom(vec3 P, vec3 N, vec3 V, vec3 glow, float lit, float dist) {
  vec3 Nw = normalize(vec3(N.x, 0.0, N.z) + vec3(1e-4, 0.0, 0.0));
  vec3 T = vec3(-Nw.z, 0.0, Nw.x);
  // the window's frame: x along the wall, y up, z out of the wall
  vec3 o = vec3(dot(P, T), P.y, dot(P, Nw));
  vec3 d = -V; d = vec3(dot(d, T), d.y, dot(d, Nw));
  float floorY = floor((o.y - 0.4) / ROOM_H) * ROOM_H + 0.4;
  float x0 = floor(o.x / ROOM_W) * ROOM_W;
  vec3 cell = vec3(x0, floorY, floor(o.z * 0.5));
  float h = hash13(cell * 0.731 + 17.0), h2 = hash13(cell * 1.37 + 3.1), h3 = hash13(cell * 2.11 + 9.7);
  vec3 lamp = glow * lit;
  if (dist > 220.0) return lit > 0.0 ? lamp * 0.22 : vec3(0.004);

  // room: x0..x0+W, floorY..floorY+H, back wall at o.z - D
  vec3 lo = vec3(x0, floorY, o.z - ROOM_D), hi = vec3(x0 + ROOM_W, floorY + ROOM_H, o.z + 1.0);
  float tx = ((d.x > 0.0 ? hi.x : lo.x) - o.x) / d.x;
  float ty = ((d.y > 0.0 ? hi.y : lo.y) - o.y) / d.y;
  float tz = (lo.z - o.z) / min(d.z, -1e-4);
  float t = min(min(tx, ty), tz);
  vec3 hp = o + d * t, n;
  vec3 alb; vec2 uv;
  if (t == tz) { n = vec3(0.0, 0.0, 1.0); uv = vec2(hp.x - x0, hp.y - floorY); alb = roomWallpaper(h, uv); }
  else if (t == tx) { n = vec3(-sign(d.x), 0.0, 0.0); uv = vec2(hp.z, hp.y - floorY); alb = roomWallpaper(h, uv); }
  else if (d.y < 0.0) { n = vec3(0.0, 1.0, 0.0); uv = vec2(hp.x, hp.z); alb = roomFloor(h2, uv); }
  else { n = vec3(0.0, -1.0, 0.0); uv = hp.xz; alb = vec3(0.80, 0.78, 0.72); }
  // a skirting board and a dark doorway on one side wall
  if (n.y == 0.0 && hp.y - floorY < 0.1) alb *= 0.6;
  if (t == tx && h3 > 0.5 && abs(hp.z - (o.z - ROOM_D * 0.55)) < 0.45 && hp.y - floorY < 2.05) alb = vec3(0.02);
  // a picture or a mirror on the back wall
  if (t == tz && abs(uv.x - ROOM_W * (0.3 + 0.4 * h3)) < 0.35 && abs(uv.y - 1.6) < 0.28) alb = mix(vec3(0.3, 0.22, 0.15), vec3(0.55, 0.5, 0.42), h2);

  // one piece of furniture against the back wall: sofa, bed, dresser or table
  float kind = floor(h3 * 4.0);
  vec3 fs = kind < 1.0 ? vec3(2.1, 0.85, 0.9) : kind < 2.0 ? vec3(1.6, 0.6, 2.0) : kind < 3.0 ? vec3(1.2, 1.1, 0.5) : vec3(1.3, 0.75, 0.9);
  float fx = x0 + 0.4 + (ROOM_W - fs.x - 0.8) * h2;
  vec3 flo = vec3(fx, floorY, lo.z), fhi = vec3(fx + fs.x, floorY + fs.y, lo.z + fs.z);
  if (kind >= 3.0) { flo.z += 0.9; fhi.z += 0.9; }      // a table stands out in the room
  vec3 fn;
  float tf = roomBox(o, d, flo, fhi, fn);
  if (tf > 0.0 && tf < t) {
    t = tf; hp = o + d * t; n = fn;
    alb = kind < 1.0 ? mix(vec3(0.45, 0.30, 0.18), vec3(0.30, 0.38, 0.26), h)      // sofa
        : kind < 2.0 ? vec3(0.70, 0.66, 0.60)                                       // bedspread
        : vec3(0.36, 0.23, 0.13);                                                   // wood
  }

  // light: a lamp in the room (lit), or faint light from outside through the glass
  vec3 lp = vec3(x0 + ROOM_W * (0.25 + 0.5 * h), floorY + 1.6 + 0.6 * h2, o.z - ROOM_D * 0.6);
  vec3 L = lp - hp; float ld = length(L); L /= ld;
  float k = max(dot(n, L), 0.0) * 0.8 + 0.2;
  vec3 light = lamp * 0.5 * k / (1.0 + ld * ld * 0.35);
  light += uSkyAmb * 0.3 * (0.5 + 0.5 * n.z);
  // corners and edges of the room fall into shadow (cheap ambient occlusion)
  vec3 e = min(hp - lo, hi - hp); e.z = hp.z - lo.z;
  e += abs(n) * 9.0;                                   // ignore the axis of the face itself
  float ao = smoothstep(0.0, 0.8, e.x) * smoothstep(0.0, 0.8, e.y) * smoothstep(0.0, 0.8, e.z);
  vec3 col = alb * light * (0.45 + 0.55 * ao);
  // the lamp itself, seen in the room
  if (lit > 0.0) {
    vec3 toL = lp - o; float along = dot(toL, d);
    float miss = length(toL - d * along);
    if (along > 0.0 && along < t + 0.2) col += lamp * 0.25 * smoothstep(0.22, 0.0, miss);
  }
  // a sheer curtain on some windows: the room through a lit haze
  float sheer = step(0.55, hash13(vec3(floor(o.x / 1.2), floorY, cell.z) + 5.0));
  col = mix(col, vec3(0.78, 0.72, 0.62) * (lamp * 0.28 + uSkyAmb * 0.22), sheer * 0.55);
  return col;
}
`;
