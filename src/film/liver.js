// Heat against liver cancer, 2024: a probe with four hooks heats the tissue. The two planes cut through
// it as in his COMSOL plot, and every contour line is two degrees. The field is the solution of the
// heat equation for sources that switch on together: each adds q / r * erfc(r / sqrt(4 a t)).

import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, PlaneGeometry, Points, ShaderMaterial } from 'three';
import { shared, machineMaterial } from './materials.js';
import { contour } from './shaders.js';
import { ribbons } from './ribbons.js';
import { assemble, drum, pipe } from './solids.js';
import { smooth } from './track.js';

const HOOKS = 4;
const [WIDE, TALL] = [13, 17];
// Points along the four hooks, in centimetres of the scene.
const hook = (turn, t) => {
  const out = Math.sin(t * Math.PI * 0.62) * 1.9;
  const y = -0.2 + 1.35 * Math.sin(t * Math.PI) - 1.1 * t;
  return [Math.cos(turn) * out, y, Math.sin(turn) * out];
};
const TURNS = Array.from({ length: HOOKS }, (_, i) => (i / HOOKS) * Math.PI * 2 + Math.PI / 4);
const SOURCES = [[0, 0.5, 0], ...TURNS.flatMap((turn) => [hook(turn, 0.55), hook(turn, 1)])];

const vertex = /* glsl */`
  varying vec3 vPoint;
  void main() {
    vPoint = (modelMatrix * vec4(position, 1.0)).xyz - (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragment = /* glsl */`
  precision highp float;
  ${contour}
  uniform float uPixel;
  uniform float uFade;
  uniform float uReach;      // sqrt(4 a t), how far the heat has come
  varying vec3 vPoint;
  float erfc_(float x) {
    float t = 1.0 / (1.0 + 0.47047 * x);
    return t * (0.3480242 + t * (-0.0958798 + t * 0.7478556)) * exp(-x * x);
  }
  void main() {
    const vec3 sources[${SOURCES.length}] = vec3[${SOURCES.length}](${SOURCES.map((p) => `vec3(${p.map((n) => n.toFixed(3)).join(', ')})`).join(', ')});
    float warm = 0.0;
    for (int i = 0; i < ${SOURCES.length}; i++) {
      float r = max(0.34, length(vPoint - sources[i]));
      warm += erfc_(r / uReach) / r;
    }
    float degrees_ = 6.4 * warm;               // above 37
    float field = degrees_ / 2.0;
    float slope = gradient(field);
    float line = max(isoline(field, slope, 1.2 * uPixel), 0.9 * isoline(field / 5.0, slope / 5.0, 2.2 * uPixel));
    float level = clamp(degrees_ / 46.0, 0.0, 1.0);
    vec3 cold = vec3(0.10, 0.04, 0.30);
    vec3 mild = vec3(0.85, 0.05, 0.14);
    vec3 hot = vec3(1.0, 0.62, 0.22);
    vec3 heat = mix(mix(cold, mild, smoothstep(0.02, 0.32, level)), hot, smoothstep(0.3, 0.95, level));
    vec2 rim = vec2(max(abs(vPoint.x), abs(vPoint.z)), abs(vPoint.y));
    float edge = (1.0 - smoothstep(${(WIDE / 2 - 1.6).toFixed(1)}, ${(WIDE / 2).toFixed(1)}, rim.x)) * (1.0 - smoothstep(${(TALL / 2 - 2).toFixed(1)}, ${(TALL / 2).toFixed(1)}, rim.y));
    vec3 light = heat * (0.035 + 0.62 * level * level + line * (0.30 + 1.0 * level)) * edge;
    gl_FragColor = vec4(light * uFade, 0.0);
    #include <colorspace_fragment>
  }
`;

const dropVertex = /* glsl */`
  attribute vec4 aSeed;
  uniform float uPixel;
  uniform float uSpread;
  varying float vLight;
  void main() {
    float angle = aSeed.x * 6.28319;
    float lift = aSeed.y * 2.0 - 1.0;
    // Diffusion: the cloud grows with the square root of time.
    float r = 0.5 + uSpread * 6.4 * pow(aSeed.z, 0.6);
    vec3 place = vec3(cos(angle) * sqrt(1.0 - lift * lift), lift, sin(angle) * sqrt(1.0 - lift * lift)) * r;
    vLight = (1.0 - smoothstep(2.0, 7.0, r)) * (0.35 + 0.65 * aSeed.w);
    vec4 seen = modelViewMatrix * vec4(place, 1.0);
    gl_PointSize = uPixel * mix(1.6, 3.6, aSeed.w) * 34.0 / -seen.z;
    gl_Position = projectionMatrix * seen;
  }
`;

const dropFragment = /* glsl */`
  precision highp float;
  uniform float uFade;
  varying float vLight;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(vec3(0.35, 0.62, 1.4) * (1.0 - smoothstep(0.3, 1.0, r)) * vLight * uFade, 0.0);
  }
`;

const ROUND = 9; // seconds: the heat spreads, rests and starts again

export function createLiver({ light = false } = {}) {
  const live = { uPixel: shared.uPixel, uFade: { value: 0 }, uReach: { value: 1 }, uSpread: { value: 0 } };
  const glow = { transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, premultipliedAlpha: true };
  const tissue = new ShaderMaterial({ uniforms: live, vertexShader: vertex, fragmentShader: fragment, ...glow });
  const planes = [0, Math.PI / 2].map((turn) => {
    const mesh = new Mesh(new PlaneGeometry(WIDE, TALL), tissue);
    mesh.rotation.y = turn;
    return mesh;
  });

  const metal = machineMaterial({ palette: 'steel', hot: [1.0, 0.5, 0.2] });
  const probe = new Mesh(assemble([
    { solid: pipe([[0, 13, 0], [0, 9, 0], [0, 5, 0], [0, 1.6, 0], [0, 0.2, 0]], 0.24, { sides: 16, spacing: 0.3 }) },
    { solid: drum({ radius: 0.5, height: 1.8, edge: 0.14, spacing: 0.16, segments: 28 }), at: [0, 11.6, 0] },
    ...TURNS.map((turn) => ({
      solid: pipe(Array.from({ length: 12 }, (_, i) => hook(turn, i / 11)), (t) => 0.12 - 0.05 * t, { sides: 9, spacing: 0.14 }), tone: 1,
    })),
  ]), metal);

  // The outline of the piece of tissue: two rings, as in the plot.
  const outline = ribbons({
    lines: 3,
    steps: light ? 60 : 100,
    width: 1.3,
    course: /* glsl */`
      vec3 course(float along) {
        float angle = along * 6.28319;
        return vec3(cos(angle) * ${(WIDE / 2).toFixed(1)}, (vLine - 0.5) * ${(TALL * 0.86).toFixed(1)}, sin(angle) * ${(WIDE / 2).toFixed(1)});
      }
    `,
    shade: 'vec3 shade(float along) { return vec3(0.42, 0.36, 0.5) * 0.5; }',
  });

  const count = light ? 120 : 260;
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i += 1) {
    const value = Math.sin((i + 1) * 57.31) * 43758.5453;
    seeds[i] = value - Math.floor(value);
  }
  const cloud = new BufferGeometry();
  cloud.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
  cloud.setAttribute('aSeed', new BufferAttribute(seeds, 4));
  const drug = new Points(cloud, new ShaderMaterial({ uniforms: live, vertexShader: dropVertex, fragmentShader: dropFragment, ...glow }));
  drug.frustumCulled = false;

  const object = new Group();
  object.add(probe, ...planes, outline, drug);
  const heard = { heat: 0 };
  return {
    object,
    heard,
    update({ stage, fade }) {
      const { state, calm } = stage;
      const phase = calm ? 0.7 : (state.time % ROUND) / ROUND;
      const spread = smooth(0, 0.72, phase);
      const rest = 1 - smooth(0.86, 1, phase);
      live.uReach.value = 0.5 + 5.2 * Math.sqrt(spread) * rest;
      live.uSpread.value = Math.sqrt(Math.max(0, spread - 0.12)) * rest;
      live.uFade.value = fade;
      metal.uniforms.uFade.value = fade;
      heard.heat = rest * smooth(0, 0.3, phase);
      metal.uniforms.uGlow.value = 1.4 * rest * smooth(0, 0.08, phase);
      outline.material.uniforms.uFade.value = fade;
    },
  };
}
