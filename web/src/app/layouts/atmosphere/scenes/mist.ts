export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  float fog = fbm(vec2(uv.x * 2.2 + uTime * 0.025, uv.y * 1.4 - uTime * 0.015));
  float fog2 = fbm(vec2(uv.x * 3.4 - uTime * 0.018, uv.y * 2.1 + 3.0));
  float mist = smoothstep(0.3, 0.95, fog) * 0.6 + smoothstep(0.35, 0.95, fog2) * 0.4;
  color += mix(uPrimary, uAccent, uv.y * 0.6) * mist * (0.17 + 0.12 * uDensity);
  alpha += mist * (0.08 + 0.05 * uDensity);
  float stars = motes(uv, aspect, 24.0, 0.78, 0.025, seed);
  color += mix(uText, uAccent, seed) * stars * 0.85;
  alpha += stars * 0.5;
  float fall = starFall(uv, aspect, 8.0, 0.86, 0.16, seed);
  color += mix(uAccent, uText, seed) * fall * 0.75;
  alpha += fall * 0.3;
  float moon = auraBlob(p, vec2(0.18, 0.14), 0.48);
  color += auraMix(1.4, 0.52) * moon * 0.12;
  alpha += moon * 0.08;
  float orbit = orbitBand(p, 0.35 + 0.015 * sin(uTime * 0.25), 0.018);
  color += mix(uPrimary, uAccent, 0.5) * orbit * 0.55;
  alpha += orbit * 0.28;
  return vec4(color, alpha);
}
`
