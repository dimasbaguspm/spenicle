export const sceneGlsl = /* glsl */ `
vec4 renderScene(vec2 uv, float aspect, vec2 p) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  float seed;
  vec2 g = screenMetric(uv, aspect) * 8.0;
  g.y += uTime * 0.18;
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  vec2 s = hash22(cell);
  vec2 q = f - (s - 0.5);
  float ang = uTime * (0.12 + s.x * 0.25) + s.y * 6.283;
  q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * q;
  float petal = smoothstep(0.24, 0.02, length(q * vec2(1.0, 2.2))) *
    step(densityThreshold(0.48), s.y);
  color += mix(uAccent, uPrimary, s.x * 0.6) * petal;
  alpha += petal * 0.38;
  float orbit = orbitDots(p, 0.35, 7.0, 0.09, 1.2);
  color += mix(uAccent, uText, 0.35) * orbit * 0.55;
  alpha += orbit * 0.28;
  float mist = fbm(vec2(uv.x * 2.0 + uTime * 0.025, uv.y * 1.5));
  color += mix(uPrimary, uAccent, 0.4) * mist * 0.14;
  alpha += mist * 0.1;
  color += auraMix(0.6, 0.45) * auraBlob(p, vec2(0.16, 0.12), 0.68) * 0.08;
  alpha += 0.05;
  return vec4(color, alpha);
}
`
