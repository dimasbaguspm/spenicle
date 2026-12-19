export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  float seedFar;
  float seedMid;
  float seedNear;
  float far = snowLayer(uv, aspect, 22.0, 0.028, 0.62, seedFar);
  float mid = snowLayer(uv, aspect, 14.0, 0.048, 0.78, seedMid);
  float near = snowLayer(uv, aspect, 9.0, 0.072, 0.9, seedNear);
  color += mix(uPrimary, uText, 0.42 + seedFar * 0.2) * far * 0.9;
  color += mix(uPrimary, uText, 0.55 + seedMid * 0.2) * mid * 1.08;
  color += mix(uText, uAccent, 0.18) * near * 1.15;
  alpha += far * 0.62 + mid * 0.76 + near * 0.82;
  float frost = fbm(vec2(uv.x * 2.2 + uTime * 0.015, uv.y * 1.4 - uTime * 0.018));
  float veil = smoothstep(0.48, 0.88, frost);
  color += mix(uPrimary, uAccent, 0.22) * veil * 0.09;
  alpha += veil * 0.05;
  color += auraMix(0.35, 0.42) * auraBlob(p, vec2(0.18, 0.14), 0.7) * 0.09;
  alpha += 0.05;
  return vec4(color, alpha);
}
`
