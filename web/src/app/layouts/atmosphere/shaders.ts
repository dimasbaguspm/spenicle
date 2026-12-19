import type { SceneId } from '@/shared/theme/atmosphere'

import { commonGlsl } from './shader-common'
import { sceneSources } from './scenes'
import { stylesGlsl } from './styles'

export const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

/** One scene compiles only its own motif, sharing the math kit and style treatment. */
export function fragmentShaderFor(scene: SceneId): string {
  return /* glsl */ `
precision highp float;

varying vec2 vUv;
uniform float uOpacity;
uniform vec2 uResolution;
uniform vec3 uPrimary;
uniform vec3 uAccent;
uniform vec3 uText;

${commonGlsl}
${stylesGlsl}
${sceneSources[scene] ?? sceneSources.embers}

void main() {
  vec2 uv = vUv;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 p = centeredMetric(uv, aspect);
  vec4 scene = renderScene(uv, aspect, p);
  vec4 styled = applySceneStyle(scene, uv, aspect, p);
  vec3 color = clamp(styled.rgb, 0.0, 1.0);
  float alpha = clamp(styled.a * uOpacity * 0.34, 0.0, 0.30);
  gl_FragColor = vec4(color, alpha);
}
`
}
