export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  vec2 m = screenMetric(uv, aspect) * 5.0;
  vec2 g = vec2(m.x, m.y + uTime * 0.1);
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  vec2 s = hash22(cell);
  float keep = step(densityThreshold(0.66), s.y);
  float slide = fract(uTime * (0.018 + 0.026 * s.x) + s.y);
  vec2 dropPos = vec2((s.x - 0.5) * 0.5, (slide - 0.5) * 0.6);
  vec2 q = f - dropPos;
  float body = smoothstep(0.2, 0.04, length(q * vec2(1.0, 0.82)));
  float rim = smoothstep(0.035, 0.0, abs(length(q * vec2(1.0, 0.82)) - 0.17));
  float glint = smoothstep(0.075, 0.0, length(q - vec2(-0.055, 0.07)));
  float trail = smoothstep(0.03, 0.0, abs(q.x)) * smoothstep(0.36, 0.04, abs(q.y + 0.15)) * 0.35;
  color += mix(uPrimary, uText, 0.45) * (body * 0.45 + trail);
  color += mix(uText, uAccent, 0.35) * rim * 0.55 + uText * glint * 0.5;
  alpha += (body * 0.28 + rim * 0.22 + glint * 0.2 + trail * 0.12) * keep;
  float wet = fbm(vec2(uv.x * 2.5 + uTime * 0.012, uv.y * 1.8));
  color += mix(uPrimary, uAccent, 0.35) * smoothstep(0.45, 0.9, wet) * 0.07;
  alpha += smoothstep(0.45, 0.9, wet) * 0.04;
  return vec4(color, alpha);
}
`
