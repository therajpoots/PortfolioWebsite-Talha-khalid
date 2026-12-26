// Act two: the brain, the EEG electrodes above it and the motor strip that lights up.

import {
  DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, Quaternion, RingGeometry, Scene, Vector2, Vector3,
} from 'three';
import { loadMesh } from './geometry.js';
import { lacquerMaterial } from './materials.js';
import { mix } from './track.js';

// The scalp as an ellipsoid around the brain, in centimetres.
const SCALP = { center: new Vector3(0, 1.3, 0), radii: new Vector3(8.1, 8.3, 10.3) };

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
  uniform vec3 uHot;
  varying vec3 vPoint;
  varying vec3 vNormal_;
  varying vec3 vTurned;
  varying vec3 vView;
  varying vec3 vKind;
  const vec3 slice = vec3(0.1961, 0.9615, 0.1923);

  // The hand area on each side: activity spreads from it in rings, like an EEG map.
  float hand(vec3 centre) {
    return exp(-dot(vPoint - centre, vPoint - centre) * 0.105);
  }

  void main() {
    vec3 n = normalize(vTurned);
    vec3 flat_ = normalize(vNormal_);
    float field = dot(vPoint, slice) / 0.21;
    float slope = gradient(field);
    vec3 along = uTurn * (slice - flat_ * dot(flat_, slice));
    float open = mix(0.16, 1.0, smoothstep(0.05, 0.95, vKind.z));
    Surface s = surface(n, normalize(vView), along, field, slope, open);

    float left = hand(vec3(3.8, 5.9, -1.0));
    float right = hand(vec3(-3.8, 5.9, -1.0));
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
  uniform float uSmall;      // 0: 64 electrodes, 1: 3 electrodes
  uniform vec2 uHands;
  varying vec2 vPlace;
  varying float vHeat;
  varying float vFront;
  void main() {
    vPlace = position.xy;
    float gone = (1.0 - aKeep.x) * smoothstep(aKeep.y * 0.6, aKeep.y * 0.6 + 0.4, uSmall);
    float size = mix(1.0, 0.0, gone) * mix(1.0, 1.35, aKeep.x * uSmall);
    vec4 centre = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec3 a = centre.xyz - vec3(4.6, 8.0, -1.4);
    vec3 b = centre.xyz - vec3(-4.6, 8.0, -1.4);
    vHeat = uHands.x * exp(-dot(a, a) * 0.075) + uHands.y * exp(-dot(b, b) * 0.075);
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

export async function createBrain() {
  const geometry = await loadMesh('/film/brain.bin', ['aLeft', 'aRight', 'aOpen']);
  const live = {
    uHands: { value: new Vector2(0, 1) },
    uHot: { value: new Vector3(0.62, 0.78, 1.0) },
    uSmall: { value: 0 },
    uShow: { value: 0 },
  };
  const scene = new Scene();
  const material = lacquerMaterial({ palette: 'brain', uniforms: live, vertex: brainVertex, fragment: brainFragment });
  const cortex = new Mesh(geometry, material);
  cortex.frustumCulled = false;
  scene.add(cortex);

  const sites = electrodes();
  const rings = new RingGeometry(0.0001, 0.46, 28, 1);
  const ringMaterial = lacquerMaterial({
    palette: 'brain', uniforms: live, vertex: ringVertex, fragment: ringFragment, transparent: true, depthWrite: false, side: DoubleSide,
  });
  const cap = new InstancedMesh(rings, ringMaterial, sites.length);
  cap.frustumCulled = false;
  const keep = new Float32Array(sites.length * 2);
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const forward = new Vector3(0, 0, 1);
  const one = new Vector3(1, 1, 1);
  sites.forEach(({ name, direction }, i) => {
    const { center, radii } = SCALP;
    const place = direction.clone().multiply(radii).add(center);
    const outward = direction.clone().divide(radii).normalize();
    turn.setFromUnitVectors(forward, outward);
    cap.setMatrixAt(i, matrix.compose(place, turn, one));
    keep[i * 2] = ['C3', 'Cz', 'C4'].includes(name) ? 1 : 0;
    keep[i * 2 + 1] = (direction.z + 1) / 2;
  });
  rings.setAttribute('aKeep', new InstancedBufferAttribute(keep, 2));
  scene.add(cap);

  const wanted = { left: 0, right: 1, small: 0 };
  return {
    scene,
    /** Thinking of one hand activates the motor cortex on the other side. */
    think(hand) {
      wanted.left = hand === 'right' ? 1 : 0;
      wanted.right = hand === 'left' ? 1 : 0;
    },
    wear(count) {
      wanted.small = count === 3 ? 1 : 0;
    },
    update({ camera, fade, delta, show, active }) {
      const ease = 1 - Math.exp(-delta * 4);
      live.uHands.value.x = mix(live.uHands.value.x, wanted.left * active, ease);
      live.uHands.value.y = mix(live.uHands.value.y, wanted.right * active, ease);
      live.uSmall.value = mix(live.uSmall.value, wanted.small, 1 - Math.exp(-delta * 2.6));
      live.uShow.value = show;
      cap.visible = show > 0.01;
      scene.updateMatrixWorld(true);
      cortex.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, cortex.matrixWorld);
      material.uniforms.uTurn.value.setFromMatrix4(cortex.modelViewMatrix);
      material.uniforms.uFade.value = fade;
      ringMaterial.uniforms.uFade.value = fade;
    },
  };
}
