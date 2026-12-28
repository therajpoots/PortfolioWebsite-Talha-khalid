// Bolo: a voice goes in, a text comes out. The lower right corner of a keyboard with one key held down, and
// over it the orb that hangs from the top of the screen while the program listens. Its lines are the voice:
// what is loud right now shows at the front and runs around to the back, as on a record without an end.
//
// What is said, what Bolo understood and what it wrote stands in src/dictation.json. The picture has the
// clock: the text field (src/main.js) and the voice (src/sound/sounds.js) follow it.

import { CanvasTexture, Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Scene, SphereGeometry, Vector2, Vector3 } from 'three';
import { pictures, sentences } from '../dictation.json';
import { typeface } from '../surely.js';
import { lacquerMaterial, machineMaterial } from './materials.js';
import { assemble, plate } from './solids.js';
import { Track, clamp, mix, smooth } from './track.js';

// Seconds: the key is down before the first word and after the last one, the text is worked out, and then
// there is time to read it.
const BEFORE = 0.75;
const AFTER = 0.35;
const THINKS = 1.0;
const READS = 4.4;

const RADIUS = 3.7;
const RUNS = 0.75;     // seconds a sound needs from the front to the back
const HISTORY = 24;    // levels on that way

const TEAL = [0.1, 0.92, 0.74];
const MARIGOLD = [1.0, 0.5, 0.07];

// ------------------------------------------------------------------ the orb

const orbVertex = /* glsl */`
  uniform float uVoice[${HISTORY}];
  uniform vec2 uFront;
  varying vec3 vSpot;
  varying vec3 vTurned;
  varying vec3 vView;
  void main() {
    vSpot = normalize(position);
    float way = acos(clamp(dot(normalize(vSpot.xz + 1e-5), uFront), -1.0, 1.0)) / 3.14159;
    float belt = 1.0 - vSpot.y * vSpot.y;
    // A loud sound also swells the glass a little.
    float swell = uVoice[int(way * ${(HISTORY - 1).toFixed(1)})] * belt * (1.0 - way);
    vec4 seen = modelViewMatrix * vec4(position * (1.0 + 0.045 * swell), 1.0);
    vTurned = normalMatrix * normal;
    vView = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }
`;

const orbFragment = /* glsl */`
  uniform float uVoice[${HISTORY}];  // how loud it was, now in front
  uniform float uHiss[${HISTORY}];
  uniform vec2 uFront;     // the side that looks at the viewer
  uniform float uClock;
  uniform float uAwake;    // it listens
  uniform float uWorks;    // it thinks
  uniform float uDone;     // it has just written the text
  uniform vec3 uTeal;
  uniform vec3 uMarigold;
  varying vec3 vSpot;
  varying vec3 vTurned;
  varying vec3 vView;

  void main() {
    vec3 spot = normalize(vSpot);
    vec2 flat_ = normalize(spot.xz + 1e-5);
    float way = acos(clamp(dot(flat_, uFront), -1.0, 1.0)) / 3.14159;
    float side = sign(flat_.x * uFront.y - flat_.y * uFront.x);
    float belt = 1.0 - spot.y * spot.y;

    float place = way * ${(HISTORY - 1).toFixed(1)};
    int i = int(place);
    int next = min(i + 1, ${HISTORY - 1});
    float voice = mix(uVoice[i], uVoice[next], fract(place)) * (1.0 - 0.75 * way);
    float hiss = mix(uHiss[i], uHiss[next], fract(place)) * (1.0 - 0.8 * way);

    // Every line swings like the pen of a recorder, most of all around the middle, and a little faster to
    // one side than to the other.
    float run = way * 3.14159 * (1.0 + 0.16 * side);
    float swing = voice * (0.95 * sin(run * 9.0 - uClock * 11.0 + spot.y * 2.2) + 0.55 * sin(run * 17.0 - uClock * 19.0 - spot.y * 5.0))
      + hiss * 0.36 * sin(run * 58.0 - uClock * 41.0 + spot.y * 23.0);
    float field = asin(clamp(spot.y, -1.0, 1.0)) * 11.5 + swing * belt * belt * 1.35 + 0.5;
    Surface s = surface(normalize(vTurned), normalize(vView), vec3(0.0), field, gradient(field), 1.0);

    vec3 light = s.light * mix(0.62, 1.0, uAwake);
    float loud = clamp(voice + hiss * 0.5, 0.0, 1.0);
    vec3 warm = mix(uTeal, uMarigold, smoothstep(0.15, 0.75, loud));
    float heart_ = pow(belt, 3.0);
    light += warm * loud * heart_ * (s.lines * 2.3 + 0.10) * uAwake;
    light += uTeal * uAwake * (0.035 + 0.16 * s.lines) * belt;
    // While it thinks, two lights run around it.
    float chase = pow(0.5 + 0.5 * cos(way * side * 6.28318 - uClock * 9.0), 7.0);
    light += mix(uTeal, uMarigold, chase) * chase * uWorks * (s.lines * 2.4 + 0.09) * (0.25 + 0.75 * belt);
    light += uTeal * uDone * (s.lines * 1.2 + 0.08);
    gl_FragColor = vec4(develop(light), 1.0);
    #include <colorspace_fragment>
  }
`;

// ------------------------------------------------------------------ the keyboard

const PITCH = 2.5;
const GAP = 0.26;
const TALL = 1.05;

// The widths of the keys, from the right edge to the left and from the front row to the back. The first one
// is the key that is held.
const EDGE = 0.8;
const ROWS = [
  [1.6, 1.25, 1.25, 1.25, 2.4],
  [2.6, 1, 1, 1, 1, 1],
  [2.2, 1, 1, 1, 1, 1],
  [1.4, 1, 1, 1, 1, 1, 1],
];
// The arrows stand beside it: column and row.
const ARROWS = [[1.55, 0], [2.55, 0], [3.55, 0], [2.55, 1]];

const keycap = (width, { depth = TALL } = {}) => plate({
  width: width * PITCH - GAP, height: PITCH - GAP, depth, corner: 0.5, edge: 0.3, spacing: 0.165, detail: 6, back: false,
});

function layout() {
  const keys = [];
  ROWS.forEach((widths, row) => {
    let right = EDGE;
    widths.forEach((width, i) => {
      if (row || i) keys.push({ width, x: (right - width / 2) * PITCH, y: row * PITCH });
      right -= width;
    });
  });
  ARROWS.forEach(([column, row]) => keys.push({ width: 1, x: column * PITCH, y: row * PITCH }));
  return keys;
}

const heldVertex = /* glsl */`
  attribute float aField;
  varying float vField;
  varying vec3 vPoint;
  varying vec3 vTurned;
  varying vec3 vView;
  void main() {
    vField = aField;
    vPoint = position;
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    vTurned = normalMatrix * normal;
    vView = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }
`;

const heldFragment = /* glsl */`
  uniform float uHeld;
  uniform vec3 uMarigold;
  uniform vec2 uName;      // half the size of the lettering
  varying float vField;
  varying vec3 vPoint;
  varying vec3 vTurned;
  varying vec3 vView;
  void main() {
    vec3 n = normalize(vTurned);
    // The lines make room for the name of the key.
    vec2 away = abs(vPoint.xy) - uName;
    float free = length(max(away, 0.0)) + min(max(away.x, away.y), 0.0);
    ink = smoothstep(0.0, 0.1, free);
    Surface s = surface(n, normalize(vView), vec3(0.0), vField, gradient(vField), 1.0);
    vec3 light = s.light + uMarigold * uHeld * (s.lines * 1.9 + 0.10);
    gl_FragColor = vec4(develop(light), 1.0);
    #include <colorspace_fragment>
  }
`;

/** The name on the key. Its own light: it glows with the key. */
function lettering(text, height) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const context = canvas.getContext('2d');
  context.fontStretch = 'expanded';
  context.font = "500 146px 'Anybody', sans-serif";
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#ffffff';
  context.fillText(text, 256, 100);
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  return new Mesh(
    new PlaneGeometry((height * canvas.width) / canvas.height, height),
    new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
  );
}

// ------------------------------------------------------------------ the act

export async function createVoice({ light = false } = {}) {
  await typeface('Anybody');
  const scene = new Scene();

  const live = {
    uVoice: { value: new Array(HISTORY).fill(0) },
    uHiss: { value: new Array(HISTORY).fill(0) },
    uFront: { value: new Vector2(0, 1) },
    uClock: { value: 0 },
    uAwake: { value: 0 },
    uWorks: { value: 0 },
    uDone: { value: 0 },
    uTeal: { value: new Vector3(...TEAL) },
    uMarigold: { value: new Vector3(...MARIGOLD) },
  };
  const glass = lacquerMaterial({ palette: 'voice', uniforms: live, vertex: orbVertex, fragment: orbFragment });
  const orb = new Mesh(new SphereGeometry(RADIUS, light ? 72 : 128, light ? 48 : 84), glass);
  scene.add(orb);

  // The board lies flat, its keys look up. The orb hangs over the key and throws its light on the others.
  const board = new Group();
  board.rotation.x = -Math.PI / 2;
  scene.add(board);
  const lamp = { uLamp: { value: new Color(0, 0, 0) }, uFoot: { value: new Vector2(0, 2.2) } };
  const keys = machineMaterial({
    palette: 'keys',
    uniforms: lamp,
    extra: /* glsl */`
      vec2 off = vPoint.xy - uFoot;
      light += uLamp * exp(-dot(off, off) * 0.012) * (0.72 * s.lines + 0.035 + 0.25 * s.facing);
    `,
    transparent: true,
  });
  keys.fragmentShader = keys.fragmentShader
    .replace('uniform float uGlow;', 'uniform vec3 uLamp;\n  uniform vec2 uFoot;\n  uniform float uGlow;')
    // To the left it dissolves: there are the words of the page.
    .replace('vec4(develop(light), 1.0)', 'vec4(develop(light), smoothstep(-15.0, -5.5, vPoint.x))');
  board.add(new Mesh(assemble([
    ...layout().map(({ width, x, y }) => ({ solid: keycap(width), at: [x, y, 0] })),
    { solid: plate({ width: 30, height: 12.4, depth: 0.7, corner: 1.6, edge: 0.2, spacing: 0.42, detail: 8 }), at: [-3.9, 3.7, -0.95] },
  ]), keys));

  const width = ROWS[0][0];
  const held = { uHeld: { value: 0 }, uName: { value: new Vector2(1.16, 0.5) }, uMarigold: live.uMarigold };
  const heldMaterial = lacquerMaterial({ palette: 'keys', uniforms: held, vertex: heldVertex, fragment: heldFragment });
  const key = new Group();
  key.add(new Mesh(assemble([{ solid: keycap(width) }]), heldMaterial));
  const name = lettering('Ctrl', 0.92);
  name.position.z = TALL / 2 + 0.012;
  key.add(name);
  key.position.set((EDGE - width / 2) * PITCH, 0, 0);
  board.add(key);

  // ---------------------------------------------------------------- what happens when

  let turn = 0;           // which sentence
  let clock = -0.6;       // seconds since its key went down
  const end = ({ lasts }) => BEFORE + lasts + AFTER;
  const whole = (sentence) => end(sentence) + THINKS + READS;

  /** How loud a band is at a moment of the sentence. */
  const level = (values, time) => {
    const place = (time - BEFORE) * pictures;
    if (place < 0 || place > values.length - 1) return 0;
    const i = Math.floor(place);
    return mix(values[i], values[Math.min(values.length - 1, i + 1)], place - i) / 100;
  };

  /**
   * What the page shows and the loudspeaker plays: which sentence it is, what stands in the text field,
   * whether the key is held, and the place in the recording, -1 for silence.
   */
  const heard = { id: '', text: '', stage: 'waits', held: false, file: -1 };

  function tell() {
    const sentence = sentences[turn];
    const said = clock - BEFORE;
    heard.id = sentence.id;
    heard.held = clock >= 0 && clock < end(sentence);
    heard.file = said >= 0 && said < sentence.lasts ? sentence.from + said : -1;
    if (clock < 0) heard.stage = 'waits';
    else if (heard.held) heard.stage = 'listens';
    else heard.stage = clock < end(sentence) + THINKS ? 'works' : 'wrote';
    heard.text = heard.stage === 'wrote'
      ? sentence.written
      : sentence.heard.filter(([, at]) => at <= said).map(([word]) => word).join(' ');
  }

  let track = null;
  let high = 1;           // where the orb is between listening, 0, and waiting, 1
  let speed = 0;
  let depth = 0;          // how far the key is down
  return {
    scene,
    heard,

    plan({ at, view }) {
      track = new Track([
        // Close over the keys first, then up until both are in the picture.
        { at: at('bolo', -0.95), azimuth: -58, elevation: 9, distance: 15, x: -4, y: 0.4, z: -3, fov: 42, roll: -14, shiftX: 0.1, shiftY: 0, narrowX: 0, narrowY: 0.2, fit: 1, room: 1.4 },
        { at: at('bolo', -0.35), azimuth: -40, elevation: 15, distance: 23, x: -1.2, y: 2.2, z: -1.6, roll: -6, shiftX: 0.3 },
        { at: at('bolo', 0.1), azimuth: -26, elevation: 21, distance: 42, x: 0.2, y: 5.1, z: -1.4, fov: 30, roll: 0, shiftX: 0.42, shiftY: 0.05, narrowX: 0, narrowY: 0.42, fit: 1.15 },
        { at: at('bolo', 0.95), azimuth: 13, elevation: 16, distance: 40, shiftX: 0.42 },
        { at: at('bolo', 1.85), azimuth: 30, elevation: 2, distance: 34, y: 7.4, shiftX: 0, shiftY: 0.2, narrowY: 0.34 },
        { at: at('bolo', 2.4), azimuth: 52, elevation: -18, distance: 26, y: 9, roll: 14 },
      ]);
      return [at('bolo', 0.5), at('bolo', 1) + view.height * 1.4];
    },

    isOn: ({ at, head }) => head > at('bolo', -0.95) && head < at('bolo', 2.4),

    draw(stage) {
      const { at, camera, head, delta, state, calm } = stage;
      stage.orbit(track.sample(head));
      const fade = smooth(at('bolo', -0.9), at('bolo', -0.35), head) * (1 - smooth(at('bolo', 1.7), at('bolo', 2.3), head));

      // It begins when somebody arrives, and it is over when he goes.
      const isHere = head > at('bolo', -0.12) && head < at('bolo', 1.12);
      if (!isHere) {
        turn = 0;
        clock = -0.6;
      } else if (calm) {
        // Nothing moves: the text is there.
        clock = end(sentences[turn]) + THINKS + 1;
      } else if (state.playing) {
        clock += delta;
        if (clock > whole(sentences[turn])) {
          turn = (turn + 1) % sentences.length;
          clock = -0.35;
        }
      }
      tell();

      const { voice, hiss } = sentences[turn];
      for (let i = 0; i < HISTORY; i += 1) {
        const then = calm ? BEFORE + 0.5 + i * 0.05 : clock - (i / (HISTORY - 1)) * RUNS;
        live.uVoice.value[i] = level(voice, then);
        live.uHiss.value[i] = level(hiss, then);
      }
      const ease = 1 - Math.exp(-delta * 9);
      const listens = heard.stage === 'listens';
      const works = heard.stage === 'works';
      const since = clock - end(sentences[turn]) - THINKS;
      live.uClock.value = state.time;
      live.uAwake.value = mix(live.uAwake.value, listens || works || calm ? 1 : 0.16, ease);
      live.uWorks.value = mix(live.uWorks.value, works ? 1 : 0, ease);
      live.uDone.value = since > 0 && !calm ? Math.exp(-since * 2.6) : 0;

      // It drops like in the program: on a spring, once past its place.
      const wanted = listens || works || calm || (since > 0 && since < 0.7) ? 0 : 1;
      speed += ((wanted - high) * 95 - speed * 11) * Math.min(delta, 0.03);
      high = calm ? 0 : clamp(high + speed * Math.min(delta, 0.03), -0.3, 1.3);
      const breath = Math.sin(state.time * 0.8) * 0.12;
      orb.position.set(0, 8.1 + high * 2.6 + breath, -1.9);
      orb.scale.setScalar(1 - 0.12 * clamp(high));

      depth = mix(depth, heard.held ? 1 : 0, 1 - Math.exp(-delta * 26));
      key.position.z = -0.5 * depth;
      held.uHeld.value = depth * (0.75 + 0.35 * live.uVoice.value[0]);
      name.material.color.setRGB(mix(0.72, 1, depth), mix(0.68, 0.93, depth), mix(0.64, 0.74, depth));
      name.material.opacity = 0.95 * fade;

      const shine = live.uAwake.value * (0.22 + 0.85 * live.uVoice.value[1]) + live.uWorks.value * 0.3;
      const tint = clamp(live.uVoice.value[1] * 1.2 - 0.2);
      lamp.uLamp.value.setRGB(mix(TEAL[0], MARIGOLD[0], tint) * shine, mix(TEAL[1], MARIGOLD[1], tint) * shine, mix(TEAL[2], MARIGOLD[2], tint) * shine);

      live.uFront.value.set(camera.position.x - orb.position.x, camera.position.z - orb.position.z).normalize();
      [glass, keys, heldMaterial].forEach(({ uniforms }) => {
        uniforms.uFade.value = fade;
      });
      stage.show(scene);
    },

    /** Somebody wants to hear this one now. */
    speak(id) {
      const wanted = sentences.findIndex((sentence) => sentence.id === id);
      if (wanted < 0) return;
      turn = wanted;
      clock = -0.25;
      tell();
    },
  };
}
