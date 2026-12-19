export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  float dust = motes(uv, aspect, 12.0, 0.7, 0.03, seed);
  color += mix(uText, uAccent, seed) * dust * 0.65;
  alpha += dust * 0.38;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi > 0.5 + uDensity * 3.6) { continue; }
    float radius = 0.24 + fi * 0.14;
    vec2 q = p * vec2(1.0, 0.72 + fi * 0.06);
    float ring = smoothstep(0.012, 0.0, abs(length(q) - radius));
    color += mix(uPrimary, uAccent, fi / 3.0) * ring * (0.55 - fi * 0.07);
    alpha += ring * (0.18 - fi * 0.025);
    float angle = uTime * (0.18 + fi * 0.06) + fi * 1.7;
    vec2 bodyPos = vec2(cos(angle), sin(angle) * (0.72 + fi * 0.06)) * radius;
    float body = smoothstep(0.055, 0.015, length(q - bodyPos));
    color += mix(uText, uAccent, fi / 3.0) * body * (0.78 - fi * 0.08);
    alpha += body * (0.42 - fi * 0.04);
  }
  float star = smoothstep(0.16, 0.015, length(p - vec2(0.02, -0.02)));
  color += mix(uAccent, uText, 0.45) * star;
  alpha += star * 0.42;
  color += auraMix(0.4, 0.35) * auraBlob(p, vec2(-0.18, 0.12), 0.6) * 0.06;
  alpha += 0.04;
  return vec4(color, alpha);
}
`
