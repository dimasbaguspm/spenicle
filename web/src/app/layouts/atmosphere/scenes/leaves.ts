export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  vec2 g = screenMetric(uv, aspect) * 7.5;
  g.y += uTime * 0.14;
  g.x += sin(uv.y * 3.0 + uTime * 0.18) * 0.25;
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  vec2 s = hash22(cell);
  vec2 q = f - (s - 0.5) * 0.75;
  float ang = uTime * (0.14 + s.x * 0.22) + s.y * 6.283;
  q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * q;
  float leaf = smoothstep(0.22, 0.02, length(q * vec2(1.0, 2.35)));
  float spine = smoothstep(0.025, 0.0, abs(q.x)) * smoothstep(0.24, 0.02, abs(q.y));
  leaf = max(leaf * 0.85, spine * 0.45);
  float keep = step(densityThreshold(0.62), s.y);
  float twinkle = 0.7 + 0.3 * sin(uTime * 0.5 + s.x * 8.0);
  color += mix(uPrimary, uAccent, s.x * 0.75 + 0.15) * leaf * keep * twinkle * 0.9;
  alpha += leaf * keep * twinkle * 0.32;
  float haze = fbm(vec2(uv.x * 1.8 + uTime * 0.018, uv.y * 1.4 - uTime * 0.01));
  color += mix(uPrimary, uAccent, 0.4) * haze * 0.09;
  alpha += haze * 0.05;
  return vec4(color, alpha);
}
`
