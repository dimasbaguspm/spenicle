export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  float a = uTime * 0.05;
  vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
  float sweep = smoothstep(0.1, 0.0, abs(fract(q.x * 1.4 + q.y * 0.7 - uTime * 0.04) - 0.5));
  float hue = clamp(uv.x + uv.y * 0.6, 0.0, 1.0);
  vec3 prism = mix(
    mix(uAccent, uPrimary, smoothstep(0.0, 0.55, hue)),
    uText,
    smoothstep(0.55, 1.0, hue) * 0.7
  );
  color += prism * sweep * (0.7 + 0.35 * uDensity);
  alpha += sweep * 0.11;
  float orbit = orbitDots(p, 0.37, 9.0, -0.14, 0.3);
  color += mix(uPrimary, uAccent, 0.5) * orbit * 0.85;
  alpha += orbit * 0.38;
  float spark = motes(uv, aspect, 16.0, 0.78, 0.06, seed);
  color += mix(uPrimary, uAccent, seed) * spark;
  alpha += spark * 0.58;
  color += auraMix(1.2, 0.5) * auraBlob(p, vec2(-0.12, 0.14), 0.64) * 0.07;
  alpha += 0.04;
  return vec4(color, alpha);
}
`
