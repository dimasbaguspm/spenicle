export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  vec2 q = p * 1.45 + vec2(0.0, uTime * 0.025);
  float crust = fbm(q * 1.35 + vec2(uTime * 0.02, 0.0));
  float veins = fbm(q * 2.1 - vec2(0.0, uTime * 0.03) + 4.0);
  float seam = smoothstep(0.045 + 0.03 * uDensity, 0.0, abs(crust - 0.5));
  float fine = smoothstep(0.028, 0.0, abs(veins - 0.52));
  float heat = smoothstep(0.38, 0.86, veins) * (0.12 + 0.08 * uDensity);
  color += mix(uPrimary, uAccent, 0.25) * seam * 0.42;
  color += mix(uAccent, uText, 0.25) * fine * 0.32;
  color += mix(uPrimary, uAccent, 0.55) * heat * 0.16;
  alpha += seam * 0.13 + fine * 0.09 + heat * 0.08;
  float embers = motes(uv, aspect, 18.0, 0.9, 0.075, seed);
  color += mix(uAccent, uPrimary, seed) * embers * 0.65;
  alpha += embers * 0.36;
  color += auraMix(0.7, 0.5) * auraBlob(p, vec2(-0.14, 0.1), 0.62) * 0.06;
  alpha += 0.04;
  return vec4(color, alpha);
}
`
