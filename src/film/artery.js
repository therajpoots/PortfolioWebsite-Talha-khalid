// The flight: inside the left carotid artery, from the aortic arch to the brain, with a slow roll.

import {
  BackSide, CatmullRomCurve3, InstancedMesh, LatheGeometry, Matrix4, Mesh, PerspectiveCamera, Quaternion, Scene,
  TubeGeometry, Vector2, Vector3,
} from 'three';
import { lacquerMaterial } from './materials.js';
import { clamp, mix, project, smooth } from './track.js';

const RADIUS = 0.42;
const STATIONS = 420;
const CELLS = 84;

const wallVertex = /* glsl */`
  uniform float uSince;
  uniform float uLength;
  varying float vAlong;
  varying float vAround;
  varying vec3 vTurned;
  varying vec3 vView;
  void main() {
    vAlong = uv.x * uLength;
    vAround = uv.y;
    // The pulse wave: the wall widens as it passes.
    float wave = exp(-pow((vAlong - uSince * 34.0 + 3.0) * 0.55, 2.0));
    vec3 widened = position + normal * wave * 0.05;
    vec4 seen = modelViewMatrix * vec4(widened, 1.0);
    vTurned = -(normalMatrix * normal);
    vView = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }
`;

const wallFragment = /* glsl */`
  uniform float uSince;
  uniform float uLength;
  uniform vec3 uHot;
  varying float vAlong;
  varying float vAround;
  varying vec3 vTurned;
  varying vec3 vView;
  void main() {
    float away = length(vView);
    vec3 n = normalize(vTurned);
    vec3 v = normalize(vView);
    float field = vAlong / 0.19;
    float slope = gradient(field);
    float rings = max(isoline(field, slope, 1.2 * uPixel), 0.9 * isoline(field / 5.0, slope / 5.0, 2.0 * uPixel));
    float threads = isoline(vAround * 14.0, gradient(vAround * 14.0), 1.0 * uPixel);
    float lamp = exp(-away * 0.42);
    float open = pow(max(dot(n, v), 0.0), 0.55);

    float wave = exp(-pow((vAlong - uSince * 34.0 + 3.0) * 0.42, 2.0));
    vec3 light = uShadow + uBody * (0.10 + 0.55 * open * open) * lamp;
    light += uLine * rings * (0.10 + 0.85 * open) * lamp;
    light += uEdge * threads * 0.16 * lamp;
    light += uEdge * wave * 0.075 * (0.3 + open) + uHot * wave * rings * 0.85;
    // Light from the far end of the artery.
    float near_ = smoothstep(uLength - 5.5, uLength, vAlong);
    light *= 1.0 - 0.55 * near_;
    light += vec3(0.30, 0.42, 1.0) * near_ * (0.018 + 0.42 * rings);
    gl_FragColor = vec4(develop(light), 1.0);
    #include <colorspace_fragment>
  }
`;

const cellVertex = /* glsl */`
  varying vec3 vPoint;
  varying vec3 vTurned;
  varying vec3 vView;
  void main() {
    vPoint = position;
    vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vTurned = normalMatrix * mat3(instanceMatrix) * normal;
    vView = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }
`;

const cellFragment = /* glsl */`
  varying vec3 vPoint;
  varying vec3 vTurned;
  varying vec3 vView;
  void main() {
    float field = length(vPoint.xz) * 7.0;
    Surface s = surface(normalize(vTurned), normalize(vView), vec3(0.0), field, gradient(field), 1.0);
    float away = length(vView);
    vec3 light = s.light * 1.5 * exp(-away * 0.36);
    gl_FragColor = vec4(develop(light), 1.0);
    #include <colorspace_fragment>
  }
`;

// The profile of a red blood cell, measured by Evans and Fung in 1972. The radius is set to 1.
function redCellGeometry(rings, around) {
  const profile = [];
  const thickness = (r) => 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207161 + 2.002558 * r * r - 1.122762 * r ** 4);
  for (let i = 0; i <= rings; i += 1) {
    const r = Math.sin((i / rings) * Math.PI * 0.5);
    profile.push(new Vector2(r, -thickness(r)));
  }
  for (let i = rings - 1; i >= 0; i -= 1) {
    const r = Math.sin((i / rings) * Math.PI * 0.5);
    profile.push(new Vector2(r, thickness(r)));
  }
  return new LatheGeometry(profile, around);
}

export async function createArtery({ light }) {
  const response = await fetch('/film/carotid.json');
  if (!response.ok) throw new Error(`carotid.json: ${response.status}`);
  const { points } = await response.json();
  const curve = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x / 10, y / 10, z / 10)), false, 'centripetal');
  curve.arcLengthDivisions = 1200;
  const length = curve.getLength();

  // Positions and twist-free frames along the artery, looked up while flying.
  const frames = curve.computeFrenetFrames(STATIONS, false);
  const stations = Array.from({ length: STATIONS + 1 }, (_, i) => curve.getPointAt(i / STATIONS));
  const at = (distance, out, list = stations) => {
    const place = clamp(distance / length) * STATIONS;
    const i = Math.min(STATIONS - 1, Math.floor(place));
    return out.copy(list[i]).lerp(list[i + 1], place - i);
  };

  const live = {
    uSince: { value: 9 },
    uLength: { value: length },
    uHot: { value: new Vector3(1.0, 0.34, 0.22) },
  };
  const scene = new Scene();
  const wallMaterial = lacquerMaterial({ palette: 'artery', uniforms: live, vertex: wallVertex, fragment: wallFragment, side: BackSide });
  const wall = new Mesh(new TubeGeometry(curve, light ? 260 : 420, RADIUS, light ? 44 : 84, false), wallMaterial);
  wall.frustumCulled = false;
  scene.add(wall);

  const cellMaterial = lacquerMaterial({ palette: 'artery', vertex: cellVertex, fragment: cellFragment });
  const count = light ? CELLS / 2 : CELLS;
  const cells = new InstancedMesh(redCellGeometry(light ? 7 : 10, light ? 18 : 28), cellMaterial, count);
  cells.frustumCulled = false;
  scene.add(cells);
  const seeds = Array.from({ length: count }, (_, i) => {
    const random = (k) => {
      const value = Math.sin((i + 1) * 127.1 + k * 311.7) * 43758.5453;
      return value - Math.floor(value);
    };
    return {
      start: random(1), angle: random(2) * Math.PI * 2, radius: 0.1 + 0.21 * Math.sqrt(random(3)),
      size: 0.042 + 0.022 * random(4), spin: 0.4 + 1.6 * random(5), tilt: random(6) * 6.28, speed: 0.75 + 0.5 * random(7),
    };
  });

  const camera = new PerspectiveCamera(70, 1, 0.02, 60);
  const [here, ahead, side, over, normal, binormal, place] = Array.from({ length: 7 }, () => new Vector3());
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const spin = new Quaternion();
  const scale = new Vector3();
  const window_ = 9.5;

  function fly({ progress, heartbeat, time, view, calm }) {
    const travelled = mix(1.7, length + 0.15, progress);
    at(travelled, here);
    at(Math.min(length, travelled + 1.5), ahead);
    if (travelled > length - 1.5) {
      // Near the end, keep looking the way the artery points.
      at(length, ahead).addScaledVector(frames.tangents[STATIONS], travelled + 1.5 - length);
    }
    if (travelled > length) here.copy(at(length, place)).addScaledVector(frames.tangents[STATIONS], travelled - length);
    const station = Math.min(STATIONS, Math.round(clamp(travelled / length) * STATIONS));
    normal.copy(frames.normals[station]);
    binormal.copy(frames.binormals[station]);
    const sway = calm ? 0 : 0.05;
    here.addScaledVector(normal, Math.sin(time * 0.7) * sway).addScaledVector(binormal, Math.cos(time * 0.9) * sway);
    camera.position.copy(here);
    // A little more than half a turn around the direction of flight.
    const roll = Math.PI * 1.15 * smooth(0.04, 0.96, progress);
    camera.up.copy(normal).multiplyScalar(-Math.cos(roll)).addScaledVector(binormal, -Math.sin(roll));
    camera.lookAt(ahead);
    project(camera, view.narrow ? 88 : 74, view);

    live.uSince.value = Math.min(heartbeat.sinceVentricles, heartbeat.sinceEctopic);

    seeds.forEach((seed, i) => {
      const flow = seed.start * window_ + (calm ? 0 : time * 2.2 * seed.speed) - travelled;
      const distance = travelled - 0.6 + (((flow % window_) + window_) % window_);
      const slot = Math.min(STATIONS, Math.round(clamp(distance / length) * STATIONS));
      side.copy(frames.normals[slot]);
      over.copy(frames.binormals[slot]);
      at(distance, place)
        .addScaledVector(side, Math.cos(seed.angle) * seed.radius)
        .addScaledVector(over, Math.sin(seed.angle) * seed.radius);
      turn.setFromAxisAngle(side, seed.tilt + time * seed.spin * (calm ? 0 : 1));
      spin.setFromAxisAngle(over, seed.tilt * 1.7);
      turn.multiply(spin);
      const visible = smooth(-0.6, 0.35, distance - travelled) * (1 - smooth(window_ - 2.5, window_ - 0.7, distance - travelled));
      scale.setScalar(Math.max(1e-4, seed.size * visible * (distance < length ? 1 : 0)));
      cells.setMatrixAt(i, matrix.compose(place, turn, scale));
    });
    cells.instanceMatrix.needsUpdate = true;
  }

  return {
    scene,
    camera,
    /** The point where the camera enters, for the approach from outside. */
    entry(out) {
      return at(1.7, out);
    },
    plan: (stage) => [stage.at('artery', 0.6)],
    isOn: (stage) => stage.head > stage.at('artery', -0.12) && stage.head < stage.at('artery', 1.06),
    draw(stage) {
      const [from, to] = [stage.at('artery', 0.26), stage.at('artery', 1.06)];
      // Until then the camera is still on its way in, see approachArtery() in heart.js.
      if (stage.head < from && !stage.inside) return;
      const { heartbeat, view, state: { time }, calm } = stage;
      fly({ progress: clamp((stage.head - from) / (to - from)), heartbeat, time, view, calm });
      stage.show(scene, stage.inside ? stage.camera : camera);
    },
  };
}
