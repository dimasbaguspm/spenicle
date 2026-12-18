export const scenesGlsl = /* glsl */ `
vec3 sceneColor(vec2 uv, float aspect, vec2 p, inout float alpha) {
  vec3 color = vec3(0.0);
  float seed;

  if (uScene < 0.5) {
    // Spenicle — warm embers, a slow orbit of brass sparks and a cherry/brass aura
    float d = motes(uv, aspect, 11.0, 0.62, 0.07, seed);
    color += mix(uAccent, uPrimary, seed * 0.55) * d * 1.1;
    alpha += d * 0.7;
    float orbit = orbitDots(p, 0.34 + 0.015 * sin(uTime * 0.35), 10.0, 0.16, 0.0);
    color += mix(uPrimary, uAccent, 0.55) * orbit * 0.85;
    alpha += orbit * 0.42;
    float a = auraBlob(p, vec2(0.18, 0.12), 0.62);
    float b = auraBlob(p, vec2(-0.2, -0.14), 0.55);
    color += auraMix(0.0, 0.5) * a * 0.1 + auraMix(1.7, 0.35) * b * 0.08;
    alpha += (a + b) * 0.09;
  } else if (uScene < 1.5) {
    // Dracula — violet orbit sparks, falling stars and drifting mist
    float d = motes(uv, aspect, 12.0, 0.7, 0.06, seed);
    color += mix(uPrimary, uAccent, seed) * d * 1.15;
    alpha += d * 0.82;
    float orbit = orbitDots(p, 0.34 + 0.018 * sin(uTime * 0.3), 12.0, 0.2, 1.0);
    color += mix(uAccent, uPrimary, 0.5 + 0.5 * sin(uTime * 0.25)) * orbit * 1.1;
    alpha += orbit * 0.5;
    float stars = starFall(uv, aspect, 9.0, 0.82, 0.2, seed);
    color += mix(uText, uAccent, seed) * stars * 0.9;
    alpha += stars * 0.4;
    float mist = fbm(vec2(uv.x * 2.2 + uTime * 0.03, uv.y * 2.2 - uTime * 0.02));
    color += mix(uPrimary, uText, 0.22) * mist * 0.14;
    alpha += mist * 0.1;
    color += auraMix(0.8, 0.5) * auraBlob(p, vec2(0.16, 0.12), 0.7) * 0.08;
    alpha += 0.04;
  } else if (uScene < 2.5) {
    // Catppuccin — floating pastel bokeh, stars and a lavender/pink aura
    float stars = motes(uv, aspect, 22.0, 0.74, 0.025, seed);
    color += mix(uText, uAccent, seed) * stars;
    alpha += stars * 0.55;
    vec2 g = screenMetric(uv, aspect) * 6.0 + vec2(uTime * 0.025, -uTime * 0.015);
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5;
    vec2 s = hash22(cell);
    float bokeh = smoothstep(0.32, 0.02, length(f - (s - 0.5)));
    bokeh *= step(0.5, s.y) * (0.6 + 0.4 * sin(uTime * 0.5 + s.x * 9.0));
    color += mix(uPrimary, uAccent, s.x) * bokeh * 0.6;
    alpha += bokeh * 0.13;
    float orbit = orbitDots(p, 0.35, 8.0, 0.08, 2.0);
    color += mix(uAccent, uText, 0.45) * orbit * 0.55;
    alpha += orbit * 0.3;
    color += auraMix(2.0, 0.55) * auraBlob(p, vec2(-0.14, 0.1), 0.7) * 0.1;
    alpha += 0.05;
  } else if (uScene < 3.5) {
    // Gruvbox — grain, CRT scan, a drifting sun sweep and slow orbiting dust
    float grain = hash21(floor(uv * uResolution * 0.55) + floor(uTime * 12.0));
    color += uAccent * grain * 0.22;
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
  } else if (uScene < 4.5) {
    // Nord — flowing aurora ribbons, snow specks and frost glints
    float ribbon = sin(uv.y * 5.5 + sin(uv.x * 4.5 + uTime * 0.12) * 1.4 + uTime * 0.08);
    float ribbon2 = sin(uv.y * 8.0 - uv.x * 2.2 + uTime * 0.1);
    float band = smoothstep(0.52, 1.0, ribbon * 0.5 + 0.5) * 0.8 +
      smoothstep(0.6, 1.0, ribbon2 * 0.5 + 0.5) * 0.3;
    float curtain = fbm(vec2(uv.x * 2.0 + uTime * 0.05, uv.y * 1.2 - uTime * 0.03));
    color += mix(mix(uPrimary, uText, uv.y * 0.5), uAccent, 0.25) * band *
      (0.35 + curtain * 0.65);
    alpha += band * 0.13 * (0.4 + curtain * 0.6);
    float snow = motes(uv, aspect, 24.0, 0.72, 0.05, seed);
    color += uText * snow * 0.8;
    alpha += snow * 0.5;
    float orbit = orbitDots(p, 0.37, 9.0, 0.06, 1.5);
    color += mix(uText, uAccent, 0.4) * orbit * 0.65;
    alpha += orbit * 0.32;
    color += auraMix(0.2, 0.45) * auraBlob(p, vec2(0.0, 0.16), 0.72) * 0.07;
    alpha += 0.05;
  } else if (uScene < 5.5) {
    // Solarized — diagonal rain, water ripples and a drifting sun glow
    vec2 m = screenMetric(uv, aspect);
    vec2 g = vec2((m.x + m.y * 0.35) * 22.0, (m.y + uTime * 0.55) * 2.4);
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5;
    vec2 s = hash22(cell);
    float streak = smoothstep(0.44, 0.04, abs(f.x)) *
      smoothstep(0.48, 0.2, abs(f.y + (s.x - 0.5) * 0.8));
    streak *= step(0.62, s.y);
    color += mix(uPrimary, uText, s.x * 0.55) * streak;
    alpha += streak * 0.14;
    vec2 rp = p - vec2(-0.04, -0.26);
    float rings = sin(length(rp * vec2(1.0, 1.35)) * 38.0 - uTime * 2.1);
    rings = smoothstep(0.86, 1.0, rings) * smoothstep(0.52, 0.08, length(rp));
    color += mix(uAccent, uPrimary, 0.45) * rings * 0.22;
    alpha += rings * 0.08;
    float sun = auraBlob(p, vec2(-0.18, 0.16), 0.58);
    color += auraMix(1.0, 0.6) * sun * 0.16;
    alpha += sun * 0.11;
  } else if (uScene < 6.5) {
    // Rosé Pine — falling petals, rotating orbit and dawn mist
    vec2 g = screenMetric(uv, aspect) * 8.0;
    g.y += uTime * 0.18;
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5;
    vec2 s = hash22(cell);
    vec2 q = f - (s - 0.5);
    float ang = uTime * (0.12 + s.x * 0.25) + s.y * 6.283;
    q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * q;
    float petal = smoothstep(0.24, 0.02, length(q * vec2(1.0, 2.2))) * step(0.48, s.y);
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
  } else if (uScene < 7.5) {
    // Tokyo Night — neon rain, city bokeh and an orbiting neon ring
    vec2 m = screenMetric(uv, aspect);
    vec2 g = vec2((m.x + m.y * 0.18) * 22.0, (m.y + uTime * 0.6) * 2.4);
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5;
    vec2 s = hash22(cell);
    float streak = smoothstep(0.44, 0.03, abs(f.x)) *
      smoothstep(0.5, 0.2, abs(f.y));
    streak *= step(0.66, s.y);
    color += mix(uPrimary, uAccent, s.x) * streak * 1.1 + uAccent * streak * 0.25;
    alpha += streak * 0.2;
    float orbit = orbitDots(p, 0.36, 11.0, 0.15, 0.7);
    color += mix(uAccent, uText, 0.35) * orbit * 0.95;
    alpha += orbit * 0.42;
    float city = smoothstep(0.85, 0.1, uv.y) * (0.5 + 0.5 * sin(uv.x * 11.0 + uTime * 0.25));
    float glow = auraBlob(p, vec2(0.18, -0.16), 0.58);
    color += mix(uAccent, uPrimary, city) * glow * 0.18;
    alpha += glow * 0.13;
  } else if (uScene < 8.5) {
    // Kanagawa — rolling tide lines, lantern sparks and a slow moon orbit
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float y = 0.18 + fi * 0.17 +
        sin(uv.x * (5.0 + fi) + uTime * (0.25 + fi * 0.08) + fi) * 0.045;
      float line = smoothstep(0.022, 0.0, abs(uv.y - y));
      color += mix(uPrimary, uText, fi / 4.0) * line * (0.55 - fi * 0.08);
      alpha += line * (0.1 - fi * 0.012);
    }
    float orbit = orbitDots(p, 0.36, 7.0, 0.06, 2.2);
    color += mix(uAccent, uText, 0.35) * orbit * 0.78;
    alpha += orbit * 0.36;
    float spark = motes(uv, aspect, 18.0, 0.8, 0.05, seed);
    color += uAccent * spark;
    alpha += spark * 0.62;
    float ripple = sin(length((p - vec2(0.06, -0.24)) * vec2(1.0, 1.25)) * 42.0 - uTime * 1.8);
    ripple = smoothstep(0.88, 1.0, ripple) * smoothstep(0.38, 0.05, length(p - vec2(0.06, -0.24)));
    color += mix(uPrimary, uAccent, 0.5) * ripple * 0.16;
    alpha += ripple * 0.06;
    color += auraMix(0.3, 0.5) * auraBlob(p, vec2(-0.15, 0.12), 0.66) * 0.07;
    alpha += 0.04;
  } else if (uScene < 9.5) {
    // Everforest — orbiting fireflies, falling leaves and dappled moss light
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
    float leaf = smoothstep(0.2, 0.02, length(q * vec2(2.0, 1.0))) * step(0.68, s.x);
    color += mix(uPrimary, uAccent, s.y) * leaf;
    alpha += leaf * 0.25;
    float orbit = orbitDots(p, 0.34, 8.0, -0.07, 0.8);
    color += mix(uAccent, uPrimary, 0.55) * orbit * 0.72;
    alpha += orbit * 0.34;
    float dapple = auraBlob(p, vec2(0.12, 0.12), 0.7);
    color += auraMix(0.9, 0.5) * dapple * 0.09;
    alpha += dapple * 0.06;
  } else if (uScene < 10.5) {
    // Monokai Pro — a rotating prism beam and chromatic motes
    float a = uTime * 0.05;
    vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
    float sweep = smoothstep(0.1, 0.0, abs(fract(q.x * 1.4 + q.y * 0.7 - uTime * 0.04) - 0.5));
    float hue = clamp(uv.x + uv.y * 0.6, 0.0, 1.0);
    vec3 prism = mix(
      mix(uAccent, uPrimary, smoothstep(0.0, 0.55, hue)),
      uText,
      smoothstep(0.55, 1.0, hue) * 0.7
    );
    color += prism * sweep * 0.9;
    alpha += sweep * 0.11;
    float orbit = orbitDots(p, 0.37, 9.0, -0.14, 0.3);
    color += mix(uPrimary, uAccent, 0.5) * orbit * 0.85;
    alpha += orbit * 0.38;
    float spark = motes(uv, aspect, 16.0, 0.78, 0.06, seed);
    color += mix(uPrimary, uAccent, seed) * spark;
    alpha += spark * 0.58;
    color += auraMix(1.2, 0.5) * auraBlob(p, vec2(-0.12, 0.14), 0.64) * 0.07;
    alpha += 0.04;
  } else if (uScene < 11.5) {
    // Ayu Mirage — layered fog, starfall and a soft orbiting moon glow
    float fog = fbm(vec2(uv.x * 2.2 + uTime * 0.025, uv.y * 1.4 - uTime * 0.015));
    float fog2 = fbm(vec2(uv.x * 3.4 - uTime * 0.018, uv.y * 2.1 + 3.0));
    float mist = smoothstep(0.3, 0.95, fog) * 0.6 + smoothstep(0.35, 0.95, fog2) * 0.4;
    color += mix(uPrimary, uAccent, uv.y * 0.6) * mist * 0.24;
    alpha += mist * 0.11;
    float stars = motes(uv, aspect, 24.0, 0.78, 0.025, seed);
    color += mix(uText, uAccent, seed) * stars * 0.85;
    alpha += stars * 0.5;
    float fall = starFall(uv, aspect, 8.0, 0.86, 0.16, seed);
    color += mix(uAccent, uText, seed) * fall * 0.75;
    alpha += fall * 0.3;
    float moon = auraBlob(p, vec2(0.18, 0.14), 0.48);
    color += auraMix(1.4, 0.52) * moon * 0.12;
    alpha += moon * 0.08;
    float orbit = orbitBand(p, 0.35 + 0.015 * sin(uTime * 0.25), 0.018);
    color += mix(uPrimary, uAccent, 0.5) * orbit * 0.55;
    alpha += orbit * 0.28;
  } else {
    vec4 extra = extraSceneColor(uv, aspect, p, seed);
    color += extra.rgb;
    alpha += extra.a;
  }

  return color;
}
`
