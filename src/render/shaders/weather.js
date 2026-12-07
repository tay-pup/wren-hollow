// Wear and winter on buildings: what forty Michigan winters do to a wall.
//  - streaks: rain and meltwater run down from every ledge and leave dark, slightly
//    green-brown stripes, long and uneven;
//  - stains: big blotches where the paint, brick or metal has gone dull and grey;
//  - rust on steel (doors, fascia, flashing), gathering in the streaks;
//  - flaking paint on siding and planks: small pale chips where it's lifted;
//  - frost on glass: a crystalline bloom, whitest at the bottom of each pane.
// Everything keys on world position, so it's stable, seamless across meshes and
// costs no textures. uWear (0..1, WorldMaterial.js wearUniform) scales it all.
export const WEATHER = /* glsl */ `
uniform float uWear;

// is this surface id part of a building's skin? (siding, brick, metal, planks,
// plain walls and concrete walls; never ground, roads, snow, foliage or glass)
float wearable(float id, vec3 N) {
  bool skin = (id > 3.5 && id < 4.5) || (id > 10.5 && id < 11.5) || (id > 8.5 && id < 9.5)
           || (id > 7.5 && id < 8.5) || id < 0.5 || (id > 2.5 && id < 3.5);
  return skin ? 1.0 : 0.0;
}

void weathering(float id, vec3 P, vec3 N, float dist, inout vec3 albedo) {
  if (uWear <= 0.0 || wearable(id, N) < 0.5) return;
  float vert = 1.0 - smoothstep(0.35, 0.7, abs(N.y));        // walls, not roofs or decks
  if (vert <= 0.0) return;                                    // sidewalks and roofs wear differently (snow covers them)
  // the along-the-wall coordinate (as in surfaceTex): streaks hang in it
  vec3 U = abs(N.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), N));
  float u = dot(P, U);
  // streaks: narrow in u, long in y, broken up so they start and stop
  float s = vnoise(vec2(u * 2.3, P.y * 0.18)) * 0.7 + vnoise(vec2(u * 7.0, P.y * 0.5)) * 0.3;
  float streak = smoothstep(0.58, 0.86, s) * smoothstep(0.25, 0.6, vnoise(vec2(u * 0.6 + 17.0, P.y * 0.7)));
  // broad stains and dulling
  float stain = smoothstep(0.45, 0.8, fbm3(vec2(u * 0.22, P.y * 0.35) + P.xz * 0.05));
  float fade = clamp(1.0 - dist / 160.0, 0.35, 1.0);
  float w = uWear * fade;
  vec3 grime = vec3(0.42, 0.40, 0.33);                          // brown-green water stain
  albedo = mix(albedo, albedo * grime * 1.35, streak * vert * 0.55 * w);
  float lum = dot(albedo, vec3(0.299, 0.587, 0.114));
  albedo = mix(albedo, vec3(lum) * 0.9, stain * vert * 0.2 * w);  // dull, sun-bleached patches
  if (id > 8.5 && id < 9.5) {
    // rust follows the water, and blooms where it sits
    float r = max(streak * vert, smoothstep(0.6, 0.85, vnoise(P.xz * 1.7 + P.y * 1.3)) * 0.8);
    albedo = mix(albedo, vec3(0.36, 0.17, 0.08) * (0.7 + 0.5 * vnoise(P.xy * 9.0)), r * 0.6 * w);
  } else if ((id > 3.5 && id < 4.5) || (id > 7.5 && id < 8.5)) {
    // flaking paint: pale chips, only up close
    float chip = step(0.82, vnoise(vec2(u * 14.0, P.y * 11.0))) * step(0.5, vnoise(vec2(u * 1.3, P.y * 1.1)));
    albedo = mix(albedo, vec3(0.62, 0.6, 0.55), chip * 0.5 * w * clamp(1.0 - dist / 30.0, 0.0, 1.0));
  }
}

// Frost on glass: feathery blooms of rime spreading across the panes (patchy, so
// some panes are nearly clear and some half white). col is the glass's shaded colour (room plus reflection); light is
// the light falling on the pane, so the frost is only as bright as the night lets it be.
vec3 frostGlass(vec3 P, vec3 N, vec3 col, vec3 light, float dist, float cold) {
  if (cold <= 0.0) return col;
  vec3 U = abs(N.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), N));
  vec2 q = vec2(dot(P, U), P.y);
  float feather = vnoise(q * 9.0) * 0.6 + vnoise(q * 31.0) * 0.4;
  float f = smoothstep(0.5, 0.85, fbm3(q * 1.4 + 3.1)) * (0.45 + 0.55 * feather);
  f *= cold * clamp(1.0 - dist / 60.0, 0.1, 1.0);   // a close-up detail: far panes stay dark
  vec3 ice = vec3(0.72, 0.78, 0.85) * light + col * 0.35;   // lit from outside, glowing a little from a lit room
  return mix(col, ice, clamp(f, 0.0, 0.5));
}
`;
