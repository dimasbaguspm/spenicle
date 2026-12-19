export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  vec2 start = vec2(-1.25, -0.78);
  vec2 tip = vec2(0.95 + 0.04 * sin(uTime * 0.25), 0.52 + 0.02 * cos(uTime * 0.2));
  float limb = segDist(p, start, tip);
  color += mix(uPrimary, uAccent, 0.34) * smoothstep(0.055, 0.012, limb) * 0.5;
  alpha += smoothstep(0.055, 0.012, limb) * 0.22;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi > 0.5 + uDensity * 3.4) { continue; }
    vec2 origin = mix(start, tip, 0.22 + fi * 0.2);
    float side = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
    vec2 end = origin + vec2(side * 0.24, 0.2 + fi * 0.035 + 0.025 * sin(uTime * 0.4 + fi));
    float twig = segDist(p, origin, end);
    float bud = auraBlob(p, end, 0.07 + 0.015 * sin(uTime * 0.5 + fi));
    float line = smoothstep(0.032, 0.008, twig);
    color += mix(uPrimary, uAccent, 0.4 + fi * 0.1) * line * 0.38;
    color += mix(uAccent, uText, 0.3) * bud * 0.4;
    alpha += line * 0.16 + bud * 0.16;
  }
  float glow = auraBlob(p, tip, 0.24);
  color += auraMix(0.8, 0.45) * glow * 0.08;
  alpha += glow * 0.04;
  return vec4(color, alpha);
}
`
