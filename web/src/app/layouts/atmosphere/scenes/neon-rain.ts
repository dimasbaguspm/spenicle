export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  vec2 m = screenMetric(uv, aspect);
  vec2 g = vec2((m.x + m.y * 0.18) * 22.0, (m.y + uTime * 0.6) * 2.4);
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  vec2 s = hash22(cell);
  float streak = smoothstep(0.44, 0.03, abs(f.x)) * smoothstep(0.5, 0.2, abs(f.y));
  streak *= step(densityThreshold(0.66), s.y);
  color += mix(uPrimary, uAccent, s.x) * streak * 1.1 + uAccent * streak * 0.25;
  alpha += streak * 0.2;
  float orbit = orbitDots(p, 0.36, 11.0, 0.15, 0.7);
  color += mix(uAccent, uText, 0.35) * orbit * 0.95;
  alpha += orbit * 0.42;
  float city = smoothstep(0.85, 0.1, uv.y) * (0.5 + 0.5 * sin(uv.x * 11.0 + uTime * 0.25));
  float glow = auraBlob(p, vec2(0.18, -0.16), 0.58);
  color += mix(uAccent, uPrimary, city) * glow * 0.18;
  alpha += glow * 0.13;
  return vec4(color, alpha);
}
`
