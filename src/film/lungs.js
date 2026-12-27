// CardioRespiAnalyzer: the airways of the atlas, from the windpipe to the small bronchi, breathing.
// The rings are drawn every four millimetres of the way the air takes, and the sound of the breath
// runs along them, in and out. The chest piece of a stethoscope listens.

import { Group, Mesh } from 'three';
import { lacquerMaterial, machineMaterial } from './materials.js';
import { ribbons } from './ribbons.js';
import { assemble, curve, drum, pipe } from './solids.js';
import { smooth } from './track.js';

const vertex = /* glsl */`
  attribute float aField;
  uniform float uBreath;     // 0 empty, 1 full
  varying float vField;
  varying vec3 vTurned;
  varying vec3 vView;
  void main() {
    vField = aField;
    // Breathing in, the chest gets wider and deeper, and the diaphragm pulls everything down.
    float low = smoothstep(4.0, -12.0, position.y);
    vec3 place = position;
    place.x *= 1.0 + 0.10 * uBreath * low;
    place.z *= 1.0 + 0.13 * uBreath * low;
    place.y -= 1.15 * uBreath * low;
    vec4 seen = modelViewMatrix * vec4(place, 1.0);
    vTurned = normalMatrix * normal;
    vView = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }
`;

const fragment = /* glsl */`
  uniform vec3 uHot;
  uniform vec2 uAir;         // how far the air has come, and how fast it flows
  varying float vField;
  varying vec3 vTurned;
  varying vec3 vView;
  void main() {
    Surface s = surface(normalize(vTurned), normalize(vView), vec3(0.0), vField, gradient(vField), 1.0);
    float way = vField * 0.4;  // centimetres from the top of the windpipe
    float front = exp(-pow((way - uAir.x * 44.0) * 0.16, 2.0));
    float hiss = 0.5 + 0.5 * sin(way * 2.6 - uAir.x * 150.0);
    vec3 light = s.light;
    light += uHot * abs(uAir.y) * (front * (0.12 + 1.5 * s.lines) + 0.22 * hiss * s.lines);
    gl_FragColor = vec4(develop(light), 1.0);
    #include <colorspace_fragment>
  }
`;

const BREATH = 4.4; // seconds for one breath

export async function createLungs({ light = false } = {}) {
  const response = await fetch('/film/airways.json');
  if (!response.ok) throw new Error(`airways.json: ${response.status}`);
  const branches = await response.json();
  const live = { uBreath: { value: 0 }, uAir: { value: { x: 0, y: 0 } } };
  const material = lacquerMaterial({
    palette: 'lung', uniforms: { ...live, uHot: { value: { x: 1.0, y: 0.42, z: 0.3 } } }, vertex, fragment,
  });
  const tubes = branches.map(([start, ...numbers]) => {
    const rows = Array.from({ length: numbers.length / 4 }, (_, i) => numbers.slice(i * 4, i * 4 + 4));
    // Each row is a point and the radius there; the last one closes a little.
    rows.at(-1)[3] *= 0.55;
    const fine = curve(rows, light ? 2 : 3);
    const points = fine.map((row) => row.slice(0, 3));
    const sizes = fine.map((row) => row[3]);
    const solid = pipe(points, (t) => sizes[Math.round(t * (sizes.length - 1))], { sides: sizes[0] > 0.35 ? 18 : 10, spacing: 0.4 });
    solid.field = solid.field.map((value) => value + start / 0.4);
    return { solid };
  });
  const airways = new Mesh(assemble(tubes), material);
  airways.frustumCulled = false;

  // The chest piece with its membrane, and the hose that leads away from it.
  const metal = machineMaterial({ palette: 'steel', hot: [1.0, 0.42, 0.3] });
  const listener = new Mesh(assemble([
    { solid: drum({ radius: 2.3, height: 0.6, edge: 0.24, spacing: 0.19, segments: 56 }), turn: [Math.PI / 2, 0, 0] },
    { solid: drum({ radius: 1.5, height: 0.3, edge: 0.1, spacing: 0.15, segments: 48 }), at: [0, 0, 0.42], turn: [Math.PI / 2, 0, 0], tone: 0.8 },
    { solid: pipe(curve([[1.9, -0.8, 0], [3.4, -2.0, 0.3], [4.4, -5.0, 1.0], [3.4, -9.4, 2.0], [0.4, -13.6, 3], [-2.4, -19, 4], [-3.4, -28, 5]], 7), 0.3, { sides: 12, spacing: 0.34 }) },
  ]), metal);
  listener.position.set(4.6, -1.6, 9.2);
  listener.rotation.set(-0.1, 0.3, 0);

  // Sound on its way to the membrane: rings that close in on it.
  const sound = ribbons({
    lines: 7,
    steps: light ? 44 : 72,
    width: 1.8,
    uniforms: { uBeat: { value: 0 } },
    course: /* glsl */`
      uniform float uBeat;
      varying float vRing;
      vec3 course(float along) {
        float place = fract(vLine * 0.8571 + uTime * 0.36);
        vRing = place;
        float angle = along * 6.28319;
        vec2 c = vec2(cos(angle), sin(angle));
        // The rings are superellipses too.
        float r = mix(6.2, 1.5, place) / pow(pow(abs(c.x), 3.0) + pow(abs(c.y), 3.0), 1.0 / 3.0);
        return vec3(4.6, -1.6, 9.2) + vec3(c * r, mix(-6.5, 0.6, place));
      }
    `,
    common: '',
    shade: /* glsl */`
      varying float vRing;
      uniform float uBeat;
      vec3 shade(float along) {
        return vec3(1.0, 0.42, 0.3) * smoothstep(0.0, 0.3, vRing) * (1.0 - smoothstep(0.82, 1.0, vRing)) * (0.25 + 1.1 * uBeat);
      }
    `,
  });
  const object = new Group();
  object.add(airways, listener, sound);

  const heard = { flow: 0 };
  return {
    object,
    heard,
    update({ stage, fade }) {
      const { state, heartbeat, calm } = stage;
      const phase = calm ? 0.3 : (state.time % BREATH) / BREATH;
      // In for two fifths of the time, out for the rest.
      const full = smooth(0, 0.42, phase) * (1 - smooth(0.46, 0.96, phase));
      const flow = phase < 0.42 ? Math.sin((phase / 0.42) * Math.PI) : -0.75 * Math.sin(((phase - 0.42) / 0.58) * Math.PI);
      live.uBreath.value = full;
      live.uAir.value.x = phase < 0.42 ? phase / 0.42 : 1 - (phase - 0.42) / 0.58;
      live.uAir.value.y = flow;
      heard.flow = flow;
      const beat = Math.exp(-Math.min(heartbeat.sinceVentricles, 3) * 7) + 0.6 * Math.exp(-Math.abs(heartbeat.sinceVentricles - 0.32) * 14);
      sound.material.uniforms.uBeat.value = Math.min(1, beat + 0.4 * Math.abs(flow));
      metal.uniforms.uGlow.value = Math.min(1, beat);
      material.uniforms.uFade.value = fade;
      metal.uniforms.uFade.value = fade;
      sound.material.uniforms.uFade.value = fade;
    },
  };
}
