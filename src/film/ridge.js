// Biosim in one picture: a clean signal in front, and behind it the same signal with more and
// more of the library's own noise, down to 0 dB. Lines in front hide the lines behind them.

import {
  BufferAttribute, BufferGeometry, DataTexture, DoubleSide, FloatType, LineSegments, Mesh, NearestFilter, RedFormat, Scene,
  ShaderMaterial, Vector2,
} from 'three';
import { shared } from './materials.js';
import { mix } from './track.js';

const LINES = 26;

const vertex = /* glsl */`
  attribute vec3 aSpot;      // sample 0..1, line 0..1, 0 = foot 1 = signal
  uniform sampler2D uSignals;
  uniform vec2 uSize;        // samples, rows
  uniform vec2 uRows;        // from row, to row
  uniform float uBlend;
  uniform float uRun;
  varying float vTop;
  varying float vLine;
  varying float vAcross;

  float read(float sample_, float row) {
    float place = mod(sample_, uSize.x);
    float whole = floor(place);
    float a = texelFetch(uSignals, ivec2(int(whole), int(row)), 0).r;
    float b = texelFetch(uSignals, ivec2(int(mod(whole + 1.0, uSize.x)), int(row)), 0).r;
    return mix(a, b, place - whole);
  }

  void main() {
    float at = aSpot.x * 560.0 + uRun;
    float clean = mix(read(at, uRows.x), read(at, uRows.y), uBlend);
    float jump = floor(aSpot.y * 25.0 + 0.5) * 379.0;
    float noise = mix(read(at * 1.0 + jump, uRows.x + 1.0), read(at * 1.0 + jump, uRows.y + 1.0), uBlend);
    // From a clean line in front to a signal-to-noise ratio of 0 dB at the back.
    float level = aSpot.y * aSpot.y;
    float height = clean + noise * level;
    float window_ = smoothstep(0.0, 0.10, aSpot.x) * (1.0 - smoothstep(0.90, 1.0, aSpot.x));
    height *= window_;
    vTop = height;
    vLine = aSpot.y;
    vAcross = aSpot.x;
    float y = aSpot.z > 0.5 ? height : -1.6;
    vec4 seen = modelViewMatrix * vec4((aSpot.x - 0.5) * 17.0, y, -aSpot.y * 15.0, 1.0);
    gl_Position = projectionMatrix * seen;
  }
`;

const lineFragment = /* glsl */`
  precision highp float;
  uniform float uFade;
  varying float vLine;
  varying float vAcross;
  void main() {
    float ends = smoothstep(0.02, 0.24, vAcross) * (1.0 - smoothstep(0.86, 1.0, vAcross));
    vec3 front = vec3(1.0, 0.86, 0.78);
    vec3 back = vec3(0.62, 0.06, 0.10);
    vec3 light = mix(front, back, smoothstep(0.0, 0.7, vLine)) * mix(1.0, 0.42, vLine) * ends * uFade;
    gl_FragColor = vec4(light, 1.0);
    #include <colorspace_fragment>
  }
`;

const curtainFragment = /* glsl */`
  precision highp float;
  uniform float uFade;
  varying float vAcross;
  void main() {
    float ends = smoothstep(0.0, 0.2, vAcross) * (1.0 - smoothstep(0.86, 1.0, vAcross)) * smoothstep(0.0, 0.3, uFade);
    gl_FragColor = vec4(vec3(0.0012, 0.0006, 0.0008), ends);
    #include <colorspace_fragment>
  }
`;

export async function createRidge({ light }) {
  const response = await fetch('/film/signals.json');
  if (!response.ok) throw new Error(`signals.json: ${response.status}`);
  const { samples, unit, signals } = await response.json();
  const names = Object.keys(signals);
  const table = new Float32Array(samples * names.length * 2);
  names.forEach((name, row) => {
    ['clean', 'noise'].forEach((part, k) => {
      let sum = 0;
      signals[name][part].forEach((step, i) => {
        sum += step;
        table[(row * 2 + k) * samples + i] = sum * unit;
      });
    });
  });
  const texture = new DataTexture(table, samples, names.length * 2, RedFormat, FloatType);
  texture.minFilter = NearestFilter;
  texture.magFilter = NearestFilter;
  texture.needsUpdate = true;

  const live = {
    uSignals: { value: texture },
    uSize: { value: new Vector2(samples, names.length * 2) },
    uRows: { value: new Vector2(0, 0) },
    uBlend: { value: 1 },
    uRun: { value: 0 },
    uFade: { value: 1 },
    uTime: shared.uTime,
  };

  // Each row is a dark curtain that hides what is behind it, and the signal as a line on its edge.
  const steps = light ? 340 : 640;
  const curtainSpots = [];
  const curtainIndex = [];
  const lineSpots = [];
  const lineIndex = [];
  for (let row = 0; row < LINES; row += 1) {
    const depth = row / (LINES - 1);
    for (let i = 0; i <= steps; i += 1) {
      const across = i / steps;
      curtainSpots.push(across, depth, 0, across, depth, 1);
      lineSpots.push(across, depth, 1);
      if (i < steps) {
        const a = (row * (steps + 1) + i) * 2;
        curtainIndex.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        const b = row * (steps + 1) + i;
        lineIndex.push(b, b + 1);
      }
    }
  }
  const build = (spots, index) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(spots.length), 3));
    geometry.setAttribute('aSpot', new BufferAttribute(new Float32Array(spots), 3));
    geometry.setIndex(index);
    return geometry;
  };

  const scene = new Scene();
  const curtain = new Mesh(build(curtainSpots, curtainIndex), new ShaderMaterial({
    uniforms: live, vertexShader: vertex, fragmentShader: curtainFragment, side: DoubleSide, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2,
  }));
  const lines = new LineSegments(build(lineSpots, lineIndex), new ShaderMaterial({
    uniforms: live, vertexShader: vertex, fragmentShader: lineFragment,
  }));
  curtain.frustumCulled = false;
  lines.frustumCulled = false;
  scene.add(curtain, lines);

  return {
    scene,
    show(name) {
      const row = names.indexOf(name) * 2;
      if (row < 0 || row === live.uRows.value.y) return;
      live.uRows.value.x = live.uRows.value.y;
      live.uRows.value.y = row;
      live.uBlend.value = 0;
    },
    update({ fade, delta, calm }) {
      live.uFade.value = fade;
      live.uBlend.value = mix(live.uBlend.value, 1, 1 - Math.exp(-delta * 5));
      if (!calm) live.uRun.value = (live.uRun.value + delta * 58) % samples;
    },
  };
}
