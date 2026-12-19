export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  float d = motes(uv, aspect, 12.0, 0.7, 0.06, seed);
  color += mix(uPrimary, uAccent, seed) * d * 1.15;
  alpha += d * 0.82;
  float orbit = orbitDots(p, 0.34 + 0.018 * sin(uTime * 0.3), 12.0, 0.2, 1.0);
  color += mix(uAccent, uPrimary, 0.5 + 0.5 * sin(uTime * 0.25)) * orbit * 1.1;
  alpha += orbit * 0.5;
  float stars = starFall(uv, aspect, 9.0, 0.82, 0.2, seed);
  color += mix(uText, uAccent, seed) * stars * 0.9;
  alpha += stars * 0.4;
  float mist = fbm(vec2(uv.x * 2.2 + uTime * 0.03, uv.y * 2.2 - uTime * 0.02));
  color += mix(uPrimary, uText, 0.22) * mist * 0.14;
  alpha += mist * 0.1;
  color += auraMix(0.8, 0.5) * auraBlob(p, vec2(0.16, 0.12), 0.7) * 0.08;
  alpha += 0.04;
  return vec4(color, alpha);
}
`
