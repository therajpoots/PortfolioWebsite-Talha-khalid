import { Matrix3, ShaderMaterial, Vector3 } from 'three';
import { contour, lacquer, palettes } from './shaders.js';

/** Uniforms every material in the film shares, by reference. */
export const shared = {
  uPixel: { value: 1 },
  uTime: { value: 0 },
};

const vector = (values) => new Vector3(...values);

/** A lacquer material. `field` is GLSL that sets  field, along  and may add to  glow. */
export function lacquerMaterial({ palette, uniforms = {}, vertex, fragment, ...options }) {
  const colors = palettes[palette];
  return new ShaderMaterial({
    uniforms: {
      uPixel: shared.uPixel,
      uTime: shared.uTime,
      uFade: { value: 1 },
      uShadow: { value: vector(colors.shadow) },
      uBody: { value: vector(colors.body) },
      uLine: { value: vector(colors.line) },
      uEdge: { value: vector(colors.edge) },
      uCool: { value: vector(colors.cool) },
      uTurn: { value: new Matrix3() },
      ...uniforms,
    },
    vertexShader: vertex,
    fragmentShader: `precision highp float;\n${contour}\n${lacquer}\n${fragment}`,
    ...options,
  });
}
