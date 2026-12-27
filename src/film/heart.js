// Act one and the finale: the heart with its coronary arteries. What stands around it, the scanner,
// the UPEC device, the cap and the twelve leads, comes from files of its own and joins later.

import { CatmullRomCurve3, Mesh, Scene, Vector2, Vector3 } from 'three';
import { loadMesh } from './geometry.js';
import { lacquerMaterial } from './materials.js';
import { DEGREES, Track, applyOrbit, clamp, mix, project, smooth } from './track.js';

// The long axis of the left ventricle, from the valves to the apex, in centimetres.
const BASE = new Vector3(0.2, 2.2, -2.2);
const APEX = new Vector3(5.0, -3.4, 3.0);
const ATRIA = new Vector3(-1.5, 1.8, -1.8);

// The great vessels, and on top the three trunks of the aortic arch. The camera flies between
// those, see approachArtery(). Below 3.6 cm lie the coronary arteries, which must stay on the surface.
const VESSELS = { above: 3.6, point: [-0.2, 10.1, -2.8], reach: 3.6 };

const MUSCLE = ['/film/heart.bin', ['aActivation', 'aEctopic', 'aAtrium', 'aVentricle', 'aOpen']];

const beating = /* glsl */`
  uniform float uVentricles;
  uniform float uAtria;
  const vec3 base = vec3(${BASE.toArray().map((n) => n.toFixed(2)).join(', ')});
  const vec3 apex = vec3(${APEX.toArray().map((n) => n.toFixed(2)).join(', ')});
  const vec3 atria = vec3(${ATRIA.toArray().map((n) => n.toFixed(2)).join(', ')});

  // The ventricles narrow, shorten towards the apex and wring; the valve plane follows them down.
  vec3 beat(vec3 p, float atrium, float ventricle) {
    vec3 axis = normalize(apex - base);
    float span = length(apex - base);
    float along = dot(p - base, axis) / span;
    vec3 out_ = p - base - axis * along * span;
    float turn = uVentricles * ventricle * 0.17 * (along - 0.25);
    out_ = out_ * cos(turn) + cross(axis, out_) * sin(turn);
    out_ *= 1.0 - 0.135 * uVentricles * ventricle;
    float reach = along < 0.0 ? exp(along * 1.7) : 1.0 - clamp(along, 0.0, 1.0);
    vec3 moved = base + axis * (along * span + 0.62 * uVentricles * reach) + out_;
    return moved - (moved - atria) * 0.10 * uAtria * atrium;
  }
`;

const heartVertex = /* glsl */`
  attribute float aActivation;
  attribute float aEctopic;
  attribute float aAtrium;
  attribute float aVentricle;
  attribute float aOpen;
  varying vec3 vPoint;
  varying vec3 vNormal_;
  varying vec3 vTurned;
  varying vec3 vView;
  varying vec4 vKind;
  varying float vOpen;
  ${beating}
  void main() {
    vPoint = position;
    vNormal_ = normal;
    vKind = vec4(aActivation * 200.0, aEctopic * 200.0, aAtrium, aVentricle);
    vOpen = aOpen;
    vec4 seen = modelViewMatrix * vec4(beat(position, aAtrium, aVentricle), 1.0);
    vTurned = normalMatrix * normal;
    vView = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }
`;

const heartFragment = /* glsl */`
  uniform mat3 uTurn;
  uniform vec3 uSince;       // seconds since the atria, the ventricles, an extra beat
  uniform float uFibrillating;
  uniform float uTime;
  uniform vec2 uScan;        // height of the scanner's plane and its light
  uniform vec3 uHot;
  varying vec3 vPoint;
  varying vec3 vNormal_;
  varying vec3 vTurned;
  varying vec3 vView;
  varying vec4 vKind;
  varying float vOpen;

  // Slices across the long axis of the heart, and across the body, as a scanner takes them.
  const vec3 short_ = vec3(0.3797, 0.8593, 0.3397);
  const vec3 axial = vec3(0.0, 1.0, 0.0);

  // How strongly a point glows: dark, then the front arrives, then it fades while it recovers.
  float fired(float since, float delay, float stretch) {
    float after = since * 1000.0 / stretch - delay;
    return smoothstep(-6.0, 10.0, after) * exp(-max(after, 0.0) / 95.0);
  }

  void main() {
    vec3 n = normalize(vTurned);
    vec3 view = normalize(vView);
    vec3 flat_ = normalize(vNormal_);
    vec3 slice = vPoint.y > uScan.x ? axial : short_;
    float field = dot(vPoint, slice) / 0.24;
    // Where one kind of slice meets the other the field jumps: there the slope comes from the surface.
    float slope = min(gradient(field), length(fwidth(vPoint)) / 0.24);
    vec3 along = uTurn * (slice - flat_ * dot(flat_, slice));
    float open = mix(0.30, 1.0, vOpen);
    closeUp = 1.0 - smoothstep(7.0, 17.0, length(vView));
    Surface s = surface(n, view, along, field, slope, open);

    // The activation is slowed by half, otherwise the eye would miss it.
    float ventricles = vKind.w * max(fired(uSince.y, vKind.x, 1.5), 0.9 * fired(uSince.z, vKind.y, 1.25));
    float atria = vKind.z * fired(uSince.x, vKind.x, 1.4);
    // Fibrillation: many small waves chase each other over the atria.
    float wander = sin(dot(vPoint, vec3(2.1, 1.3, -1.7)) + uTime * 21.0)
      * sin(dot(vPoint, vec3(-1.1, 2.3, 1.9)) - uTime * 27.0);
    atria += vKind.z * uFibrillating * smoothstep(0.25, 0.9, wander) * 0.8;

    float glow = ventricles + atria;
    vec3 light = s.light;
    light += uEdge * glow * (0.16 + 0.36 * open);
    light += uHot * glow * glow * s.lines * 1.5;

    // The scanner's plane, sharp where it cuts the heart, with a soft edge.
    float away = abs(vPoint.y - uScan.x);
    float plane = 1.0 - smoothstep(0.0, 2.6 * uPixel, away / max(gradient(vPoint.y), 1e-5));
    light += vec3(0.75, 0.88, 1.0) * uScan.y * (plane * 1.5 + exp(-away * away * 2.2) * (0.05 + 0.5 * s.lines));
    gl_FragColor = vec4(develop(light), 1.0);
    #include <colorspace_fragment>
  }
`;

const coronaryVertex = /* glsl */`
  attribute float aReach;
  attribute float aVentricle;
  varying vec3 vTurned;
  varying vec3 vView;
  varying float vReach;
  ${beating}
  void main() {
    vReach = aReach;
    vec4 seen = modelViewMatrix * vec4(beat(position, 0.0, max(aVentricle, 0.6)), 1.0);
    vTurned = normalMatrix * normal;
    vView = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }
`;

const coronaryFragment = /* glsl */`
  uniform vec3 uSince;
  uniform vec3 uHot;
  varying vec3 vTurned;
  varying vec3 vView;
  varying float vReach;
  void main() {
    ink = 0.0;
    Surface s = surface(normalize(vTurned), normalize(vView), vec3(0.0), 0.5, 0.0, 1.0);
    // The heart muscle is fed between beats, so the light runs down the arteries in diastole.
    float since = min(uSince.y, uSince.z);
    float place = (since - 0.30) * 2.1;
    float pulse = exp(-pow((vReach - place) * 5.5, 2.0)) * step(0.0, place);
    vec3 light = s.light * vec3(1.15, 1.0, 1.0) + uEdge * (0.035 + 0.16 * s.facing) + vec3(1.0, 0.10, 0.07) * pulse * 0.55;
    gl_FragColor = vec4(develop(light), 1.0);
    #include <colorspace_fragment>
  }
`;

export async function createHeart({ light = false } = {}) {
  const [muscle, arteries] = await Promise.all([
    loadMesh(...MUSCLE),
    loadMesh('/film/coronaries.bin', ['aReach', 'aVentricle'], { finer: !light }),
  ]);

  const live = {
    uVentricles: { value: 0 },
    uAtria: { value: 0 },
    uSince: { value: new Vector3(9, 9, 9) },
    uFibrillating: { value: 0 },
    uScan: { value: new Vector2(99, 0) },
    uHot: { value: new Vector3(1.0, 0.3, 0.2) },
  };
  const scene = new Scene();
  const muscleMaterial = lacquerMaterial({ palette: 'heart', uniforms: live, vertex: heartVertex, fragment: heartFragment });
  const arteryMaterial = lacquerMaterial({ palette: 'heart', uniforms: live, vertex: coronaryVertex, fragment: coronaryFragment });
  const heartMesh = new Mesh(muscle, muscleMaterial);
  const arteryMesh = new Mesh(arteries, arteryMaterial);
  heartMesh.frustumCulled = false;
  arteryMesh.frustumCulled = false;
  scene.add(heartMesh, arteryMesh);

  let smooth_ = null; // the heart with the smoother vessels, for the flight between them
  const beside = {};
  let opening = null;
  let closing = null;
  let approach = null;
  const target = new Vector3();
  const lead = { x: 0, y: 0, z: 0, label: '' };

  /** From the last orbit around the heart into the wall of the left common carotid. */
  function planApproach({ camera, view, at, acts }) {
    const pose = opening.sample(at('artery', -0.12));
    applyOrbit(camera, pose, view);
    const entry = acts.artery.entry(new Vector3());
    const above = entry.clone().setY(entry.y + 1.5);
    approach = {
      path: new CatmullRomCurve3([camera.position.clone(), new Vector3(1.6, 8.4, 8.4), new Vector3(0.25, 9.3, 1.6), entry], false, 'centripetal'),
      aim: new CatmullRomCurve3([new Vector3(pose.x, pose.y, pose.z), new Vector3(-0.1, 8.6, -2.6), new Vector3(-0.25, 10.3, -2.8), above], false, 'centripetal'),
      entry,
      shiftX: view.narrow ? 0 : pose.shiftX,
      shiftY: view.narrow ? pose.narrowY : pose.shiftY,
    };
  }

  function approachArtery(stage, t) {
    const { camera, view } = stage;
    if (!approach) planApproach(stage);
    approach.path.getPoint(t, camera.position);
    approach.aim.getPoint(t, target);
    camera.up.set(0, 1, 0);
    camera.lookAt(target);
    const left = 1 - smooth(0, 0.5, t);
    project(camera, mix(26, view.narrow ? 88 : 74, smooth(0.1, 1, t)), view, approach.shiftX * left, approach.shiftY * left);
    return camera.position.distanceTo(approach.entry) < 0.40;
  }

  function beat({ heartbeat, calm }, fade) {
    const { sinceAtria, sinceVentricles, sinceEctopic } = heartbeat;
    const squeeze = (t) => smooth(0.05, 0.27, t) * (1 - smooth(0.33, 0.58, t));
    live.uVentricles.value = calm ? 0 : Math.max(squeeze(sinceVentricles), 0.75 * squeeze(sinceEctopic * 0.85));
    live.uAtria.value = calm ? 0 : smooth(0.04, 0.13, sinceAtria) * (1 - smooth(0.14, 0.27, sinceAtria));
    live.uSince.value.set(sinceAtria, sinceVentricles, sinceEctopic);
    live.uFibrillating.value = heartbeat.fibrillating;
    muscleMaterial.uniforms.uFade.value = fade;
    arteryMaterial.uniforms.uFade.value = fade;
  }

  const heard = { cap: 0 }; // what the sound listens to, see src/sound
  return {
    scene,
    lead,
    heard,
    uniforms: live,

    /** Works out the heart with the smoother vessels. That takes longer, so the film starts without. */
    async polish() {
      smooth_ = await loadMesh(...MUSCLE, { focus: VESSELS });
    },

    /** The scanner, the device, the cap or the leads join the scene. */
    join(name, thing) {
      beside[name] = thing;
      scene.add(thing.object);
    },

    plan({ at, view }) {
      opening = new Track([
        // The first key is also the poster image, see .film__poster in src/styles/film.css.
        { at: at('title', 0), azimuth: 50, elevation: 5, distance: 54, x: 0.5, y: 3.1, z: 0, fov: 26, roll: 0, shiftX: 0.40, shiftY: 0.13, narrowX: 0.24, narrowY: 0.42, fit: 1, room: 1, ring: 0, device: 0, open: 0, dim: 0, limbs: 0, chest: 0, cap: 0 },
        { at: at('title', 1), azimuth: 34, elevation: 8, distance: 46, y: 3.2, shiftX: 0.3, shiftY: 0.08 },
        // While the narrator speaks, the subject stands in the middle and the words below it.
        { at: at('wards', -1.0), azimuth: 14, elevation: 11, distance: 60, shiftX: 0, shiftY: 0.27, narrowX: 0, narrowY: 0.3, ring: 0 },
        // The scanner comes down around the heart.
        { at: at('wards', -0.45), azimuth: 14, elevation: 19, distance: 56, shiftX: 0.24, shiftY: 0.06, narrowY: 0.36, ring: 0.05 },
        { at: at('wards', 0.02), azimuth: 16, elevation: 36, distance: 74, y: 2.6, shiftX: 0.38, shiftY: 0, room: 1.75, ring: 1 },
        { at: at('wards', 0.9), azimuth: -24, elevation: 58, distance: 66, ring: 1 },
        // Through its bore, past the heart, and out below.
        { at: at('wards', 1.22), azimuth: -34, elevation: 62, distance: 21, y: 3.0, fov: 46, shiftX: 0.16, narrowY: 0.12, room: 1, ring: 1 },
        { at: at('wards', 1.46), azimuth: -40, elevation: 6, distance: 8.6, fov: 78, shiftX: 0, narrowY: 0, ring: 1 },
        { at: at('wards', 1.70), azimuth: -30, elevation: -54, distance: 16, fov: 52, shiftX: -0.1, narrowY: 0.12, ring: 1, device: 0 },
        { at: at('upec', -0.02), azimuth: 6, elevation: -18, distance: 40, y: 2.8, fov: 28, shiftX: -0.40, narrowY: 0.34, ring: 0.45, device: 0.6, dim: 0.7 },
        // UPEC opens.
        { at: at('upec', 0.14), azimuth: 26, elevation: 4, distance: 43, y: 2.6, fov: 26, shiftX: -0.42, narrowY: 0.44, fit: 1.12, room: 1.85, ring: 0, device: 1, open: 0, dim: 1 },
        { at: at('upec', 0.50), azimuth: 40, elevation: 10, distance: 45, shiftX: -0.44, device: 1, open: 1, dim: 1 },
        { at: at('upec', 0.82), azimuth: 58, elevation: 12, distance: 45, shiftX: -0.44, device: 1, open: 1, dim: 1 },
        { at: at('upec', 1.06), azimuth: 64, elevation: 10, distance: 46, shiftX: -0.40, device: 1, open: 0, dim: 0.9 },
        // The box closes and goes, and a cap comes down on the heart.
        { at: at('degree', -0.92), azimuth: 60, elevation: 8, distance: 52, y: 2.4, shiftX: 0, shiftY: 0.2, narrowY: 0.3, fit: 1, room: 1, device: 0.94, dim: 0.75, cap: 0 },
        { at: at('degree', -0.34), azimuth: 42, elevation: 20, distance: 62, y: 5.2, shiftX: 0.3, shiftY: 0.04, device: 0, dim: 0, cap: 0.42 },
        { at: at('degree', 0.06), azimuth: 30, elevation: 25, distance: 60, y: 4.7, shiftX: 0.42, shiftY: 0, fit: 1.05, room: 1.6, cap: 1 },
        { at: at('degree', 0.6), azimuth: 12, elevation: 18, distance: 56, cap: 1 },
        { at: at('degree', 1), azimuth: 2, elevation: 5, distance: 58, cap: 1 },
        // Up they go, seen from below.
        { at: at('degree', 1.5), azimuth: -8, elevation: -17, distance: 68, y: 5.4, shiftX: 0, shiftY: 0.12, fit: 1, room: 1, cap: 1.4 },
        // Twelve leads: first from the front, then from above.
        { at: at('age', -0.5), azimuth: -4, elevation: -4, distance: 76, y: 2.9, shiftY: 0.04, cap: 2, limbs: 0 },
        { at: at('age', 0.02), azimuth: 6, elevation: 4, distance: 90, shiftX: -0.5, fit: 1.24, room: 2, limbs: 1, chest: 0 },
        { at: at('age', 0.42), azimuth: -8, elevation: 12, distance: 80, limbs: 1, chest: 0.25 },
        { at: at('age', 0.95), azimuth: -26, elevation: 56, distance: 82, y: 2.2, z: 1.6, limbs: 0.42, chest: 1 },
        { at: at('artery', -0.12), azimuth: -16, elevation: 14, distance: 27, x: -0.2, y: 5.6, z: -0.6, shiftX: 0.12, narrowY: 0.1, fit: 1, room: 1, limbs: 0, chest: 0 },
      ]);
      closing = new Track([
        { at: at('contact', -1.4), azimuth: 150, elevation: -18, distance: 84, x: 0.5, y: 2.9, z: 0, fov: 26, roll: -14, shiftX: 0, shiftY: 0.22, narrowX: 0, narrowY: 0.32 },
        { at: at('contact', -0.8), azimuth: 96, elevation: -4, distance: 56, roll: -4 },
        { at: at('contact', 0), azimuth: 46, elevation: 5, distance: 45, roll: 0, shiftX: 0.36, shiftY: 0, narrowY: 0.36, hold: true },
      ]);
      approach = null;
      return [at('title', 0), at('wards', 0.35), at('upec', 0.62), at('degree', 0.4), at('age', 0.15), at('contact', 0)];
    },

    isOn({ at, view, head }) {
      return head < at('artery', 0.26) || (head > at('contact', -1.4) && head < at('contact', 1) + view.height * 2);
    },

    draw(stage) {
      const { at, view, camera, state, heartbeat, head, acts, onLead } = stage;
      const { scanner, device, cap, leads } = beside;
      // Four times the triangles, so only while the camera is on its way to the vessels.
      const close = smooth_ && head > at('age', 1) && head < at('artery', 1);
      heartMesh.geometry = close ? smooth_ : muscle;
      if (head > at('artery', 0.26)) {
        stage.orbit(closing.sample(head), { turn: 1 });
        [scanner, device, cap, leads].forEach((thing) => {
          if (thing) thing.object.visible = false;
        });
        live.uScan.value.set(99, 0);
        beat(stage, smooth(at('contact', -1.4), at('contact', -0.75), head));
        stage.show(scene);
        return;
      }

      const pose = opening.sample(head);
      const enter = acts.artery ? clamp((head - at('artery', -0.12)) / (at('artery', 0.26) - at('artery', -0.12))) : 0;
      if (enter > 0) {
        stage.inside = approachArtery(stage, enter);
        if (stage.inside) return;
      } else {
        stage.orbit(pose, { turn: 1 });
        heartbeat.lead(pose.azimuth + state.turn, lead);
        onLead(lead.label, heartbeat.rhythm.rate);
      }

      // The scan runs from the crown of the vessels to the apex while the words about it are read.
      const scan = clamp((head - at('wards', 0.02)) / (at('wards', 1.05) - at('wards', 0.02)));
      const back = smooth(at('upec', 0.3), at('upec', 0.8), head);
      const lamp = smooth(0, 0.06, scan) * (1 - smooth(0.93, 1, scan));
      live.uScan.value.set(mix(mix(12.4, -5.2, scan), 12.4, back), scanner ? lamp : 0);

      beat(stage, 1 - 0.66 * clamp(pose.dim));
      scanner?.update({ arrive: clamp(pose.ring), fade: 1 });
      if (device) {
        const arrive = clamp(pose.device);
        device.object.visible = arrive > 0.01;
        if (device.object.visible) {
          const open = clamp(pose.open);
          const angle = (pose.azimuth + state.turn - 4) * DEGREES;
          const away = mix(24, 12, arrive);
          device.object.position.set(0.5 + Math.sin(angle) * away, mix(-13, 2.5, arrive) + open * 0.5, Math.cos(angle) * away);
          // Closed it faces the camera; open it lies back, so that its layers stand above each other.
          const wobble = Math.sin(state.time * 0.5) * 0.05;
          device.object.rotation.set(-0.16 - 1.02 * open + (1 - arrive) * 1.5, angle + 0.3 - 0.24 * open + (1 - arrive) * 1.8, 0.1 + 0.42 * open + wobble, 'YXZ');
          device.object.updateMatrixWorld(true);
          device.update({ open, camera, view, fade: 1, since: Math.min(heartbeat.sinceVentricles, heartbeat.sinceEctopic) });
        }
      }
      heard.cap = pose.cap;
      cap?.update({
        phase: pose.cap,
        delta: state.playing ? stage.delta : 0,
        since: Math.min(heartbeat.sinceVentricles, heartbeat.sinceEctopic),
        squeeze: live.uVentricles.value,
        calm: stage.calm,
      });
      leads?.update({ camera, view, limbs: clamp(pose.limbs), chest: clamp(pose.chest) });
      stage.show(scene);
    },
  };
}
