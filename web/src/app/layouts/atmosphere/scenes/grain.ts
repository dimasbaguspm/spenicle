export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  float grain = hash21(floor(uv * uResolution * 0.55) + floor(uTime * 12.0));
  color += uAccent * grain * (0.18 + uDensity * 0.16);
  alpha += grain * 0.04;
  float scan = smoothstep(0.92, 1.0, sin(uv.y * 280.0 + uTime * 1.5) * 0.5 + 0.5);
  color += uPrimary * scan * 0.25;
  alpha += scan * 0.055;
  float sweep = smoothstep(0.035, 0.0, abs(uv.y - fract(uTime * 0.045)));
  color += uAccent * sweep * 0.4;
  alpha += sweep * 0.09;
  float orbit = orbitDots(p, 0.32 + 0.02 * sin(uTime * 0.25), 8.0, -0.12, 0.4);
  color += mix(uAccent, uPrimary, 0.4) * orbit * 0.8;
  alpha += orbit * 0.38;
  float d = motes(uv, aspect, 10.0, 0.74, 0.1, seed);
  color += mix(uAccent, uText, seed) * d * 0.65;
  alpha += d * 0.35;
  float sun = auraBlob(p, vec2(0.18, 0.14), 0.62);
  color += auraMix(0.4, 0.42) * sun * 0.13;
  alpha += sun * 0.09;
  return vec4(color, alpha);
}
`
