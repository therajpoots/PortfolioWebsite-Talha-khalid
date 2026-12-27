// The robotic arm of 2023, after its photograph: white printed plates in pairs, black servos beside
// them, a toothed claw on a round base, a blue strip of light behind it and a warm lamp in front. It
// reaches for the pointer. The way there is worked out backwards from the claw, and every joint
// swings into place like a servo under PID control.

import { Group, Mesh, Vector3 } from 'three';
import { machineMaterial } from './materials.js';
import { assemble, curve, drum, pipe, plate } from './solids.js';
import { clamp, mix } from './track.js';

const LOWER = 7.4;      // shoulder to elbow
const UPPER = 6.2;      // elbow to wrist
const SHOULDER = 5.4;   // height of the shoulder
const HAND = 3.4;       // wrist to the middle of the claw

const flat = [0, Math.PI / 2, 0]; // a plate standing beside the arm, facing sideways

/** Two printed plates with round ends, holding a joint at both ends. */
const link = (length, wide, gap) => [-gap, gap].map((x) => ({
  solid: plate({ width: wide, height: length + wide, depth: 0.42, corner: wide * 0.5, edge: 0.14, spacing: 0.24, detail: 9 }),
  at: [x, length / 2, 0],
  turn: flat,
}));

// A servo with the two ears it is screwed on with.
const servo = (x, y, z, turn = [0, 0, 0]) => [
  { solid: plate({ width: 1.0, height: 2.2, depth: 1.9, corner: 0.16, edge: 0.09, spacing: 0.32, detail: 5 }), at: [x, y, z], turn },
  { solid: plate({ width: 0.24, height: 3.0, depth: 1.7, corner: 0.1, edge: 0.05, spacing: 0.32, detail: 4 }), at: [x, y, z], turn },
];
const screw = (x, y, z, radius = 0.42) => ({ solid: drum({ radius, height: 0.5, edge: 0.1, spacing: 0.12, segments: 24 }), at: [x, y, z], turn: [0, 0, Math.PI / 2], tone: 0.5 });

/** A jaw, flat like a parrot's beak: a crescent that ends in a point, with teeth on the inside. */
function claw(side) {
  const spine = (t) => [side * (0.42 + Math.sin(t * Math.PI * 0.9) * 1.25), -0.1 + t * 4.1];
  const wide = (t) => mix(0.5, 0.13, t) + 0.34 * Math.sin(Math.min(1, t * 1.5) * Math.PI);
  const arc = Array.from({ length: 17 }, (_, i) => [...spine(i / 16), 0]);
  const teeth = Array.from({ length: 9 }, (_, i) => {
    const t = 0.4 + i * 0.065;
    const [x, y] = spine(t);
    const [nextX, nextY] = spine(t + 0.01);
    const lean = Math.atan2(nextY - y, nextX - x);
    const inside = wide(t) * 0.96;
    return {
      solid: plate({ width: 0.2, height: 0.2, depth: 0.56, corner: 0.05, edge: 0.03, spacing: 0.3, detail: 3 }),
      at: [x - side * Math.sin(lean) * inside, y + side * Math.cos(lean) * inside, 0],
      turn: [0, 0, lean + Math.PI / 4],
    };
  });
  return [{ solid: pipe(arc, (t) => [mix(0.36, 0.26, t), wide(t)], { sides: 20, spacing: 0.26, power: 3.4 }) }, ...teeth];
}

// The light of the photograph. It falls on the plastic, not only along its edges.
const lamps = (strength) => /* glsl */`
    float strip = max(dot(n, normalize(vec3(-0.86, -0.16, 0.10))), 0.0);
    float lamp = max(dot(n, normalize(vec3(0.80, -0.30, 0.34))), 0.0);
    light += (vec3(0.02, 0.13, 0.95) * strip * strip + vec3(0.52, 0.17, 0.05) * lamp * lamp) * ${strength.toFixed(2)};
`;

export function createArm({ light = false } = {}) {
  const white = machineMaterial({ palette: 'print', engraved: true, extra: lamps(1) });
  const black = machineMaterial({ palette: 'chip', hot: [1.0, 0.35, 0.22], extra: lamps(0.07) });
  // The three wires of a servo: brown, red, orange.
  const cable = machineMaterial({
    palette: 'cable',
    extra: /* glsl */`light *= mix(mix(vec3(0.3, 0.42, 0.5), vec3(1.0), smoothstep(0.0, 0.5, vTone)), vec3(1.25, 5.5, 0.9), smoothstep(0.5, 1.0, vTone));`,
  });
  const segments = light ? 40 : 72;
  const build = (pieces, material) => new Mesh(assemble(pieces), material);

  const object = new Group();
  const vents = Array.from({ length: 14 }, (_, i) => {
    const angle = (i / 14) * Math.PI * 2;
    return {
      solid: plate({ width: 0.34, height: 1.5, depth: 0.12, corner: 0.16, edge: 0.04, spacing: 0.12, detail: 4 }),
      at: [Math.sin(angle) * 3.62, 1.5, Math.cos(angle) * 3.62], turn: [0, angle, 0],
    };
  });
  object.add(
    build([
      { solid: drum({ radius: 3.6, height: 3.2, edge: 0.3, spacing: 0.3, segments }), at: [0, 1.6, 0] },
      { solid: drum({ radius: 4.6, height: 0.4, edge: 0.16, spacing: 0.24, segments }), at: [0, 0, 0] },
    ], white),
    build(vents, black),
  );

  const yaw = new Group();
  yaw.position.y = 3.4;
  yaw.add(
    build([
      { solid: drum({ radius: 3.3, height: 0.5, edge: 0.18, spacing: 0.24, segments }), at: [0, 0.1, 0] },
      { solid: plate({ width: 0.5, height: 3.0, depth: 3.0, corner: 0.2, edge: 0.14, spacing: 0.24, detail: 6 }), at: [-1.55, 1.4, 0] },
      { solid: plate({ width: 0.5, height: 3.0, depth: 3.0, corner: 0.2, edge: 0.14, spacing: 0.24, detail: 6 }), at: [1.55, 1.4, 0] },
    ], white),
    build(servo(2.32, 1.55, 0.35), black),
  );
  object.add(yaw);

  const lower = new Group();
  lower.position.y = SHOULDER - 3.4;
  lower.add(
    build([
      ...link(LOWER, 2.5, 1.05),
      { solid: drum({ radius: 1.85, height: 0.5, edge: 0.16, spacing: 0.2, segments: 44 }), at: [-1.05, 0, 0], turn: [0, 0, Math.PI / 2] },
      { solid: drum({ radius: 1.85, height: 0.5, edge: 0.16, spacing: 0.2, segments: 44 }), at: [1.05, 0, 0], turn: [0, 0, Math.PI / 2] },
    ], white),
    build([...servo(1.82, LOWER + 0.1, -0.35, [0.32, 0, 0]), screw(-1.45, 0, 0, 0.6), screw(-1.45, LOWER, 0, 0.5)], black),
  );
  yaw.add(lower);

  const upper = new Group();
  upper.position.y = LOWER;
  upper.add(
    build([...link(UPPER, 1.9, 0.72)], white),
    build([...servo(-1.46, UPPER - 0.2, -0.2, [-0.3, 0, 0]), screw(1.02, UPPER, 0, 0.4)], black),
  );
  lower.add(upper);

  const wrist = new Group();
  wrist.position.y = UPPER;
  wrist.add(
    build([
      { solid: plate({ width: 1.02, height: 2.4, depth: 1.5, corner: 0.4, edge: 0.2, spacing: 0.26, detail: 7 }), at: [0, 0.5, 0] },
      { solid: plate({ width: 1.3, height: 1.1, depth: 2.7, corner: 0.36, edge: 0.18, spacing: 0.26, detail: 7 }), at: [0, 1.5, 0] },
    ], white),
    build(servo(0, 0.6, 1.5, [Math.PI / 2, 0, 0]), black),
  );
  upper.add(wrist);
  // The jaws open up and down, so that one sees them bite from the side.
  const grip = new Group();
  grip.rotation.y = Math.PI / 2;
  wrist.add(grip);
  const jaws = [-1, 1].map((side) => {
    const jaw = new Group();
    jaw.position.set(side * 0.42, 1.9, 0);
    jaw.add(build(claw(side), white));
    grip.add(jaw);
    return { jaw, side };
  });

  // From the base to the shoulder and on to the elbow, as on the real one: the wires hang loose.
  const wires = (points, shift) => [0, 0.5, 1].map((tone, i) => ({
    solid: pipe(curve(points.map(([x, y, z], k) => [x + shift * i * Math.sin(k), y, z - 0.17 * i]), light ? 5 : 8), 0.085, { sides: 7, spacing: 60 }),
    tone,
  }));
  yaw.add(build(wires([[2.4, 0.4, 1.5], [3.3, -0.2, 2.3], [3.9, 1.4, 2.9], [2.9, 2.9, 2.2], [2.4, 2.5, 1.0]], 0.12), cable));
  lower.add(build(wires([[1.2, 1.6, -0.6], [2.6, 3.0, -1.9], [2.7, 5.4, -2.0], [1.9, LOWER - 1.2, -0.8]], 0.1), cable));

  // Joints: angle, speed and goal of each. A little less damped than critical, so it settles like a servo.
  const joints = { yaw: [0.4, 0, 0], lower: [0.3, 0, 0], upper: [1.2, 0, 0], wrist: [0.4, 0, 0], grip: [0.3, 0, 0] };
  const swing = (joint, delta) => {
    const steps = Math.max(1, Math.ceil(delta / 0.012));
    for (let i = 0; i < steps; i += 1) {
      const step = delta / steps;
      joint[1] += ((joint[2] - joint[0]) * 62 - joint[1] * 11.5) * step;
      joint[0] += joint[1] * step;
    }
  };

  const target = new Vector3();
  const ray = new Vector3();
  const towards = new Vector3();
  const middle = new Vector3();
  const heard = { speed: 0 };
  return {
    object,
    heard,

    update({ stage, delta, fade }) {
      const { camera, state, calm } = stage;
      const idle = state.time - (state.pointed ?? -99) > 3.5;
      if (idle || calm) {
        // Nobody points anywhere: it goes through its exercises.
        const t = calm ? 1.2 : state.time * 0.8;
        target.set(10.5 * Math.sin(t * 0.7 + 0.5), 9.6 + 3.4 * Math.sin(t * 1.5), 4.5 + 2.5 * Math.cos(t));
      } else {
        // Where the pointer meets an upright plane through the arm that faces the camera.
        ray.set(state.aimX, -state.aimY, 0.5).unproject(camera).sub(camera.position).normalize();
        camera.getWorldDirection(towards);
        middle.set(0, 9, 3.5).add(object.position);
        const away = middle.sub(camera.position).dot(towards) / Math.max(0.05, ray.dot(towards));
        target.copy(ray).multiplyScalar(away).add(camera.position).sub(object.position);
        target.y = Math.max(1.5, target.y);
      }

      joints.yaw[2] = Math.atan2(target.x, target.z);
      const out = Math.max(0.5, Math.hypot(target.x, target.z));
      const up = target.y - SHOULDER;
      // The claw points forwards and a little down; the wrist has to stop short of the goal.
      const tilt = mix(1.75, 1.15, clamp((up + 4) / 12));
      let [wx, wy] = [out - Math.sin(tilt) * HAND, up - Math.cos(tilt) * HAND];
      const span = Math.hypot(wx, wy);
      const limit = clamp(span, 2.6, LOWER + UPPER - 0.25);
      wx *= limit / Math.max(span, 1e-3);
      wy *= limit / Math.max(span, 1e-3);
      const bend = Math.acos(clamp((limit * limit - LOWER * LOWER - UPPER * UPPER) / (2 * LOWER * UPPER), -1, 1));
      const lift = Math.atan2(wx, wy) - Math.atan2(UPPER * Math.sin(bend), LOWER + UPPER * Math.cos(bend));
      joints.lower[2] = clamp(lift, -0.9, 1.5);
      joints.upper[2] = bend;
      joints.wrist[2] = tilt - joints.lower[2] - bend;
      joints.grip[2] = 0.24 + 0.2 * Math.sin(state.time * 1.6);
      Object.values(joints).forEach((joint) => swing(joint, Math.min(delta, 0.05)));

      yaw.rotation.y = joints.yaw[0];
      lower.rotation.x = joints.lower[0];
      upper.rotation.x = joints.upper[0];
      wrist.rotation.x = joints.wrist[0];
      jaws.forEach(({ jaw, side }) => {
        jaw.rotation.z = -side * joints.grip[0];
      });
      [white, black, cable].forEach(({ uniforms }) => {
        uniforms.uFade.value = fade;
      });
      // The screws light up while the joints turn.
      heard.speed = Math.abs(joints.lower[1]) + Math.abs(joints.yaw[1]);
      black.uniforms.uGlow.value = 0.35 + 0.5 * Math.min(1, heard.speed);
    },
  };
}
