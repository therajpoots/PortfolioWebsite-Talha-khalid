// Act three: the papers as mountains. The height of a summit is the impact factor of the journal,
// one contour line per point. The rings are superellipses, the same curve as every corner on the
// page. The range is as long as the list of papers: a new paper is a new mountain at its end.

import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Mesh, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, Vector4,
} from 'three';
import { contour } from './shaders.js';
import { shared } from './materials.js';
import { nextPicture } from './solids.js';
import { DEGREES, Track, clamp, mix, project, smooth } from './track.js';

const HEIGHT = 0.19; // scene units per point of impact factor

// ------------------------------------------------------------------ where the mountains stand

/** A number from 0 to 1 that belongs to a paper, so that its mountain never changes its shape. */
function chance(name, salt) {
  let value = 2166136261 ^ salt;
  for (let i = 0; i < name.length; i += 1) value = Math.imul(value ^ name.charCodeAt(i), 16777619);
  return ((value ^ (value >>> 13)) >>> 0) / 4294967296;
}

const TURNS = ['side', 'above', 'below', 'around'];

function layOut(papers) {
  const highest = Math.max(...papers.map(({ factor }) => factor ?? 0));
  let z = -0.6;
  let before = 0;
  return papers.map(({ doi, factor }, i) => {
    const height = factor ?? 0;
    const top = height * HEIGHT;
    const width = height ? 1.25 + height * 0.062 : 1.5;
    // So far apart that the camera has passed one summit before it stops at the next, and that no
    // mountain stands on the slope of another.
    z -= Math.max(0.92 * (5 + top * 1.5) + 0.55, before * 2.7 + width * 1.2);
    before = width;
    return {
      height,
      width,
      top: new Vector3(6.2 + 1.8 * chance(doi, 1), top, z),
      turn: mix(-0.85, 0.85, chance(doi, 2)),
      stretch: mix(0.88, 1.18, chance(doi, 3)),
      power: mix(2.5, 3.2, chance(doi, 4)),
      shot: height === highest ? 'climb' : height ? TURNS[i % TURNS.length] : 'above',
    };
  });
}

// Ways to look at a summit. `t` runs from 0 to 1 while its paper is open. Each returns the place of
// the camera, the point it looks at and its roll in degrees.
const SHOTS = {
  side({ top }, t) {
    const away = 5 + top.y * 1.5;
    return {
      px: top.x - away * mix(0.44, 0.54, t), py: Math.max(1.25, top.y * 0.72 + 1.05) + t * 0.25, pz: top.z + away * mix(0.92, 0.8, t),
      x: top.x - away * 0.06, y: Math.max(0.25, top.y * 0.56), z: top.z, roll: mix(-5, 3, t),
    };
  },
  // As on a map: the contour rings from the air.
  above({ top, width }, t) {
    return {
      px: top.x + mix(-1.5, 0.6, t), py: top.y + 1.9 + width * 2.2, pz: top.z + mix(3.4, 2.4, t),
      x: top.x, y: top.y * 0.3, z: top.z, roll: mix(16, -14, t),
    };
  },
  // From the foot of the mountain, close to the ground.
  below({ top }, t) {
    const away = 3.6 + top.y * 1.35;
    return {
      px: top.x - away * mix(0.5, 0.28, t), py: mix(0.5, 0.62, t), pz: top.z + away * mix(1.0, 0.86, t),
      x: top.x, y: top.y * 0.72, z: top.z, roll: mix(4, -6, t),
    };
  },
  around({ top }, t) {
    const away = 4.6 + top.y * 1.35;
    const angle = mix(-52, 34, t) * DEGREES;
    return {
      px: top.x + away * Math.sin(angle), py: top.y * 0.9 + 0.9, pz: top.z + away * Math.cos(angle),
      x: top.x, y: top.y * 0.5, z: top.z, roll: mix(8, -8, t),
    };
  },
  // The highest one: up along its flank until the summit lies below.
  climb({ top }, t) {
    const rise = smooth(0.15, 1, t);
    const away = mix(15, 5.2, rise);
    return {
      px: top.x - away * 0.52, py: mix(0.9, top.y + 3.4, rise), pz: top.z + away * 0.86,
      x: top.x, y: mix(top.y * 0.62, top.y * 0.86, rise), z: top.z, roll: mix(-6, 4, t),
    };
  },
};

// ------------------------------------------------------------------ the ground

const landscape = (count) => /* glsl */`
  uniform vec4 uPeak[${count}];   // x, z, height in points, width
  uniform vec4 uRing[${count}];   // cos, sin, stretch, exponent

  // Height in points of impact factor. The profile is an exponential curve, like Mount Fuji's.
  float softMax(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (a - b) / k, 0.0, 1.0);
    return mix(b, a, h) + k * h * (1.0 - h);
  }

  float ground(vec2 p) {
    float rolling = 0.55 + 0.45 * sin(p.x * 0.42 + 1.7 * sin(p.y * 0.21)) * sin(p.y * 0.37 + 0.8 * sin(p.x * 0.3));
    float height = rolling * 0.9;
    float calm = 1.0;
    float tallest = 0.0;
    for (int i = 0; i < ${count}; i++) {
      vec4 peak = uPeak[i];
      vec2 d = p - peak.xy;
      float far = length(d) / peak.w;
      if (far > 6.0) continue;
      vec4 ring = uRing[i];
      d = vec2(ring.x * d.x + ring.y * d.y, ring.x * d.y - ring.y * d.x);
      // The foot of a mountain is less regular than its summit.
      d += peak.w * 0.10 * smoothstep(0.3, 2.0, far) * vec2(sin(d.y * 1.1 + peak.x), sin(d.x * 1.3 + peak.x * 5.0));
      d = abs(d) / (peak.w * vec2(ring.z, 1.0 / ring.z)) + 1e-4;
      float r = pow(pow(d.x, ring.w) + pow(d.y, ring.w), 1.0 / ring.w);
      float shape = exp(-1.55 * (sqrt(r * r + 0.012) - 0.1095)) * (1.0 - smoothstep(4.6, 5.8, far));
      tallest = max(tallest, peak.z * shape);
      calm *= 1.0 - smoothstep(0.02, 0.35, shape) * step(0.5, peak.z);
    }
    // A soft crease where mountain and plain meet; it vanishes at the summits, whose height is exact.
    return softMax(tallest, height * calm, 0.55 * calm + 0.0001);
  }
`;

const landVertex = (count) => /* glsl */`
  attribute float aSink;     // a summit's own mesh gives way where another summit is closer
  uniform vec2 uShift;       // the plain travels with the camera
  uniform float uPlain;
  varying vec2 vPlace;
  varying vec3 vSeen;
  ${landscape(count)}
  void main() {
    vPlace = vec2(position.x, position.z) + uShift * uPlain;
    float sink = aSink;
    // The plain gives way where a summit has its own, finer mesh.
    for (int i = 0; i < ${count}; i++) {
      float away = length(vPlace - uPeak[i].xy) / uPeak[i].w;
      sink = max(sink, uPlain * step(0.5, uPeak[i].z) * clamp((3.6 - away) * 2.0, 0.0, 1.0) * 0.35);
    }
    vec3 raised = vec3(vPlace.x, ground(vPlace) * ${HEIGHT.toFixed(3)} - sink, vPlace.y);
    vec4 seen = modelViewMatrix * vec4(raised, 1.0);
    vSeen = seen.xyz;
    gl_Position = projectionMatrix * seen;
  }
`;

const landFragment = (count) => /* glsl */`
  precision highp float;
  ${contour}
  uniform float uPixel;
  uniform float uFade;
  uniform vec4 uNow;               // the open paper: x, z, light, width
  uniform float uTop;              // and its height
  uniform float uWords;            // 1 where the list stands on the left: the lines behind it go dim
  uniform vec2 uScreen;
  uniform float uTime;
  uniform vec3 uSun;
  uniform vec3 uEye;
  varying vec2 vPlace;
  varying vec3 vSeen;
  ${landscape(count)}

  void main() {
    float height = ground(vPlace);
    float away = length(vSeen);
    // Normal from the exact height, not from the mesh: how it changes from pixel to pixel.
    vec2 px = dFdx(vPlace);
    vec2 py = dFdy(vPlace);
    float hx = dFdx(height);
    float hy = dFdy(height);
    float area = px.x * py.y - px.y * py.x;
    vec2 rise = vec2(hx * py.y - hy * px.y, hy * px.x - hx * py.x) / (abs(area) < 1e-9 ? 1e-9 : area);
    vec3 n = normalize(vec3(-rise.x * ${HEIGHT.toFixed(3)}, 1.0, -rise.y * ${HEIGHT.toFixed(3)}));
    vec3 world = vec3(vPlace.x, height * ${HEIGHT.toFixed(3)}, vPlace.y);
    vec3 view = normalize(uEye - world);

    // On the outline of a mountain the height changes too fast from pixel to pixel to mean anything:
    // where the mesh is seen edge-on, lines and light fade out instead of sparkling.
    float facing = max(dot(n, view), 0.0);
    float steady = smoothstep(0.01, 0.06, abs(dot(normalize(cross(dFdx(vSeen), dFdy(vSeen))), normalize(vSeen))));
    float slope = gradient(height);
    float minor = isoline(height, slope, 1.05 * uPixel) * steady;
    float major = isoline(height / 5.0, slope / 5.0, 1.9 * uPixel) * steady;

    float level = clamp(height / 42.9, 0.0, 1.0);
    vec3 low = vec3(0.20, 0.10, 0.42);
    vec3 middle = vec3(1.0, 0.20, 0.17);
    vec3 high = vec3(1.0, 0.70, 0.36);
    vec3 ink = mix(mix(low, middle, smoothstep(0.02, 0.22, level)), high, smoothstep(0.18, 0.72, level));

    float sun = max(dot(n, uSun), 0.0) * steady;
    float graze = pow(1.0 - facing, 3.0);
    vec3 light = vec3(0.0010, 0.0008, 0.0022) + ink * 0.0045;
    float rise_ = 1.0 + 2.4 * smoothstep(0.32, 0.9, level);
    light += ink * minor * (0.20 + 0.85 * sun) * rise_;
    light += mix(ink, vec3(1.0, 0.86, 0.72), 0.45) * major * (0.30 + 1.0 * sun) * rise_;
    float lit = smoothstep(0.50, 0.95, sun);
    light += vec3(0.30, 0.10, 0.40) * graze * 0.010 + vec3(1.0, 0.34, 0.14) * lit * (0.05 + 0.55 * graze);

    // The summit in question: a wave of light climbs its contours.
    vec2 off = (vPlace - uNow.xy) / uNow.w;
    float mine = exp(-dot(off, off) * 0.55) * uNow.z;
    float climb = fract(uTime * 0.16) * 1.25;
    float rung = (height / max(uTop, 1.0) - climb) * 7.0;
    float band = exp(-rung * rung);

    // No impact factor: a flat ring in the ground. Its slope is worked out by hand, because the
    // graphics card cannot take differences between pixels inside a loop.
    float flat_ = 0.0;
    for (int i = 0; i < ${count}; i++) {
      if (uPeak[i].z > 0.5) continue;
      vec2 d = (vPlace - uPeak[i].xy) / uPeak[i].w;
      vec2 q = d * d;
      float r = sqrt(sqrt(dot(q, q))) + 1e-4;
      if (r > 1.1) continue;
      vec2 up = d * q / (r * r * r * uPeak[i].w);
      float slope3 = 3.0 * length(vec2(dot(up, px), dot(up, py)));
      flat_ = max(flat_, isoline(r * 3.0, slope3, 1.4 * uPixel) * (1.0 - smoothstep(0.98, 1.02, r)));
    }
    light += high * mine * max(minor, major) * (0.35 + 1.5 * band);
    light += high * flat_ * (0.35 + mine * 0.9);

    float haze = 1.0 - exp(-away * 0.017);
    vec3 dusk = vec3(0.0120, 0.0024, 0.0070);
    light = mix(light, dusk, haze * haze * 0.92);
    light *= uFade * mix(1.0, 0.10 + 0.90 * smoothstep(0.26, 0.50, gl_FragCoord.x / uScreen.x), uWords);
    light = light * (1.0 + light * 0.10) / (1.0 + light * 0.75);
    gl_FragColor = vec4(light, 1.0);
    #include <colorspace_fragment>
  }
`;

const skyVertex = /* glsl */`
  varying vec2 vPlace;
  void main() {
    vPlace = position.xy;
    gl_Position = vec4(position.xy, 0.99999, 1.0);
  }
`;

const skyFragment = /* glsl */`
  precision highp float;
  ${contour}
  uniform float uPixel;
  uniform float uFade;
  uniform vec2 uDawn;      // where the sun is on the screen
  uniform float uAspect;
  uniform float uHorizon;
  uniform float uLean;
  varying vec2 vPlace;
  void main() {
    vec2 d = (vPlace - uDawn) * vec2(uAspect, 1.0);
    // Superelliptic halos: contours of equal brightness around the sun.
    float r = pow(pow(abs(d.x) * 0.72, 2.6) + pow(abs(d.y), 2.6), 1.0 / 2.6);
    float glow = exp(-r * 2.1);
    float field = r * 9.0;
    float rings = isoline(field, gradient(field), 1.0 * uPixel) * exp(-r * 1.7);
    float band = exp(-abs(vPlace.y - uHorizon + vPlace.x * uAspect * uLean) * 5.0);
    vec3 light = vec3(0.42, 0.018, 0.040) * glow * 0.30 + vec3(1.0, 0.20, 0.055) * pow(glow, 3.0) * 0.40;
    light += vec3(1.0, 0.62, 0.30) * pow(glow, 12.0) * 0.60;
    light += vec3(1.0, 0.30, 0.16) * rings * 0.07;
    light += vec3(0.34, 0.03, 0.09) * band * 0.045;
    gl_FragColor = vec4(light * uFade, 0.0);
    #include <colorspace_fragment>
  }
`;

// How far away a place is from a summit, measured in widths of the mountain.
const remote = (site, x, z) => Math.sqrt((x - site.top.x) ** 2 + (z - site.top.z) ** 2) / site.width;

// A disc around one summit. Its rows are the superelliptic rings themselves, close together at the
// top. Discs overlap: where another summit is closer, this one gives way to the finer mesh there.
function summitGeometry(site, others, rows, columns) {
  const reach = 4.4;
  const points = new Float32Array((rows + 1) * columns * 3);
  const sink = new Float32Array((rows + 1) * columns);
  const index = new Uint16Array(rows * columns * 6);
  let [spot, corner] = [0, 0];
  const [cos, sin] = [Math.cos(site.turn), Math.sin(site.turn)];
  for (let row = 0; row <= rows; row += 1) {
    const ring = reach * (row / rows) ** 1.35;
    for (let column = 0; column < columns; column += 1) {
      const angle = (column / columns) * Math.PI * 2;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const radius = ring / (Math.abs(c) ** site.power + Math.abs(s) ** site.power) ** (1 / site.power);
      const x = c * radius * site.width * site.stretch;
      const z = (s * radius * site.width) / site.stretch;
      const [px, pz] = [site.top.x + cos * x - sin * z, site.top.z + sin * x + cos * z];
      let closest = 9;
      for (let i = 0; i < others.length; i += 1) closest = Math.min(closest, remote(others[i], px, pz));
      points[spot * 3] = px;
      points[spot * 3 + 2] = pz;
      sink[spot] = 0.35 * clamp((remote(site, px, pz) - closest) * 2);
      spot += 1;
      if (row < rows) {
        const next = (column + 1) % columns;
        const [a, b] = [row * columns + column, row * columns + next];
        index.set([a, b, a + columns, b, b + columns, a + columns], corner);
        corner += 6;
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(points, 3));
  geometry.setAttribute('aSink', new BufferAttribute(sink, 1));
  geometry.setIndex(new BufferAttribute(index, 1));
  return geometry;
}

export async function createRange({ papers, light }) {
  const sites = layOut(papers);
  // The shaders know only the mountains around the camera, however long the range is, and the
  // highest of all, which shows from afar.
  const around = Math.min(sites.length, light ? 5 : 7);
  const count = around + 1;
  const summit = sites.findIndex(({ shot }) => shot === 'climb');

  const live = {
    uPixel: shared.uPixel,
    uTime: shared.uTime,
    uFade: { value: 1 },
    uNow: { value: new Vector4(0, 1e4, 0, 1) },
    uTop: { value: 1 },
    uWords: { value: 0 },
    uScreen: shared.uScreen,
    uSun: { value: new Vector3(0.35, 0.42, -0.84).normalize() },
    uEye: { value: new Vector3() },
    uPeak: { value: Array.from({ length: count }, () => new Vector4(0, 1e4, 0, 1)) },
    uRing: { value: Array.from({ length: count }, () => new Vector4(1, 0, 1, 3)) },
    uShift: { value: new Vector2() },
    uDawn: { value: new Vector2() },
    uAspect: { value: 1 },
    uHorizon: { value: 0 },
    uLean: { value: 0 },
  };

  const scene = new Scene();
  const sky = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: live, vertexShader: skyVertex, fragmentShader: skyFragment, transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
  }));
  // The sky comes last and only where no ground is.
  sky.frustumCulled = false;
  scene.add(sky);

  const land = (geometry, plain) => {
    const mesh = new Mesh(geometry, new ShaderMaterial({
      uniforms: { ...live, uPlain: { value: plain } }, vertexShader: landVertex(count), fragmentShader: landFragment(count),
    }));
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const cell = light ? 1.3 : 0.92;
  const [across, deep] = [110, 110].map((size) => Math.round(size / cell));
  const plain = new PlaneGeometry(across * cell, deep * cell, across, deep);
  plain.rotateX(-Math.PI / 2);
  plain.setAttribute('aSink', new BufferAttribute(new Float32Array(plain.attributes.position.count), 1));
  land(plain, 1).renderOrder = 100;
  const raised = sites.filter((site) => site.height);
  for (const site of raised) {
    await nextPicture();
    const others = raised.filter((other) => other !== site);
    site.mesh = land(summitGeometry(site, others, light ? 44 : 72, light ? 52 : 72), 0);
  }

  /** Tells the shaders which mountains are near. The last ones rise out of the plain as one comes closer. */
  function survey(active) {
    const first = clamp(Math.floor(active) - 1, 0, sites.length - around);
    const near = Array.from({ length: around }, (_, k) => first + k);
    if (!near.includes(summit)) near.push(summit);
    live.uPeak.value.forEach((peak) => peak.set(0, 1e4, 0, 1));
    near.forEach((index, slot) => {
      const { top, height, width, turn, stretch, power } = sites[index];
      const grown = index === summit ? 1 : 1 - smooth(around - 3, around - 2, index - Math.max(0, active));
      live.uPeak.value[slot].set(top.x, top.z, height * grown, width);
      live.uRing.value[slot].set(Math.cos(turn), Math.sin(turn), stretch, power);
    });
    sites.forEach((site, index) => {
      if (!site.mesh) return;
      site.mesh.visible = near.includes(index);
      // Front to back, so that the card does not paint what is hidden anyway.
      site.mesh.renderOrder = Math.abs(index - active - 0.2);
    });
    const open = Math.round(active);
    if (open >= 0) {
      const { top, height, width } = sites[open];
      live.uNow.value.set(top.x, top.z, 1 - smooth(0.3, 0.5, Math.abs(active - open)), width);
      live.uTop.value = height;
    } else {
      live.uNow.value.z = 0;
    }
  }

  const dawn = new Vector3();
  let track = null;
  return {
    scene,

    plan({ at, top, span }) {
      const start = top('range');
      const step = span('range') / sites.length;
      const keys = [
        { at: at('papers', -0.62), px: -4.5, py: 7.6, pz: 13, x: 3, y: 21, z: -20, fov: 44, roll: -10, shiftX: 0.1, shiftY: 0, narrowX: 0.05, narrowY: 0.1, active: -1 },
        { at: at('papers', 0.1), px: -4.2, py: 4.6, pz: 7, x: 4.5, y: 4.2, z: -30, roll: -3, shiftX: 0.24, narrowY: 0.24 },
        { at: at('papers', 0.95), px: -2.6, py: 3.2, pz: 0, x: 5.2, y: 2.0, z: -22, roll: 3, shiftX: 0.3 },
      ];
      sites.forEach((site, i) => {
        const last = i === sites.length - 1;
        const stops = site.shot === 'climb' ? [[0.12, 0], [0.4, 0.4], [0.7, 0.8], [last ? 1 : 0.84, 1]] : [[0.2, 0], [last ? 1 : 0.8, 1]];
        stops.forEach(([part, t]) => {
          keys.push({ at: start + step * (i + part), ...SHOTS[site.shot](site, t), shiftX: 0.36, narrowY: 0.32, active: i });
        });
      });
      const { top: end } = sites.at(-1);
      keys.push({ at: at('pulse', -0.3), px: end.x - 5, py: end.y + 7, pz: end.z + 17, x: end.x, y: end.y + 24, z: end.z - 12, roll: 10, shiftX: 0.2 });
      keys.push({ at: at('pulse', 0.05), px: end.x - 4, py: end.y + 15, pz: end.z + 17, x: end.x, y: end.y + 70, z: end.z - 14, roll: 24, shiftX: 0.2 });
      track = new Track(keys);
      return [at('papers', 0.4), ...sites.map((_, i) => start + step * (i + 0.5))];
    },

    isOn: ({ at, head }) => head > at('papers', -0.62) && head < at('pulse', -0.02),

    draw(stage) {
      const { at, camera, view, state, head } = stage;
      const pose = track.sample(head);
      const roll = pose.roll + state.rush * 5;
      camera.position.set(pose.px + state.leanX * 0.25, pose.py + state.leanY * 0.12, pose.pz);
      camera.up.set(0, 1, 0);
      camera.lookAt(pose.x, pose.y, pose.z);
      camera.rotateY(state.turn * 0.12 * DEGREES);
      camera.rotateZ(roll * DEGREES);
      project(camera, view.narrow ? pose.fov * 1.3 : pose.fov, view, view.narrow ? pose.narrowX : pose.shiftX, view.narrow ? pose.narrowY : pose.shiftY);

      survey(clamp(pose.active, -1, sites.length - 1));
      // The plain moves in whole cells, so that its corners never swim.
      live.uShift.value.set(Math.round((camera.position.x + 6) / cell) * cell, Math.round((camera.position.z - 40) / cell) * cell);
      live.uFade.value = smooth(at('papers', -0.62), at('papers', -0.2), head) * (1 - smooth(at('pulse', -0.5), at('pulse', -0.04), head));
      live.uWords.value = view.narrow ? 0 : smooth(at('range', -0.35), at('range', 0), head);
      live.uEye.value.copy(camera.position);
      live.uAspect.value = view.width / view.height;
      dawn.set(camera.position.x + 31, 5.2, camera.position.z - 117).project(camera);
      live.uDawn.value.set(dawn.x, dawn.y);
      // The glow behind the horizon leans with the camera.
      dawn.set(camera.position.x, 0.4, camera.position.z - 90).project(camera);
      live.uHorizon.value = dawn.y;
      live.uLean.value = Math.tan(roll * DEGREES);
      stage.show(scene);
    },
  };
}
