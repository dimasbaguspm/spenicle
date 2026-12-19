export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  float ribbon = sin(uv.y * 5.5 + sin(uv.x * 4.5 + uTime * 0.12) * 1.4 + uTime * 0.08);
  float ribbon2 = sin(uv.y * 8.0 - uv.x * 2.2 + uTime * 0.1);
  float band = smoothstep(0.52, 1.0, ribbon * 0.5 + 0.5) * 0.8 +
    smoothstep(0.6, 1.0, ribbon2 * 0.5 + 0.5) * 0.3;
  float curtain = fbm(vec2(uv.x * 2.0 + uTime * 0.05, uv.y * 1.2 - uTime * 0.03));
  color += mix(mix(uPrimary, uText, uv.y * 0.5), uAccent, 0.25) * band *
    (0.35 + curtain * 0.65) * (0.7 + 0.45 * uDensity);
  alpha += band * (0.1 + 0.08 * uDensity) * (0.4 + curtain * 0.6);
  float snow = motes(uv, aspect, 24.0, 0.72, 0.05, seed);
  color += uText * snow * 0.8;
  alpha += snow * 0.5;
  float orbit = orbitDots(p, 0.37, 9.0, 0.06, 1.5);
  color += mix(uText, uAccent, 0.4) * orbit * 0.65;
  alpha += orbit * 0.32;
  color += auraMix(0.2, 0.45) * auraBlob(p, vec2(0.0, 0.16), 0.72) * 0.07;
  alpha += 0.05;
  return vec4(color, alpha);
}
`
