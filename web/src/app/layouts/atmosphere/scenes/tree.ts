export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  vec2 base = vec2(0.0, -1.08);
  vec2 swayTop = vec2(sin(uTime * 0.33) * 0.035, 0.28);
  float trunk = segDist(p, base, swayTop);
  color += mix(uPrimary, uAccent, 0.32) * smoothstep(0.05, 0.012, trunk) * 0.48;
  alpha += smoothstep(0.05, 0.012, trunk) * 0.2;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi > 0.5 + uDensity * 4.2) { continue; }
    float t = 0.28 + fi * 0.115;
    vec2 origin = mix(base, swayTop, clamp(t, 0.1, 0.98));
    origin.x += sin(uTime * 0.3 + fi * 1.2) * 0.012;
    float side = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
    vec2 end = origin + vec2(side * (0.3 + fi * 0.055), 0.19 + fi * 0.02);
    end.x += sin(uTime * 0.38 + fi * 1.5) * 0.035;
    float branch = segDist(p, origin, end);
    float leafSize = 0.075 + 0.018 * sin(uTime * 0.6 + fi);
    float leaf = auraBlob(p, end, leafSize);
    float line = smoothstep(0.03, 0.007, branch);
    color += mix(uPrimary, uAccent, fi / 5.0) * line * 0.42;
    color += mix(uAccent, uText, 0.25) * leaf * 0.36;
    alpha += line * 0.18 + leaf * 0.15;
  }
  float ground = auraBlob(p, vec2(0.0, -1.0), 0.42);
  color += mix(uAccent, uPrimary, 0.5) * ground * 0.08;
  alpha += ground * 0.04;
  return vec4(color, alpha);
}
`
