export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  float fieldA = motes(uv, aspect, 38.0, 0.9, 0.018, seed);
  float fieldB = motes(uv, aspect, 21.0, 0.73, 0.026, seed);
  color += mix(uText, uPrimary, seed * 0.85) * (fieldA * 0.8 + fieldB * 0.55);
  alpha += (fieldA + fieldB) * 0.5;
  float meteor = starFall(uv, aspect, 6.0, 0.9, 0.18, seed);
  color += mix(uAccent, uText, seed) * meteor * 0.8;
  alpha += meteor * 0.35;
  float orbit = orbitDots(p, 0.38, 10.0, -0.07, 0.4);
  color += mix(uPrimary, uAccent, 0.45) * orbit * 0.56;
  alpha += orbit * 0.28;
  color += auraMix(0.6, 0.35) * auraBlob(p, vec2(0.1, 0.14), 0.6) * 0.06;
  alpha += 0.04;
  return vec4(color, alpha);
}
`
