// Act one and the finale: the heart, its coronary arteries and the UPEC device.

import {
  CanvasTexture, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Scene, Shape, Vector2, Vector3,
} from 'three';
import { loadMesh } from './geometry.js';
import { lacquerMaterial } from './materials.js';
import { clamp, smooth } from './track.js';

// The long axis of the left ventricle, from the valves to the apex, in centimetres.
const BASE = new Vector3(0.2, 2.2, -2.2);
const APEX = new Vector3(5.0, -3.4, 3.0);
const ATRIA = new Vector3(-1.5, 1.8, -1.8);

// The great vessels, and on top the three trunks of the aortic arch. The camera flies between
// those, see planApproach(). Below 3.6 cm lie the coronary arteries, which must stay on the surface.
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
  uniform vec3 uHot;
  varying vec3 vPoint;
  varying vec3 vNormal_;
  varying vec3 vTurned;
  varying vec3 vView;
  varying vec4 vKind;
  varying float vOpen;

  const vec3 slice = vec3(0.3797, 0.8593, 0.3397);

  // How strongly a point glows: dark, then the front arrives, then it fades while it recovers.
  float fired(float since, float delay, float stretch) {
    float after = since * 1000.0 / stretch - delay;
    return smoothstep(-6.0, 10.0, after) * exp(-max(after, 0.0) / 95.0);
  }

  void main() {
    vec3 n = normalize(vTurned);
    vec3 view = normalize(vView);
    vec3 flat_ = normalize(vNormal_);
    float field = dot(vPoint, slice) / 0.24;
    float slope = gradient(field);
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

// The UPEC device: three rounded arms, 120 degrees apart, as in the photograph of the prototype.
const ARM = 3.15;
const HALF = 0.72;

const armDistance = /* glsl */`
  float arm(vec2 p, vec2 direction) {
    float along = clamp(dot(p, direction), 0.0, ${(ARM - HALF).toFixed(3)});
    return length(p - direction * along) - ${HALF.toFixed(3)};
  }
  float blend(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
  }
  float outline(vec2 p) {
    float d = arm(p, vec2(1.0, 0.0));
    d = blend(d, arm(p, vec2(-0.5, 0.8660)), 0.55);
    return blend(d, arm(p, vec2(-0.5, -0.8660)), 0.55);
  }
`;

function outline(x, y) {
  const arm = (dx, dy) => {
    const along = clamp(x * dx + y * dy, 0, ARM - HALF);
    return Math.hypot(x - dx * along, y - dy * along) - HALF;
  };
  const blend = (a, b, k) => {
    const h = clamp(0.5 + (0.5 * (b - a)) / k);
    return b * (1 - h) + a * h - k * h * (1 - h);
  };
  return blend(blend(arm(1, 0), arm(-0.5, 0.866), 0.55), arm(-0.5, -0.866), 0.55);
}

function deviceGeometry() {
  const points = [];
  for (let i = 0; i < 210; i += 1) {
    const angle = (i / 210) * Math.PI * 2;
    let near = 0;
    let far = ARM + 1;
    for (let k = 0; k < 24; k += 1) {
      const middle = (near + far) / 2;
      if (outline(Math.cos(angle) * middle, Math.sin(angle) * middle) < -0.2) near = middle;
      else far = middle;
    }
    points.push(new Vector2(Math.cos(angle) * near, Math.sin(angle) * near));
  }
  const geometry = new ExtrudeGeometry(new Shape(points), {
    depth: 0.34, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.2, bevelSegments: 7, curveSegments: 1,
  });
  geometry.translate(0, 0, -0.17);
  return geometry;
}

const deviceVertex = /* glsl */`
  varying vec3 vPoint;
  varying vec3 vNormal_;
  varying vec3 vTurned;
  varying vec3 vView;
  void main() {
    vPoint = position;
    vNormal_ = normal;
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    vTurned = normalMatrix * normal;
    vView = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }
`;

const deviceFragment = /* glsl */`
  uniform vec3 uSince;
  uniform vec3 uHot;
  uniform float uOn;
  varying vec3 vPoint;
  varying vec3 vNormal_;
  varying vec3 vTurned;
  varying vec3 vView;
  ${armDistance}
  void main() {
    vec3 n = normalize(vTurned);
    float inside = -outline(vPoint.xy);
    // On top: offset contours of the outline. On the side: slices.
    float top = smoothstep(0.5, 0.9, normalize(vNormal_).z);
    float field = mix(vPoint.z / 0.16, inside / 0.105, top);
    float slope = mix(gradient(vPoint.z / 0.16), gradient(inside / 0.105), top);
    // The name is engraved in the first arm; the contours keep clear of it.
    vec2 plate = abs(vPoint.xy - vec2(1.12, 0.0)) - vec2(0.56, 0.14);
    ink = 1.0 - top * (1.0 - smoothstep(0.0, 0.09, length(max(plate, 0.0))));
    Surface s = surface(n, normalize(vView), vec3(0.0), field, slope, 1.0);

    vec2 q = vPoint.xy;
    float electrode = 1e3;
    for (int k = 0; k < 3; k++) {
      float turn = float(k) * 2.094395;
      vec2 d = vec2(cos(turn), sin(turn));
      vec2 tip = d * 2.42;
      vec2 side = vec2(-d.y, d.x) * 0.31;
      electrode = min(electrode, min(length(q - tip - side), length(q - tip + side)));
    }
    float edge = gradient(electrode);
    float disc = (1.0 - smoothstep(0.15 - edge, 0.15 + edge, electrode)) * top;
    float ring = (1.0 - smoothstep(0.02, 0.02 + edge * 1.5, abs(electrode - 0.24))) * top;
    float since = min(uSince.y, uSince.z);
    float pulse = exp(-since * 5.0) * uOn;

    vec3 light = mix(s.light, uLine * (0.35 + 0.7 * s.facing), disc);
    light += uHot * (disc + ring) * pulse * 1.6;
    // The signal runs from the electrodes to the middle, contour by contour.
    float run = exp(-pow((length(q) - (2.6 - since * 7.0)) * 2.2, 2.0));
    light += uHot * run * s.lines * uOn * 0.9;
    gl_FragColor = vec4(develop(light), 1.0);
    #include <colorspace_fragment>
  }
`;

function engraving() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const context = canvas.getContext('2d');
  context.font = "500 104px 'Anybody', sans-serif";
  context.fontStretch = 'expanded';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#ffd9c9';
  context.fillText('UPEC', 256, 84);
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 4;
  return texture;
}

export async function createHeart({ light = false } = {}) {
  const [muscle, arteries] = await Promise.all([
    loadMesh(...MUSCLE),
    loadMesh('/film/coronaries.bin', ['aReach', 'aVentricle'], { finer: !light }),
    document.fonts.load("500 104px 'Anybody'"),
  ]);

  const live = {
    uVentricles: { value: 0 },
    uAtria: { value: 0 },
    uSince: { value: new Vector3(9, 9, 9) },
    uFibrillating: { value: 0 },
    uHot: { value: new Vector3(1.0, 0.3, 0.2) },
    uOn: { value: 1 },
  };
  const scene = new Scene();
  const body = new Group();
  scene.add(body);
  const muscleMaterial = lacquerMaterial({ palette: 'heart', uniforms: live, vertex: heartVertex, fragment: heartFragment });
  const arteryMaterial = lacquerMaterial({ palette: 'heart', uniforms: live, vertex: coronaryVertex, fragment: coronaryFragment });
  const heartMesh = new Mesh(muscle, muscleMaterial);
  const arteryMesh = new Mesh(arteries, arteryMaterial);
  heartMesh.frustumCulled = false;
  arteryMesh.frustumCulled = false;
  body.add(heartMesh, arteryMesh);

  const deviceMaterial = lacquerMaterial({ palette: 'device', uniforms: live, vertex: deviceVertex, fragment: deviceFragment });
  const device = new Group();
  const shell = new Mesh(deviceGeometry(), deviceMaterial);
  const plate = new Mesh(new PlaneGeometry(1.42, 0.445), new MeshBasicMaterial({ map: engraving(), transparent: true, opacity: 0.85, depthWrite: false }));
  plate.position.set(1.12, 0, 0.383);
  device.add(shell, plate);
  device.scale.setScalar(1.12);
  scene.add(device);

  return {
    scene,
    body,
    device,
    /** Swaps in the heart with the smoother vessels. They take longer to work out, so the film starts without. */
    async polish() {
      const fine = await loadMesh(...MUSCLE, { focus: VESSELS });
      heartMesh.geometry.dispose();
      heartMesh.geometry = fine;
    },
    update({ heartbeat, camera, fade, calm, spotlight = 0 }) {
      const { sinceAtria, sinceVentricles, sinceEctopic } = heartbeat;
      const squeeze = (t) => smooth(0.05, 0.27, t) * (1 - smooth(0.33, 0.58, t));
      live.uVentricles.value = calm ? 0 : Math.max(squeeze(sinceVentricles), 0.75 * squeeze(sinceEctopic * 0.85));
      live.uAtria.value = calm ? 0 : smooth(0.04, 0.13, sinceAtria) * (1 - smooth(0.14, 0.27, sinceAtria));
      live.uSince.value.set(sinceAtria, sinceVentricles, sinceEctopic);
      live.uFibrillating.value = heartbeat.fibrillating;
      scene.updateMatrixWorld(true);
      [heartMesh, shell].forEach((mesh) => {
        mesh.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
        mesh.material.uniforms.uTurn.value.setFromMatrix4(mesh.modelViewMatrix);
      });
      // While the device is in front, the heart steps back into the dark.
      muscleMaterial.uniforms.uFade.value = fade * (1 - 0.62 * spotlight);
      arteryMaterial.uniforms.uFade.value = fade * (1 - 0.62 * spotlight);
      deviceMaterial.uniforms.uFade.value = fade;
      plate.material.opacity = 0.85 * fade;
    },
  };
}
