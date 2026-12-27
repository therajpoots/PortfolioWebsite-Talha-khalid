// The workshop: a new recorder and four older projects on one long bench. The camera travels from one
// to the next; which one is on follows workshop.items in src/content.js.

import { Scene } from 'three';
import { createArm } from './arm.js';
import { createBeams } from './beams.js';
import { createLiver } from './liver.js';
import { createLungs } from './lungs.js';
import { createRecorder } from './recorder.js';
import { nextPicture } from './solids.js';
import { Track, clamp, smooth } from './track.js';

const APART = 46;

// How the camera sees each object: from where at first, and how it moves on while one reads. On a
// phone `narrowX` moves it aside for its photograph or its labels, and `fit` steps back.
const VIEWS = {
  recorder: { y: -0.4, distance: 50, azimuth: [-30, 24], elevation: [56, 31], roll: [-12, 4], fit: 1.05 },
  arm: { y: 7.6, distance: 47, azimuth: [-34, 8], elevation: [6, 14], roll: [-4, 0], narrowX: 0.12 },
  lungs: { y: -1.6, distance: 60, azimuth: [-24, 30], elevation: [-6, 8], roll: [5, -3] },
  beams: { x: 4.6, y: -1.7, distance: 46, azimuth: [-26, 26], elevation: [38, 22], roll: [-7, 3], narrowX: -0.06, fit: 1.14, room: 2 },
  liver: { y: 0.8, distance: 50, azimuth: [-14, 44], elevation: [16, 30], roll: [4, -6] },
};

export async function createWorkshop({ items, light = false } = {}) {
  const makers = { recorder: createRecorder, arm: createArm, lungs: createLungs, beams: createBeams, liver: createLiver };
  const things = [];
  for (const id of items) {
    await nextPicture();
    things.push(await makers[id]({ light }));
  }
  const scene = new Scene();
  things.forEach(({ object }, i) => {
    object.position.x = i * APART;
    scene.add(object);
  });

  let track = null;
  let step = 1;
  let start = 0;
  return {
    scene,
    heard: Object.fromEntries(items.map((id, i) => [id, things[i].heard])),

    plan({ at, top, span }) {
      step = span('workshop') / items.length;
      start = top('workshop');
      const keys = [
        { at: at('workshop', -1.0), azimuth: -70, elevation: 40, distance: 90, x: 0, y: 10, z: 0, fov: 30, roll: 22, shiftX: 0.3, shiftY: 0, narrowX: 0, narrowY: 0.3, fit: 1, room: 1 },
      ];
      items.forEach((id, i) => {
        const { x = 0, y, distance, azimuth, elevation, roll, narrowX = 0, fit = 1, room = 1 } = VIEWS[id];
        [0.18, 0.84].forEach((part, k) => {
          keys.push({
            at: start + step * (i + part), x: i * APART + x, y, z: 0, distance, azimuth: azimuth[k], elevation: elevation[k], roll: roll[k], shiftX: 0.4, narrowX, narrowY: 0.36, fit, room,
          });
        });
      });
      keys.push({ at: at('workshop', 1.85), azimuth: 60, elevation: 34, distance: 62, shiftX: 0, shiftY: 0.22, narrowY: 0.36 });
      keys.push({ at: at('workshop', 2.3), azimuth: 90, elevation: 44, distance: 96, roll: -16 });
      track = new Track(keys);
      return items.map((_, i) => start + step * (i + 0.5));
    },

    isOn: ({ at, head }) => head > at('workshop', -1.0) && head < at('workshop', 2.25),

    draw(stage) {
      const { at, head, delta } = stage;
      stage.orbit(track.sample(head));
      const fade = smooth(at('workshop', -1.0), at('workshop', -0.35), head) * (1 - smooth(at('workshop', 1.6), at('workshop', 2.2), head));
      const place = (head - start) / step;
      scene.updateMatrixWorld(true);
      things.forEach((thing, i) => {
        // Only the one in question and, on the way, its neighbour. The first and the last stay longer.
        const away = clamp(place, 0.5, things.length - 0.5) - i - 0.5;
        const near = 1 - smooth(0.38, 0.62, Math.abs(away));
        const shown = fade * near;
        thing.object.visible = shown > 0.004;
        if (thing.object.visible) thing.update({ stage, delta, fade: shown });
      });
      stage.show(scene);
    },
  };
}
