import { Matrix3, ShaderMaterial, Vector2, Vector3 } from 'three';
import { contour, lacquer, palettes } from './shaders.js';

/** Uniforms every material in the film shares, by reference. */
export const shared = {
  uPixel: { value: 1 },
  uTime: { value: 0 },
  uScreen: { value: new Vector2(1, 1) }, // the picture in pixels
};

const vector = (values) => new Vector3(...values);

/** A lacquer material: black, with contour lines cut into it. See shaders.js for what `fragment` can use. */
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

const machineVertex = /* glsl */`
  attribute float aField;
  attribute float aTone;
  varying float vField;
  varying float vTone;
  varying vec3 vPoint;
  varying vec3 vTurned;
  varying vec3 vView;
  void main() {
    vField = aField;
    vTone = aTone;
    vPoint = position;
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    vTurned = normalMatrix * normal;
    vView = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }
`;

const machineFragment = (extra, engraved) => /* glsl */`
  uniform float uTime;
  uniform float uGlow;       // light of the parts with a tone
  uniform vec3 uHot;
  varying float vField;
  varying float vTone;
  varying vec3 vPoint;
  varying vec3 vTurned;
  varying vec3 vView;
  void main() {
    vec3 n = normalize(vTurned);
    float field = vField;
    float slope = gradient(field);
    // The direction in which the lines follow each other, from how the field changes on the screen.
    vec3 along = dFdx(vView) * dFdx(field) + dFdy(vView) * dFdy(field);
    along /= max(length(along), 1e-6);
    ${engraved ? 'ink = -0.5; // dark grooves in a light surface' : ''}
    Surface s = surface(n, normalize(vView), along, field, slope, 1.0);
    vec3 light = max(s.light, 0.0);
    light += uHot * vTone * uGlow * (0.10 + 0.9 * s.lines + 0.25 * s.facing);
    ${extra}
    gl_FragColor = vec4(develop(light), 1.0);
    #include <colorspace_fragment>
  }
`;

/** For geometry from solids.js. `extra` is GLSL that may still change `light`; `engraved` draws the lines dark. */
export function machineMaterial({ palette, hot = [1, 0.3, 0.2], uniforms = {}, extra = '', engraved = false, ...options }) {
  return lacquerMaterial({
    palette,
    uniforms: { uGlow: { value: 0 }, uHot: { value: vector(hot) }, ...uniforms },
    vertex: machineVertex,
    fragment: machineFragment(extra, engraved),
    ...options,
  });
}
