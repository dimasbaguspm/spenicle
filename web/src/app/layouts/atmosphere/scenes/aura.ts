export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  float p1 = 0.45 + 0.1 * uDensity;
  float p2 = 0.38;
  float p3 = 0.28;
  vec2 c1 = vec2(0.18 * sin(uTime * 0.12), 0.12 * cos(uTime * 0.1));
  vec2 c2 = vec2(-0.22 + 0.12 * sin(uTime * 0.09 + 2.0), -0.12 + 0.1 * cos(uTime * 0.11 + 0.6));
  vec2 c3 = vec2(0.06 + 0.16 * cos(uTime * 0.08), 0.2 * sin(uTime * 0.07 + 1.4));
  float f1 = auraBlob(p, c1, p1);
  float f2 = auraBlob(p, c2, p2);
  float f3 = auraBlob(p, c3, p3);
  color += auraMix(0.2, 0.5) * f1 * 0.16;
  color += auraMix(1.4, 0.4) * f2 * 0.13;
  color += auraMix(2.6, 0.6) * f3 * 0.1 * (0.6 + 0.5 * uDensity);
  alpha += (f1 * 0.1 + f2 * 0.08 + f3 * 0.06) * (0.8 + 0.3 * uDensity);
  float breathe = smoothstep(0.03, 0.0, abs(length(p - vec2(0.0, 0.0)) - (0.35 + 0.04 * sin(uTime * 0.2))));
  color += mix(uPrimary, uText, 0.35) * breathe * 0.12;
  alpha += breathe * 0.05;
  return vec4(color, alpha);
}
`
