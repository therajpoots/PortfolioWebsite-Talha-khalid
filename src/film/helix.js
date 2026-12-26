// Teaching and the credits: DNA in its real proportions. Where teaching begins the helix opens like a
// zipper, and each half builds itself a new partner. That is how life passes on what it knows. The two
// copies then stand on both sides of the credits and turn as they roll.
//
// The code is real too: one codon for every letter of a name, between a start and a stop. A cell that
// reads it would build a protein with that name.

import { BufferAttribute, BufferGeometry, Mesh, Scene } from 'three';
import { label, showLabels } from './labels.js';
import { lacquerMaterial } from './materials.js';
import { DEGREES, Track, clamp, mix, smooth } from './track.js';

// The most common human codon for every amino acid the name needs.
const CODONS = { R: 'CGG', A: 'GCC', N: 'AAC', T: 'ACC', L: 'CTG', H: 'CAC', K: 'AAG', I: 'ATC', D: 'GAC' };
const NAME = 'RANATALHAKHALID';
const CODE = ['ATG', ...[...NAME].map((letter) => CODONS[letter]), 'TAA'].join('');
const PARTNER = { A: 'T', T: 'A', G: 'C', C: 'G' };

// One nanometre is two units. B-DNA: 2 nm across, 0.332 nm from base to base, 10.5 bases a turn.
const RADIUS = 1.94;
const RISE = 0.664;
const TURN = (2 * Math.PI) / (10.5 * RISE);
const GROOVE = 2.35;                 // angle between the two strands; not half a turn, hence two grooves
const COUNT = CODE.length;
const LENGTH = COUNT * RISE;
const OPENING = 7.5;                 // how gently the two copies part
const GAP = 2.4;                     // bases that stand alone for a moment before their partner comes

const shape = /* glsl */`
  uniform float uShift;   // the helix travels with the page
  uniform float uSpin;
  uniform float uFork;    // height up to which it is still one helix
  uniform float uApart;   // how far each copy moves aside

  // The axis of one copy (side -1 or 1) at a height, and the direction across it.
  void axis(float y, float side, out vec3 centre, out vec3 across) {
    float t = clamp((y - uFork) / ${OPENING.toFixed(1)}, 0.0, 1.0);
    float slope = side * uApart * 6.0 * t * (1.0 - t) / ${OPENING.toFixed(1)};
    centre = vec3(side * uApart * t * t * (3.0 - 2.0 * t), y, 0.0);
    across = normalize(vec3(1.0, -slope, 0.0));
  }

  vec3 backbone(float y, float side, float phase, out vec3 centre) {
    vec3 across;
    axis(y, side, centre, across);
    float angle = ${TURN.toFixed(5)} * (y - uShift) + uSpin + phase;
    return centre + ${RADIUS.toFixed(2)} * (across * sin(angle) + vec3(0.0, 0.0, cos(angle)));
  }

  // New strands grow behind the fork: 0 not there yet, 1 complete.
  float grown(float y, float fresh) {
    return mix(1.0, smoothstep(0.0, 0.5, y - uFork - ${GAP.toFixed(1)}), fresh);
  }
`;

const strandVertex = /* glsl */`
  attribute vec2 aSpot;      // place along the strand, angle around it
  attribute vec3 aStrand;    // side of its copy, phase, 1 for a new strand
  varying vec3 vTurned;
  varying vec3 vView;
  varying float vField;
  varying float vHeight;
  varying float vFresh;
  ${shape}
  void main() {
    float y = (aSpot.x - 0.5) * ${LENGTH.toFixed(3)};
    vec3 centre;
    vec3 other;
    vec3 here = backbone(y, aStrand.x, aStrand.y, centre);
    vec3 ahead = backbone(y + 0.05, aStrand.x, aStrand.y, other);
    vec3 way = normalize(ahead - here);
    vec3 out_ = normalize(here - centre);
    vec3 side = normalize(cross(way, out_));
    vec3 n = out_ * cos(aSpot.y) + side * sin(aSpot.y);
    float thick = 0.36 * grown(y, aStrand.z);
    vHeight = y;
    vFresh = aStrand.z;
    // A thread that winds around the strand.
    vField = (y - uShift) * ${(Math.hypot(1, RADIUS * TURN) / 0.26).toFixed(4)} + aSpot.y / 6.283185;
    vec4 seen = modelViewMatrix * vec4(here + n * thick, 1.0);
    vTurned = normalMatrix * n;
    vView = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }
`;

const baseVertex = /* glsl */`
  attribute vec3 aSpot;      // place from the strand to the middle, angle around, thickness there
  attribute vec4 aStrand;    // side of its copy, phase, 1 for a new strand, phase of its partner
  attribute float aBase;     // which base of the code
  attribute vec3 aTint;
  varying vec3 vTurned;
  varying vec3 vView;
  varying float vField;
  varying float vHeight;
  varying float vFresh;
  varying vec3 vTint;
  ${shape}
  void main() {
    float y = mod(aBase * ${RISE.toFixed(4)} + uShift, ${LENGTH.toFixed(3)}) - ${(LENGTH / 2).toFixed(3)};
    // The code runs with the page: the same base keeps its place on the helix.
    vec3 centre;
    vec3 from = backbone(y, aStrand.x, aStrand.y, centre);
    vec3 to = (from + backbone(y, aStrand.x, aStrand.w, centre)) * 0.5;
    vec3 across;
    axis(y, aStrand.x, centre, across);
    vec3 up = vec3(-across.y, across.x, 0.0);
    vec3 way = normalize(to - from);
    vec3 side = normalize(cross(way, up));
    up = cross(side, way);
    float there = grown(y, aStrand.z);
    vec2 ring = vec2(cos(aSpot.y), sin(aSpot.y));
    vec3 n = aSpot.z > 0.5 ? normalize(side * ring.x * 0.34 + up * ring.y) : way;
    vec3 point = mix(from, to, aSpot.x * 0.965) + (side * ring.x * 0.40 + up * ring.y * 0.15) * aSpot.z * there;
    point = mix(from, point, there);
    vHeight = y;
    vFresh = aStrand.z;
    vTint = aTint;
    vField = aSpot.x * 7.0;
    vec4 seen = modelViewMatrix * vec4(point, 1.0);
    vTurned = normalMatrix * n;
    vView = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }
`;

const fragment = (base) => /* glsl */`
  uniform float uFork;
  uniform vec3 uHot;
  varying vec3 vTurned;
  varying vec3 vView;
  varying float vField;
  varying float vHeight;
  varying float vFresh;
  ${base ? 'varying vec3 vTint;' : ''}
  void main() {
    vec3 n = normalize(vTurned);
    Surface s = surface(n, normalize(vView), vec3(0.0), vField, gradient(vField), 1.0);
    ${base
    ? 'vec3 light = vTint * (s.light * 1.15 + 0.045 + 0.20 * s.facing);'
    : 'vec3 light = s.light * mix(vec3(1.0), vec3(1.35, 0.46, 0.40), vFresh);'}
    // Where the zipper opens and where the new partners arrive.
    float zip = vHeight - uFork;
    float arrive = vHeight - uFork - ${GAP.toFixed(1)};
    light += uHot * (exp(-zip * zip * 1.6) * 0.30 + vFresh * exp(-max(arrive, 0.0) * 0.75) * 0.65) * (0.12 + s.lines + 0.4 * s.facing);
    // The ends go into the dark.
    light *= 1.0 - smoothstep(${(LENGTH * 0.38).toFixed(1)}, ${(LENGTH * 0.49).toFixed(1)}, abs(vHeight));
    gl_FragColor = vec4(develop(light), 1.0);
    #include <colorspace_fragment>
  }
`;

// The four bases in the colours of four chapters: heart, papers, brain, Pulse.
const TINTS = { A: [1.0, 0.16, 0.18], T: [1.0, 0.60, 0.28], G: [0.36, 0.56, 1.0], C: [0.46, 0.80, 0.18] };

function strandGeometry(rows, columns) {
  const spot = [];
  const strand = [];
  const index = [];
  // Both old strands, then the new partner of each.
  [[-1, 0, 0], [1, GROOVE, 0], [-1, GROOVE, 1], [1, 0, 1]].forEach((values) => {
    const first = spot.length / 2;
    // The last column lies on the first one: the thread has gone around once and is one line further.
    const across = columns + 1;
    for (let row = 0; row <= rows; row += 1) {
      for (let column = 0; column <= columns; column += 1) {
        spot.push(row / rows, (column / columns) * Math.PI * 2);
        strand.push(...values);
        if (row < rows && column < columns) {
          const a = first + row * across + column;
          index.push(a, a + 1, a + across, a + 1, a + across + 1, a + across);
        }
      }
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array((spot.length / 2) * 3), 3));
  geometry.setAttribute('aSpot', new BufferAttribute(new Float32Array(spot), 2));
  geometry.setAttribute('aStrand', new BufferAttribute(new Float32Array(strand), 3));
  geometry.setIndex(index);
  return geometry;
}

function baseGeometry(columns) {
  const spot = [];
  const strand = [];
  const base = [];
  const tint = [];
  const index = [];
  const rows = [[0, 1], [0.93, 1], [1, 0.7], [1, 0]]; // place and thickness; the last one closes the end
  for (let k = 0; k < COUNT; k += 1) {
    // The page is read downwards, so the code runs down as well.
    const letter = CODE[(COUNT - k) % COUNT];
    [
      [-1, 0, 0, GROOVE, letter], [1, GROOVE, 0, 0, PARTNER[letter]],
      [-1, GROOVE, 1, 0, PARTNER[letter]], [1, 0, 1, GROOVE, letter],
    ].forEach(([side, phase, fresh, partner, own]) => {
      const first = base.length;
      rows.forEach(([place, thick], row) => {
        for (let column = 0; column < columns; column += 1) {
          spot.push(place, (column / columns) * Math.PI * 2, thick);
          strand.push(side, phase, fresh, partner);
          base.push(k);
          tint.push(...TINTS[own]);
          if (row < rows.length - 1) {
            const next = (column + 1) % columns;
            const [a, b] = [first + row * columns + column, first + row * columns + next];
            index.push(a, a + columns, b, b, a + columns, b + columns);
          }
        }
      });
    });
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(base.length * 3), 3));
  geometry.setAttribute('aSpot', new BufferAttribute(new Float32Array(spot), 3));
  geometry.setAttribute('aStrand', new BufferAttribute(new Float32Array(strand), 4));
  geometry.setAttribute('aBase', new BufferAttribute(new Float32Array(base), 1));
  geometry.setAttribute('aTint', new BufferAttribute(new Float32Array(tint), 3));
  geometry.setIndex(index);
  return geometry;
}

export function createHelix({ light = false } = {}) {
  const live = {
    uShift: { value: 0 },
    uSpin: { value: 0 },
    uFork: { value: 0 },
    uApart: { value: 4 },
    uHot: { value: [1.0, 0.34, 0.24] },
  };
  const strands = new Mesh(
    strandGeometry(light ? 190 : 300, light ? 7 : 10),
    lacquerMaterial({ palette: 'helix', uniforms: live, vertex: strandVertex, fragment: fragment(false) }),
  );
  const bases = new Mesh(
    baseGeometry(light ? 8 : 12),
    lacquerMaterial({ palette: 'helix', uniforms: live, vertex: baseVertex, fragment: fragment(true) }),
  );
  const scene = new Scene();
  [strands, bases].forEach((mesh) => {
    mesh.frustumCulled = false;
    scene.add(mesh);
  });

  // The amino acid of every codon, beside both copies.
  const letters = [...NAME].flatMap((letter, i) => [-1, 1].map((side) => {
    const sprite = label(letter, { size: 17, weight: 520 });
    sprite.userData.base = (COUNT - (3 * (i + 1) + 1)) % COUNT;
    sprite.userData.side = side;
    scene.add(sprite);
    return sprite;
  }));

  let track = null;
  return {
    scene,

    plan({ at, view }) {
      const last = at('contact', 0) - view.height;
      track = new Track([
        { at: at('teaching', -0.75), azimuth: -58, elevation: 34, distance: 66, x: 0, y: 0, z: 0, fov: 30, roll: -52, shiftX: 0.24, shiftY: 0, narrowX: 0, narrowY: 0.3, fit: 1, fork: 15, apart: 4.4, flank: 0 },
        { at: at('teaching', 0.04), azimuth: -30, elevation: 14, distance: 37, y: 0.6, roll: -20, shiftX: 0.42, narrowY: 0.36, fork: 5.4, apart: 4.4 },
        { at: at('teaching', 0.92), azimuth: 26, elevation: -8, distance: 36, roll: 12, shiftX: 0.42, fork: -6.4, apart: 4.4 },
        // The copies go apart, one to each side of the credits.
        { at: at('teaching', 1.7), azimuth: 0, elevation: 0, distance: 40, y: 0, roll: 0, shiftX: 0, narrowY: 0, fork: -36, apart: 4.4, flank: 1 },
        { at: last, azimuth: 0, elevation: 0, distance: 40, roll: 0, flank: 1 },
        { at: last + view.height * 0.8, azimuth: 0, elevation: -16, distance: 52, roll: 18, flank: 0.8 },
      ]);
      return [at('teaching', 0.5), at('credits', 0), last];
    },

    isOn: ({ at, view, head }) => head > at('teaching', -0.75) && head < at('contact', 0) - view.height * 0.2,

    draw(stage) {
      const { at, camera, view, state, head } = stage;
      const pose = track.sample(head);
      const flank = pose.flank;
      if (view.narrow) {
        // A phone has room for one of them, half behind its right edge.
        pose.distance = mix(pose.distance, 50 / view.reach, flank);
        pose.narrowX = mix(pose.narrowX, -0.36, flank);
      }
      stage.orbit(pose, { turn: 0.35 * (1 - flank) });
      // Beside the credits the helix moves exactly as fast as the page.
      const high = 2 * camera.position.length() * Math.tan((pose.fov * DEGREES) / 2);
      const wide = (high * view.width) / view.height;
      const travelled = (head - at('teaching', 0)) / view.height;
      live.uShift.value = travelled * high * mix(0.35, 1, flank);
      live.uSpin.value = state.time * 0.32 + (state.turn * DEGREES) * flank * 2;
      live.uFork.value = pose.fork;
      // Only where the text leaves room do they stand free and shine; otherwise they step back to the
      // edges of the picture and into the dark. All of this in units of the scene.
      const pixel = high / view.height;
      const edge = wide / 2;
      const text = 544 * view.scale * pixel;                    // half as wide as the credits: 34rem
      const beside = text + 26 * pixel + RADIUS + 1.15;         // here the letters stay clear of the text
      const free = smooth(0.55, 1, (edge - text) / (RADIUS * 2.4));
      const room = view.narrow ? 0.34 : mix(0.36, 1, free);
      const lettered = view.narrow ? 0 : 1 - smooth(edge + 0.6, edge + 1.1, beside);
      live.uApart.value = mix(
        pose.apart * (view.narrow ? 1 : clamp(view.width / view.height / 1.9, 0.7, 1)),
        view.narrow ? edge * 1.33 : mix(edge, clamp(beside, edge * 0.875, edge + 0.6), free),
        flank,
      );
      const fade = smooth(at('teaching', -0.75), at('teaching', -0.15), head)
        * (1 - smooth(at('contact', 0) - view.height * 0.85, at('contact', 0) - view.height * 0.25, head));
      [strands, bases].forEach(({ material }) => {
        material.uniforms.uFade.value = fade * mix(1, room, flank);
      });

      letters.forEach((sprite) => {
        const { base, side } = sprite.userData;
        const y = ((((base * RISE + live.uShift.value) % LENGTH) + LENGTH) % LENGTH) - LENGTH / 2;
        // On the inner side, towards the text.
        sprite.position.set(side * (live.uApart.value - RADIUS - 1.15), y, 0);
      });
      scene.updateMatrixWorld(true);
      showLabels(letters, camera, view, fade * smooth(0.8, 1, flank) * lettered * 0.85);
      stage.show(scene);
    },
  };
}
