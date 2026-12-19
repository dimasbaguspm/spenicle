export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  float seedFar;
  float seedNear;
  float fine = rainLayer(uv, aspect, 38.0, 8.5, 2.0, 0.68, seedFar);
  float near = rainLayer(uv, aspect, 26.0, 6.0, 1.45, 0.82, seedNear);
  color += mix(uPrimary, uText, 0.35 + seedFar * 0.35) * fine * 0.72;
  color += mix(uText, uPrimary, 0.18 + seedNear * 0.25) * near * 1.05;
  alpha += fine * 0.4 + near * 0.56;
  float wet = fbm(vec2(uv.x * 2.6 + uTime * 0.018, uv.y * 1.5 - uTime * 0.02));
  float mist = smoothstep(0.42, 0.86, wet);
  color += mix(uPrimary, uAccent, 0.18) * mist * 0.08;
  alpha += mist * 0.05;
  float rings = puddleRing(p, vec2(-0.13, -0.24), 0.16) +
    puddleRing(p, vec2(0.2, -0.36), 0.12) + puddleRing(p, vec2(-0.3, 0.18), 0.11);
  color += mix(uAccent, uPrimary, 0.55) * rings * 0.16;
  alpha += rings * 0.055;
  color += auraMix(0.8, 0.45) * auraBlob(p, vec2(0.14, -0.12), 0.62) * 0.07;
  alpha += 0.04;
  return vec4(color, alpha);
}
`
