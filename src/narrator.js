// The narrator. The sentences stand in the page, between the chapters. While the film runs they come up
// over the picture instead: every word lies flat, like a line without a signal, and rises in its turn.
//
// Only what moves in this frame is touched. A value that the whole sentence shares would be shorter to
// write, but then the browser works out every word again with every frame.

import { clamp, smooth } from './film/track.js';

// When a sentence comes and when it goes, in screens from the beginning and the end of its place in
// the page. Before that the last card is still leaving, and after it the next one comes up.
const COMES = [-0.6, -0.22];
const GOES = [-0.68, -0.46];
const RISING = 4; // so many words rise at the same time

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
    this.shade = document.createElement('i');
    this.shade.className = 'narrator__shade';
    this.line = null;
    this.index = -1;
    this.words = [];
    this.said = 0;
    this.leaving = 0;
    this.loudness = 0; // of the chord under the sentence, see src/sound
  }

  /** Shows what is said at a place of the film. */
  follow(position) {
    const { cues } = this;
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
    this.say(clamp((position - from) / (spoken - from)));
    this.leave(smooth(fades, to, position));
    this.loudness = this.said * (1 - this.leaving);
  }

  /** So much of the sentence has been said, 0 to 1. */
  say(said) {
    if (said === this.said) return;
    this.said = said;
    this.shade.style.opacity = said.toFixed(3);
    this.words.forEach((word, turn) => {
      const risen = clamp((said * (this.words.length + RISING) - turn) / RISING);
      if (risen === word.risen) return;
      word.risen = risen;
      const height = risen * (2 - risen);
      word.element.style.opacity = (0.12 + 0.88 * height).toFixed(3);
      word.element.style.transform = `scaleY(${(0.04 + 0.96 * height).toFixed(4)})`;
    });
  }

  leave(leaving) {
    if (leaving === this.leaving) return;
    this.leaving = leaving;
    this.element.style.opacity = (1 - leaving).toFixed(3);
    this.element.style.transform = `translateY(${(leaving * -1.6).toFixed(3)}rem)`;
  }

  open(line) {
    this.line = line;
    this.index = this.lines.indexOf(line);
    this.element.classList.toggle('narrator--speaking', line !== null);
    if (!line) return;
    this.words = [];
    this.said = 0;
    this.element.replaceChildren(this.shade, ...line.sentences.map((words) => {
      const sentence = document.createElement('p');
      words.forEach((word) => {
        const element = document.createElement('span');
        element.className = 'narrator__word';
        element.textContent = word;
        sentence.append(element, ' ');
        this.words.push({ element, risen: 0 });
      });
      return sentence;
    }));
    this.shade.style.opacity = '0';
  }
}
