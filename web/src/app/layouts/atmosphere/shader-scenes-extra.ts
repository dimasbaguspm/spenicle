export const extraScenesGlsl = /* glsl */ `
// The snow, rain, earth and sky scenes continue the append-only uScene order after Ayu.
float snowLayer(vec2 uv, float aspect, float scale, float speed, float threshold, out float seed) {
  vec2 m = screenMetric(uv, aspect);
  vec2 g = vec2(
    m.x * scale + sin(m.y * 2.2 + uTime * 0.16) * 0.34,
    m.y * scale + uTime * speed
  );
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  vec2 s = hash22(cell);
  float sway = sin(uTime * (0.32 + s.y * 0.34) + s.x * 6.283) * 0.15;
  vec2 pos = vec2((s.x - 0.5) * 0.52 + sway, (s.y - 0.5) * 0.52);
  float size = mix(0.06, 0.135, s.x);
  float flake = smoothstep(size, size * 0.15, length(f - pos));
  float twinkle = 0.55 + 0.45 * sin(uTime * (0.85 + s.y * 1.35) + s.x * 10.0);
  seed = s.x;
  return flake * step(threshold, s.y) * twinkle;
}

float rainLayer(vec2 uv, float aspect, float scaleX, float scaleY, float speed, float threshold, out float seed) {
  vec2 m = screenMetric(uv, aspect);
  vec2 g = vec2((m.x + m.y * 0.16) * scaleX, m.y * scaleY + uTime * speed);
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  vec2 s = hash22(cell);
  float x = abs(f.x + (s.x - 0.5) * 0.12);
  float streak = smoothstep(0.085, 0.015, x) *
    smoothstep(0.4, 0.04, abs(f.y + (s.x - 0.5) * 0.22)) * step(threshold, s.y);
  seed = s.x;
  return streak;
}

float puddleRing(vec2 p, vec2 center, float radius) {
  float r = length(p - center);
  float ring = sin(r * 58.0 - uTime * 2.4);
  return smoothstep(0.86, 1.0, ring) * smoothstep(radius, radius * 0.28, r) *
    smoothstep(0.015, 0.055, r);
}

vec4 extraSceneColor(vec2 uv, float aspect, vec2 p, float seed) {
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  if (uScene < 12.5) {
    // Snowfall — layered drifting flakes, gentle wind sway and a frosty polar veil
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
  } else if (uScene < 13.5) {
    // Rainfall — fine layered glass streaks, small puddle rings and a low storm glow
    float seedFar;
    float seedNear;
    float fine = rainLayer(uv, aspect, 38.0, 8.5, 2.0, 0.68, seedFar);
    float near = rainLayer(uv, aspect, 26.0, 6.0, 1.45, 0.82, seedNear);
    color += mix(uPrimary, uText, 0.35 + seedFar * 0.35) * fine * 0.72;
    color += mix(uText, uPrimary, 0.18 + seedNear * 0.25) * near * 1.05;
    alpha += fine * 0.4 + near * 0.56;
    float wet = fbm(vec2(uv.x * 2.6 + uTime * 0.018, uv.y * 1.5 - uTime * 0.02));
    float mist = smoothstep(0.42, 0.86, wet);
    color += mix(uPrimary, uAccent, 0.18) * mist * 0.08;
    alpha += mist * 0.05;
    float rings = puddleRing(p, vec2(-0.13, -0.24), 0.16) +
      puddleRing(p, vec2(0.2, -0.36), 0.12) + puddleRing(p, vec2(-0.3, 0.18), 0.11);
    color += mix(uAccent, uPrimary, 0.55) * rings * 0.16;
    alpha += rings * 0.055;
    color += auraMix(0.8, 0.45) * auraBlob(p, vec2(0.14, -0.12), 0.62) * 0.07;
    alpha += 0.04;
  } else if (uScene < 14.5) {
    // Terracotta — layered earth ridges, clay strata, soil grain and warm dust
    float soil = fbm(vec2(uv.x * 3.4 + uTime * 0.01, uv.y * 2.8));
    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      float ridge = 0.29 + fi * 0.115 +
        sin(uv.x * (2.2 + fi * 0.55) + fi * 1.9 + uTime * 0.03) * 0.055 +
        sin(uv.x * (4.8 + fi * 0.75) - fi * 1.1) * 0.014;
      float below = smoothstep(ridge - 0.006, ridge + 0.018, uv.y);
      vec3 shade = mix(uPrimary, uAccent, 0.22 + fi * 0.15);
      color += mix(shade, uText, 0.06) * below * (0.14 + fi * 0.034);
      alpha += below * (0.038 + fi * 0.01);
      float rim = smoothstep(0.013, 0.0, abs(uv.y - ridge));
      color += mix(uAccent, uText, 0.2) * rim * (0.32 + fi * 0.025);
      alpha += rim * (0.075 + fi * 0.008);
    }
    float strata = smoothstep(0.2, 0.88, soil);
    color += mix(uPrimary, uAccent, 0.42) * strata * 0.16;
    alpha += strata * 0.08;
    float grain = hash21(floor(uv * uResolution * 0.48) + floor(uTime * 6.0));
    color += mix(uAccent, uPrimary, 0.35) * grain * 0.28;
    alpha += grain * 0.05;
    float dust = motes(uv, aspect, 16.0, 0.76, 0.032, seed);
    color += mix(uAccent, uText, seed) * dust * 0.78;
    alpha += dust * 0.46;
    color += auraMix(1.0, 0.35) * auraBlob(p, vec2(-0.16, 0.1), 0.66) * 0.1;
    alpha += 0.05;
  } else if (uScene < 15.5) {
    // Daybreak — rising sun disc, soft rays and warm floating dust
    vec2 sunPos = vec2(0.08, -0.16);
    float sun = auraBlob(p, sunPos, 0.46);
    float core = smoothstep(0.18, 0.0, length(p - sunPos));
    color += mix(uAccent, uPrimary, 0.3) * sun * 0.18 + mix(uAccent, uText, 0.35) * core * 0.45;
    alpha += sun * 0.1 + core * 0.2;
    float angle = atan(p.y - sunPos.y, p.x - sunPos.x);
    float rays = smoothstep(0.72, 0.96, sin(angle * 14.0 + uTime * 0.04) * 0.5 + 0.5);
    rays *= smoothstep(0.75, 0.12, length(p - sunPos));
    color += mix(uPrimary, uAccent, 0.5) * rays * 0.12;
    alpha += rays * 0.06;
    float dust = motes(uv, aspect, 17.0, 0.84, 0.03, seed);
    color += mix(uAccent, uText, seed) * dust * 0.65;
    alpha += dust * 0.45;
  } else if (uScene < 16.5) {
    // Afterglow — stacked dusk bands, ember horizon and drifting sparks
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float center = 0.76 - fi * 0.13 +
        sin(uv.x * (1.2 + fi * 0.35) + uTime * 0.045 + fi) * 0.025;
      float band = smoothstep(0.085, 0.0, abs(uv.y - center));
      color += mix(uPrimary, uAccent, fi / 3.0) * band * (0.3 - fi * 0.04);
      alpha += band * (0.08 - fi * 0.01);
    }
    float ember = starFall(uv, aspect, 9.0, 0.86, 0.1, seed);
    color += mix(uAccent, uPrimary, seed) * ember * 0.7;
    alpha += ember * 0.35;
    float orbit = orbitDots(p, 0.35, 8.0, 0.055, 0.6);
    color += mix(uAccent, uText, 0.35) * orbit * 0.66;
    alpha += orbit * 0.32;
    float horizon = auraBlob(p, vec2(0.1, -0.24), 0.6);
    color += auraMix(0.4, 0.4) * horizon * 0.1;
    alpha += horizon * 0.06;
  } else if (uScene < 17.5) {
    // Midnight — dense sharp starfield, rare meteors and a cold orbit
    float fieldA = motes(uv, aspect, 38.0, 0.9, 0.018, seed);
    float fieldB = motes(uv, aspect, 21.0, 0.73, 0.026, seed);
    color += mix(uText, uPrimary, seed * 0.85) * (fieldA * 0.8 + fieldB * 0.55);
    alpha += (fieldA + fieldB) * 0.5;
    float meteor = starFall(uv, aspect, 6.0, 0.9, 0.18, seed);
    color += mix(uAccent, uText, seed) * meteor * 0.8;
    alpha += meteor * 0.35;
    float orbit = orbitDots(p, 0.38, 10.0, -0.07, 0.4);
    color += mix(uPrimary, uAccent, 0.45) * orbit * 0.56;
    alpha += orbit * 0.28;
    color += auraMix(0.6, 0.35) * auraBlob(p, vec2(0.1, 0.14), 0.6) * 0.06;
    alpha += 0.04;
  } else {
    // Moonlit — silver moon halo, concentric tide arcs and lavender mist
    vec2 moonPos = vec2(0.18, 0.12);
    float halo = auraBlob(p, moonPos, 0.62);
    float disc = smoothstep(0.16, 0.135, length(p - moonPos));
    color += mix(uAccent, uPrimary, 0.45) * halo * 0.18 +
      mix(uText, uAccent, 0.25) * disc * 0.34;
    alpha += halo * 0.11 + disc * 0.16;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float ring = smoothstep(
        0.014,
        0.0,
        abs(length(p - moonPos) - (0.28 + fi * 0.13 + 0.012 * sin(uTime * 0.3 + fi)))
      );
      color += mix(uPrimary, uAccent, fi / 2.0) * ring * (0.5 - fi * 0.08);
      alpha += ring * (0.08 - fi * 0.015);
    }
    float mist = fbm(vec2(uv.x * 2.0 + uTime * 0.02, uv.y * 1.4 - uTime * 0.012));
    color += mix(uPrimary, uAccent, 0.5) * mist * 0.12;
    alpha += mist * 0.08;
    float dust = motes(uv, aspect, 22.0, 0.86, 0.02, seed);
    color += mix(uText, uAccent, seed) * dust * 0.8;
    alpha += dust * 0.45;
  }
  return vec4(color, alpha);
}
`
