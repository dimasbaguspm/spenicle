export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  vec2 m = screenMetric(uv, aspect);
  vec2 g = vec2((m.x + m.y * 0.35) * 22.0, (m.y + uTime * 0.55) * 2.4);
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  vec2 s = hash22(cell);
  float streak = smoothstep(0.44, 0.04, abs(f.x)) *
    smoothstep(0.48, 0.2, abs(f.y + (s.x - 0.5) * 0.8));
  streak *= step(densityThreshold(0.62), s.y);
  color += mix(uPrimary, uText, s.x * 0.55) * streak;
  alpha += streak * 0.14;
  vec2 rp = p - vec2(-0.04, -0.26);
  float rings = sin(length(rp * vec2(1.0, 1.35)) * 38.0 - uTime * 2.1);
  rings = smoothstep(0.86, 1.0, rings) * smoothstep(0.52, 0.08, length(rp));
  color += mix(uAccent, uPrimary, 0.45) * rings * 0.22;
  alpha += rings * 0.08;
  float sun = auraBlob(p, vec2(-0.18, 0.16), 0.58);
  color += auraMix(1.0, 0.6) * sun * 0.16;
  alpha += sun * 0.11;
  return vec4(color, alpha);
}
`
