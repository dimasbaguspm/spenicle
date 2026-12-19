export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi > 0.0 + 1.0 + uDensity * 2.9) { continue; }
    float y = 0.18 + fi * 0.17 +
      sin(uv.x * (5.0 + fi) + uTime * (0.25 + fi * 0.08) + fi) * 0.045;
    float line = smoothstep(0.022, 0.0, abs(uv.y - y));
    color += mix(uPrimary, uText, fi / 4.0) * line * (0.55 - fi * 0.08);
    alpha += line * (0.1 - fi * 0.012);
  }
  float orbit = orbitDots(p, 0.36, 7.0, 0.06, 2.2);
  color += mix(uAccent, uText, 0.35) * orbit * 0.78;
  alpha += orbit * 0.36;
  float spark = motes(uv, aspect, 18.0, 0.8, 0.05, seed);
  color += uAccent * spark;
  alpha += spark * 0.62;
  vec2 waveCenter = vec2(0.06, -0.24);
  float ripple = sin(length((p - waveCenter) * vec2(1.0, 1.25)) * 42.0 - uTime * 1.8);
  ripple = smoothstep(0.88, 1.0, ripple) * smoothstep(0.38, 0.05, length(p - waveCenter));
  color += mix(uPrimary, uAccent, 0.5) * ripple * 0.16;
  alpha += ripple * 0.06;
  color += auraMix(0.3, 0.5) * auraBlob(p, vec2(-0.15, 0.12), 0.66) * 0.07;
  alpha += 0.04;
  return vec4(color, alpha);
}
`
