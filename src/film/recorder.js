// Xlectrographer, the handheld recorder on the bench right now. It is not published yet, so this is its
// outside and nothing more: the real outline of the board, its sockets, buttons and radio module at
// their true places, and the lids of the shields closed. There are no circuit, no tracks, no names of
// parts and no figures in here. Please keep it that way until the paper is out.
//
// All places are in millimetres from the upper left corner of the board, as in the board file.

import {
  CanvasTexture, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Shape, Vector2, Vector4,
} from 'three';
import { typeface } from '../surely.js';
import { lacquerMaterial, machineMaterial } from './materials.js';
import { assemble, curve, drum, pipe, plate } from './solids.js';
import { smooth } from './track.js';

const UNIT = 0.2;            // scene units per millimetre
const SIZE = 99;
const THICK = 1.6;
const NOTCH = { left: 16.3, right: 38.2, top: 93.25 }; // room for the antenna

const X = (x) => (x - SIZE / 2) * UNIT;
const Y = (y) => (SIZE / 2 - y) * UNIT;

// left, right, top, bottom, height above the board
const LIDS = [[2.8, 34.8, 37.5, 69.5, 4.4], [55.5, 92.3, 37.5, 71.2, 4.4], [78.2, 90.9, 74.5, 88.1, 3.4]];
const RADIO = [18, 34, 75.4, 92.6, 3.2];
const SOCKETS = [[1.3, 32.6, -6.8, 8.7, 12.5], [53.2, 93.5, -6.8, 8.7, 12.5]];
const SMALL = [
  [0.6, 5.4, 74, 80, 4], [0.6, 5.4, 82, 88, 4], [93.6, 98.4, 74, 80, 4], [93.6, 98.4, 82, 88, 4], // side sockets
  [57.2, 66.2, 92.2, 99.6, 3.2], [78.2, 83.2, 89.5, 97.5, 5.6],
];
const BUTTONS = [[48.45, 76.05], [58.15, 76.05], [10.75, 89.9], [71.15, 95.6]];

/** The board: a rounded square with a notch, turned into a sheet with soft edges. */
function sheet() {
  const [a, b] = [0, SIZE];
  const r = 1.5;
  const shape = new Shape();
  const at = (x, y) => [X(x), Y(y)];
  const round = (x, y, towardsX, towardsY) => shape.quadraticCurveTo(...at(x, y), ...at(towardsX, towardsY));
  shape.moveTo(...at(a + r, a));
  shape.lineTo(...at(b - r, a));
  round(b, a, b, a + r);
  shape.lineTo(...at(b, b - r));
  round(b, b, b - r, b);
  shape.lineTo(...at(NOTCH.right, b));
  shape.lineTo(...at(NOTCH.right, NOTCH.top + 0.6));
  round(NOTCH.right, NOTCH.top, NOTCH.right - 0.6, NOTCH.top);
  shape.lineTo(...at(NOTCH.left + 0.6, NOTCH.top));
  round(NOTCH.left, NOTCH.top, NOTCH.left, NOTCH.top + 0.6);
  shape.lineTo(...at(NOTCH.left, b));
  shape.lineTo(...at(a + r, b));
  round(a, b, a, b - r);
  shape.lineTo(...at(a, a + r));
  round(a, a, a + r, a);
  const bevel = 0.05;
  const geometry = new ExtrudeGeometry(shape, {
    depth: THICK * UNIT - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 8,
  });
  geometry.translate(0, 0, -THICK * UNIT + bevel);
  return geometry;
}

const boardVertex = /* glsl */`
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

const boardFragment = (count) => /* glsl */`
  uniform vec4 uParts[${count}];   // centre and half the size of everything that stands on the board
  uniform vec4 uName;               // the same for the lettering
  uniform float uSince;             // seconds since the last heartbeat
  uniform vec3 uHot;
  varying vec3 vPoint;
  varying vec3 vNormal_;
  varying vec3 vTurned;
  varying vec3 vView;
  float box(vec2 p, vec4 area) {
    vec2 d = abs(p - area.xy) - area.zw;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
  }
  void main() {
    vec2 q = vPoint.xy;
    // Lines at equal distances around every part and along the edge. They are drawn, not copied: the
    // real tracks run elsewhere.
    float field = -(box(q, vec4(0.0, 0.0, 7.4, 7.4)) - 2.5);
    for (int i = 0; i < ${count}; i++) field = min(field, box(q, uParts[i]));
    field /= 0.31;
    float top = smoothstep(0.5, 0.9, abs(normalize(vNormal_).z));
    ink = top * smoothstep(0.0, 0.16, box(q, uName));
    Surface s = surface(normalize(vTurned), normalize(vView), vec3(0.0), field, gradient(field), 1.0);
    // With every heartbeat a wave runs from the sockets into the shields.
    float wave = (9.9 - q.y) - uSince * 15.0;
    float run = exp(-wave * wave * 0.5) * (1.0 - smoothstep(0.75, 1.05, uSince));
    vec3 light = s.light * 0.82 + uLine * s.lines * 0.05 + uHot * run * (s.lines * 1.5 + 0.05);
    gl_FragColor = vec4(develop(light), 1.0);
    #include <colorspace_fragment>
  }
`;

/** Lettering as on the board itself. Each line fills a share of the width; sizes in millimetres. */
function lettering(lines, { width, height }) {
  const canvas = document.createElement('canvas');
  const scale = 1024 / width;
  canvas.width = 1024;
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d');
  context.fontStretch = 'expanded';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#ffe9dc';
  lines.forEach(({ text, share, at }) => {
    context.font = "450 100px 'Anybody', sans-serif";
    const size = (100 * share * canvas.width) / context.measureText(text).width;
    context.font = `450 ${size}px 'Anybody', sans-serif`;
    context.fillText(text, 512, canvas.height * at);
  });
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  return new Mesh(
    new PlaneGeometry(width * UNIT, height * UNIT),
    new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
  );
}

/** A box on the board, given by its place in millimetres. */
const block = ([left, right, top, bottom, height], { corner = 0.8, edge = 0.5, spacing = 0.26, tone = 0, lift = 0 } = {}) => ({
  solid: plate({
    width: (right - left) * UNIT, height: (bottom - top) * UNIT, depth: height * UNIT, corner: corner * UNIT, edge: edge * UNIT, spacing, detail: 6,
  }),
  at: [X((left + right) / 2), Y((top + bottom) / 2), (height / 2 + lift) * UNIT],
  tone,
});

const area = ([left, right, top, bottom]) => new Vector4(
  X((left + right) / 2), Y((top + bottom) / 2), ((right - left) / 2) * UNIT, ((bottom - top) / 2) * UNIT,
);

export async function createRecorder({ light = false } = {}) {
  await typeface('Anybody');
  const object = new Group();
  // It lies on the bench, with the sockets away from the viewer.
  const board = new Group();
  board.rotation.x = -Math.PI / 2;
  object.add(board);

  const parts = [...LIDS, RADIO, ...SOCKETS.map(([l, r, , bottom]) => [l, r, -2, bottom]), ...SMALL].map(area);
  BUTTONS.forEach(([x, y]) => parts.push(new Vector4(X(x), Y(y), 2.6 * UNIT, 2.6 * UNIT)));
  const name = { left: 20, right: 79, top: 16.6, bottom: 30.4 };
  const live = {
    uSince: { value: 9 },
    uHot: { value: [1.0, 0.36, 0.22] },
    uParts: { value: parts },
    uName: { value: area([name.left, name.right, name.top, name.bottom]) },
  };
  const copper = lacquerMaterial({ palette: 'copper', uniforms: live, vertex: boardVertex, fragment: boardFragment(parts.length) });
  const steel = machineMaterial({ palette: 'steel', hot: [1.0, 0.36, 0.22] });
  const black = machineMaterial({ palette: 'chip', hot: [1.0, 0.36, 0.22] });
  const build = (pieces, material) => new Mesh(assemble(pieces), material);
  board.add(new Mesh(sheet(), copper));

  // The lids of the shields lie loose until the scene has arrived, then they close.
  const lids = LIDS.map((place) => {
    const lid = build([block(place, { corner: 2.2, edge: 0.9, spacing: 0.29, tone: 0.55 })], steel);
    board.add(lid);
    return lid;
  });

  const segments = light ? 18 : 28;
  board.add(
    // Radio module: a small can, and its antenna over the notch.
    build([block(RADIO, { corner: 1.2, edge: 0.6, spacing: 0.24 })], steel),
    build([
      block([17, 35, 73.4, 98.9, 0.8], { corner: 0.6, edge: 0.2, spacing: 0.2 }),
      ...SMALL.map((place) => block(place, { corner: 0.9, edge: 0.4, spacing: 0.2 })),
      ...BUTTONS.map(([x, y]) => block([x - 2.6, x + 2.6, y - 2.6, y + 2.6, 1.7], { corner: 0.8, edge: 0.3, spacing: 0.17 })),
      ...SOCKETS.map((place) => block(place, { corner: 1.6, edge: 0.7, spacing: 0.34 })),
    ], black),
    build([
      ...BUTTONS.map(([x, y]) => ({
        solid: drum({ radius: 1.7 * UNIT, height: 1.5 * UNIT, edge: 0.06, spacing: 0.09, segments }), at: [X(x), Y(y), 2.2 * UNIT], turn: [Math.PI / 2, 0, 0],
      })),
      // The metal collars of the two sockets, and the plugs in them.
      ...SOCKETS.map(([left, right, top, , height]) => ({
        solid: plate({ width: (right - left) * UNIT, height: height * UNIT, depth: 0.22, corner: 1.4 * UNIT, edge: 0.07, spacing: 0.2, detail: 6 }),
        at: [X((left + right) / 2), Y(top - 0.4), (height / 2) * UNIT],
        turn: [Math.PI / 2, 0, 0],
      })),
      ...SOCKETS.flatMap(([left, right, top, , height]) => [left + 3.4, right - 3.4].map((x) => ({
        solid: drum({ radius: 1.7 * UNIT, height: 6 * UNIT, edge: 0.07, spacing: 0.14, segments }), at: [X(x), Y(top - 4), (height / 2) * UNIT],
      }))),
    ], steel),
  );

  // The cables of the electrodes leave to the back.
  const cables = machineMaterial({ palette: 'chip', hot: [1.0, 0.36, 0.22] });
  board.add(build(SOCKETS.flatMap(([left, right, top, , height], i) => {
    const middle = (left + right) / 2;
    const side = i ? 1.15 : 0.7; // both to the right, away from the words
    const wide = right - left - 9;
    const z = (height / 2) * UNIT;
    return [
      block([middle - wide / 2, middle + wide / 2, top - 24, top - 5, height - 1.5], { corner: 3, edge: 1.6, spacing: 0.3, lift: 0.75 }),
      {
        solid: pipe(curve([
          [X(middle), Y(top - 22), z], [X(middle), Y(top - 34), z + 0.3], [X(middle) + side * 1.6, Y(top - 52), z + 2.6],
          [X(middle) + side * 5.2, Y(top - 74), z + 3.4], [X(middle) + side * 11, Y(top - 104), z + 1.2], [X(middle) + side * 15, Y(top - 150), z - 2],
        ], light ? 5 : 9), 0.52, { sides: light ? 9 : 14, spacing: 0.42 }),
      },
    ];
  }), cables));

  // Both lines stand on the real board too.
  const title = lettering([
    { text: 'Xlectrographer', share: 0.92, at: 0.36 },
    { text: 'by Rana Talha Khalid', share: 0.56, at: 0.79 },
  ], { width: name.right - name.left, height: name.bottom - name.top });
  title.position.set(X((name.left + name.right) / 2), Y((name.top + name.bottom) / 2), 0.02);
  board.add(title);

  return {
    object,

    update({ stage, fade }) {
      const { state, heartbeat, calm } = stage;
      const since = calm ? 0.35 : Math.min(heartbeat.sinceVentricles, heartbeat.sinceEctopic);
      live.uSince.value = since;
      const closed = smooth(0.35, 1, fade);
      lids.forEach((lid, i) => {
        lid.position.z = (1 - closed) * (4 + i * 1.2);
        lid.rotation.x = (1 - closed) * (i % 2 ? -0.35 : 0.3);
      });
      // The wave arrives under the shields and one sees it through the seams.
      steel.uniforms.uGlow.value = 0.03 + 0.75 * Math.exp(-(((since - 0.46) * 5) ** 2));
      board.rotation.z = Math.sin(state.time * 0.4) * 0.03;
      object.position.y = Math.sin(state.time * 0.7) * 0.18;
      [copper, steel, black, cables].forEach(({ uniforms }) => {
        uniforms.uFade.value = fade;
      });
      title.material.opacity = 0.92 * fade;
    },
  };
}
