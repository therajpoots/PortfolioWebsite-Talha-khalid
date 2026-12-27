// The hand at the end of the nerve: the bones of a left hand from the atlas, on their real joints.
// A thought leaves the right motor cortex, crosses to the left side in the neck, runs down the arm
// and closes the hand.

import { Group, Matrix4, Mesh, Vector3 } from 'three';
import { loadMesh } from './geometry.js';
import { lacquerMaterial } from './materials.js';
import { ribbons } from './ribbons.js';
import { mix, smooth } from './track.js';

// Where the hand is held up, beside and below the brain, in centimetres.
const WRIST = [17.2, -43, 17];

// The way of the nerve: motor cortex, brain stem, neck, shoulder, elbow, wrist.
const NERVE = [
  [-3.8, 6.0, -1.0], [-2.6, 1.5, -1.4], [-0.6, -5.5, -2.8], [0.5, -12, -3.8], [1.6, -18.5, -4.2], [6.5, -24, -3.4],
  [13.5, -29, -1.6], [18.8, -39, -1.4], [20.8, -52, 1.6], [20.2, -58.5, 7.6], [18.6, -54, 14.4], [17.4, -45.5, 17.2], [17.2, -42.5, 17.4],
];

const boneVertex = (count) => /* glsl */`
  attribute float aBone;
  uniform mat4 uBones[${count}];
  varying vec3 vPoint;
  varying vec3 vTurned;
  varying vec3 vView;
  varying float vHeight;
  void main() {
    mat4 bone = uBones[int(aBone * 255.0 + 0.5)];
    vPoint = position;
    vec4 placed = bone * vec4(position, 1.0);
    vHeight = placed.y;
    vec4 seen = modelViewMatrix * placed;
    vTurned = normalMatrix * mat3(bone) * normal;
    vView = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }
`;

const boneFragment = /* glsl */`
  uniform float uGrip;
  uniform vec3 uHot;
  varying vec3 vPoint;
  varying vec3 vTurned;
  varying vec3 vView;
  varying float vHeight;
  void main() {
    // Slices along each bone; they move with it, so one sees every joint turn.
    float field = vPoint.y / 0.16 + vPoint.z * 0.9;
    vec3 n = normalize(vTurned);
    Surface s = surface(n, normalize(vView), vec3(0.0), field, gradient(field), 1.0);
    vec3 light = s.light;
    light += uHot * s.lines * uGrip * 0.55 * smoothstep(1.0, 12.0, vHeight);
    // The forearm goes back into the dark.
    light *= smoothstep(-13.0, -3.0, vHeight);
    gl_FragColor = vec4(develop(light), 1.0);
    #include <colorspace_fragment>
  }
`;

// A smooth curve through a list of points, in GLSL. `knots` is the name of a uniform with the points,
// `first` the place where the list begins. (Not a list inside the function: Intel's compiler
// loses everything behind its second point.)
const through = (knots, count, first = '0') => /* glsl */`
  vec3 course(float along) {
    float place = clamp(along, 0.0, 0.99999) * ${(count - 1).toFixed(1)};
    int i = int(place);
    float f = place - float(i);
    int first = ${first};
    vec3 a = ${knots}[first + max(i - 1, 0)];
    vec3 b = ${knots}[first + i];
    vec3 c = ${knots}[first + i + 1];
    vec3 d = ${knots}[first + min(i + 2, ${count - 1})];
    return b + 0.5 * f * (c - a + f * (2.0 * a - 5.0 * b + 4.0 * c - d + f * (3.0 * (b - c) + d - a)));
  }
`;

const impulse = /* glsl */`
  uniform float uThought;    // how far the thought has come: 0 cortex, 1 wrist, 2 fingertips
  uniform float uArm;        // 0: the whole nerve shows, 1: only its end
  vec3 nerve(float place) {
    float ahead = place - uThought;
    float front = exp(-ahead * ahead * 260.0);
    float tail = exp(ahead * 7.0) * step(ahead, 0.0);
    return vec3(0.16, 0.24, 0.55) + vec3(1.2, 1.7, 3.0) * (front * 1.5 + tail * 0.42);
  }
  // In the hand the impulse is a short spark that runs along every finger.
  vec3 spark(float place) {
    float ahead = place - uThought;
    float front = exp(-ahead * ahead * 900.0);
    float tail = exp(ahead * 5.0) * step(ahead, 0.0);
    return vec3(0.05, 0.10, 0.30) + vec3(0.42, 0.85, 2.3) * (front * 1.9 + tail * 0.42);
  }
`;

export async function createHand({ light = false } = {}) {
  const [geometry, rig] = await Promise.all([
    loadMesh('/film/hand.bin', ['aBone'], { finer: !light }),
    fetch('/film/hand.json').then((response) => {
      if (!response.ok) throw new Error(`hand.json: ${response.status}`);
      return response.json();
    }),
  ]);
  const count = rig.joints.length;
  const live = {
    uBones: { value: Array.from({ length: count }, () => new Matrix4()) },
    uGrip: { value: 0 },
    uThought: { value: -1 },
    uArm: { value: 0 },
    uHot: { value: new Vector3(0.62, 0.78, 1.0) },
  };
  const material = lacquerMaterial({ palette: 'bone', uniforms: live, vertex: boneVertex(count), fragment: boneFragment });
  const bones = new Mesh(geometry, material);
  bones.frustumCulled = false;

  const trunk = ribbons({
    lines: 1,
    steps: light ? 120 : 220,
    width: 3.2,
    uniforms: { ...live, uNerve: { value: NERVE.map((point) => new Vector3(...point)) } },
    common: impulse,
    course: `uniform vec3 uNerve[${NERVE.length}];\n${through('uNerve', NERVE.length)}`,
    shade: 'vec3 shade(float along) { return nerve(along) * smoothstep(0.0, 0.02, along) * mix(1.0, smoothstep(0.72, 1.0, along), uArm); }',
  });

  // Five branches, one along every finger. Their points move with the bones.
  const KNOTS = 7;
  const paths = Array.from({ length: 5 * KNOTS }, () => new Vector3());
  const branches = ribbons({
    lines: 5,
    steps: light ? 26 : 44,
    width: 1.9,
    uniforms: { ...live, uPaths: { value: paths } },
    perLine: { aFinger: (line) => [line] },
    common: impulse,
    course: `uniform vec3 uPaths[${5 * KNOTS}];\n${through('uPaths', KNOTS, `int(aFinger + 0.5) * ${KNOTS}`)}`,
    shade: 'vec3 shade(float along) { return spark(1.0 + along) * smoothstep(0.0, 0.3, along) * (1.0 - smoothstep(0.86, 1.0, along)); }',
  });
  // Like light inside the hand: the bones do not hide it.
  branches.material.depthTest = false;
  branches.renderOrder = 2;

  const hand = new Group();
  hand.position.set(...WRIST);
  hand.add(bones, branches);
  const object = new Group();
  object.add(trunk, hand);

  // ---------------------------------------------------------------- the joints

  const joints = rig.joints.map(({ parent, centre, axis, turn }) => ({
    parent,
    centre: new Vector3(...centre),
    axis: new Vector3(...axis).normalize(),
    turn,
  }));
  const own = new Matrix4();
  const back = new Matrix4();
  function bend(grip) {
    joints.forEach(({ parent, centre, axis, turn }, i) => {
      // The little finger closes first, the thumb last, as in a real grip.
      const delay = i >= count - 3 ? 0.22 : ((count - 4 - i) / count) * 0.2;
      const angle = mix(turn[0], turn[1], smooth(delay, 1, grip));
      own.makeRotationAxis(axis, angle).setPosition(centre).multiply(back.makeTranslation(-centre.x, -centre.y, -centre.z));
      const matrix = live.uBones.value[i];
      if (parent < 0) matrix.copy(own);
      else matrix.multiplyMatrices(live.uBones.value[parent], own);
    });
    rig.fingers.forEach(({ links, tip }, finger) => {
      const at = (k) => paths[finger * KNOTS + k];
      const palm = live.uBones.value[1];
      const first = joints[links[0]].centre;
      at(0).set(0, 0.4, 0.5);
      at(1).copy(first).multiplyScalar(0.38).setZ(1.5).applyMatrix4(palm);
      at(2).copy(first).multiplyScalar(0.74).setZ(first.z + 1.0).applyMatrix4(palm);
      links.forEach((link, k) => {
        // In front of the bone, on the side of the palm.
        at(3 + k).copy(joints[link].centre).setZ(joints[link].centre.z + 0.85).applyMatrix4(live.uBones.value[link]);
      });
      at(6).set(...tip).setZ(tip[2] + 0.35).applyMatrix4(live.uBones.value[links[2]]);
    });
  }
  bend(0);

  // ---------------------------------------------------------------- the thought

  const ROUND = 5.6; // seconds from one thought to the next
  const wish = { mode: 'by itself', since: 99, from: 0, to: 0 };
  let grip = 0;
  let clock = 0;

  return {
    object,
    get closed() {
      return hand.visible ? grip : 0;
    },

    /** "by itself", "closed" or "open". */
    grip(mode) {
      wish.mode = mode;
      wish.since = 0;
      wish.from = grip;
      wish.to = mode === 'closed' ? 1 : 0;
      clock = 0;
    },

    update({ stage, delta, state, fade }) {
      const { at, head } = stage;
      object.visible = head > at('decoder', 0.9) && fade > 0.004;
      if (!object.visible) return;
      const moving = state.playing ? delta : 0;
      let thought;
      if (wish.mode === 'by itself') {
        clock = (clock + moving) % ROUND;
        thought = clock / 0.62;
        grip = smooth(1.0, 1.75, clock) * (1 - smooth(3.5, 4.5, clock));
      } else {
        wish.since += delta;
        thought = wish.since / 0.62;
        grip = mix(wish.from, wish.to, smooth(0.95, 1.7, wish.since));
      }
      if (stage.calm) {
        grip = 0.6;
        thought = 1.4;
      }
      live.uThought.value = thought;
      live.uGrip.value = grip;
      bend(grip);
      // The hand sways a little, nobody holds it perfectly still.
      hand.rotation.set(Math.sin(state.time * 0.9) * 0.03, 0.12 + Math.sin(state.time * 0.63) * 0.05, Math.sin(state.time * 0.74) * 0.03);
      // The nerve shows first, the hand only when the camera is on its way there.
      live.uArm.value = smooth(at('rehab', -0.25), at('rehab', 0.05), head);
      trunk.material.uniforms.uFade.value = fade * smooth(at('decoder', 0.98), at('decoder', 1.2), head);
      const near = fade * smooth(at('rehab', -0.52), at('rehab', -0.3), head);
      hand.visible = near > 0.004;
      material.uniforms.uFade.value = near;
      branches.material.uniforms.uFade.value = near;
    },
  };
}
