export const stylesGlsl = /* glsl */ `
uniform float uStyle;

vec4 applySceneStyle(vec4 scene, vec2 uv, float aspect, vec2 p) {
  vec3 color = scene.rgb;
  float alpha = scene.a;

  if (uStyle < 0.5) {
    // Minimal — quieter colour, fewer competing accents.
    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    color = mix(vec3(luma), color, 0.72);
    alpha *= 0.74;
  } else if (uStyle < 1.5) {
    // Glassy — soft diagonal sheen and bright rim highlights, no extra render pass.
    float pane = smoothstep(0.42, 0.58, fract(uv.x * 1.4 + uv.y * 0.55 + uTime * 0.018));
    float sheen = smoothstep(0.5, 0.98, pane) * 0.55;
    float rim = smoothstep(0.08, 0.3, min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y)));
    color = mix(color, mix(color, uText, 0.28), 0.2);
    color += mix(uAccent, uText, 0.6) * sheen * 0.16;
    color += uText * (1.0 - rim) * 0.06;
    alpha *= 0.92;
  } else if (uStyle < 2.5) {
    // Organic — breathing noise veil and softer edge weight.
    float n = fbm(uv * vec2(1.7, 2.3) + vec2(uTime * 0.018, -uTime * 0.012));
    color += mix(uPrimary, uAccent, n) * 0.075;
    alpha *= 0.86 + 0.22 * n;
  } else {
    // Graphic — cleaner shapes, sharper presence, restrained tonal bands.
    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    color = mix(vec3(luma), color, 1.32);
    color = floor(clamp(color, 0.0, 1.0) * 10.0 + 0.5) / 10.0;
    alpha = smoothstep(0.03, 0.13, alpha) * 1.04;
  }

  return vec4(clamp(color, 0.0, 1.0), max(alpha, 0.0));
}
`
