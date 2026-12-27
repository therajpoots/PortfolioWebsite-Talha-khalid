// Pulse: a computer that comes apart, so that one can stop at every part Pulse watches. The list of
// stops is pulse.parts in src/content.js; the ids there are the names of the parts here.

import { Group, Mesh, Scene, Vector3 } from 'three';
import { machineMaterial } from './materials.js';
import { ribbons } from './ribbons.js';
import { assemble, blades, drum, frame, nextPicture, pipe, plate } from './solids.js';
import { Track, clamp, mix, smooth } from './track.js';

const GREEN = [0.62, 1.0, 0.16];

// ------------------------------------------------------------------ the parts

/** The rotor of a fan, turning around z. */
const rotor = (radius, light) => [
  { solid: blades({ count: 9, inner: radius * 0.3, outer: radius, chord: radius * 0.72, lean: 0.62, sweep: 0.55, spacing: radius * 0.085 }) },
  { solid: drum({ radius: radius * 0.34, height: radius * 0.3, edge: radius * 0.07, spacing: radius * 0.055, segments: light ? 20 : 32 }), turn: [Math.PI / 2, 0, 0], tone: 0.6 },
];

const housing = (size, depth) => frame({ width: size, height: size, depth, wall: size * 0.055, corner: size * 0.14, round: true, spacing: 0.24 });

/** Where each part sits in the machine, where it goes when the machine opens, and how it is built. */
function parts(light) {
  const fine = light ? 5 : 8;
  const lie = -Math.PI / 2;
  return {
    case: {
      home: [0.6, -2.2, 2.6], away: [0.6, -2.2, -13], turn: [0, 0, 0], size: 1.12,
      pieces: [
        { solid: frame({ width: 24, height: 28, depth: 10.5, wall: 0.5, corner: 3.4, spacing: 0.7, detail: light ? 9 : 14 }) },
        { solid: plate({ width: 22.8, height: 26.8, depth: 0.2, corner: 3, edge: 0.06, spacing: 1.05, detail: fine }), at: [0, 0, -4.9] },
      ],
    },
    board: {
      home: [0, 0, -1.6], away: [0, 0, -4], turn: [0, 0, 0],
      pieces: [
        { solid: plate({ width: 15, height: 18, depth: 0.24, corner: 1.1, edge: 0.07, spacing: 0.42, detail: fine }) },
        { solid: frame({ width: 4.4, height: 4.4, depth: 0.34, wall: 0.6, corner: 0.5, spacing: 0.16 }), at: [-0.6, 4.2, 0.26] },
        ...[3.2, 3.95, 4.7, 5.45].map((x) => ({ solid: plate({ width: 0.34, height: 7, depth: 0.3, corner: 0.14, edge: 0.06, spacing: 0.12, detail: 4 }), at: [x, 4.2, 0.24] })),
        { solid: plate({ width: 9.4, height: 0.5, depth: 0.42, corner: 0.18, edge: 0.08, spacing: 0.13, detail: 4 }), at: [-1.2, -2.4, 0.28] },
        { solid: plate({ width: 9.4, height: 0.5, depth: 0.42, corner: 0.18, edge: 0.08, spacing: 0.13, detail: 4 }), at: [-1.2, -6.6, 0.28] },
        { solid: plate({ width: 3, height: 3, depth: 0.5, corner: 0.6, edge: 0.14, spacing: 0.17, detail: fine }), at: [4.3, -4.6, 0.32], tone: 0.8 },
        { solid: plate({ width: 1.5, height: 5.4, depth: 1.7, corner: 0.3, edge: 0.16, spacing: 0.2, detail: 5 }), at: [-6.6, 5.2, 0.9] },
        ...[0, 1, 2, 3, 4].map((i) => ({ solid: drum({ radius: 0.36, height: 0.9, edge: 0.1, spacing: 0.12, segments: 16 }), at: [-4.2, 7.0 - i * 1.05, 0.5], turn: [Math.PI / 2, 0, 0], tone: 0.3 })),
      ],
    },
    cpu: {
      home: [-0.6, 4.2, -1.2], away: [-0.6, 4.4, 5.6], turn: [0, 0, 0],
      pieces: [
        { solid: plate({ width: 3.5, height: 3.5, depth: 0.2, corner: 0.34, edge: 0.05, spacing: 0.13, detail: fine }) },
        { solid: plate({ width: 2.7, height: 2.7, depth: 0.34, corner: 0.46, edge: 0.13, spacing: 0.15, detail: fine }), at: [0, 0, 0.22], tone: 1 },
      ],
    },
    cooler: {
      home: [-0.6, 4.2, 1.9], away: [-13.5, 9.0, 5.5], turn: [0, 0, 0], open: [0.05, 0.45, 0],
      pieces: [
        ...Array.from({ length: light ? 9 : 13 }, (_, i, all = light ? 9 : 13) => ({
          solid: plate({ width: 5, height: 3.4, depth: 0.13, corner: 0.5, edge: 0.05, spacing: 0.3, detail: 5 }), at: [0, mix(-2.5, 2.5, i / (all - 1)), 0], turn: [lie, 0, 0],
        })),
        ...[-1.4, -0.5, 0.5, 1.4].map((x) => ({ solid: pipe([[x, -3.2, -1.2], [x, -3.0, -0.4], [x, -2.4, 0], [x, 0, 0], [x, 2.9, 0]], 0.17, { sides: 8, spacing: 0.3 }), tone: 0.4 })),
        { solid: housing(5.2, 0.9), at: [0, 0, 2.3] },
      ],
      fans: [{ at: [0, 0, 2.3], radius: 2.25 }],
    },
    memory: {
      home: [4.32, 4.2, -0.5], away: [9.4, 6.2, 8.6], turn: [0, 0.35, 0],
      pieces: [-1.12, -0.37, 0.37, 1.12].flatMap((x) => [
        { solid: plate({ width: 1.8, height: 6.7, depth: 0.2, corner: 0.18, edge: 0.05, spacing: 0.17, detail: 5 }), at: [x, 0, 0], turn: [0, Math.PI / 2, 0], row: x },
        ...[-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((y) => ({
          solid: plate({ width: 0.95, height: 0.72, depth: 0.12, corner: 0.12, edge: 0.03, spacing: 0.1, detail: 4 }), at: [x + 0.15, y, 0.05], turn: [0, Math.PI / 2, 0], tone: 1, row: x,
        })),
      ]),
    },
    gpu: {
      home: [0.4, -2.4, 2.3], away: [2.2, -5.2, 14.5], turn: [lie, 0, 0], open: [-0.28, 0.12, 0.05],
      pieces: [
        { solid: plate({ width: 14.6, height: 6, depth: 1.5, corner: 1.0, edge: 0.34, spacing: 0.27, detail: fine }) },
        { solid: plate({ width: 13.8, height: 5.6, depth: 0.2, corner: 0.6, edge: 0.06, spacing: 0.3, detail: fine }), at: [0, 0, -1.0] },
        { solid: frame({ width: 5.5, height: 5.5, depth: 0.42, wall: 0.3, corner: 1.0, round: true, spacing: 0.12 }), at: [-3.6, 0, 0.92] },
        { solid: frame({ width: 5.5, height: 5.5, depth: 0.42, wall: 0.3, corner: 1.0, round: true, spacing: 0.12 }), at: [3.0, 0, 0.92] },
        { solid: plate({ width: 6, height: 0.5, depth: 0.12, corner: 0.06, edge: 0.03, spacing: 0.09, detail: 4 }), at: [-1.6, -3.2, -1.0], tone: 0.7 },
        { solid: plate({ width: 0.42, height: 3.6, depth: 0.12, corner: 0.18, edge: 0.03, spacing: 0.07, detail: 5 }), at: [6.55, 0, 0.78], tone: 1 },
      ],
      fans: [{ at: [-3.6, 0, 0.94], radius: 2.3 }, { at: [3.0, 0, 0.94], radius: 2.3 }],
    },
    drive: {
      home: [-2.2, -4.5, -1.3], away: [-10.5, -4.0, 9.5], turn: [0, 0, 0], open: [-0.5, -0.42, 0.16],
      pieces: [
        { solid: plate({ width: 7.4, height: 2.0, depth: 0.16, corner: 0.2, edge: 0.05, spacing: 0.16, detail: 5 }) },
        ...[-1.9, 0.1].map((x) => ({ solid: plate({ width: 1.7, height: 1.4, depth: 0.2, corner: 0.2, edge: 0.05, spacing: 0.13, detail: 5 }), at: [x, 0, 0.16], tone: 0.8 })),
        { solid: plate({ width: 1.0, height: 1.0, depth: 0.2, corner: 0.18, edge: 0.05, spacing: 0.1, detail: 5 }), at: [2.0, 0, 0.16], tone: 1 },
      ],
    },
    power: {
      home: [-3.6, -12.6, 2.4], away: [-6.5, -14.5, 9.0], turn: [0, 0, 0], open: [-0.1, 0.5, 0],
      pieces: [
        { solid: plate({ width: 10.4, height: 5.8, depth: 7.4, corner: 0.7, edge: 0.4, spacing: 0.42, detail: fine }) },
        { solid: frame({ width: 5.3, height: 5.3, depth: 0.3, wall: 0.24, corner: 0.9, round: true, spacing: 0.1 }), at: [-1.8, 0, 3.75] },
        { solid: plate({ width: 1.3, height: 2.6, depth: 0.26, corner: 0.36, edge: 0.08, spacing: 0.12, detail: 6 }), at: [3.6, 0, 3.75], tone: 1 },
      ],
      fans: [{ at: [-1.8, 0, 3.6], radius: 2.2 }],
    },
    fans: {
      home: [11.0, 0.4, 2.4], away: [17.5, -0.6, 8.0], turn: [0, Math.PI / 2, 0], open: [0, 0.55, 0],
      pieces: [
        { solid: housing(6.4, 1.3), at: [0, 3.5, 0] },
        { solid: housing(6.4, 1.3), at: [0, -3.5, 0] },
      ],
      fans: [{ at: [0, 3.5, 0], radius: 2.75 }, { at: [0, -3.5, 0], radius: 2.75 }],
    },
    screen: {
      home: [0, 13.5, -30], away: [1, 18.4, -1], turn: [0, 0, 0], open: [-0.1, 0.1, 0], late: true,
      pieces: [
        { solid: frame({ width: 19, height: 11, depth: 0.7, wall: 0.42, corner: 1.1, spacing: 0.2, detail: light ? 8 : 12 }) },
        { solid: plate({ width: 18.4, height: 10.4, depth: 0.1, corner: 0.8, edge: 0.03, spacing: 60, detail: 5 }), at: [0, 0, -0.1], tone: 2 },
      ],
    },
  };
}

// On the screen: the time of every frame as a bar, as Pulse draws it.
const frameTimes = /* glsl */`
    if (vTone > 1.5) {
      vec2 q = vPoint.xy + vec2(8.7, 4.4);
      float bar = floor(q.x / 0.42);
      float seed = bar - floor(uTime * 14.0);
      float noise = fract(sin(seed * 91.7) * 43758.5);
      float stutter = step(0.965, fract(sin(seed * 13.1) * 9173.3));
      float tall = 2.3 + noise * 0.55 + stutter * 3.6;
      float inside = step(q.y, tall) * step(0.12, fract(q.x / 0.42)) * step(0.0, q.y) * step(0.0, q.x) * step(q.x, 17.4);
      float grid = 1.0 - smoothstep(0.0, 0.05, abs(q.y - 3.4));
      vec3 good = uHot * 0.55;
      vec3 bad = vec3(1.4, 0.35, 0.2);
      light = vec3(0.002, 0.004, 0.003) + mix(good, bad, stutter) * inside * (0.35 + 0.65 * q.y / tall) * (0.5 + uGlow) + uHot * grid * 0.12;
    }
`;

/** Lamps that chase over the parts while they work. */
const working = /* glsl */`
    if (vTone > 0.05 && vTone < 1.5) light += uHot * vTone * uGlow * s.lines * 0.9 * max(0.0, sin(vField * 0.9 - uTime * 5.0));
`;

// Where the network cable leaves the machine and goes out into the world.
const CABLE = [[-7.3, 6.2, -3], [-10.5, 6.4, -3], [-14, 4.5, -2], [-17, 0, 2], [-22, -2, 8], [-30, 1, 12], [-44, 6, 6], [-64, 9, -10]];

// The stops of the camera: part, azimuth, elevation, distance, roll, and where the words leave room.
const STOPS = {
  gpu: { part: 'gpu', azimuth: 26, elevation: -14, distance: 39, roll: 6 },
  cpu: { part: 'cpu', azimuth: -6, elevation: 34, distance: 25, roll: -8 },
  memory: { part: 'memory', azimuth: 58, elevation: 16, distance: 30, roll: 4 },
  drive: { part: 'drive', azimuth: -34, elevation: 30, distance: 27, roll: 10 },
  fans: { part: 'fans', azimuth: 62, elevation: -8, distance: 40, roll: -5 },
  power: { part: 'power', azimuth: -22, elevation: -24, distance: 38, roll: -8 },
  screen: { part: 'screen', azimuth: 16, elevation: 8, distance: 46, roll: 3 },
  board: { part: 'board', azimuth: -16, elevation: 12, distance: 88, roll: 0 },
  network: { at: [-16, 3, 0], azimuth: -58, elevation: 22, distance: 46, roll: -10 },
};

export async function createMachine({ stops, light = false } = {}) {
  const scene = new Scene();
  const machine = new Group();
  scene.add(machine);
  const plans = parts(light);
  const rotors = {};
  const list = [];
  for (const [name, { home, away, turn, open = turn, pieces, fans = [], size = 1, late = false }] of Object.entries(plans)) {
    await nextPicture();
    const material = machineMaterial({
      palette: name === 'board' || name === 'drive' ? 'circuit' : 'graphite',
      hot: GREEN,
      extra: `${working}${name === 'screen' ? frameTimes : ''}`,
    });
    const object = new Group();
    const body = new Mesh(assemble(pieces), material);
    object.add(body);
    const spinning = fans.map(({ at, radius }) => {
      const key = radius.toFixed(2);
      rotors[key] ??= assemble(rotor(radius, light));
      const blade = new Mesh(rotors[key], material);
      blade.position.set(...at);
      object.add(blade);
      return blade;
    });
    machine.add(object);
    list.push({
      name, object, material, spinning, late, size, glow: 0, share: 1,
      home: new Vector3(...home), away: new Vector3(...away), turn: new Vector3(...turn), open: new Vector3(...open),
    });
  }
  const byName = Object.fromEntries(list.map((part) => [part.name, part]));

  // The cable, and the data in it: green comes in, blue goes out.
  const cable = ribbons({
    lines: 5,
    steps: light ? 60 : 110,
    width: 2.2,
    perLine: { aStrand: (line) => [line, line % 2] },
    course: /* glsl */`
      vec3 knots(int i) {
        ${CABLE.map((point, i) => `if (i ${i === CABLE.length - 1 ? '>=' : '=='} ${i}) return vec3(${point.map((n) => n.toFixed(1)).join(', ')});`).join('\n        ')}
        return vec3(0.0);
      }
      vec3 course(float along) {
        float place = min(along, 0.9999) * ${(CABLE.length - 1).toFixed(1)};
        int i = int(place);
        float f = place - float(i);
        vec3 a = knots(max(i - 1, 0));
        vec3 b = knots(i);
        vec3 c = knots(i + 1);
        vec3 d = knots(min(i + 2, ${CABLE.length - 1}));
        vec3 way = b + 0.5 * f * (c - a + f * (2.0 * a - 5.0 * b + 4.0 * c - d + f * (3.0 * (b - c) + d - a)));
        float turn = aStrand.x * 1.2566 + along * 16.0;
        vHeat = aStrand.y;
        return way + vec3(0.0, cos(turn), sin(turn)) * 0.34;
      }
    `,
    shade: /* glsl */`
      vec3 shade(float along) {
        float way = vHeat > 0.5 ? 1.0 : -1.0;
        float run = fract(along * 5.0 + way * uTime * 0.55 + vLine * 3.7);
        float packet = pow(run, 9.0) + 0.5 * pow(fract(run + 0.4), 16.0);
        vec3 tint = vHeat > 0.5 ? vec3(0.62, 1.0, 0.16) : vec3(0.2, 0.52, 1.2);
        return tint * (0.20 + 1.9 * packet) * (1.0 - smoothstep(0.55, 1.0, along));
      }
    `,
  });
  machine.add(cable);

  let track = null;
  const place = new Vector3();
  return {
    scene,

    plan({ at, top, span }) {
      const step = span('machine') / stops.length;
      const start = top('machine');
      const keys = [
        { at: at('pulse', -0.75), azimuth: -86, elevation: 40, distance: 120, x: 0, y: 14, z: 0, fov: 26, roll: 30, shiftX: 0.3, shiftY: 0, narrowX: 0, narrowY: 0.3, fit: 1.04, apart: 0, active: -1 },
        { at: at('pulse', 0.05), azimuth: -44, elevation: 12, distance: 90, y: -1.0, z: 1, roll: 0, shiftX: 0.5, narrowY: 0.43 },
        { at: at('pulse', 0.62), azimuth: -22, elevation: 8, distance: 88, apart: 0 },
        { at: at('pulse', 1.3), azimuth: 14, elevation: 2, distance: 96, z: 5, shiftX: 0.34, fit: 1, apart: 1, active: -1 },
      ];
      stops.forEach((id, i) => {
        const { part, at: spot, azimuth, elevation, distance, roll } = STOPS[id];
        const [x, y, z] = spot ?? plans[part].away;
        const pose = { x, y, z, distance, shiftX: 0.42, narrowY: 0.38, apart: 1, active: i };
        keys.push({ at: start + step * (i + 0.22), azimuth, elevation, roll, ...pose });
        keys.push({ at: start + step * (i + 0.8), azimuth: azimuth + 13, elevation: elevation - 3, roll: roll * 0.4, ...pose });
      });
      // Out along the cable, into the net.
      keys.push({ at: at('tour', -0.62), azimuth: 18, elevation: 16, distance: 34, x: -34, y: 2, z: 8, roll: -20, shiftX: 0.2, active: stops.length - 1 });
      keys.push({ at: at('tour', -0.3), azimuth: 78, elevation: 8, distance: 30, x: -58, y: 8, z: -6, roll: -24 });
      track = new Track(keys);
      return [at('pulse', 0.5), ...stops.map((_, i) => start + step * (i + 0.5))];
    },

    isOn: ({ at, head }) => head > at('pulse', -0.75) && head < at('tour', -0.3),

    draw(stage) {
      const { at, head, state, delta, calm } = stage;
      const pose = track.sample(head);
      stage.orbit(pose);
      const fade = smooth(at('pulse', -0.75), at('pulse', -0.2), head) * (1 - smooth(at('tour', -0.58), at('tour', -0.32), head));
      const current = stops[Math.round(pose.active)];
      const chosen = STOPS[current]?.part;
      list.forEach((part) => {
        const t = smooth(0, 1, pose.apart);
        part.object.visible = !(part.late && t < 0.02);
        place.copy(part.home).lerp(part.away, t);
        if (!calm) place.y += Math.sin(state.time * 0.7 + part.home.x) * 0.12 * t;
        part.object.position.copy(place);
        part.object.rotation.set(mix(part.turn.x, part.open.x, t), mix(part.turn.y, part.open.y, t), mix(part.turn.z, part.open.z, t));
        part.object.scale.setScalar(part.size);
        // The part in question is bright and at work, the others wait in the dark.
        const mine = pose.active < -0.5 || current === 'board' || part.name === chosen || (chosen === 'cpu' && part.name === 'cooler');
        const ease = 1 - Math.exp(-delta * 5);
        part.glow = mix(part.glow, mine ? 1 : 0.1, ease);
        part.share = mix(part.share, mine ? 1 : 0.3, ease);
        const hull = part.name === 'case' ? mix(1, 0.35, t) : 1;
        part.material.uniforms.uGlow.value = part.glow * (0.7 + 0.3 * Math.sin(state.time * 2.4 + part.home.y));
        part.material.uniforms.uFade.value = fade * part.share * hull * (part.late ? smooth(0.05, 0.6, t) : 1);
        const speed = part.name === chosen || pose.active < -0.5 ? 9 : 4;
        part.spinning.forEach((blade, i) => {
          if (state.playing) blade.rotation.z -= delta * speed * (i % 2 ? -1 : 1);
        });
      });
      // Four sticks of memory stand closer together in the machine than on the table.
      byName.memory.object.scale.set(mix(1, 1.7, clamp(pose.apart)), 1, 1);
      const out = current === 'network' ? 1 : 0.32;
      cable.material.uniforms.uFade.value = fade * out * smooth(0.2, 0.9, pose.apart);
      stage.show(scene);
    },
  };
}
