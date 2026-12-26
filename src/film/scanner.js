// The MRI scanner: a ring around the heart. Its scan plane is where the contour lines of the heart
// turn into axial slices, the pictures such a machine takes.

import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { lacquerMaterial } from './materials.js';
import { assemble, reach, turned } from './solids.js';

const RING = { radius: 14.0, thick: 3.7, tall: 5.2, height: 2.5 };

const vertex = /* glsl */`
  attribute float aField;
  varying float vField;
  varying vec3 vPlace;
  varying vec3 vTurned;
  varying vec3 vView;
  void main() {
    vField = aField;
    vec4 place = modelMatrix * vec4(position, 1.0);
    vPlace = place.xyz;
    vec4 seen = viewMatrix * place;
    vTurned = normalMatrix * normal;
    vView = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }
`;

const fragment = /* glsl */`
  uniform vec2 uScan;        // height of the scan plane and its light
  uniform float uMiddle;     // height of the middle of the ring
  uniform vec3 uHot;
  varying float vField;
  varying vec3 vPlace;
  varying vec3 vTurned;
  varying vec3 vView;
  void main() {
    vec3 n = normalize(vTurned);
    Surface s = surface(n, normalize(vView), vec3(0.0), vField, gradient(vField), 1.0);
    vec3 light = s.light;
    // The plane lights up the bore where it passes, and a little of the wall around it.
    float away = abs(vPlace.y - uScan.x);
    float bore = 1.0 - smoothstep(11.6, 13.0, length(vPlace.xz));
    float line = 1.0 - smoothstep(0.0, 2.4 * uPixel, away / max(gradient(vPlace.y), 1e-5));
    light += uHot * bore * uScan.y * (line * 1.6 + exp(-away * away * 1.4) * (0.10 + 0.8 * s.lines));
    // The lamp ring at both mouths of the bore.
    float mouth = abs(abs(vPlace.y - uMiddle) - 3.9);
    light += vec3(0.75, 0.88, 1.0) * bore * (1.0 - smoothstep(0.0, 0.16, mouth)) * 0.9;
    gl_FragColor = vec4(develop(light), 1.0);
    #include <colorspace_fragment>
  }
`;

function plateText(words) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const context = canvas.getContext('2d');
  context.font = "400 112px 'Anybody', sans-serif";
  context.fontStretch = 'expanded';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#eef2ff';
  context.fillText(words, 256, 84);
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

export function createScanner({ light, uniforms }) {
  // The section of the ring is a superellipse, clockwise so that the skin faces outwards.
  const steps = light ? 34 : 52;
  const profile = Array.from({ length: steps }, (_, i) => {
    const angle = Math.PI / 2 - (i / steps) * Math.PI * 2;
    const r = reach(angle, 4);
    return [RING.radius + Math.cos(angle) * r * RING.thick, Math.sin(angle) * r * RING.tall];
  });
  const middle = { value: RING.height };
  const material = lacquerMaterial({ palette: 'steel', uniforms: { ...uniforms, uMiddle: middle }, vertex, fragment });
  const ring = new Mesh(assemble([{ solid: turned(profile, { segments: light ? 72 : 128, spacing: 0.56, closed: true }) }]), material);
  ring.frustumCulled = false;

  // The field strength of the scanner he learned on stands on its front.
  const sign = new Mesh(new PlaneGeometry(6.4, 2), new MeshBasicMaterial({ map: plateText('1.5 T'), transparent: true, depthWrite: false }));
  const turn = -0.14;
  sign.position.set(Math.sin(turn) * (RING.radius + 1.35), RING.tall + 0.03, Math.cos(turn) * (RING.radius + 1.35));
  sign.rotation.set(-Math.PI / 2, 0, turn);
  const scanner = new Group();
  scanner.add(ring, sign);

  return {
    object: scanner,
    /** `arrive` goes from 0, high above the heart, to 1, around it. */
    update({ arrive, fade }) {
      scanner.visible = arrive > 0.004;
      scanner.position.set(0.5, RING.height + (1 - arrive) * 46, -0.6);
      scanner.rotation.set((1 - arrive) * 0.7, 0, (1 - arrive) * -0.35);
      middle.value = scanner.position.y;
      material.uniforms.uFade.value = fade * Math.min(1, arrive * 4);
      sign.material.opacity = 0.8 * fade * Math.min(1, arrive * 4);
    },
  };
}
