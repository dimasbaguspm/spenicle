export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  vec2 dir = normalize(vec2(0.82, 0.57));
  vec2 normal = vec2(-dir.y, dir.x);
  float along = dot(p, dir);
  float across = dot(p, normal);
  float beam = smoothstep(0.5, 0.0, abs(across)) * smoothstep(1.15, 0.05, abs(along));
  color += mix(uAccent, uText, 0.5) * beam * 0.28;
  alpha += beam * 0.1;
  vec2 corePos = dir * (0.08 * sin(uTime * 0.18));
  float core = smoothstep(0.13, 0.0, length(p - corePos));
  color += mix(uAccent, uText, 0.7) * core * 0.75;
  alpha += core * 0.38;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi > 0.5 + uDensity * 3.6) { continue; }
    float offset = -0.34 + fi * 0.23 + 0.025 * sin(uTime * 0.16 + fi);
    vec2 ghostPos = dir * offset;
    float radius = 0.055 + fi * 0.018;
    float ghost = smoothstep(radius, radius * 0.25, length(p - ghostPos));
    float rim = smoothstep(0.012, 0.0, abs(length(p - ghostPos) - radius));
    color += mix(uPrimary, uAccent, fi / 3.0) * (ghost * 0.35 + rim * 0.8);
    alpha += (ghost * 0.12 + rim * 0.18) * (0.8 + 0.2 * uDensity);
  }
  float dust = motes(uv, aspect, 14.0, 0.86, 0.04, seed);
  color += mix(uPrimary, uText, seed) * dust * 0.55;
  alpha += dust * 0.32;
  return vec4(color, alpha);
}
`
