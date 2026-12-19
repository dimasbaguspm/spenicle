export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  float soil = fbm(vec2(uv.x * 3.4 + uTime * 0.01, uv.y * 2.8));
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi > 1.0 + uDensity * 3.9) { continue; }
    float ridge = 0.29 + fi * 0.115 +
      sin(uv.x * (2.2 + fi * 0.55) + fi * 1.9 + uTime * 0.03) * 0.055 +
      sin(uv.x * (4.8 + fi * 0.75) - fi * 1.1) * 0.014;
    float below = smoothstep(ridge - 0.006, ridge + 0.018, uv.y);
    vec3 shade = mix(uPrimary, uAccent, 0.22 + fi * 0.15);
    color += mix(shade, uText, 0.06) * below * (0.14 + fi * 0.034);
    alpha += below * (0.038 + fi * 0.01);
    float rim = smoothstep(0.013, 0.0, abs(uv.y - ridge));
    color += mix(uAccent, uText, 0.2) * rim * (0.32 + fi * 0.025);
    alpha += rim * (0.075 + fi * 0.008);
  }
  float strata = smoothstep(0.2, 0.88, soil);
  color += mix(uPrimary, uAccent, 0.42) * strata * 0.16;
  alpha += strata * 0.08;
  float grain = hash21(floor(uv * uResolution * 0.48) + floor(uTime * 6.0));
  color += mix(uAccent, uPrimary, 0.35) * grain * 0.28;
  alpha += grain * 0.05;
  float dust = motes(uv, aspect, 16.0, 0.76, 0.032, seed);
  color += mix(uAccent, uText, seed) * dust * 0.78;
  alpha += dust * 0.46;
  color += auraMix(1.0, 0.35) * auraBlob(p, vec2(-0.16, 0.1), 0.66) * 0.1;
  alpha += 0.05;
  return vec4(color, alpha);
}
`
