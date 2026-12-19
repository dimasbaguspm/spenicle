export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  float fly = motes(uv, aspect, 11.0, 0.66, 0.06, seed);
  color += mix(uAccent, uPrimary, seed) * fly * 1.1;
  alpha += fly * 0.72;
  vec2 g = screenMetric(uv, aspect) * 8.0;
  g.y += uTime * 0.08;
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  vec2 s = hash22(cell);
  vec2 q = f - (s - 0.5);
  float ang = sin(uTime * 0.4 + s.x * 6.0) * 1.2 + s.y * 6.0;
  q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * q;
  float leaf = smoothstep(0.2, 0.02, length(q * vec2(2.0, 1.0))) *
    step(densityThreshold(0.68), s.x);
  color += mix(uPrimary, uAccent, s.y) * leaf;
  alpha += leaf * 0.25;
  float orbit = orbitDots(p, 0.34, 8.0, -0.07, 0.8);
  color += mix(uAccent, uPrimary, 0.55) * orbit * 0.72;
  alpha += orbit * 0.34;
  float dapple = auraBlob(p, vec2(0.12, 0.12), 0.7);
  color += auraMix(0.9, 0.5) * dapple * 0.09;
  alpha += dapple * 0.06;
  return vec4(color, alpha);
}
`
