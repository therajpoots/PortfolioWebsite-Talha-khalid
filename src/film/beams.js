// The hydrogel pulse sensor of 2024: five cantilever beams, 300 to 350 micrometres long. How far each
// one bends at its tip is the result of his COMSOL model; the shape between is that of a beam under
// an even load. One contour line stands for half a micrometre.

import { BufferAttribute, BufferGeometry, Group, Mesh } from 'three';
import { label, showLabels } from './labels.js';
import { lacquerMaterial, machineMaterial } from './materials.js';
import { assemble, plate } from './solids.js';

const UNIT = 0.02;      // scene units per micrometre
const MORE = 13;        // the bending is drawn so many times larger
// Length and largest displacement in micrometres, read off the plots.
const BEAMS = [[300, 3.8937], [312.5, 4.6395], [325, 5.4853], [337.5, 6.4466], [350, 7.5263]];
const [WIDE, THICK, ANCHOR] = [100 * UNIT, 14 * UNIT, 42 * UNIT];
const GAP = 3.6;

const vertex = /* glsl */`
  attribute vec3 aBeam;      // place along the free length 0..1, length in scene units, tip in micrometres
  uniform float uPulse;
  varying float vBend;
  varying float vShare;
  varying vec3 vTurned;
  varying vec3 vView;
  // A cantilever under an even load, 1 at the tip.
  float shape(float t) { return t * t * (6.0 - 4.0 * t + t * t) / 3.0; }
  float steep(float t) { return t * (12.0 - 12.0 * t + 4.0 * t * t) / 3.0; }
  void main() {
    float t = max(aBeam.x, 0.0);
    vBend = shape(t) * aBeam.z * uPulse;
    vShare = shape(t) * uPulse * aBeam.z / 7.53;
    float scale = ${(UNIT * MORE).toFixed(3)};
    vec3 place = position;
    place.y -= vBend * scale;
    float slope = steep(t) * aBeam.z * uPulse * scale / aBeam.y;
    vec3 n = normalize(vec3(normal.x * 1.0 + normal.y * slope, normal.y, normal.z));
    vec4 seen = modelViewMatrix * vec4(place, 1.0);
    vTurned = normalMatrix * n;
    vView = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }
`;

const fragment = /* glsl */`
  varying float vBend;
  varying float vShare;
  varying vec3 vTurned;
  varying vec3 vView;
  void main() {
    // Lines of equal bending, as on the coloured plots of a simulation.
    float field = vBend / 0.5;
    Surface s = surface(normalize(vTurned), normalize(vView), vec3(0.0), field, gradient(field), 1.0);
    vec3 low = vec3(0.10, 0.03, 0.22);
    vec3 middle = vec3(0.95, 0.10, 0.10);
    vec3 high = vec3(1.0, 0.66, 0.30);
    vec3 heat = mix(mix(low, middle, smoothstep(0.02, 0.42, vShare)), high, smoothstep(0.4, 1.0, vShare));
    vec3 light = s.light * 0.55 + heat * (0.10 + 0.28 * s.facing + 1.1 * s.lines);
    gl_FragColor = vec4(develop(light), 1.0);
    #include <colorspace_fragment>
  }
`;

/** The free part of a beam as a fine block, so that it can bend. */
function block([length, tip], z, steps) {
  const long = length * UNIT;
  const position = [];
  const normal = [];
  const beam = [];
  const index = [];
  const [w, h] = [WIDE / 2, THICK / 2];
  const sides = [
    { n: [0, 1, 0], a: [h, -w], b: [h, w] }, { n: [0, 0, 1], a: [h, w], b: [-h, w] },
    { n: [0, -1, 0], a: [-h, w], b: [-h, -w] }, { n: [0, 0, -1], a: [-h, -w], b: [h, -w] },
  ];
  sides.forEach(({ n, a, b }) => {
    const first = position.length / 3;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      [a, b].forEach(([y, across]) => {
        position.push(t * long, ANCHOR + y, z + across);
        normal.push(...n);
        beam.push(t, long, tip);
      });
      if (i < steps) {
        const k = first + i * 2;
        index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
  });
  const first = position.length / 3;
  [[h, -w], [h, w], [-h, w], [-h, -w]].forEach(([y, across]) => {
    position.push(long, ANCHOR + y, z + across);
    normal.push(1, 0, 0);
    beam.push(1, long, tip);
  });
  index.push(first, first + 2, first + 1, first, first + 3, first + 2);
  return { position, normal, beam, index };
}

export function createBeams({ light = false } = {}) {
  const live = { uPulse: { value: 0 } };
  const gel = lacquerMaterial({ palette: 'heart', uniforms: live, vertex, fragment });
  const all = { position: [], normal: [], beam: [], index: [] };
  BEAMS.forEach((entry, i) => {
    const part = block(entry, (i - 2) * GAP, light ? 28 : 48);
    const first = all.position.length / 3;
    all.position.push(...part.position);
    all.normal.push(...part.normal);
    all.beam.push(...part.beam);
    part.index.forEach((k) => all.index.push(first + k));
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(all.position), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(all.normal), 3));
  geometry.setAttribute('aBeam', new BufferAttribute(new Float32Array(all.beam), 3));
  geometry.setIndex(all.index);
  const beams = new Mesh(geometry, gel);
  beams.frustumCulled = false;

  const base = machineMaterial({ palette: 'steel' });
  const flat = [-Math.PI / 2, 0, 0];
  const stands = new Mesh(assemble(BEAMS.flatMap((_, i) => {
    const z = (i - 2) * GAP;
    return [
      { solid: plate({ width: 400 * UNIT + 1.2, height: WIDE + 0.5, depth: 0.3, corner: 0.4, edge: 0.1, spacing: 0.22, detail: 6 }), at: [200 * UNIT - 0.4, -0.15, z], turn: flat },
      { solid: plate({ width: 1.3, height: WIDE + 0.06, depth: ANCHOR + THICK / 2, corner: 0.24, edge: 0.08, spacing: 0.16, detail: 6 }), at: [-0.6, (ANCHOR + THICK / 2) / 2, z], turn: flat },
    ];
  })), base);

  const names = BEAMS.map(([length, tip], i) => {
    const sprite = label(`${length} µm: ${tip.toFixed(1)} µm`, { size: 13, align: 0 });
    sprite.position.set(400 * UNIT + 0.6, 0.35, (i - 2) * GAP);
    return sprite;
  });
  const object = new Group();
  object.add(stands, beams, ...names);

  return {
    object,
    update({ stage, fade }) {
      const { heartbeat, camera, view, calm } = stage;
      // The pulse reaches the sensor a moment after the heartbeat: a steep rise, a slow fall, a small echo.
      const t = Math.max(0, Math.min(heartbeat.sinceVentricles, heartbeat.sinceEctopic) - 0.12);
      const pulse = (1 - Math.exp(-t * 26)) * Math.exp(-t * 3.4) + 0.22 * Math.exp(-(((t - 0.42) * 9) ** 2));
      live.uPulse.value = calm ? 1 : 0.08 + 1.15 * pulse;
      gel.uniforms.uFade.value = fade;
      base.uniforms.uFade.value = fade;
      showLabels(names, camera, view, fade * 0.9);
    },
  };
}
