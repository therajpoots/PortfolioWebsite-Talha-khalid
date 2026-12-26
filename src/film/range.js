// Act three: nine papers as mountains. The height of a summit is the impact factor of the journal,
// one contour line per point. The rings are superellipses, the same curve as every corner on the page.

import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Mesh, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, Vector4,
} from 'three';
import { contour } from './shaders.js';
import { shared } from './materials.js';

const HEIGHT = 0.19; // scene units per point of impact factor

// Where each summit stands: x, z, and the shape of its rings (turn, stretch, exponent). They are so
// far apart that the camera has passed one summit before it stops at the next, see plan().
const SITES = [
  { x: 6.2, z: -9.0, turn: 0.35, stretch: 1.18, power: 2.6 },
  { x: 6.8, z: -16.0, turn: -0.5, stretch: 0.90, power: 3.0 },
  { x: 7.0, z: -25.5, turn: 0.9, stretch: 1.12, power: 2.5 },
  { x: 6.4, z: -30.8, turn: 0.2, stretch: 1.00, power: 3.2 },
  { x: 8.2, z: -37.7, turn: -0.3, stretch: 1.15, power: 2.8 },
  { x: 6.2, z: -46.1, turn: 0.6, stretch: 0.88, power: 2.6 },
  { x: 6.8, z: -53.0, turn: -0.8, stretch: 1.10, power: 3.0 },
  { x: 7.6, z: -61.2, turn: 0.1, stretch: 1.14, power: 2.7 },
  { x: 7.0, z: -77.6, turn: 0.42, stretch: 1.06, power: 2.55 },
];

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
      vec4 ring = uRing[i];
      vec2 d = p - peak.xy;
      d = vec2(ring.x * d.x + ring.y * d.y, ring.x * d.y - ring.y * d.x);
      // The foot of a mountain is less regular than its summit.
      float far = length(d) / peak.w;
      d += peak.w * 0.10 * smoothstep(0.3, 2.0, far) * vec2(sin(d.y * 1.1 + peak.x), sin(d.x * 1.3 + peak.y));
      d = abs(d) / (peak.w * vec2(ring.z, 1.0 / ring.z)) + 1e-4;
      float r = pow(pow(d.x, ring.w) + pow(d.y, ring.w), 1.0 / ring.w);
      float shape = exp(-1.55 * (sqrt(r * r + 0.012) - 0.1095));
      tallest = max(tallest, peak.z * shape);
      calm *= 1.0 - smoothstep(0.02, 0.35, shape);
    }
    // A soft crease where mountain and plain meet; it vanishes at the summits, whose height is exact.
    return softMax(tallest, height * calm, 0.55 * calm + 0.0001);
  }
`;

const landVertex = (count) => /* glsl */`
  attribute float aSink;     // the plain gives way where a summit has its own, finer mesh
  varying vec2 vPlace;
  varying vec3 vSeen;
  ${landscape(count)}
  void main() {
    vPlace = vec2(position.x, position.z);
    vec3 raised = vec3(position.x, ground(vPlace) * ${HEIGHT.toFixed(3)} - aSink, position.z);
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
  uniform float uActive;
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
    float nearest = 0.0;
    float mine = 0.0;
    for (int i = 0; i < ${count}; i++) {
      vec2 d = (vPlace - uPeak[i].xy) / uPeak[i].w;
      float reach = exp(-dot(d, d) * 0.55);
      mine = max(mine, reach * (1.0 - smoothstep(0.35, 0.75, abs(float(i) - uActive))));
      if (uPeak[i].z < 1.0) {
        // No impact factor: a flat ring in the ground.
        float r = pow(pow(abs(d.x), 4.0) + pow(abs(d.y), 4.0), 0.25);
        float ring = isoline(r * 3.0, gradient(r * 3.0), 1.4 * uPixel) * (1.0 - smoothstep(0.98, 1.02, r));
        nearest = max(nearest, ring);
      }
    }
    float climb = fract(uTime * 0.16) * 1.25;
    float top = uPeak[int(clamp(uActive + 0.5, 0.0, ${(count - 1).toFixed(1)}))].z;
    float band = exp(-pow((height / max(top, 1.0) - climb) * 7.0, 2.0));
    light += high * mine * max(minor, major) * (0.35 + 1.5 * band);
    light += high * nearest * (0.35 + mine * 0.9);

    float haze = 1.0 - exp(-away * 0.017);
    vec3 dusk = vec3(0.0120, 0.0024, 0.0070);
    light = mix(light, dusk, haze * haze * 0.92);
    light *= uFade;
    light = light * (1.0 + light * 0.10) / (1.0 + light * 0.75);
    gl_FragColor = vec4(light, 1.0);
    #include <colorspace_fragment>
  }
`;

const skyVertex = /* glsl */`
  varying vec2 vPlace;
  void main() {
    vPlace = position.xy;
    gl_Position = vec4(position.xy, 1.0, 1.0);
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
  varying vec2 vPlace;
  void main() {
    vec2 d = (vPlace - uDawn) * vec2(uAspect, 1.0);
    // Superelliptic halos: contours of equal brightness around the sun.
    float r = pow(pow(abs(d.x) * 0.72, 2.6) + pow(abs(d.y), 2.6), 1.0 / 2.6);
    float glow = exp(-r * 2.1);
    float field = r * 9.0;
    float rings = isoline(field, gradient(field), 1.0 * uPixel) * exp(-r * 1.7);
    float band = exp(-abs(vPlace.y - uHorizon) * 5.0);
    vec3 light = vec3(0.42, 0.018, 0.040) * glow * 0.30 + vec3(1.0, 0.20, 0.055) * pow(glow, 3.0) * 0.40;
    light += vec3(1.0, 0.62, 0.30) * pow(glow, 12.0) * 0.60;
    light += vec3(1.0, 0.30, 0.16) * rings * 0.07;
    light += vec3(0.34, 0.03, 0.09) * band * 0.045;
    gl_FragColor = vec4(light * uFade, 0.0);
    #include <colorspace_fragment>
  }
`;

// How far away a place is from a summit, measured in widths of the mountain.
const remote = (site, x, z) => Math.hypot(x - site.x, z - site.z) / site.width;

// A disc around one summit. Its rows are the superelliptic rings themselves, close together at the
// top. Discs overlap: where another summit is closer, this one gives way to the finer mesh there.
function summitGeometry(site, others, rows, columns) {
  const reach = 4.4;
  const points = [];
  const sink = [];
  const index = [];
  const [cos, sin] = [Math.cos(site.turn), Math.sin(site.turn)];
  for (let row = 0; row <= rows; row += 1) {
    const ring = reach * (row / rows) ** 1.35;
    for (let column = 0; column < columns; column += 1) {
      const angle = (column / columns) * Math.PI * 2;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const radius = ring / (Math.abs(c) ** site.power + Math.abs(s) ** site.power) ** (1 / site.power);
      const x = c * radius * site.width * site.stretch;
      const z = (s * radius * site.width) / site.stretch;
      const [px, pz] = [site.x + cos * x - sin * z, site.z + sin * x + cos * z];
      const closest = Math.min(...others.map((other) => remote(other, px, pz)));
      points.push(px, 0, pz);
      sink.push(0.35 * Math.min(1, Math.max(0, (remote(site, px, pz) - closest) * 2)));
      if (row < rows) {
        const next = (column + 1) % columns;
        const [a, b] = [row * columns + column, row * columns + next];
        index.push(a, b, a + columns, b, b + columns, a + columns);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
  geometry.setAttribute('aSink', new BufferAttribute(new Float32Array(sink), 1));
  geometry.setIndex(index);
  return geometry;
}

export function createRange({ factors, light }) {
  const sites = factors.map((factor, i) => {
    const site = SITES[i % SITES.length];
    const width = factor ? 1.25 + factor * 0.062 : 1.5;
    return { ...site, factor, width, top: new Vector3(site.x, factor * HEIGHT, site.z) };
  });
  const count = sites.length;
  const live = {
    uPixel: shared.uPixel,
    uTime: shared.uTime,
    uFade: { value: 1 },
    uActive: { value: 0 },
    uSun: { value: new Vector3(0.35, 0.42, -0.84).normalize() },
    uEye: { value: new Vector3() },
    uPeak: { value: sites.map((site) => new Vector4(site.x, site.z, site.factor, site.width)) },
    uRing: { value: sites.map((site) => new Vector4(Math.cos(site.turn), Math.sin(site.turn), site.stretch, site.power)) },
    uDawn: { value: new Vector2() },
    uAspect: { value: 1 },
    uHorizon: { value: 0 },
  };

  const scene = new Scene();
  const sky = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: live, vertexShader: skyVertex, fragmentShader: skyFragment, depthTest: false, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);

  const ground = new PlaneGeometry(110, 130, light ? 90 : 150, light ? 110 : 180);
  ground.rotateX(-Math.PI / 2);
  ground.translate(8, 0, -48);
  const spots = ground.attributes.position;
  const sink = new Float32Array(spots.count);
  for (let i = 0; i < spots.count; i += 1) {
    sites.forEach((site) => {
      const away = remote(site, spots.getX(i), spots.getZ(i));
      if (site.factor && away < 3.6) sink[i] = Math.max(sink[i], 0.35 * Math.min(1, (3.6 - away) * 2));
    });
  }
  ground.setAttribute('aSink', new BufferAttribute(sink, 1));
  const material = new ShaderMaterial({ uniforms: live, vertexShader: landVertex(count), fragmentShader: landFragment(count) });
  const summits = sites.filter((site) => site.factor);
  const pieces = [ground, ...summits.map((site) => (
    summitGeometry(site, summits.filter((other) => other !== site), light ? 46 : 84, light ? 56 : 80)
  ))];
  pieces.forEach((geometry) => {
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
  });

  const dawn = new Vector3();
  return {
    scene,
    sites,
    update({ camera, fade, active, view }) {
      live.uFade.value = fade;
      live.uActive.value = active;
      live.uEye.value.copy(camera.position);
      live.uAspect.value = view.width / view.height;
      dawn.set(27, 5.2, -110).project(camera);
      live.uDawn.value.set(dawn.x, dawn.y);
      dawn.set(camera.position.x, 0.4, camera.position.z - 90).project(camera);
      live.uHorizon.value = dawn.y;
    },
  };
}
