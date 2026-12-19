export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  float d = motes(uv, aspect, 11.0, 0.62, 0.07, seed);
  color += mix(uAccent, uPrimary, seed * 0.55) * d * 1.1;
  alpha += d * 0.7;
  float orbit = orbitDots(p, 0.34 + 0.015 * sin(uTime * 0.35), 10.0, 0.16, 0.0);
  color += mix(uPrimary, uAccent, 0.55) * orbit * 0.85;
  alpha += orbit * 0.42;
  float a = auraBlob(p, vec2(0.18, 0.12), 0.62);
  float b = auraBlob(p, vec2(-0.2, -0.14), 0.55);
  color += auraMix(0.0, 0.5) * a * 0.1 + auraMix(1.7, 0.35) * b * 0.08;
  alpha += (a + b) * 0.09;
  return vec4(color, alpha);
}
`
