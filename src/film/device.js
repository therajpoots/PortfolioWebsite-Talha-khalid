// UPEC, the device on the chest: three rounded arms, 120 degrees apart, as in the photograph of the
// prototype. It opens along its axis and shows what is inside.

import {
  CanvasTexture, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Shape, Vector2,
} from 'three';
import { typeface } from '../surely.js';
import { label, showLabels } from './labels.js';
import { lacquerMaterial, machineMaterial } from './materials.js';
import { assemble, drum, nextPicture, plate } from './solids.js';
import { clamp, smooth } from './track.js';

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

/** The outline of the device, moved inwards, as a rounded sheet. */
function sheet({ inset, depth, bevel }) {
  const points = [];
  for (let i = 0; i < 210; i += 1) {
    const angle = (i / 210) * Math.PI * 2;
    let near = 0;
    let far = ARM + 1;
    for (let k = 0; k < 24; k += 1) {
      const middle = (near + far) / 2;
      if (outline(Math.cos(angle) * middle, Math.sin(angle) * middle) < -inset - bevel) near = middle;
      else far = middle;
    }
    points.push(new Vector2(Math.cos(angle) * near, Math.sin(angle) * near));
  }
  const geometry = new ExtrudeGeometry(new Shape(points), {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 6, curveSegments: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

const sheetVertex = /* glsl */`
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

const shellFragment = /* glsl */`
  uniform vec3 uSince;
  uniform vec3 uHot;
  uniform float uNamed;      // 1: the name is engraved and the electrodes show
  varying vec3 vPoint;
  varying vec3 vNormal_;
  varying vec3 vTurned;
  varying vec3 vView;
  ${armDistance}
  void main() {
    vec3 n = normalize(vTurned);
    float inside = -outline(vPoint.xy);
    // On top: offset contours of the outline. On the side: slices.
    float top = smoothstep(0.5, 0.9, abs(normalize(vNormal_).z));
    float field = mix(vPoint.z / 0.16, inside / 0.105, top);
    float slope = mix(gradient(vPoint.z / 0.16), gradient(inside / 0.105), top);
    // The name is engraved in the first arm; the contours keep clear of it.
    vec2 plate = abs(vPoint.xy - vec2(1.12, 0.0)) - vec2(0.56, 0.14);
    ink = 1.0 - uNamed * top * (1.0 - smoothstep(0.0, 0.09, length(max(plate, 0.0))));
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
    float pulse = exp(-since * 5.0);

    vec3 light = mix(s.light, uLine * (0.35 + 0.7 * s.facing), disc);
    light += uHot * (disc + ring) * pulse * 1.6;
    // The signal runs from the electrodes to the middle, contour by contour.
    float run = exp(-pow((length(q) - (2.6 - since * 7.0)) * 2.2, 2.0));
    light += uHot * run * s.lines * 0.9;
    gl_FragColor = vec4(develop(light), 1.0);
    #include <colorspace_fragment>
  }
`;

const boardFragment = /* glsl */`
  uniform vec3 uSince;
  uniform vec3 uHot;
  varying vec3 vPoint;
  varying vec3 vNormal_;
  varying vec3 vTurned;
  varying vec3 vView;
  ${armDistance}
  float box(vec2 p, vec2 centre, vec2 half_) {
    vec2 d = abs(p - centre) - half_;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
  }
  void main() {
    vec2 q = vPoint.xy;
    // Copper runs at equal distances around the parts and along the edge, as traces do.
    float inside = -outline(q);
    float parts = box(q, vec2(0.0), vec2(0.62, 0.86));
    for (int k = 0; k < 3; k++) {
      float turn = float(k) * 2.094395;
      vec2 local = vec2(q.x * cos(turn) + q.y * sin(turn), -q.x * sin(turn) + q.y * cos(turn));
      parts = min(parts, box(local, vec2(1.98, 0.0), vec2(0.34, 0.26)));
    }
    float field = min(inside, parts) / 0.082;
    float top = smoothstep(0.5, 0.9, abs(normalize(vNormal_).z));
    float slope = gradient(field);
    ink = top;
    Surface s = surface(normalize(vTurned), normalize(vView), vec3(0.0), field, slope, 1.0);
    float since = min(uSince.y, uSince.z);
    float run = exp(-pow((length(q) - (2.6 - since * 7.0)) * 2.4, 2.0));
    vec3 light = s.light + uLine * s.lines * 0.16 + uHot * run * s.lines * 1.4;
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

/** A place on one of the three arms. */
const onArm = (arm, along, height) => {
  const turn = (arm * Math.PI * 2) / 3;
  return [Math.cos(turn) * along, Math.sin(turn) * along, height];
};

export async function createDevice({ uniforms }) {
  await Promise.all([typeface('Anybody'), typeface('Mona Sans')]);
  const object = new Group();
  const shell = (geometry, named) => new Mesh(geometry, lacquerMaterial({
    palette: 'device', uniforms: { ...uniforms, uNamed: { value: named } }, vertex: sheetVertex, fragment: shellFragment,
  }));
  const lid = new Group();
  const lidShell = shell(sheet({ inset: 0, depth: 0.1, bevel: 0.13 }), 1);
  const name = new Mesh(
    new PlaneGeometry(1.42, 0.445),
    new MeshBasicMaterial({ map: engraving(), transparent: true, opacity: 0.85, depthWrite: false }),
  );
  name.position.set(1.12, 0, 0.19);
  lid.add(lidShell, name);

  await nextPicture();
  const boardMaterial = lacquerMaterial({ palette: 'copper', uniforms, vertex: sheetVertex, fragment: boardFragment });
  const board = new Mesh(sheet({ inset: 0.16, depth: 0.03, bevel: 0.025 }), boardMaterial);

  await nextPicture();
  // What sits on the board: the processor in the middle, one sensor chip on each arm.
  const turnOf = (arm) => [0, 0, (arm * Math.PI * 2) / 3];
  const chipMaterial = machineMaterial({ palette: 'chip', hot: [1.0, 0.24, 0.16] });
  const chips = new Mesh(assemble([
    { solid: plate({ width: 1.1, height: 1.5, depth: 0.2, corner: 0.16, edge: 0.05, spacing: 0.075 }), at: [0, 0, 0.14] },
    { solid: plate({ width: 0.92, height: 0.26, depth: 0.05, corner: 0.04, edge: 0.02, spacing: 0.06 }), at: [0, 0.55, 0.27], tone: 0.5 },
    { solid: plate({ width: 0.56, height: 0.4, depth: 0.16, corner: 0.09, edge: 0.04, spacing: 0.055 }), at: onArm(0, 1.98, 0.12), turn: turnOf(0) },
    { solid: plate({ width: 0.12, height: 0.12, depth: 0.05, corner: 0.05, edge: 0.02, spacing: 0.03 }), at: onArm(0, 1.86, 0.22), turn: turnOf(0), tone: 1 },
    { solid: plate({ width: 0.46, height: 0.46, depth: 0.16, corner: 0.09, edge: 0.04, spacing: 0.055 }), at: onArm(1, 1.98, 0.12), turn: turnOf(1) },
    { solid: plate({ width: 0.3, height: 0.3, depth: 0.14, corner: 0.07, edge: 0.03, spacing: 0.05 }), at: onArm(2, 1.72, 0.11), turn: turnOf(2) },
    { solid: drum({ radius: 0.24, height: 0.22, edge: 0.06, spacing: 0.055, segments: 28 }), at: onArm(2, 2.16, 0.14), turn: [Math.PI / 2, 0, 0], tone: 0.35 },
  ]), chipMaterial);

  const batteryMaterial = machineMaterial({ palette: 'steel' });
  const battery = new Mesh(assemble([
    { solid: plate({ width: 1.5, height: 1.05, depth: 0.34, corner: 0.2, edge: 0.09, spacing: 0.085 }) },
  ]), batteryMaterial);

  await nextPicture();
  const base = shell(lidShell.geometry, 0);
  const layers = [
    { part: lid, closed: 0.12, open: 4.6 },
    { part: chips, closed: 0.0, open: 1.05 },
    { part: board, closed: 0.0, open: 0.5 },
    { part: battery, closed: -0.05, open: -1.5 },
    { part: base, closed: -0.12, open: -3.3 },
  ];
  object.add(...layers.map(({ part }) => part));
  object.scale.setScalar(1.12);

  const names = [
    { text: 'ESP32', at: [0, 0.5, 1.9], align: 0.5 },
    { text: 'Pulse: MAX30102', at: onArm(0, 2.75, 1.0), align: 0 },
    { text: 'ECG: ADS1292R', at: onArm(1, 2.75, 1.0), align: 1 },
    { text: 'Heart sounds: MAX9814', at: [-0.2, -2.5, 0.8], align: 0 },
  ].map(({ text, at, align }) => {
    const sprite = label(text, { size: 14, align });
    sprite.position.set(...at);
    object.add(sprite);
    return sprite;
  });

  return {
    object,
    /** `open` pulls the layers apart, 0 to 1. */
    update({ open, camera, view, fade, since }) {
      layers.forEach(({ part, closed, open: away }, i) => {
        // The lid leaves first, the inner layers follow.
        const t = smooth(i * 0.05, 0.75 + i * 0.05, open);
        part.position.z = closed + (away - closed) * t;
      });
      object.updateMatrixWorld(true);
      [lidShell, base, board].forEach((mesh) => {
        mesh.material.uniforms.uFade.value = fade;
      });
      [chipMaterial, batteryMaterial].forEach((material) => {
        material.uniforms.uFade.value = fade * smooth(0.0, 0.2, open);
      });
      chipMaterial.uniforms.uGlow.value = 0.35 + 1.1 * Math.exp(-since * 5);
      name.material.opacity = 0.85 * fade;
      showLabels(names, camera, view, smooth(0.72, 0.98, open) * fade);
    },
  };
}
