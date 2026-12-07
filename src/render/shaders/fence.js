// Chain-link fence (surface id 13): the fence is a plain double-sided panel and the
// wire diamonds are cut out of it here. Up close the wires are crisp; as they shrink
// below a pixel each one turns into its share of coverage, kept by an ordered dither
// (so far fences go faint and see-through instead of shimmering grey).
export const FENCE = /* glsl */ `
const float CHAIN_PITCH = 0.06;   // diamond size, metres
const float CHAIN_WIRE = 0.07;    // wire half-width, share of a diamond

float bayer4(vec2 p) {
  vec2 q = mod(floor(p), 4.0);
  // 4x4 ordered dither, 0..1
  int i = int(q.x) + int(q.y) * 4;
  float m[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
  return (m[i] + 0.5) / 16.0;
}

void chainLink(vec3 P, vec3 N) {
  vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), N) + vec3(1e-4, 0.0, 0.0));
  vec2 q = vec2(dot(P, T), P.y) / CHAIN_PITCH;
  vec2 d = vec2(q.x + q.y, q.x - q.y) * 0.7071;
  vec2 s = abs(fract(d) - 0.5);                 // 0.5 on a wire
  vec2 fw = fwidth(d);
  vec2 crisp = smoothstep(0.5 - CHAIN_WIRE - fw, 0.5 - CHAIN_WIRE + fw, s);
  vec2 far = vec2(CHAIN_WIRE * 2.0);
  vec2 cov = mix(crisp, far, smoothstep(CHAIN_WIRE * 0.6, CHAIN_WIRE * 2.5, fw));
  float c = 1.0 - (1.0 - cov.x) * (1.0 - cov.y);
  if (c < bayer4(gl_FragCoord.xy)) discard;
}
`;
