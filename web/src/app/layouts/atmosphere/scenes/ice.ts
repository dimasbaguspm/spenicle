export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  vec2 m = screenMetric(uv, aspect) * 4.0;
  vec2 cell = floor(m);
  vec2 f = fract(m) - 0.5;
  vec2 s = hash22(cell);
  float keep = step(densityThreshold(0.7), s.y);
  vec2 q = f - (s - 0.5) * 0.32;
  float r = length(q);
  float ang = atan(q.y, q.x) + s.x * 1.8 + 0.04 * sin(uTime * 0.25 + s.y * 6.283);
  float arms = abs(sin(ang * 3.0));
  float crystal = smoothstep(0.32, 0.0, abs(arms) * r) * smoothstep(0.34, 0.02, r);
  float shard = smoothstep(0.05, 0.0, abs(sin(ang * 3.0)) * r) * smoothstep(0.3, 0.02, r);
  float glint = smoothstep(0.08, 0.0, length(q)) * (0.6 + 0.4 * sin(uTime * 0.9 + s.x * 9.0));
  float keepTwinkle = 0.55 + 0.45 * sin(uTime * 0.7 + s.y * 7.0);
  color += mix(uPrimary, uText, 0.5) * crystal * keep * keepTwinkle * 0.5;
  color += mix(uAccent, uText, 0.45) * shard * keep * 0.7;
  color += uText * glint * keep * 0.45;
  alpha += (crystal * 0.26 + shard * 0.34 + glint * 0.24) * keep;
  float frost = fbm(vec2(uv.x * 2.4 - uTime * 0.012, uv.y * 1.6 + uTime * 0.01));
  color += mix(uPrimary, uAccent, 0.3) * smoothstep(0.5, 0.9, frost) * 0.08;
  alpha += smoothstep(0.5, 0.9, frost) * 0.05;
  return vec4(color, alpha);
}
`
