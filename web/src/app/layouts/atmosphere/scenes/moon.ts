export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  vec2 moonPos = vec2(0.18, 0.12);
  float halo = auraBlob(p, moonPos, 0.62);
  float disc = smoothstep(0.16, 0.135, length(p - moonPos));
  color += mix(uAccent, uPrimary, 0.45) * halo * 0.18 +
    mix(uText, uAccent, 0.25) * disc * 0.34;
  alpha += halo * 0.11 + disc * 0.16;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float ring = smoothstep(
      0.014,
      0.0,
      abs(length(p - moonPos) - (0.28 + fi * 0.13 + 0.012 * sin(uTime * 0.3 + fi)))
    );
    color += mix(uPrimary, uAccent, fi / 2.0) * ring * (0.5 - fi * 0.08);
    alpha += ring * (0.08 - fi * 0.015);
  }
  float mist = fbm(vec2(uv.x * 2.0 + uTime * 0.02, uv.y * 1.4 - uTime * 0.012));
  color += mix(uPrimary, uAccent, 0.5) * mist * 0.12;
  alpha += mist * 0.08;
  float dust = motes(uv, aspect, 22.0, 0.86, 0.02, seed);
  color += mix(uText, uAccent, seed) * dust * 0.8;
  alpha += dust * 0.45;
  return vec4(color, alpha);
}
`
