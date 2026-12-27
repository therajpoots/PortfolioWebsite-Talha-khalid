// MedArgue: seven agents around a table argue about one patient. Light runs from the one who speaks
// to the one who is meant, red when he disagrees. In the middle the ranking of the diagnoses moves
// with every argument, and on the rim fifteen lamps count the steps of the debate.
//
// The first arguments are those one can read and, with the sound on, hear: src/argument.json.

import { Mesh, Scene, Vector3, Vector4 } from 'three';
import { turns } from '../argument.json';
import { lacquerMaterial, machineMaterial } from './materials.js';
import { ribbons } from './ribbons.js';
import { assemble, drum, nextPicture, plate, reach, turned } from './solids.js';
import { Track, clamp, mix, smooth } from './track.js';

const AGENTS = 7;
const STEPS = 15;
const TABLE = 7.6;
const CIRCLE = 9.6;
const TALKS = 4;       // so many arguments are in the air at once
const BEAT = 0.85;     // seconds between two of them

const seat = (i, height = 2.6) => {
  const angle = (i / AGENTS) * Math.PI * 2;
  return new Vector3(Math.sin(angle) * CIRCLE, height, Math.cos(angle) * CIRCLE);
};

// Who speaks to whom, and whether he disagrees. Two of three arguments do: that is the job here.
const SCRIPT = [
  [0, 3, 1], [3, 5, 1], [5, 1, 0], [1, 4, 1], [4, 6, 1], [6, 2, 0], [2, 0, 1], [0, 5, 1], [5, 2, 1], [2, 4, 0], [4, 1, 1],
  [1, 6, 1], [6, 3, 0], [3, 0, 1], [0, 4, 0], [4, 2, 1], [2, 5, 1], [5, 0, 1], [6, 1, 0], [1, 3, 1],
];

// How likely each of the three diagnoses looks after a round, as heights.
const RANKING = [
  [0.45, 0.62, 0.5], [0.62, 0.5, 0.55], [0.4, 0.74, 0.42], [0.7, 0.52, 0.3], [0.82, 0.38, 0.46], [0.96, 0.5, 0.26],
];

const agentVertex = /* glsl */`
  attribute float aField;
  attribute float aTone;     // which agent
  uniform vec4 uSpeech[${AGENTS}];  // glow and colour of each agent
  varying float vField;
  varying vec4 vSpeech;
  varying vec3 vTurned;
  varying vec3 vView;
  uniform float uTime;
  void main() {
    vField = aField;
    int agent = int(aTone + 0.5);
    vSpeech = uSpeech[agent];
    vec3 place = position;
    place.y += 0.18 * sin(uTime * 0.9 + aTone * 1.7);
    vec4 seen = modelViewMatrix * vec4(place, 1.0);
    vTurned = normalMatrix * normal;
    vView = -seen.xyz;
    gl_Position = projectionMatrix * seen;
  }
`;

const agentFragment = /* glsl */`
  uniform float uTime;
  varying float vField;
  varying vec4 vSpeech;
  varying vec3 vTurned;
  varying vec3 vView;
  void main() {
    Surface s = surface(normalize(vTurned), normalize(vView), vec3(0.0), vField, gradient(vField), 1.0);
    vec3 light = s.light;
    // Whoever speaks lights up line by line, from the middle outwards.
    float wave = exp(-pow((fract(vField / 14.0) - fract(uTime * 0.7)) * 5.0, 2.0));
    light += vSpeech.rgb * vSpeech.a * (0.08 + s.lines * (0.8 + 1.4 * wave));
    gl_FragColor = vec4(develop(light), 1.0);
    #include <colorspace_fragment>
  }
`;

export async function createPanel({ light = false } = {}) {
  const scene = new Scene();

  // ---------------------------------------------------------------- the table

  const lamps = Array.from({ length: STEPS }, (_, i) => {
    const angle = (i / STEPS) * Math.PI * 2;
    return {
      solid: plate({ width: 1.05, height: 0.42, depth: 0.16, corner: 0.18, edge: 0.05, spacing: 0.09 }),
      at: [Math.sin(angle) * (TABLE - 0.75), 0.3, Math.cos(angle) * (TABLE - 0.75)],
      turn: [-Math.PI / 2, 0, angle],
      tone: 1 + i,
    };
  });
  const tableMaterial = machineMaterial({
    palette: 'brain',
    hot: [0.62, 0.78, 1.0],
    uniforms: { uLit: { value: 0 } },
    extra: /* glsl */`
      float lamp = step(0.5, vTone);
      float on = smoothstep(0.0, 1.0, uLit - vTone + 1.0) * lamp;
      light = mix(light, light * 0.45, lamp) - uHot * lamp * uGlow * (0.10 + 0.9 * s.lines + 0.25 * s.facing) * vTone;
      light += uHot * on * (0.55 + 0.8 * s.lines);
    `,
  });
  tableMaterial.fragmentShader = tableMaterial.fragmentShader.replace('uniform float uGlow;', 'uniform float uLit;\n  uniform float uGlow;');
  const table = new Mesh(assemble([
    { solid: drum({ radius: TABLE, height: 0.5, edge: 0.22, spacing: 0.34, segments: light ? 64 : 110 }) },
    { solid: drum({ radius: 2.1, height: 0.34, edge: 0.12, spacing: 0.17, segments: 56 }), at: [0, -1.1, 0] },
    ...lamps,
  ]), tableMaterial);
  scene.add(table);

  // ---------------------------------------------------------------- the ranking in the middle

  const bars = [0, 1, 2].map((i) => {
    const material = machineMaterial({ palette: 'brain', hot: [0.62, 0.78, 1.0] });
    // Lying plates, so that the lines run around the column like the marks of a scale.
    const column = new Mesh(assemble([
      { solid: plate({ width: 1.25, height: 1.25, depth: 5.2, corner: 0.42, edge: 0.14, spacing: 0.26 }), at: [0, 2.6, 0], turn: [-Math.PI / 2, 0, 0] },
    ]), material);
    column.position.set((i - 1) * 1.75, 0.25, 0);
    scene.add(column);
    return { column, material, height: 0.4 };
  });

  await nextPicture();

  // ---------------------------------------------------------------- the agents

  const rows = light ? 20 : 30;
  const profile = Array.from({ length: rows }, (_, i) => {
    const angle = Math.PI / 2 - (i / (rows - 1)) * Math.PI;
    const r = reach(angle, 2.7) * 1.62;
    return [Math.max(0, Math.cos(angle) * r), Math.sin(angle) * r];
  });
  const speech = Array.from({ length: AGENTS }, () => new Vector4(0.62, 0.78, 1, 0));
  const agentMaterial = lacquerMaterial({ palette: 'brain', uniforms: { uSpeech: { value: speech } }, vertex: agentVertex, fragment: agentFragment });
  const agents = new Mesh(assemble(Array.from({ length: AGENTS }, (_, i) => {
    const place = seat(i);
    return {
      solid: turned(profile, { segments: light ? 30 : 48, spacing: 0.25 }),
      at: place.toArray(),
      // Everybody faces the middle of the table.
      turn: [Math.PI / 2 - 0.35, (i / AGENTS) * Math.PI * 2 + Math.PI, 0],
      tone: i,
    };
  })), agentMaterial);
  scene.add(agents);

  await nextPicture();

  // ---------------------------------------------------------------- the arguments

  const live = {
    uFrom: { value: Array.from({ length: TALKS }, () => new Vector3()) },
    uTo: { value: Array.from({ length: TALKS }, () => new Vector3()) },
    uTalk: { value: Array.from({ length: TALKS }, () => new Vector4(0, 0, 0, 0)) }, // progress, disagreement
  };
  const threads = ribbons({
    lines: TALKS,
    steps: light ? 30 : 52,
    width: 2.6,
    uniforms: live,
    perLine: { aTalk: (line) => [line] },
    common: `uniform vec4 uTalk[${TALKS}]; varying vec2 vTalk;`,
    course: /* glsl */`
      uniform vec3 uFrom[${TALKS}];
      uniform vec3 uTo[${TALKS}];
      vec3 course(float along) {
        int talk = int(aTalk + 0.5);
        vTalk = uTalk[talk].xy;
        vec3 way = mix(uFrom[talk], uTo[talk], along);
        way.y += sin(along * 3.14159) * (2.2 + 0.28 * length(uTo[talk] - uFrom[talk]));
        return way;
      }
    `,
    shade: /* glsl */`
      vec3 shade(float along) {
        float head = vTalk.x * 1.7;
        float ahead = along - head;
        float tail = exp(ahead * 3.4) * step(ahead, 0.0);
        float front = exp(-ahead * ahead * 500.0);
        vec3 agree = vec3(0.42, 0.60, 1.25);
        vec3 against = vec3(1.7, 0.22, 0.30);
        return mix(agree, against, vTalk.y) * (tail * 0.95 + front * 2.2) * (1.0 - smoothstep(0.7, 1.0, vTalk.x));
      }
    `,
  });
  scene.add(threads);

  const END = turns.at(-1).to + 0.6;
  /** The arguments one can hear: who spoke `back` turns ago, how far the light is, how loud he is. */
  function heardTurn(time, back) {
    const index = turns.findLastIndex((turn) => turn.from <= time) - back;
    const line = (index + TALKS) % TALKS;
    if (index < 0) return { line, progress: 1, voice: 0, speaker: 0, target: 0, against: 0 };
    const { seat: speaker, target, against, from: begins, to } = turns[index];
    const voice = smooth(begins, begins + 0.12, time) * (1 - smooth(to - 0.05, to + 0.45, time));
    return { line, progress: clamp((time - begins) / 1.9), voice, speaker, target, against };
  }

  /** Afterwards they go on for ever, at a steady pace. */
  function endlessTurn(time, back) {
    const turn = Math.floor(time / BEAT) - back;
    const age = time / BEAT - turn;
    const [speaker, target, against] = SCRIPT[((turn % SCRIPT.length) + SCRIPT.length) % SCRIPT.length];
    return { line: ((turn % TALKS) + TALKS) % TALKS, progress: clamp(age / TALKS), voice: 1 - smooth(1.0, 2.6, age), speaker, target, against };
  }

  const middle = new Vector3(0, 3.4, 0);
  function debate(time) {
    speech.forEach((glow) => {
      glow.w = 0;
    });
    for (let back = 0; back < TALKS; back += 1) {
      const { line, progress, voice, speaker, target, against } = time < END ? heardTurn(time, back) : endlessTurn(time, back);
      live.uFrom.value[line].copy(seat(speaker, 3.4)).lerp(middle, 0.12);
      live.uTo.value[line].copy(seat(target, 3.4)).lerp(middle, 0.12);
      live.uTalk.value[line].set(progress, against, 0, 0);
      if (voice > speech[speaker].w) {
        if (against) speech[speaker].set(1.5, 0.2, 0.26, voice);
        else speech[speaker].set(0.62, 0.78, 1.2, voice);
      }
    }
  }

  let track = null;
  let last = -99;
  const heard = { debate: 0 }; // seconds since the argument began
  return {
    scene,
    heard,

    plan({ at }) {
      track = new Track([
        { at: at('medargue', -0.42), azimuth: -70, elevation: 74, distance: 64, x: 0, y: 1.2, z: 0, fov: 30, roll: -24, shiftX: 0.3, shiftY: 0, narrowX: 0, narrowY: 0.2, room: 1.75 },
        { at: at('medargue', 0.05), azimuth: -30, elevation: 42, distance: 47, roll: 0, shiftX: 0.42, narrowY: 0.36 },
        { at: at('medargue', 0.62), azimuth: 26, elevation: 26, distance: 43 },
        { at: at('medargue', 1), azimuth: 66, elevation: 18, distance: 46, shiftX: 0.42 },
        { at: at('papers', -1.0), azimuth: 88, elevation: 30, distance: 50, shiftX: 0, shiftY: 0.24, narrowY: 0.34 },
        { at: at('papers', -0.35), azimuth: 104, elevation: 50, distance: 70, roll: 18 },
      ]);
      return [at('medargue', 0.5)];
    },

    isOn: ({ at, head }) => head > at('medargue', -0.42) && head < at('papers', -0.48),

    draw(stage) {
      const { at, head, state, delta, calm } = stage;
      stage.orbit(track.sample(head));
      // Whoever comes back to the table hears it from the beginning.
      if (state.time - last > 1.5) heard.debate = 0;
      last = state.time;
      if (head > at('medargue', -0.22) && head < at('medargue', 1.5)) heard.debate += state.playing ? delta : 0;
      debate(calm ? 6.2 : heard.debate);

      // The debate is over when the last lamp is on: then the result comes in as a card, see main.js.
      const steps = clamp((head - at('medargue', -0.12)) / (at('medargue', 0.56) - at('medargue', -0.12)));
      tableMaterial.uniforms.uLit.value = steps * STEPS;
      const round = steps * (RANKING.length - 1);
      const [a, b] = [Math.floor(round), Math.min(RANKING.length - 1, Math.floor(round) + 1)];
      const fade = smooth(at('medargue', -0.42), at('medargue', -0.05), head) * (1 - smooth(at('papers', -0.8), at('papers', -0.5), head));
      // Behind the card the table steps back into the dark.
      const covered = smooth(at('medargue', 0.4), at('medargue', 0.62), head) * (1 - smooth(at('medargue', 1.2), at('medargue', 1.6), head));
      const dim = fade * (1 - 0.62 * covered);
      bars.forEach((bar, i) => {
        const goal = mix(RANKING[a][i], RANKING[b][i], smooth(0, 1, round - a)) + (calm ? 0 : 0.03 * Math.sin(state.time * 1.7 + i * 2));
        bar.height = mix(bar.height, goal, 1 - Math.exp(-delta * 5));
        bar.column.scale.y = Math.max(0.05, bar.height);
        bar.material.uniforms.uFade.value = dim;
        bar.material.uniforms.uGlow.value = 0;
      });
      [tableMaterial, agentMaterial, threads.material].forEach(({ uniforms }) => {
        uniforms.uFade.value = dim;
      });
      stage.show(scene);
    },
  };
}
