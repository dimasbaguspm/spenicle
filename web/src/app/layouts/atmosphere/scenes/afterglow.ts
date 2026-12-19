export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi > 0.5 + uDensity * 3.4) { continue; }
    float center = 0.76 - fi * 0.13 +
      sin(uv.x * (1.2 + fi * 0.35) + uTime * 0.045 + fi) * 0.025;
    float band = smoothstep(0.085, 0.0, abs(uv.y - center));
    color += mix(uPrimary, uAccent, fi / 3.0) * band * (0.3 - fi * 0.04);
    alpha += band * (0.08 - fi * 0.01);
  }
  float ember = starFall(uv, aspect, 9.0, 0.86, 0.1, seed);
  color += mix(uAccent, uPrimary, seed) * ember * 0.7;
  alpha += ember * 0.35;
  float orbit = orbitDots(p, 0.35, 8.0, 0.055, 0.6);
  color += mix(uAccent, uText, 0.35) * orbit * 0.66;
  alpha += orbit * 0.32;
  float horizon = auraBlob(p, vec2(0.1, -0.24), 0.6);
  color += auraMix(0.4, 0.4) * horizon * 0.1;
  alpha += horizon * 0.06;
  return vec4(color, alpha);
}
`
