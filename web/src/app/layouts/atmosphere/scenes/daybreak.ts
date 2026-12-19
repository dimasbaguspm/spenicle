export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  vec2 sunPos = vec2(0.08, -0.16);
  float sun = auraBlob(p, sunPos, 0.46);
  float core = smoothstep(0.18, 0.0, length(p - sunPos));
  color += mix(uAccent, uPrimary, 0.3) * sun * 0.18 + mix(uAccent, uText, 0.35) * core * 0.45;
  alpha += sun * 0.1 + core * 0.2;
  float angle = atan(p.y - sunPos.y, p.x - sunPos.x);
  float rays = smoothstep(0.72, 0.96, sin(angle * 14.0 + uTime * 0.04) * 0.5 + 0.5);
  rays *= smoothstep(0.75, 0.12, length(p - sunPos)) * (0.65 + 0.45 * uDensity);
  color += mix(uPrimary, uAccent, 0.5) * rays * 0.12;
  alpha += rays * 0.06;
  float dust = motes(uv, aspect, 17.0, 0.84, 0.03, seed);
  color += mix(uAccent, uText, seed) * dust * 0.65;
  alpha += dust * 0.45;
  return vec4(color, alpha);
}
`
