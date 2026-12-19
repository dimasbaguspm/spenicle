export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  vec2 sunPos = vec2(0.15, 0.09);
  float dist = length(p - sunPos);
  float halo = auraBlob(p, sunPos, 0.72 + 0.02 * sin(uTime * 0.2));
  color += mix(uAccent, uPrimary, 0.28) * halo * 0.24;
  alpha += halo * 0.11;
  float disc = smoothstep(0.22, 0.2, dist);
  color += mix(uAccent, uText, 0.35) * disc * 0.55;
  alpha += disc * 0.28;
  float angle = atan(p.y - sunPos.y, p.x - sunPos.x);
  float rayCount = 8.0 + floor(uDensity * 8.0);
  float rays = smoothstep(0.78, 0.98, sin(angle * rayCount + uTime * 0.05) * 0.5 + 0.5);
  rays *= smoothstep(0.92, 0.24, dist) * smoothstep(0.2, 0.3, dist);
  color += mix(uPrimary, uAccent, 0.55) * rays * 0.2;
  alpha += rays * 0.08;
  float dust = motes(uv, aspect, 18.0, 0.84, 0.025, seed);
  color += mix(uAccent, uText, seed) * dust * 0.6;
  alpha += dust * 0.4;
  return vec4(color, alpha);
}
`
