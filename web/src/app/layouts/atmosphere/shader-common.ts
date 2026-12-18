export const commonGlsl = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec2 hash22(vec2 p) {
  float n = hash21(p);
  return vec2(n, hash21(p + n));
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    value += amplitude * noise(p);
    p = p * 2.02 + 7.1;
    amplitude *= 0.5;
  }
  return value;
}

// Square cell grids on the shorter screen edge: portrait phones get the same visual density
// as landscape desktops instead of a sparse, shrunk scene.
vec2 screenMetric(vec2 uv, float aspect) {
  return uv * vec2(aspect, 1.0) / max(min(aspect, 1.0), 0.001);
}

vec2 centeredMetric(vec2 uv, float aspect) {
  return (uv - 0.5) * 2.0 * vec2(aspect, 1.0) / max(min(aspect, 1.0), 0.001);
}

float auraBlob(vec2 p, vec2 center, float radius) {
  return smoothstep(radius, 0.0, length(p - center));
}

vec3 auraMix(float phase, float bias) {
  return mix(uPrimary, uAccent, clamp(bias + 0.5 * sin(uTime * 0.22 + phase), 0.0, 1.0));
}

float motes(vec2 uv, float aspect, float scale, float threshold, float speed, out float seed) {
  vec2 g = screenMetric(uv, aspect) * scale;
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  vec2 s = hash22(cell);
  seed = s.x;
  vec2 pos = vec2(s.x - 0.5, fract(s.y + uTime * speed * (0.45 + s.x)) - 0.5);
  pos.x += sin(uTime * 0.25 + s.y * 6.283) * 0.12;
  float d = length(f - pos);
  float dotGlow = smoothstep(0.19, 0.012, d);
  float keep = step(threshold, s.y);
  float twinkle = 0.55 + 0.45 * sin(uTime * (0.8 + s.x) + s.y * 12.0);
  return dotGlow * keep * twinkle;
}

float starFall(vec2 uv, float aspect, float scale, float threshold, float speed, out float seed) {
  vec2 g = screenMetric(uv, aspect) * scale;
  g.y += uTime * speed;
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  vec2 s = hash22(cell);
  seed = s.x;
  vec2 pos = vec2((s.x - 0.5) * 0.7, (s.y - 0.5) * 0.55);
  float head = smoothstep(0.11, 0.01, length(f - pos));
  float tail = smoothstep(0.22, 0.02, abs(f.x - pos.x)) *
    smoothstep(0.03, 0.0, abs(f.y - pos.y - 0.18));
  float keep = step(threshold, s.y);
  float twinkle = 0.55 + 0.45 * sin(uTime * (1.4 + s.x) + s.y * 10.0);
  return (head + tail * 0.55) * keep * twinkle;
}

float orbitDots(vec2 p, float radius, float count, float speed, float phase) {
  float angle = atan(p.y, p.x) - uTime * speed + phase;
  float seg = 6.28318530718 / max(count, 2.0);
  float idx = floor(angle / seg);
  float local = fract(angle / seg) - 0.5;
  float arc = local * seg * max(radius, 0.05);
  float radial = length(p) - radius;
  float dot = smoothstep(0.075, 0.012, length(vec2(arc, radial)));
  return dot * (0.55 + 0.45 * sin(uTime * 1.2 + idx * 1.7 + phase));
}

float orbitBand(vec2 p, float radius, float width) {
  return smoothstep(width, 0.0, abs(length(p) - radius));
}
`
