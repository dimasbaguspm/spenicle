import { commonGlsl } from './shader-common'
import { extraScenesGlsl } from './shader-scenes-extra'
import { scenesGlsl } from './shader-scenes'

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

${commonGlsl}
${extraScenesGlsl}
${scenesGlsl}

void main() {
  vec2 uv = vUv;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 p = centeredMetric(uv, aspect);
  float alpha = 0.0;
  vec3 color = sceneColor(uv, aspect, p, alpha);

  color = clamp(color, 0.0, 1.0);
  alpha = clamp(alpha * 0.58, 0.0, 0.30);
  gl_FragColor = vec4(color, alpha);
}
`
