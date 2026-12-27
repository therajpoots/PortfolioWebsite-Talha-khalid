// Act two: the brain under a cap of EEG electrodes. Every electrode draws its own live trace.
// Thinking of a hand makes the rhythm above its motor area go quiet, in every person a little
// differently. From there a nerve leads down to the hand, which joins from hand.js.

import {
  DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, Quaternion, RingGeometry, Scene, Vector2, Vector3, Vector4,
} from 'three';
import { loadMesh } from './geometry.js';
import { lacquerMaterial } from './materials.js';
import { ribbons } from './ribbons.js';
import { Track, mix, smooth } from './track.js';

// The scalp as an ellipsoid around the brain, in centimetres.
const SCALP = { center: new Vector3(0, 1.3, 0), radii: new Vector3(8.1, 8.3, 10.3) };

// The hand area of the motor cortex on the left side of the brain; the right one mirrors it.
const HAND_AREA = new Vector3(3.8, 5.9, -1.0);

// Made-up people: where their hand area lies, how far its activity spreads, the pace of their
// rhythm, how strong it is and how much of it the other side joins in.
const PEOPLE = [
  { shift: [0, 0, 0], tight: 0.105, pace: 1.0, strength: 1.0, both: 0.0 },
  { shift: [1.0, -0.9, 1.6], tight: 0.052, pace: 0.8, strength: 0.72, both: 0.3 },
  { shift: [-0.9, 0.4, -1.9], tight: 0.19, pace: 1.22, strength: 1.35, both: 0.0 },
  { shift: [0.5, -1.7, -0.5], tight: 0.08, pace: 0.9, strength: 1.1, both: 0.55 },
];

// 1 above an area at rest, towards 0 where somebody is thinking of a movement.
const quiet = /* glsl */`
  uniform vec4 uAreas[2];    // the hand areas on the scalp, left and right, and how tight they are
  uniform vec2 uHands;       // their activity
  uniform float uSmall;      // 0: 64 electrodes, 1: 3 electrodes
  float activity(vec3 place) {
    vec3 a = place - uAreas[0].xyz;
    vec3 b = place - uAreas[1].xyz;
    return min(1.0, uHands.x * exp(-dot(a, a) * uAreas[0].w) + uHands.y * exp(-dot(b, b) * uAreas[1].w));
  }
  float gone(vec2 keep) {
    return (1.0 - keep.x) * smoothstep(keep.y * 0.6, keep.y * 0.6 + 0.4, uSmall);
  }
`;

const brainVertex = /* glsl */`
  attribute float aLeft;
  attribute float aRight;
  attribute float aOpen;
  varying vec3 vPoint;
  varying vec3 vNormal_;
  varying vec3 vTurned;
  varying vec3 vView;
  varying vec3 vKind;
  void main() {
    vPoint = position;
    vNormal_ = normal;
    vKind = vec3(aLeft, aRight, aOpen);
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    vTurned = normalMatrix * normal;
    vView = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }
`;

const brainFragment = /* glsl */`
  uniform mat3 uTurn;
  uniform float uTime;
  uniform vec2 uHands;       // activity of the left and the right motor strip
  uniform vec4 uCortex[2];   // the hand areas on the cortex, and how tight they are
  uniform vec3 uHot;
  varying vec3 vPoint;
  varying vec3 vNormal_;
  varying vec3 vTurned;
  varying vec3 vView;
  varying vec3 vKind;
  const vec3 slice = vec3(0.1961, 0.9615, 0.1923);

  // The hand area on each side: activity spreads from it in rings, like an EEG map.
  float hand(vec4 area) {
    vec3 away = vPoint - area.xyz;
    return exp(-dot(away, away) * area.w);
  }

  void main() {
    vec3 n = normalize(vTurned);
    vec3 flat_ = normalize(vNormal_);
    float field = dot(vPoint, slice) / 0.21;
    float slope = gradient(field);
    vec3 along = uTurn * (slice - flat_ * dot(flat_, slice));
    float open = mix(0.16, 1.0, smoothstep(0.05, 0.95, vKind.z));
    closeUp = 1.0 - smoothstep(9.0, 22.0, length(vView));
    Surface s = surface(n, normalize(vView), along, field, slope, open);

    float left = hand(uCortex[0]);
    float right = hand(uCortex[1]);
    float spread = uHands.x * left + uHands.y * right;
    float strip = uHands.x * vKind.x * left + uHands.y * vKind.y * right;
    float rhythm = 0.72 + 0.28 * sin(uTime * 11.0);
    float level = spread * 7.0 - uTime * 0.9;
    float rings = isoline(level, gradient(level), 1.5 * uPixel) * smoothstep(0.10, 0.45, spread);

    vec3 light = s.light;
    light += uEdge * strip * rhythm * 0.75 * open;
    light += uHot * strip * s.lines * rhythm * 1.7;
    light += uHot * rings * (0.35 + 0.65 * open) * 0.75;
    gl_FragColor = vec4(develop(light), 1.0);
    #include <colorspace_fragment>
  }
`;

const ringVertex = /* glsl */`
  attribute vec2 aKeep;      // 1 if the electrode stays in the small headset, and its place in the queue
  varying vec2 vPlace;
  varying float vHeat;
  varying float vFront;
  ${quiet}
  void main() {
    vPlace = position.xy;
    float size = (1.0 - gone(aKeep)) * mix(1.0, 1.35, aKeep.x * uSmall);
    vec4 centre = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vHeat = activity(centre.xyz);
    vec4 seen = modelViewMatrix * instanceMatrix * vec4(position * size, 1.0);
    vec3 outward = normalize(normalMatrix * mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0));
    vFront = dot(outward, normalize(-seen.xyz));
    gl_Position = projectionMatrix * seen;
  }
`;

const ringFragment = /* glsl */`
  uniform vec3 uHot;
  uniform float uTime;
  uniform float uShow;
  varying vec2 vPlace;
  varying float vHeat;
  varying float vFront;
  void main() {
    // Three offset contours of a superellipse: |x|^4 + |y|^4 = r^4.
    vec2 q = vPlace * vPlace;
    float r = pow(q.x * q.x + q.y * q.y, 0.25);
    float edge = gradient(r);
    float w = 0.55 * edge * uPixel;
    float line = 1.0 - smoothstep(w, w + edge, abs(r - 0.36));
    line += 0.55 * (1.0 - smoothstep(w, w + edge, abs(r - 0.27)));
    float core = 1.0 - smoothstep(0.12, 0.12 + edge, r);
    float front = mix(0.14, 1.0, smoothstep(-0.15, 0.35, vFront));
    float heat = vHeat * (0.75 + 0.25 * sin(uTime * 11.0));
    vec3 light = uLine * (line * 0.5 + core * 0.75) * front + uHot * (line + core * 1.6) * heat * front * 1.5;
    float cover = clamp(line * 0.7 + core, 0.0, 1.0) * uShow * uFade;
    if (cover < 0.01) discard;
    gl_FragColor = vec4(develop(light), cover);
    #include <colorspace_fragment>
  }
`;

// The 10-10 system: electrodes sit at tenths of the way from nose to neck and from ear to ear.
function electrodes() {
  const rows = [
    { front: 72, names: ['Fp1', 'Fpz', 'Fp2'] },
    { front: 54, names: ['AF7', 'AF3', 'AFz', 'AF4', 'AF8'] },
    { front: 36, names: ['F7', 'F5', 'F3', 'F1', 'Fz', 'F2', 'F4', 'F6', 'F8'] },
    { front: 18, names: ['FT7', 'FC5', 'FC3', 'FC1', 'FCz', 'FC2', 'FC4', 'FC6', 'FT8'] },
    { front: 0, names: ['T7', 'C5', 'C3', 'C1', 'Cz', 'C2', 'C4', 'C6', 'T8'] },
    { front: -18, names: ['TP7', 'CP5', 'CP3', 'CP1', 'CPz', 'CP2', 'CP4', 'CP6', 'TP8'] },
    { front: -36, names: ['P7', 'P5', 'P3', 'P1', 'Pz', 'P2', 'P4', 'P6', 'P8'] },
    { front: -54, names: ['PO7', 'PO3', 'POz', 'PO4', 'PO8'] },
    { front: -72, names: ['O1', 'Oz', 'O2'] },
    { front: -90, names: ['Iz'] },
  ];
  const list = [];
  const toDirection = (tilt, turn) => {
    // tilt: degrees from the crown, turn: 0 is the nose, 90 the left ear
    const t = (tilt * Math.PI) / 180;
    const a = (turn * Math.PI) / 180;
    return new Vector3(Math.sin(t) * Math.sin(a), Math.cos(t), Math.sin(t) * Math.cos(a));
  };
  rows.forEach(({ front, names }) => {
    const middle = toDirection(Math.abs(front), front >= 0 ? 0 : 180);
    const half = (names.length - 1) / 2;
    names.forEach((name, i) => {
      const step = half - i; // positive to the left side of the head
      let direction = middle.clone();
      if (step !== 0) {
        const rim = toDirection(72, 90 - front);
        if (step < 0) rim.x *= -1;
        const angle = middle.angleTo(rim) * (Math.abs(step) / half);
        const axis = middle.clone().cross(rim).normalize();
        direction = middle.clone().applyAxisAngle(axis, angle);
      }
      list.push({ name, direction });
    });
  });
  return list;
}

/** The live trace of every electrode, drawn outwards from the scalp. Now is at the skin. */
function traces(sites, uniforms, light) {
  const spin = (i) => {
    const value = Math.sin((i + 1) * 91.7) * 43758.5453;
    return value - Math.floor(value);
  };
  return ribbons({
    lines: sites.length,
    steps: light ? 34 : 56,
    width: 1.5,
    uniforms,
    perLine: {
      aBase: (i) => sites[i].place.toArray(),
      aOut: (i) => sites[i].outward.toArray(),
      // The resting rhythm is strongest at the back of the head.
      aRhythm: (i) => [spin(i) * 6.28, 0.62 + 0.5 * Math.max(0, -sites[i].direction.z)],
      aKeep: (i) => [sites[i].keep, sites[i].queue],
    },
    course: /* glsl */`
      ${quiet}
      uniform vec2 uRhythm;    // pace and strength of this person's rhythm
      vec3 course(float along) {
        float heat = activity(aBase);
        float swing = uRhythm.y * aRhythm.y * (1.0 - 0.9 * heat);
        float past = uTime * 1.25 * uRhythm.x - along * 3.1 * uRhythm.x;
        // A few waves swell and fade, as alpha spindles do.
        float spindle = 0.55 + 0.45 * sin(past * 0.83 + aRhythm.x * 2.0);
        float wave = sin(past * 6.28 + aRhythm.x) * spindle + 0.28 * sin(past * 14.7 + aRhythm.x * 3.0);
        vHeat = heat;
        vec3 side = normalize(cross(aOut, cameraPosition - aBase));
        float reach = 3.3 * (1.0 - gone(aKeep));
        return aBase + aOut * (0.3 + along * reach) + side * wave * swing * 0.36 * smoothstep(0.0, 0.1, along);
      }
    `,
    shade: /* glsl */`
      vec3 shade(float along) {
        float fade = smoothstep(0.0, 0.04, along) * (1.0 - along) * (1.0 - along);
        return mix(vec3(0.50, 0.62, 0.95), vec3(1.0, 1.25, 1.7), vHeat) * fade;
      }
    `,
  });
}

export async function createBrain({ light = false } = {}) {
  const geometry = await loadMesh('/film/brain.bin', ['aLeft', 'aRight', 'aOpen']);
  const live = {
    uHands: { value: new Vector2(0, 1) },
    uCortex: { value: [new Vector4(), new Vector4()] },
    uAreas: { value: [new Vector4(), new Vector4()] },
    uHot: { value: new Vector3(0.62, 0.78, 1.0) },
    uSmall: { value: 0 },
    uShow: { value: 0 },
    uRhythm: { value: new Vector2(1, 1) },
  };
  const scene = new Scene();
  const material = lacquerMaterial({ palette: 'brain', uniforms: live, vertex: brainVertex, fragment: brainFragment });
  const cortex = new Mesh(geometry, material);
  cortex.frustumCulled = false;
  scene.add(cortex);

  const { center, radii } = SCALP;
  const sites = electrodes().map(({ name, direction }) => ({
    name,
    direction,
    place: direction.clone().multiply(radii).add(center),
    outward: direction.clone().divide(radii).normalize(),
    keep: ['C3', 'Cz', 'C4'].includes(name) ? 1 : 0,
    queue: (direction.z + 1) / 2,
  }));
  const rings = new RingGeometry(0.0001, 0.46, 28, 1);
  const ringMaterial = lacquerMaterial({
    palette: 'brain', uniforms: live, vertex: ringVertex, fragment: ringFragment, transparent: true, depthWrite: false, side: DoubleSide,
  });
  const cap = new InstancedMesh(rings, ringMaterial, sites.length);
  cap.frustumCulled = false;
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const forward = new Vector3(0, 0, 1);
  const one = new Vector3(1, 1, 1);
  sites.forEach(({ place, outward }, i) => {
    turn.setFromUnitVectors(forward, outward);
    cap.setMatrixAt(i, matrix.compose(place, turn, one));
  });
  rings.setAttribute('aKeep', new InstancedBufferAttribute(new Float32Array(sites.flatMap(({ keep, queue }) => [keep, queue])), 2));
  const waves = traces(sites, live, light);
  scene.add(cap, waves);

  // ---------------------------------------------------------------- the person under the cap

  const wanted = { left: 0, right: 1, small: 0, person: 0 };
  const person = { ...PEOPLE[0], shift: [...PEOPLE[0].shift] };
  const spot = new Vector3();
  function become(ease) {
    const next = PEOPLE[wanted.person];
    person.shift = person.shift.map((value, k) => mix(value, next.shift[k], ease));
    ['tight', 'pace', 'strength', 'both'].forEach((name) => {
      person[name] = mix(person[name], next[name], ease);
    });
    [1, -1].forEach((side, k) => {
      spot.fromArray(person.shift).add(HAND_AREA);
      spot.x *= side;
      live.uCortex.value[k].set(spot.x, spot.y, spot.z, person.tight);
      // Straight above it on the scalp.
      spot.sub(center).divide(radii).normalize().multiply(radii).add(center);
      live.uAreas.value[k].set(spot.x, spot.y, spot.z, person.tight * 0.72);
    });
    live.uRhythm.value.set(person.pace, person.strength);
  }
  become(1);

  let track = null;
  let hand = null;
  return {
    scene,
    // Which half is quiet, and how far the hand is closed.
    heard: {
      hands: live.uHands.value,
      get grip() {
        return hand?.closed ?? 0;
      },
    },

    /** The hand and the nerve to it. */
    join(name, thing) {
      hand = thing;
      scene.add(thing.object);
    },

    plan({ at }) {
      track = new Track([
        // Out of the artery the brain hangs above the camera.
        { at: at('artery', 0.55), azimuth: 10, elevation: -34, distance: 96, x: 0, y: 1.2, z: 0, fov: 30, roll: 20, shiftX: 0, shiftY: 0, narrowX: 0, narrowY: 0, fit: 1, room: 1, grip: 0 },
        { at: at('artery', 1), azimuth: 6, elevation: -20, distance: 62, roll: 8, narrowY: 0.1 },
        { at: at('decoder', -0.95), azimuth: 0, elevation: 0, distance: 62, roll: 2, shiftY: 0.2, narrowY: 0.3 },
        { at: at('decoder', -0.3), azimuth: -12, elevation: 18, distance: 55, roll: 0, shiftX: 0.28, shiftY: 0.03 },
        { at: at('decoder', 0.12), azimuth: -32, elevation: 38, distance: 53, shiftX: 0.44, shiftY: 0, narrowY: 0.34, room: 1.75 },
        { at: at('decoder', 0.95), azimuth: -66, elevation: 48, distance: 49, shiftX: 0.44 },
        // Down to the active side, into the nerve and along the arm.
        { at: at('decoder', 1.22), azimuth: -84, elevation: 44, distance: 25, x: -2.4, y: 4.6, z: -1, fov: 38, roll: -12, shiftX: 0.1, narrowY: 0.1, room: 1 },
        { at: at('rehab', -0.98), azimuth: -74, elevation: 26, distance: 47, x: 0, y: -1, z: 0, fov: 34, roll: -4, shiftX: 0, shiftY: 0.2, narrowY: 0.3 },
        // Down the nerve, to the hand.
        { at: at('rehab', -0.62), azimuth: -46, elevation: 24, distance: 26, x: 0.4, y: -14, z: -3.4, fov: 46, roll: 10, shiftY: 0.1, narrowY: 0.1 },
        { at: at('rehab', -0.36), azimuth: -4, elevation: 12, distance: 32, x: 15, y: -34, z: 6, fov: 40, roll: -6, shiftX: -0.2, shiftY: 0, narrowY: 0.2 },
        { at: at('rehab', 0.06), azimuth: 18, elevation: 0, distance: 41, x: 17.4, y: -35.4, z: 18, fov: 30, roll: 0, shiftX: -0.46, narrowY: 0.46, fit: 1.06 },
        { at: at('rehab', 0.95), azimuth: 62, elevation: 10, distance: 38, shiftX: -0.46 },
        { at: at('medargue', -1.0), azimuth: 92, elevation: 14, distance: 46, y: -36.5, shiftX: 0, shiftY: 0.22, narrowY: 0.34 },
        { at: at('medargue', -0.05), azimuth: 112, elevation: 30, distance: 92, y: -30, roll: 16 },
      ]);
      return [at('decoder', 0.5), at('rehab', 0.5)];
    },

    isOn: ({ at, head }) => head > at('artery', 0.55) && head < at('medargue', -0.05),

    draw(stage) {
      const { at, camera, view, state, head, delta } = stage;
      stage.orbit(track.sample(head));

      const ease = 1 - Math.exp(-delta * 4);
      const active = smooth(at('decoder', -0.1), at('decoder', 0.1), head);
      const down = smooth(at('decoder', 1.0), at('decoder', 1.2), head);
      // On the way to the hand the right side of the brain is at work, whatever was chosen before.
      const [left, right] = [wanted.left * (1 - down), Math.max(wanted.right, down)];
      live.uHands.value.x = mix(live.uHands.value.x, Math.max(left, right * person.both * (1 - down)) * active, ease);
      live.uHands.value.y = mix(live.uHands.value.y, Math.max(right, left * person.both) * active, ease);
      live.uSmall.value = mix(live.uSmall.value, wanted.small, 1 - Math.exp(-delta * 2.6));
      become(1 - Math.exp(-delta * 3));

      const show = smooth(at('decoder', -0.35), at('decoder', 0.02), head) * (1 - smooth(at('decoder', 1.12), at('decoder', 1.3), head));
      live.uShow.value = show;
      waves.material.uniforms.uFade.value = show;
      cap.visible = show > 0.01;
      waves.visible = cap.visible;

      scene.updateMatrixWorld(true);
      cortex.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, cortex.matrixWorld);
      material.uniforms.uTurn.value.setFromMatrix4(cortex.modelViewMatrix);
      const fade = smooth(at('artery', 0.55), at('artery', 0.8), head);
      material.uniforms.uFade.value = fade;
      ringMaterial.uniforms.uFade.value = fade;
      hand?.update({ stage, camera, view, state, delta, fade: 1 - smooth(at('medargue', -0.42), at('medargue', -0.08), head) });
      stage.show(scene);
    },

    // ------------------------------------------------------------ wishes from the page

    /** Thinking of one hand activates the motor cortex on the other side. */
    think(side) {
      wanted.left = side === 'right' ? 1 : 0;
      wanted.right = side === 'left' ? 1 : 0;
    },
    wear(count) {
      wanted.small = Number(count) === 3 ? 1 : 0;
    },
    /** Somebody else puts the cap on. */
    another() {
      wanted.person = (wanted.person + 1) % PEOPLE.length;
    },
    /** Opens or closes the hand. */
    grip(closed) {
      hand?.grip(closed);
    },
  };
}
