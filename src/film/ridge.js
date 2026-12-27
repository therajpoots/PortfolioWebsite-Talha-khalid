// Biosim live: a clean signal in front, and behind it the same signal with more and more of the
// library's own noise, down to 0 dB. The pens stand on the right, where now is; from there every line
// runs to the left, as on a monitor beside a bed. Lines in front hide the lines behind them.

import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DataTexture, DoubleSide, FloatType, Mesh, NearestFilter, Points, RedFormat,
  Scene, ShaderMaterial,
} from 'three';
import { label, showLabels } from './labels.js';
import { shared } from './materials.js';
import { Track, mix, smooth } from './track.js';

const LINES = 22;
const WIDE = 15;       // length of a line and depth of the whole field
const DEEP = 17;
const SHOWN = 560;     // samples on one line
const PACE = 165;      // samples a second

const height = /* glsl */`
  uniform sampler2D uHeights;  // one row per line, worked out anew for every frame
  uniform float uSteps;

  // The signal of a line at a place, both from 0 to 1. Now is at 1.
  float signal(float across, float line) {
    float place = across * uSteps;
    int i = int(place);
    int row = int(line * ${(LINES - 1).toFixed(1)} + 0.5);
    float a = texelFetch(uHeights, ivec2(i, row), 0).r;
    float b = texelFetch(uHeights, ivec2(min(i + 1, int(uSteps)), row), 0).r;
    return mix(a, b, place - float(i));
  }

  vec3 spot(float across, float line, float y) {
    return vec3((across - 0.5) * ${WIDE.toFixed(1)}, y, ${(DEEP * 0.42).toFixed(2)} - line * ${DEEP.toFixed(1)});
  }
`;

const curtainVertex = /* glsl */`
  attribute vec3 aSpot;      // place on the line, which line, 0 = foot 1 = signal
  varying float vAcross;
  ${height}
  void main() {
    vAcross = aSpot.x;
    float y = aSpot.z > 0.5 ? signal(aSpot.x, aSpot.y) : -1.7;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(spot(aSpot.x, aSpot.y, y), 1.0);
  }
`;

const curtainFragment = /* glsl */`
  precision highp float;
  uniform float uFade;
  varying float vAcross;
  void main() {
    float ends = smoothstep(0.0, 0.2, vAcross) * smoothstep(0.0, 0.3, uFade);
    gl_FragColor = vec4(vec3(0.0012, 0.0006, 0.0008), ends);
    #include <colorspace_fragment>
  }
`;

// The line itself, a band of constant width on the edge of the curtain.
const lineVertex = /* glsl */`
  attribute vec3 aSpot;      // place on the line, which line, which side
  uniform vec2 uScreen;
  uniform float uPixel;
  varying float vAcross;
  varying float vLine;
  varying float vSide;
  varying float vTop;
  ${height}
  vec4 at(float across) {
    return projectionMatrix * modelViewMatrix * vec4(spot(across, aSpot.y, signal(across, aSpot.y)), 1.0);
  }
  void main() {
    vAcross = aSpot.x;
    vLine = aSpot.y;
    vec4 here = at(aSpot.x);
    vec4 before = at(max(0.0, aSpot.x - 1.0 / uSteps));
    vec4 after = at(min(1.0, aSpot.x + 1.0 / uSteps));
    vTop = signal(aSpot.x, aSpot.y);
    vec2 way = (after.xy / after.w - before.xy / before.w) * uScreen;
    way = way / max(length(way), 1e-4);
    float half_ = mix(1.15, 0.7, aSpot.y) * uPixel + 1.0;
    vSide = aSpot.z * half_;
    here.xy += vec2(-way.y, way.x) * aSpot.z * half_ * 2.0 / uScreen * here.w;
    here.z -= 0.0004 * here.w;
    gl_Position = here;
  }
`;

const lineFragment = /* glsl */`
  precision highp float;
  uniform float uFade;
  uniform float uPixel;
  varying float vAcross;
  varying float vLine;
  varying float vSide;
  varying float vTop;
  void main() {
    float half_ = mix(1.15, 0.7, vLine) * uPixel;
    float cover = 1.0 - smoothstep(half_ - 0.6, half_ + 0.6, abs(vSide));
    // Fresh ink is bright, old ink fades away to the left.
    float age = 1.0 - vAcross;
    float ink = smoothstep(0.02, 0.3, vAcross) * (0.62 + 1.5 * exp(-age * 16.0));
    vec3 front = vec3(1.0, 0.86, 0.78);
    vec3 back = vec3(0.66, 0.06, 0.10);
    vec3 light = mix(front, back, smoothstep(0.0, 0.7, vLine)) * mix(1.0, 0.45, vLine);
    light *= ink * (1.0 + 0.8 * smoothstep(0.3, 1.2, vTop));
    gl_FragColor = vec4(light * cover * uFade, 0.0);
    #include <colorspace_fragment>
  }
`;

const penVertex = /* glsl */`
  attribute float aLine;
  uniform float uPixel;
  varying float vLine;
  ${height}
  void main() {
    vLine = aLine;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(spot(1.0, aLine, signal(1.0, aLine)), 1.0);
    gl_PointSize = uPixel * mix(22.0, 9.0, aLine);
  }
`;

const penFragment = /* glsl */`
  precision highp float;
  uniform float uFade;
  varying float vLine;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float light = (1.0 - smoothstep(0.16, 0.26, r)) * 1.3 + exp(-r * 4.5) * 0.55 * (1.0 - smoothstep(0.7, 1.0, r));
    vec3 tint = mix(vec3(1.0, 0.72, 0.62), vec3(1.0, 0.10, 0.14), smoothstep(0.0, 0.7, vLine)) * mix(1.0, 0.7, vLine);
    gl_FragColor = vec4(tint * light * uFade, 0.0);
    #include <colorspace_fragment>
  }
`;

const KINDS = ['drift', 'motion', 'hum', 'loss'];

export async function createRidge({ light }) {
  const response = await fetch('/film/signals.json');
  if (!response.ok) throw new Error(`signals.json: ${response.status}`);
  const { samples, unit, signals, noises } = await response.json();
  const names = Object.keys(signals);
  const rows = [...names.flatMap((name) => [signals[name].clean, signals[name].noise]), ...KINDS.map((kind) => noises[kind])];
  const table = rows.map((changes) => {
    let sum = 0;
    return Float32Array.from(changes, (step) => {
      sum += step;
      return sum * unit;
    });
  });

  const steps = light ? 260 : 380;
  const heights = new Float32Array((steps + 1) * LINES);
  const texture = new DataTexture(heights, steps + 1, LINES, RedFormat, FloatType);
  texture.minFilter = NearestFilter;
  texture.magFilter = NearestFilter;

  // What the lines show: from this signal over to that one, and how much of every noise.
  const now = { from: 0, to: 0, blend: 1, run: 0, mixed: 1, kinds: [0, 0, 0, 0] };
  const firstNoise = names.length * 2;

  function draw() {
    const { from, to, blend, run, mixed, kinds } = now;
    const [drift, motion, hum, loss] = kinds;
    for (let line = 0; line < LINES; line += 1) {
      const depth = line / (LINES - 1);
      // From a clean line in front to a signal-to-noise ratio of 0 dB at the back.
      const level = depth * depth;
      const jump = line * 379;
      const lost = loss * smooth(0.02, 0.45, depth);
      for (let i = 0; i <= steps; i += 1) {
        const across = i / steps;
        const at = (((run - (1 - across) * SHOWN) % samples) + samples) % samples;
        const whole = Math.floor(at);
        const part = at - whole;
        const next = whole + 1 === samples ? 0 : whole + 1;
        const read = (row) => table[row][whole] + (table[row][next] - table[row][whole]) * part;
        let value = read(to);
        if (blend < 1) value += (read(from) - value) * (1 - blend);
        if (line > 0) {
          const other = (whole + jump) % samples;
          let noise = 0;
          if (mixed > 0.001) noise += mixed * (table[to + 1][other] * blend + table[from + 1][other] * (1 - blend));
          if (drift > 0.001) noise += drift * table[firstNoise][other];
          if (motion > 0.001) noise += motion * table[firstNoise + 1][other];
          if (hum > 0.001) noise += hum * table[firstNoise + 2][other];
          if (lost > 0.001 && table[firstNoise + 3][other] < 0.5) value *= 1 - lost;
          value += noise * level;
        }
        heights[line * (steps + 1) + i] = value * Math.min(1, across * 7);
      }
    }
    texture.needsUpdate = true;
  }

  const live = {
    uHeights: { value: texture },
    uSteps: { value: steps },
    uFade: { value: 1 },
    uPixel: shared.uPixel,
    uScreen: shared.uScreen,
  };

  // Every row is a dark curtain that hides what is behind it, and the signal as a line on its edge.
  const build = (sides) => {
    const spots = [];
    const index = [];
    for (let row = 0; row < LINES; row += 1) {
      for (let i = 0; i <= steps; i += 1) {
        sides.forEach((side) => spots.push(i / steps, row / (LINES - 1), side));
        if (i < steps) {
          const a = (row * (steps + 1) + i) * 2;
          index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(spots.length), 3));
    geometry.setAttribute('aSpot', new BufferAttribute(new Float32Array(spots), 3));
    geometry.setIndex(index);
    return geometry;
  };
  const glow = { transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, premultipliedAlpha: true };
  const curtain = new Mesh(build([0, 1]), new ShaderMaterial({
    uniforms: live, vertexShader: curtainVertex, fragmentShader: curtainFragment, side: DoubleSide, transparent: true,
  }));
  const lines = new Mesh(build([-1, 1]), new ShaderMaterial({ uniforms: live, vertexShader: lineVertex, fragmentShader: lineFragment, ...glow }));
  const tips = new BufferGeometry();
  tips.setAttribute('position', new BufferAttribute(new Float32Array(LINES * 3), 3));
  tips.setAttribute('aLine', new BufferAttribute(new Float32Array(Array.from({ length: LINES }, (_, i) => i / (LINES - 1))), 1));
  const pens = new Points(tips, new ShaderMaterial({ uniforms: live, vertexShader: penVertex, fragmentShader: penFragment, ...glow }));

  const scene = new Scene();
  [curtain, lines, pens].forEach((thing, i) => {
    thing.frustumCulled = false;
    thing.renderOrder = i;
    scene.add(thing);
  });
  // The level at the back is chosen so that signal and noise are equally strong there.
  const marks = [['clean', 0], ['12 dB', 0.5], ['0 dB', 1]].map(([text, line]) => {
    const sprite = label(text, { size: 14, align: 0 });
    sprite.position.set(WIDE / 2 + 0.7, 0, DEEP * 0.42 - line * DEEP);
    scene.add(sprite);
    return sprite;
  });

  const wanted = { kinds: [0, 0, 0, 0], mixed: 1 };
  let track = null;
  // What the pens of the first and the last line write right now.
  const heard = { clean: 0, spoilt: 0, hum: 0 };
  return {
    scene,
    heard,

    plan({ at, view }) {
      track = new Track([
        // Low between the lines first, then up above them.
        { at: at('biosim', -0.9), azimuth: -84, elevation: 3, distance: 30, x: -2, y: 0.4, z: -2, fov: 40, roll: -12, shiftX: 0.1, shiftY: 0, narrowX: 0, narrowY: 0.3, fit: 1, room: 2.1 },
        { at: at('biosim', -0.3), azimuth: -62, elevation: 9, distance: 24, x: 0, y: 0, z: -1, roll: -5, shiftX: 0.3 },
        { at: at('biosim', 0.1), azimuth: -42, elevation: 22, distance: 36.5, x: 1.2, y: -0.6, fov: 34, roll: 0, shiftX: 0.38, narrowX: -0.16, narrowY: 0.42, fit: 1.2 },
        { at: at('biosim', 0.95), azimuth: -20, elevation: 32, distance: 36.5, shiftX: 0.38 },
        { at: at('biosim', 1.9), azimuth: -4, elevation: 44, distance: 38, shiftX: 0, shiftY: 0.22, narrowX: 0, narrowY: 0.36 },
        { at: at('biosim', 2.5), azimuth: 12, elevation: 62, distance: 42, roll: 12 },
      ]);
      return [at('biosim', 0.5), at('biosim', 1) + view.height * 1.5];
    },

    isOn: ({ at, head }) => head > at('biosim', -0.9) && head < at('biosim', 2.5),

    draw(stage) {
      const { at, camera, view, head, delta, state } = stage;
      stage.orbit(track.sample(head));
      const fade = smooth(at('biosim', -0.8), at('biosim', -0.1), head) * (1 - smooth(at('biosim', 1.75), at('biosim', 2.35), head));
      live.uFade.value = fade;
      const ease = 1 - Math.exp(-delta * 4);
      now.blend = now.blend > 0.995 ? 1 : mix(now.blend, 1, ease);
      now.mixed = mix(now.mixed, wanted.mixed, ease);
      now.kinds = now.kinds.map((amount, i) => mix(amount, wanted.kinds[i], ease));
      if (state.playing) now.run = (now.run + delta * PACE) % samples;
      draw();
      heard.clean = heights[steps];
      heard.spoilt = heights.at(-1);
      heard.hum = now.kinds[2];
      scene.updateMatrixWorld(true);
      showLabels(marks, camera, view, fade * smooth(at('biosim', -0.2), at('biosim', 0.1), head) * now.mixed);
      stage.show(scene);
    },

    /** Changes to another signal of the library. */
    show(name) {
      const row = names.indexOf(name) * 2;
      if (row < 0 || row === now.to) return;
      now.from = now.to;
      now.to = row;
      now.blend = 0;
    },

    /** Lays one kind of noise over the signal, or with "all" the mix that belongs to it. */
    spoil(name) {
      const kind = KINDS.indexOf(name);
      wanted.mixed = kind < 0 ? 1 : 0;
      wanted.kinds = KINDS.map((_, i) => (i === kind ? 1 : 0));
    },
  };
}
