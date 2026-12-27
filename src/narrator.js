// The narrator. The sentences stand in the page, between the chapters. While the film runs they come up
// over the picture instead: every word lies flat, like a line without a signal, and rises in its turn.

import { clamp, smooth } from './film/track.js';

// When a sentence comes and when it goes, in screens from the beginning and the end of its place in
// the page. Before that the last card is still leaving, and after it the next one comes up.
const COMES = [-0.6, -0.22];
const GOES = [-0.68, -0.46];

/** From where to where a sentence is on the screen. The player takes its time over the same stretch. */
export const heard = (cues, cue) => ({
  from: cues.top(cue) + COMES[0] * cues.view,
  spoken: cues.top(cue) + COMES[1] * cues.view,
  fades: cues.bottom(cue) + GOES[0] * cues.view,
  to: cues.bottom(cue) + GOES[1] * cues.view,
});

export class Narrator {
  constructor(element, cues) {
    this.element = element;
    this.cues = cues;
    this.lines = [...document.querySelectorAll('.line')].map((line) => ({
      cue: line.dataset.cue,
      sentences: [...line.querySelectorAll('.line__words > span')].map((sentence) => sentence.textContent.split(' ')),
    }));
    this.line = null;
    this.index = -1;
    this.loudness = 0; // of the chord under the sentence, see src/sound
  }

  /** Shows what is said at a place of the film. */
  follow(position) {
    const { element, cues } = this;
    const line = this.lines.find(({ cue }) => {
      const { from, to } = heard(cues, cue);
      return position > from && position < to;
    }) ?? null;
    if (line !== this.line) this.open(line);
    if (!line) {
      this.loudness = 0;
      return;
    }
    const { from, spoken, fades, to } = heard(cues, line.cue);
    const leaving = smooth(fades, to, position);
    const said = clamp((position - from) / (spoken - from));
    element.style.setProperty('--said', said.toFixed(4));
    element.style.setProperty('--leaving', leaving.toFixed(4));
    this.loudness = said * (1 - leaving);
  }

  open(line) {
    this.line = line;
    this.index = this.lines.indexOf(line);
    this.element.classList.toggle('narrator--speaking', line !== null);
    if (!line) return;
    let turn = 0;
    this.element.replaceChildren(...line.sentences.map((words) => {
      const sentence = document.createElement('p');
      words.forEach((word) => {
        const span = document.createElement('span');
        span.className = 'narrator__word';
        span.style.setProperty('--turn', turn);
        span.textContent = word;
        sentence.append(span, ' ');
        turn += 1;
      });
      return sentence;
    }));
    this.element.style.setProperty('--words', turn);
  }
}
