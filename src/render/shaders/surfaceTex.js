// Scanned material detail for siding, shingles, brick and planks
// (render/SurfaceTextures.js). Planar-mapped in the surface's own frame: U runs
// level along the face, V up it (up a wall, up the slope of a roof), so lap siding
// and shingle courses stay horizontal on every wall and roof. The colour map
// replaces the procedural detail; the normal map tilts N, fading out with distance.
export const SURFACE_TEX = /* glsl */ `
uniform sampler2DArray uSurfTex;
uniform float uSurfTexMix;

// layer pair for a surface id, or -1 for surfaces without a scan
float surfTexLayer(float id) {
  if (id > 3.5 && id < 4.5) return 0.0;    // siding
  if (id > 4.5 && id < 5.5) return 1.0;    // shingles
  if (id > 10.5 && id < 11.5) return 2.0;  // brick
  if (id > 7.5 && id < 8.5) return 3.0;    // planks
  return -1.0;
}

// metres per texture repeat, per layer
float surfTexScale(float k) { return k < 0.5 ? 3.0 : k < 1.5 ? 2.0 : k < 2.5 ? 1.2 : 2.0; }

// detail: procedural detail in, scanned detail out (x 2: the maps average 0.5)
void surfaceTex(float id, vec3 P, inout vec3 N, float dist, inout vec3 detail) {
  float k = surfTexLayer(id);
  if (k < 0.0 || uSurfTexMix <= 0.0) return;
  vec3 U = abs(N.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), N));
  vec3 Vv = cross(N, U);
  vec2 uv = vec2(dot(P, U), dot(P, Vv)) / surfTexScale(k);
  vec3 c = texture(uSurfTex, vec3(uv, k * 2.0)).rgb * 2.0;
  vec3 nm = texture(uSurfTex, vec3(uv, k * 2.0 + 1.0)).rgb * 2.0 - 1.0;
  detail = mix(detail, c, uSurfTexMix);
  float bump = uSurfTexMix * clamp(1.0 - dist / 60.0, 0.0, 1.0);
  N = normalize(mix(N, U * nm.x + Vv * nm.y + N * nm.z, bump));
}
`;
