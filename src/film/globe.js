// Act four: the Earth as Pulse sees it, with the traffic of one PC in Lahore.

import {
  AdditiveBlending, CatmullRomCurve3, DoubleSide, Group, LinearFilter, Mesh, NoColorSpace, PlaneGeometry,
  RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, TubeGeometry, Vector3,
} from 'three';
import { loadTexture } from './geometry.js';
import { contour } from './shaders.js';
import { shared } from './materials.js';
import { DEGREES, Track, applyOrbit, smooth } from './track.js';

const RADIUS = 5;
const HOME = [31.55, 74.34];
// Places Pulse draws lines to on its own map. `down` is data that comes in.
const PLACES = [
  { at: [50.11, 8.68], down: true }, // Frankfurt
  { at: [53.35, -6.26], down: false }, // Dublin
  { at: [39.04, -77.49], down: false }, // Ashburn
  { at: [19.08, 72.88], down: true }, // Mumbai
  { at: [1.35, 103.82], down: true }, // Singapore
  { at: [35.68, 139.69], down: true }, // Tokyo
  { at: [-23.55, -46.63], down: true }, // Sao Paulo
  { at: [-33.92, 18.42], down: false }, // Cape Town
  { at: [-33.87, 151.21], down: true }, // Sydney
];

const toPoint = ([latitude, longitude], radius) => {
  const a = (latitude * Math.PI) / 180;
  const b = (longitude * Math.PI) / 180;
  return new Vector3(Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)).multiplyScalar(radius);
};

const planetVertex = /* glsl */`
  varying vec3 vPoint;
  varying vec3 vTurned;
  varying vec3 vView;
  void main() {
    vPoint = normalize(position);
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    vTurned = normalMatrix * vPoint;
    vView = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }
`;

const planetFragment = /* glsl */`
  precision highp float;
  ${contour}
  uniform sampler2D uCoast;
  uniform float uPixel;
  uniform float uFade;
  uniform float uTime;
  uniform vec3 uHome;
  varying vec3 vPoint;
  varying vec3 vTurned;
  varying vec3 vView;
  void main() {
    vec3 p = normalize(vPoint);
    vec2 place = vec2(atan(p.x, p.z) / 6.2831853 + 0.5, asin(clamp(p.y, -1.0, 1.0)) / 3.1415927 + 0.5);
    // Distance to the coast in degrees: positive on land, negative at sea.
    float coast = (texture2D(uCoast, place).r - 0.5) * 28.0;
    // Degrees per pixel. The texture holds a true distance, so its slope is one degree per degree.
    float slope = max(length(fwidth(p)) * 40.0, 1e-4);

    vec3 n = normalize(vTurned);
    vec3 v = normalize(vView);
    float facing = max(dot(n, v), 0.0);
    float day = smoothstep(-0.55, 0.9, dot(n, normalize(vec3(-0.55, 0.55, 0.62))));
    float edge = pow(1.0 - facing, 3.2);

    float shore = 1.0 - smoothstep(0.35 * uPixel * slope, 1.05 * uPixel * slope, abs(coast));
    // Offset contours of the coastline, out to sea and inland, fainter with every step.
    float sea = isoline(coast / 1.35, slope / 1.35, 1.0 * uPixel) * (1.0 - smoothstep(0.0, 9.0, -coast)) * step(coast, 0.0);
    float inland = isoline(coast / 1.1, slope / 1.1, 1.0 * uPixel) * step(0.0, coast) * (1.0 - 0.6 * smoothstep(1.0, 9.0, coast));

    vec3 light = vec3(0.0018, 0.0030, 0.0050);
    light += vec3(0.010, 0.020, 0.014) * smoothstep(0.0, 1.2, coast) * (0.4 + day);
    light += vec3(0.78, 0.95, 0.62) * shore * (0.22 + 0.75 * day);
    light += vec3(0.16, 0.34, 0.42) * sea * (0.12 + 0.55 * day);
    light += vec3(0.42, 0.62, 0.22) * inland * (0.10 + 0.42 * day);
    light += vec3(0.12, 0.34, 0.19) * edge * (0.15 + 0.9 * day);

    // A ping at home.
    float away = acos(clamp(dot(p, uHome), -1.0, 1.0)) * 57.2958;
    float ping = fract(uTime * 0.45);
    float ring = 1.0 - smoothstep(0.0, 1.8 * uPixel * slope, abs(away - ping * 9.0));
    light += vec3(0.62, 1.0, 0.12) * (ring * (1.0 - ping) * 0.9 + (1.0 - smoothstep(0.5, 0.5 + slope * 1.5, away)) * 1.4);

    light *= uFade;
    light = light * (1.0 + light * 0.10) / (1.0 + light * 0.75);
    gl_FragColor = vec4(light, 1.0);
    #include <colorspace_fragment>
  }
`;

const lineVertex = /* glsl */`
  varying float vAlong;
  varying float vFront;
  void main() {
    vAlong = uv.x;
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    vFront = dot(normalize(normalMatrix * normalize(position)), normalize(-seen.xyz));
    gl_Position = projectionMatrix * seen;
  }
`;

const lineFragment = /* glsl */`
  precision highp float;
  uniform vec3 uColor;
  uniform float uDirection;
  uniform float uOffset;
  uniform float uTime;
  uniform float uDrawn;
  uniform float uFade;
  varying float vAlong;
  varying float vFront;
  void main() {
    if (vAlong > uDrawn) discard;
    float run = fract(vAlong * 1.6 + uDirection * uTime * 0.34 + uOffset);
    float packet = pow(run, 14.0) + 0.55 * pow(fract(run + 0.45), 22.0);
    vec3 light = uColor * (0.16 + 1.9 * packet) * uFade;
    gl_FragColor = vec4(light, 0.0);
    #include <colorspace_fragment>
  }
`;

const haloFragment = /* glsl */`
  precision highp float;
  uniform float uFade;
  varying vec2 vPlace;
  void main() {
    float r = length(vPlace);
    float glow = exp(-max(r - 1.0, 0.0) * 9.0) * smoothstep(0.86, 1.0, r) * smoothstep(1.55, 1.0, r);
    float sun = 0.35 + 0.65 * smoothstep(-0.9, 0.9, dot(normalize(vPlace), vec2(-0.7, 0.7)));
    gl_FragColor = vec4(vec3(0.07, 0.24, 0.12) * glow * sun * uFade * 0.62, 0.0);
  }
`;

const haloVertex = /* glsl */`
  varying vec2 vPlace;
  void main() {
    vPlace = position.xy / ${RADIUS.toFixed(1)};
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export async function createGlobe({ light }) {
  const coast = await loadTexture('/film/coast.webp');
  coast.colorSpace = NoColorSpace;
  coast.wrapS = RepeatWrapping;
  coast.minFilter = LinearFilter;
  coast.generateMipmaps = false;

  const live = {
    uCoast: { value: coast },
    uPixel: shared.uPixel,
    uTime: shared.uTime,
    uFade: { value: 1 },
    uDrawn: { value: 0 },
    uHome: { value: toPoint(HOME, 1) },
  };
  const scene = new Scene();
  const earth = new Group();
  scene.add(earth);
  earth.add(new Mesh(
    new SphereGeometry(RADIUS, light ? 72 : 128, light ? 48 : 84),
    new ShaderMaterial({ uniforms: live, vertexShader: planetVertex, fragmentShader: planetFragment }),
  ));

  const start = toPoint(HOME, RADIUS);
  PLACES.forEach(({ at, down }, i) => {
    const end = toPoint(at, RADIUS);
    const angle = start.angleTo(end);
    const axis = start.clone().cross(end).normalize();
    const points = Array.from({ length: 24 }, (_, k) => {
      const t = k / 23;
      const lift = 1.004 + Math.sin(Math.PI * t) * (0.05 + angle * 0.13);
      return start.clone().applyAxisAngle(axis, angle * t).multiplyScalar(lift);
    });
    const color = down ? new Vector3(0.36, 0.95, 0.22) : new Vector3(0.16, 0.46, 1.0);
    const material = new ShaderMaterial({
      uniforms: {
        ...live,
        uColor: { value: color },
        uDirection: { value: down ? 1 : -1 },
        uOffset: { value: i * 0.37 },
      },
      vertexShader: lineVertex,
      fragmentShader: lineFragment,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending, premultipliedAlpha: true,
    });
    earth.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(points), light ? 40 : 72, 0.013, 5), material));
  });

  const halo = new Mesh(new PlaneGeometry(RADIUS * 3.2, RADIUS * 3.2), new ShaderMaterial({
    uniforms: live, vertexShader: haloVertex, fragmentShader: haloFragment, transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
  }));
  scene.add(halo);

  let track = null;
  return {
    scene,

    plan({ at }) {
      track = new Track([
        // At the far end of the network cable the Earth comes up.
        { at: at('tour', -0.8), azimuth: 0, elevation: 0, distance: 90, x: 0, y: 0, z: 0, fov: 30, roll: -24, shiftX: 0.1, shiftY: 0.1, narrowX: 0, narrowY: 0.3, turn: 10, drawn: 0, glow: 1 },
        { at: at('tour', -0.3), distance: 24, roll: -8, shiftX: 0.44, shiftY: 0.02, narrowY: 0.34, turn: 58, drawn: 1 },
        { at: at('tour', 0.03), distance: 16.5, roll: 0, shiftX: 0.66, shiftY: -0.7, narrowY: -0.4, turn: 88, glow: 0.5, drawn: 1 },
        { at: at('tour', 0.95), distance: 15.5, shiftX: 0.3, shiftY: -0.95, narrowY: -0.6, turn: 176, glow: 0.32 },
        { at: at('biosim', -0.1), distance: 26, shiftX: 0.2, shiftY: -1.5, narrowY: -1.4, turn: 196, glow: 0 },
      ]);
      return [at('tour', 0.3), at('tour', 0.8)];
    },

    isOn: ({ at, head }) => head > at('tour', -0.8) && head < at('biosim', -0.1),

    draw(stage) {
      const { at, camera, view, state, head } = stage;
      const pose = track.sample(head);
      applyOrbit(camera, pose, view);
      live.uFade.value = pose.glow * smooth(at('tour', -0.8), at('tour', -0.45), head);
      live.uDrawn.value = pose.drawn;
      // Longitude in the middle of the picture, in degrees.
      const turn = pose.turn + state.time * 0.9 + state.leanX * 4 + state.turn;
      earth.rotation.set(0.16, -turn * DEGREES, 0, 'XYZ');
      halo.quaternion.copy(camera.quaternion);
      stage.show(scene);
    },
  };
}
