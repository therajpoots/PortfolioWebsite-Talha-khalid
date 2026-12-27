// The cap of a graduate. It comes down on the heart at the end of the studies, its tassel swings with
// every beat, and then it goes up into the air together with those of the others.

import { Group, Mesh, Vector3 } from 'three';
import { machineMaterial } from './materials.js';
import { assemble, curve, drum, pipe, plate, turned } from './solids.js';
import { clamp, mix, smooth } from './track.js';

const BOARD = 8.6;
// On top of the three trunks of the aortic arch, a little askew.
const REST = new Vector3(-0.3, 12.15, -2.5);
const ASKEW = [0.1, 0.62, -0.13];
// The corner of the board from which the tassel hangs.
const CORNER = new Vector3(BOARD * 0.665, 0.1, 0);

// Where the others fly: x and z of the way, its highest point, when it is there, and how they tumble.
const OTHERS = [
  { x: -12, z: -9, top: 15, when: 0.40, spin: [3.1, 2.2, -2.6] },
  { x: 11, z: -12, top: 18, when: 0.46, spin: [-2.4, 3.4, 2.0] },
  { x: 13.5, z: 3, top: 11, when: 0.37, spin: [2.7, -3.0, 3.2] },
  { x: -9, z: 8, top: 12.5, when: 0.50, spin: [-3.4, 1.8, 2.4] },
  { x: 3, z: -17, top: 21, when: 0.52, spin: [2.0, -2.6, -3.0] },
  { x: -18, z: -4, top: 9, when: 0.45, spin: [2.8, 3.1, 1.7] },
  { x: 7.5, z: 11, top: 10, when: 0.43, spin: [-2.2, -2.8, 3.4] },
];

/** Board and skull cap, black. The button and the cord have a tone, which makes them gold. */
function capGeometry() {
  const skull = [
    [2.5, -0.08], [2.72, -0.5], [2.88, -1.2], [2.98, -1.95], [3.0, -2.3], [2.98, -2.42], [2.9, -2.48], [2.81, -2.4],
    [2.76, -2.2], [2.62, -1.1], [2.36, -0.34], [0, -0.28],
  ];
  const cord = curve([[0, 0.3, 0], [1.3, 0.27, 0.36], [3.1, 0.24, 0.24], [CORNER.x - 0.35, 0.22, 0.04], [CORNER.x, 0.1, 0]], 6);
  return assemble([
    { solid: plate({ width: BOARD, height: BOARD, depth: 0.3, corner: 0.75, edge: 0.13, spacing: 0.61 }), turn: [-Math.PI / 2, 0, Math.PI / 4] },
    { solid: turned(skull, { segments: 56, spacing: 0.5 }) },
    { solid: drum({ radius: 0.36, height: 0.24, edge: 0.1, spacing: 0.12, segments: 24 }), at: [0, 0.25, 0], tone: 1 },
    { solid: pipe(cord, 0.085, { sides: 7, spacing: 0.16 }), tone: 1 },
  ]);
}

/** Cord, knot and threads. It hangs from the origin. */
function tasselGeometry() {
  const parts = [
    { solid: pipe(curve([[0, 0, 0], [0.16, -0.08, 0], [0.24, -0.5, 0], [0.22, -1.9, 0]], 6), 0.085, { sides: 7, spacing: 0.16 }), tone: 1 },
    { solid: turned([[0, 0.3], [0.15, 0.26], [0.26, 0.1], [0.28, -0.08], [0.2, -0.24], [0.24, -0.32], [0.24, -0.4], [0.1, -0.44], [0, -0.44]], { segments: 18, spacing: 0.1 }), at: [0.22, -2.05, 0], tone: 1 },
  ];
  const threads = 18;
  for (let i = 0; i < threads; i += 1) {
    const angle = (i / threads) * Math.PI * 2;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const loose = 1 + 0.16 * Math.sin(i * 2.4);
    parts.push({
      solid: pipe(curve([
        [0.15 * c, -2.4, 0.15 * s], [0.3 * c, -2.8, 0.3 * s], [0.34 * c * loose, -3.6, 0.34 * s * loose],
        [0.38 * c * loose, -4.35 - 0.1 * Math.sin(i * 4.1), 0.38 * s * loose],
      ], 3), 0.06, { sides: 5, spacing: 0.3 }),
      at: [0.22, 0, 0],
      tone: 1,
    });
  }
  return assemble(parts);
}

const gold = /* glsl */`
    if (vTone > 0.5) {
      vec3 seen = reflect(-normalize(vView), n);
      float glint = pow(max(dot(seen, normalize(vec3(-0.55, 0.7, 0.45))), 0.0), 16.0);
      light = vec3(1.0, 0.55, 0.13) * (0.045 + 0.95 * s.facing) + vec3(1.0, 0.84, 0.5) * glint
        + vec3(1.0, 0.42, 0.12) * pow(1.0 - max(n.z, 0.0), 3.0) * 0.35;
    }`;

export async function createCap({ light = false } = {}) {
  const object = new Group();
  const material = machineMaterial({ palette: 'cap', extra: gold });
  const [capShape, tasselShape] = [capGeometry(), tasselGeometry()];
  const create = () => {
    const cap = new Mesh(capShape, material);
    const tassel = new Mesh(tasselShape, material);
    object.add(cap, tassel);
    return { cap, tassel };
  };
  const mine = create();
  const others = (light ? OTHERS.slice(0, 5) : OTHERS).map((way) => ({ ...way, ...create() }));

  const swing = { angle: 0, speed: 0, before: 9, phase: 0 };
  const corner = new Vector3();

  /** The tassel hangs from its corner, straight down but for its swing. */
  function hang({ cap, tassel }, angle, turn) {
    cap.updateMatrix();
    corner.copy(CORNER).applyMatrix4(cap.matrix);
    tassel.position.copy(corner);
    tassel.rotation.set(turn, cap.rotation.y, angle, 'YXZ');
  }

  /** A pendulum: every heartbeat and every move of the cap pushes it. */
  function push(delta, since, phase) {
    if (since < swing.before) swing.speed += 1.5;
    swing.speed += (swing.phase - phase) * 9;
    swing.before = since;
    swing.phase = phase;
    const steps = Math.max(1, Math.ceil(delta / 0.016));
    for (let i = 0; i < steps; i += 1) {
      swing.speed += (-14 * swing.angle - 1.5 * swing.speed) * (delta / steps);
      swing.angle = clamp(swing.angle + swing.speed * (delta / steps), -1.3, 1.3);
    }
  }

  return {
    object,

    /** phase: 0 it is not there yet, 1 it sits on the heart, 2 it has been thrown. */
    update({ phase, delta, since, squeeze, calm }) {
      object.visible = phase > 0.005 && phase < 1.995;
      if (!object.visible) return;
      if (calm) Object.assign(swing, { angle: 0, speed: 0 });
      else push(delta, since, phase);

      const { cap } = mine;
      const drop = 1 - clamp(phase);
      const thrown = clamp(phase - 1);
      // Down it turns like a leaf, up it goes as one throws it.
      const height = drop ** 1.5 * 26 + thrown * (62 - 104 * thrown) - squeeze * 0.34 * (1 - thrown);
      cap.position.set(
        REST.x + Math.sin(drop * 5) * drop * 3 - thrown * 9,
        REST.y + height,
        REST.z + drop * 4 + thrown * 13,
      );
      cap.rotation.set(
        ASKEW[0] + drop * 1.5 + thrown * 5.2,
        ASKEW[1] - drop * 3.4 + thrown * 2.8,
        ASKEW[2] + Math.sin(drop * 6) * 0.5 - thrown * 2.2,
        'YXZ',
      );
      hang(mine, swing.angle - drop * 0.9 + thrown * 1.4, thrown * -1.5);

      others.forEach(({ cap: other, tassel, x, z, top, when, spin }, i) => {
        const s = (thrown - when) / 0.43;
        other.visible = thrown > 0.001 && Math.abs(s) < 1.15;
        tassel.visible = other.visible;
        if (!other.visible) return;
        other.position.set(x * (0.72 + 0.4 * thrown), top - 36 * s * s, z);
        other.rotation.set(spin[0] * s + 0.3, spin[1] * s + i, spin[2] * s * 0.6, 'YXZ');
        hang({ cap: other, tassel }, mix(1.2, -1.2, smooth(-0.8, 0.8, s)), s * 1.2);
      });
    },
  };
}
