export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  float stars = motes(uv, aspect, 22.0, 0.74, 0.025, seed);
  color += mix(uText, uAccent, seed) * stars;
  alpha += stars * 0.55;
  vec2 g = screenMetric(uv, aspect) * 6.0 + vec2(uTime * 0.025, -uTime * 0.015);
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  vec2 s = hash22(cell);
  float bokeh = smoothstep(0.32, 0.02, length(f - (s - 0.5)));
  bokeh *= step(densityThreshold(0.5), s.y) * (0.6 + 0.4 * sin(uTime * 0.5 + s.x * 9.0));
  color += mix(uPrimary, uAccent, s.x) * bokeh * 0.6;
  alpha += bokeh * 0.13;
  float orbit = orbitDots(p, 0.35, 8.0, 0.08, 2.0);
  color += mix(uAccent, uText, 0.45) * orbit * 0.55;
  alpha += orbit * 0.3;
  color += auraMix(2.0, 0.55) * auraBlob(p, vec2(-0.14, 0.1), 0.7) * 0.1;
  alpha += 0.05;
  return vec4(color, alpha);
}
`
