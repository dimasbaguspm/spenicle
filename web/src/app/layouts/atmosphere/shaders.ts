export const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

export const fragmentShader = /* glsl */ `
precision highp float;

varying vec2 vUv;
uniform float uTime;
uniform float uScene;
uniform vec2 uResolution;
uniform vec3 uPrimary;
uniform vec3 uAccent;
uniform vec3 uText;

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

float motes(vec2 uv, float aspect, float scale, float threshold, float speed, out float seed) {
  vec2 g = uv * vec2(aspect, 1.0) * scale;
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

void main() {
  vec2 uv = vUv;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  vec3 color = vec3(0.0);
  float alpha = 0.0;

  if (uScene < 0.5) {
    // Spenicle — warm brass dust and a cherry aura
    float seed;
    float d = motes(uv, aspect, 15.0, 0.64, 0.07, seed);
    color += mix(uAccent, uPrimary, seed * 0.55) * d;
    alpha += d * 0.7;
    float aura = smoothstep(0.78, 0.0, length(p - vec2(0.42, 0.38)));
    color += mix(uPrimary, uAccent, 0.45) * aura * 0.12;
    alpha += aura * 0.1;
  } else if (uScene < 1.5) {
    // Dracula — violet mist and pink firefly sparks
    float seed;
    float d = motes(uv, aspect, 12.0, 0.72, 0.055, seed);
    color += mix(uPrimary, uAccent, seed) * d * 1.2;
    alpha += d * 0.85;
    float mist = fbm(vec2(uv.x * 2.4, uv.y * 2.2) + vec2(uTime * 0.03, -uTime * 0.02));
    color += mix(uPrimary, uText, 0.22) * mist * 0.15;
    alpha += mist * 0.11;
  } else if (uScene < 2.5) {
    // Catppuccin — pastel bokeh and slow star twinkle
    float seed;
    float stars = motes(uv, aspect, 24.0, 0.76, 0.025, seed);
    color += mix(uText, uAccent, seed) * stars;
    alpha += stars * 0.58;
    vec2 g = uv * vec2(aspect, 1.0) * 6.0;
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5;
    vec2 s = hash22(cell);
    float bokeh = smoothstep(0.32, 0.02, length(f - (s - 0.5)));
    bokeh *= step(0.5, s.y) * (0.6 + 0.4 * sin(uTime * 0.5 + s.x * 9.0));
    color += mix(uPrimary, uAccent, s.x) * bokeh * 0.6;
    alpha += bokeh * 0.13;
  } else if (uScene < 3.5) {
    // Gruvbox — warm grain, sun haze and a slow CRT scan
    float grain = hash21(floor(uv * uResolution * 0.55) + floor(uTime * 12.0));
    color += uAccent * grain * 0.22;
    alpha += grain * 0.04;
    float scan = smoothstep(0.92, 1.0, sin(uv.y * 280.0 + uTime * 1.5) * 0.5 + 0.5);
    color += uPrimary * scan * 0.25;
    alpha += scan * 0.055;
    float sweep = smoothstep(0.035, 0.0, abs(uv.y - fract(uTime * 0.045)));
    color += uAccent * sweep * 0.4;
    alpha += sweep * 0.09;
    float sun = smoothstep(0.7, 0.0, length(p - vec2(0.38, 0.4)));
    color += uAccent * sun * 0.14;
    alpha += sun * 0.1;
  } else if (uScene < 4.5) {
    // Nord — aurora ribbons and snow specks
    float ribbon = sin(uv.y * 5.5 + sin(uv.x * 4.5 + uTime * 0.12) * 1.4 + uTime * 0.08);
    float band = smoothstep(0.52, 1.0, ribbon * 0.5 + 0.5);
    float curtain = fbm(vec2(uv.x * 2.0 + uTime * 0.05, uv.y * 1.2 - uTime * 0.03));
    color += mix(uPrimary, uText, uv.y * 0.55) * band * (0.35 + curtain * 0.65);
    alpha += band * 0.14 * (0.4 + curtain * 0.6);
    float seed;
    float snow = motes(uv, aspect, 26.0, 0.72, 0.05, seed);
    color += uText * snow * 0.8;
    alpha += snow * 0.5;
  } else if (uScene < 5.5) {
    // Solarized — diagonal monsoon rain and a soft sun glow
    vec2 r = vec2(uv.x * aspect + uv.y * 0.55, uv.y);
    vec2 g = r * vec2(34.0, 3.0);
    g.y += uTime * 1.6;
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5;
    vec2 s = hash22(cell);
    float streak = smoothstep(0.46, 0.04, abs(f.x)) * smoothstep(0.46, 0.26, abs(f.y + (s.x - 0.5) * 0.9));
    streak *= step(0.64, s.y);
    color += mix(uPrimary, uText, s.x * 0.6) * streak;
    alpha += streak * 0.14;
    float sun = smoothstep(0.64, 0.0, length(p - vec2(-0.36, 0.34)));
    color += uAccent * sun * 0.18;
    alpha += sun * 0.12;
  } else if (uScene < 6.5) {
    // Rosé Pine — drifting petals and dawn mist
    vec2 g = uv * vec2(aspect, 1.0) * 9.0;
    g.y += uTime * 0.16;
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5;
    vec2 s = hash22(cell);
    vec2 q = f - (s - 0.5);
    float ang = uTime * (0.12 + s.x * 0.25) + s.y * 6.283;
    q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * q;
    float petal = smoothstep(0.24, 0.02, length(q * vec2(1.0, 2.2)));
    petal *= step(0.48, s.y);
    color += mix(uAccent, uPrimary, s.x * 0.6) * petal;
    alpha += petal * 0.38;
    float mist = fbm(vec2(uv.x * 2.0 + uTime * 0.025, uv.y * 1.5));
    color += mix(uPrimary, uAccent, 0.4) * mist * 0.14;
    alpha += mist * 0.11;
  } else if (uScene < 7.5) {
    // Tokyo Night — neon rain and city bokeh
    vec2 r = vec2(uv.x * aspect + uv.y * 0.18, uv.y);
    vec2 g = r * vec2(36.0, 2.8);
    g.y += uTime * 2.0;
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5;
    vec2 s = hash22(cell);
    float streak = smoothstep(0.44, 0.03, abs(f.x)) * smoothstep(0.5, 0.22, abs(f.y));
    streak *= step(0.66, s.y);
    color += mix(uPrimary, uAccent, s.x) * streak * 1.1 + uAccent * streak * 0.25;
    alpha += streak * 0.2;
    float city = smoothstep(0.85, 0.1, uv.y) * (0.5 + 0.5 * sin(uv.x * 11.0 + uTime * 0.25));
    float glow = smoothstep(0.55, 0.0, length(p - vec2(0.35, -0.36)));
    color += mix(uAccent, uPrimary, city) * glow * 0.17;
    alpha += glow * 0.13;
  } else if (uScene < 8.5) {
    // Kanagawa Wave — layered tide lines and lantern sparks
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float y = 0.18 + fi * 0.17 + sin(uv.x * (5.0 + fi) + uTime * (0.25 + fi * 0.08) + fi) * 0.045;
      float line = smoothstep(0.022, 0.0, abs(uv.y - y));
      color += mix(uPrimary, uText, fi / 4.0) * line * (0.55 - fi * 0.08);
      alpha += line * (0.1 - fi * 0.012);
    }
    float seed;
    float spark = motes(uv, aspect, 20.0, 0.82, 0.05, seed);
    color += uAccent * spark;
    alpha += spark * 0.65;
  } else if (uScene < 9.5) {
    // Everforest — fireflies and slow leaves
    float seed;
    float fly = motes(uv, aspect, 11.0, 0.68, 0.05, seed);
    color += mix(uAccent, uPrimary, seed) * fly * 1.1;
    alpha += fly * 0.75;
    vec2 g = uv * vec2(aspect, 1.0) * 8.0;
    g.y += uTime * 0.07;
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5;
    vec2 s = hash22(cell);
    vec2 q = f - (s - 0.5);
    float ang = sin(uTime * 0.4 + s.x * 6.0) * 1.2 + s.y * 6.0;
    q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * q;
    float leaf = smoothstep(0.2, 0.02, length(q * vec2(2.0, 1.0)));
    leaf *= step(0.68, s.x);
    color += mix(uPrimary, uAccent, s.y) * leaf;
    alpha += leaf * 0.25;
  } else if (uScene < 10.5) {
    // Monokai Pro — prism sweep and neon motes
    float sweep = smoothstep(0.12, 0.0, abs(fract(uv.x * 0.7 + uv.y * 0.45 - uTime * 0.06) - 0.5));
    float hue = clamp(uv.x * aspect + uv.y * 0.6, 0.0, 1.0);
    vec3 prism = mix(mix(uAccent, uPrimary, smoothstep(0.0, 0.55, hue)), uText, smoothstep(0.55, 1.0, hue) * 0.7);
    color += prism * sweep * 0.9;
    alpha += sweep * 0.11;
    float seed;
    float spark = motes(uv, aspect, 18.0, 0.8, 0.06, seed);
    color += mix(uPrimary, uAccent, seed) * spark;
    alpha += spark * 0.6;
  } else {
    // Ayu Mirage — dusk fog and soft stars
    float fog = fbm(vec2(uv.x * 2.2 + uTime * 0.025, uv.y * 1.4 - uTime * 0.015));
    float fog2 = fbm(vec2(uv.x * 3.4 - uTime * 0.018, uv.y * 2.1 + 3.0));
    float mist = smoothstep(0.3, 0.95, fog) * 0.6 + smoothstep(0.35, 0.95, fog2) * 0.4;
    color += mix(uPrimary, uAccent, uv.y * 0.6) * mist * 0.24;
    alpha += mist * 0.11;
    float seed;
    float stars = motes(uv, aspect, 28.0, 0.8, 0.02, seed);
    color += mix(uText, uAccent, seed) * stars;
    alpha += stars * 0.5;
  }

  color = clamp(color, 0.0, 1.0);
  alpha = clamp(alpha * 0.58, 0.0, 0.30);
  gl_FragColor = vec4(color, alpha);
}
`
