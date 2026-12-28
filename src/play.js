// Plays the page like a film: it scrolls by itself, at the pace of somebody who reads along.
//
// It has no clock of its own. The film calls `step` at the beginning of every frame, before anything on the
// page has changed: to scroll later would make the browser work out the whole page twice in one frame.
//
// The page gets a timeline, marks that say which scroll position is due at which second. Between the
// marks runs the same smooth curve as between the camera keys, so the speed never jumps. Whoever
// scrolls, swipes or presses a key takes over again at once.

import { Track } from './film/track.js';
import { heard } from './narrator.js';

export const RATES = [1, 1.5, 2];

const READING = 5.4;     // words in a second
const GLIDE = 0.46;      // screens in a second, where there is nothing to read
const ROLL = 1 / 6.5;    // screens in a second, where the text itself moves by, as in the credits
const SKIMMED = '.took, .fine, .when, .summit__authors, .summit__meta, .controls, .command, .actions, .more';
// A long list is a panorama, nobody reads every entry: so many seconds at most, however long it grows.
const PANORAMA = 36;
const BY_HAND = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', 'Tab', 'Escape'];

const wordsIn = (text) => (text.match(/[\p{L}\p{N}]\S*/gu) ?? []).length;

/** Seconds somebody needs to read an element. Skills and small print are only skimmed. */
function reading(element, source = 'innerText') {
  const skimmed = [...element.querySelectorAll(SKIMMED)].reduce((sum, part) => sum + wordsIn(part[source]), 0);
  return (wordsIn(element[source]) - 0.7 * skimmed) / READING;
}

export class Player {
  /**
   * calm()          whether somebody asked for less motion: then it goes from picture to picture
   * isLoud()        whether the sound is on: then nobody interrupts the doctors
   * isReady(y)      whether the scenes around a position have arrived
   * wake()          asks the film for the next frame
   * onChange()      it was started, stopped, or has another speed
   * onStep(y)       the exact position with every frame, null when it stops
   */
  constructor({ cues, calm, isLoud, isReady, wake, onChange, onStep }) {
    Object.assign(this, { cues, calm, isLoud, isReady, wake, onChange, onStep });
    this.playing = false;
    this.rate = 1;
    this.clock = 0;       // seconds of film
    this.length = 0;
    this.pace = 0;        // how fast the clock runs right now, it starts and stops softly
    this.held = false;    // a finger on the screen holds the film
    this.waited = 0;      // seconds without the scene that belongs here
    this.frame = 1 / 60;  // seconds between two pictures of this screen
    this.recent = [];
    this.listen();
  }

  // ---------------------------------------------------------------- the timeline

  /** Notes how much there is to read. The film is only laid out here, `lay` puts it on the clock. */
  read() {
    this.parts = [...document.querySelectorAll('main [data-cue]')].map((element) => {
      const cue = element.dataset.cue;
      if (element.matches('.line')) return { cue, kind: 'line', seconds: 0.9 + wordsIn(element.textContent) / 3.7 };
      if (element.matches('.range, .walk')) {
        const steps = [...element.querySelectorAll('.summit, .view')].map((step) => 0.9 + reading(step, 'textContent'));
        // The cards of the tour lie side by side at the end.
        if (element.matches('.walk--cards')) steps.push(2);
        const share = Math.min(1, PANORAMA / steps.reduce((sum, step) => sum + step, 0));
        return { cue, kind: 'list', steps: steps.map((step) => step * share) };
      }
      if (element.matches('.beat')) {
        const lasts = element.querySelector('[data-lasts]');
        return {
          cue,
          kind: 'beat',
          seconds: cue === 'fiduwave' ? 24 : 1.2 + reading(element.querySelector('.beat__card')),
          spoken: lasts ? Number(lasts.dataset.lasts) : 0,
        };
      }
      return { cue, kind: 'roll' };
    });
    this.lay();
  }

  lay() {
    const { cues, frame } = this;
    const { view } = cues;
    const marks = [{ at: 0, y: 0 }];
    this.rests = [{ at: 0, y: 0 }];
    const to = (y, seconds) => {
      const { at, y: before } = marks.at(-1);
      if (y > before + 1) marks.push({ at: at + seconds, y });
    };
    const glide = (y) => to(y, (y - marks.at(-1).y) / (view * GLIDE));
    const stay = (from, until, seconds) => {
      glide(from);
      this.rests.push({ at: marks.at(-1).at, y: (from + until) / 2 });
      to(until, seconds);
    };
    // Text that moves by goes the same whole number of dots with every picture, or it would tremble.
    const dot = 1 / (window.devicePixelRatio || 1);
    const rolling = (Math.max(1, Math.round((view * ROLL * frame) / dot)) * dot) / frame;
    const roll = (until) => {
      const from = marks.at(-1).y;
      const screens = Math.max(1, Math.round((until - from) / (view * 0.7)));
      for (let i = 0; i < screens; i += 1) {
        const [a, b] = [from + ((until - from) * i) / screens, from + ((until - from) * (i + 1)) / screens];
        stay(a, b, (b - a) / rolling);
      }
    };

    this.parts.forEach(({ cue, kind, seconds, spoken, steps }) => {
      if (cue === 'title') return;
      if (kind === 'line') {
        const { from, fades } = heard(cues, cue);
        // What stands before the last sentence are the credits, and they roll until it is said.
        if (cue === 'to-contact') roll(from);
        stay(from, fades, seconds);
      } else if (kind === 'list') {
        steps.forEach((time, i) => {
          const place = (k) => cues.top(cue) + (k / steps.length) * cues.span(cue);
          stay(place(i), place(i + 1), time);
        });
      } else if (cue === 'fiduwave') {
        for (let i = 0; i < 4; i++) {
          stay(cues.at(cue, i / 4), cues.at(cue, (i + 1) / 4), seconds / 4);
        }
      } else if (cue === 'contact') {
        glide(cues.at(cue, 0));
        this.rests.push({ at: marks.at(-1).at, y: marks.at(-1).y });
      } else if (kind === 'beat') {
        stay(cues.at(cue, 0.02), cues.at(cue, 0.97), this.isLoud() ? Math.max(seconds, spoken) : seconds);
      }
    });
    this.track = new Track(marks);
    this.length = marks.at(-1).at;
    this.end = marks.at(-1).y;
    if (!this.playing) return;
    this.shown = window.scrollY;
    this.clock = this.moment(window.scrollY);
  }

  /** The second at which a scroll position is due. */
  moment(y) {
    let [low, high] = [0, this.length];
    for (let i = 0; i < 40; i += 1) {
      const middle = (low + high) / 2;
      if (this.track.sample(middle).y < y) low = middle;
      else high = middle;
    }
    return high;
  }

  /** Seconds that are left at the speed it has. */
  get left() {
    const now = this.playing ? this.clock : this.moment(window.scrollY);
    return (this.length - now) / this.rate;
  }

  // ---------------------------------------------------------------- the clock

  /** One frame. Says whether it needs another one. */
  step(now) {
    if (!this.playing) return false;
    const passed = this.before === null ? 0 : (now - this.before) / 1000;
    this.before = now;
    this.learnFrame(passed);

    // Somebody went to another chapter: the film goes on from there. Whoever keeps scrolling takes over.
    const here = window.scrollY;
    if (Math.abs(here - this.shown) > 3) {
      if (now - this.moved < 400) {
        this.pause();
        return false;
      }
      this.moved = now;
      this.clock = this.moment(here);
    }

    // It waits for a scene that is still on its way, but not for one that never comes.
    const isReady = this.isReady(here);
    this.waited = isReady ? 0 : this.waited + passed;
    const wanted = this.held || this.stopping || (!isReady && this.waited < 15) ? 0 : this.rate;
    this.pace = this.calm() ? wanted : this.pace + (wanted - this.pace) * (1 - Math.exp(-passed * 6));
    this.clock = Math.min(this.length, this.clock + this.even(passed) * this.pace);
    if (this.calm()) this.goto(this.rests.findLast(({ at }) => at <= this.clock).y);
    else this.goto(this.track.sample(this.clock).y);

    if ((this.stopping && this.pace < 0.03) || this.clock >= this.length) this.pause();
    return this.playing;
  }

  goto(y) {
    const dots = window.devicePixelRatio || 1;
    window.scrollTo({ top: Math.round(y * dots) / dots, behavior: 'instant' });
    this.shown = window.scrollY;
    this.onStep(this.calm() ? null : y);
  }

  /** Learns how many pictures a second this screen shows. */
  learnFrame(passed) {
    if (passed < 0.003 || passed > 0.05) return;
    this.recent.push(passed);
    if (this.recent.length < 45) return;
    const usual = this.recent.sort((a, b) => a - b)[22];
    this.recent = [];
    if (Math.abs(usual / this.frame - 1) < 0.04) return;
    this.frame = usual;
    this.lay();
  }

  /** The time that passed as a whole number of pictures. The clock of the browser trembles a little. */
  even(passed) {
    const time = Math.min(0.1, passed);
    const pictures = Math.round(time / this.frame);
    return pictures > 0 && Math.abs(time / this.frame - pictures) < 0.2 ? pictures * this.frame : time;
  }

  // ---------------------------------------------------------------- start and stop

  toggle() {
    if (this.playing && !this.stopping) this.stop();
    else this.play();
  }

  play() {
    this.stopping = false;
    this.bySpace = false;
    if (this.playing) {
      this.onChange();
      return;
    }
    if (!this.track) this.read();
    this.playing = true;
    this.held = false;
    this.before = null;
    this.moved = -1e4;
    this.pace = 0;
    // At the end it starts from the beginning.
    if (window.scrollY >= this.end - 2) window.scrollTo({ top: 0, behavior: 'instant' });
    this.shown = window.scrollY;
    this.clock = this.moment(window.scrollY);
    this.stayAwake();
    this.onChange();
    this.wake();
  }

  /** Comes to rest softly. */
  stop() {
    if (!this.playing) return;
    this.stopping = true;
    this.onChange();
  }

  /** Stops at once, because somebody else moves the page now. */
  pause() {
    if (!this.playing) return;
    this.playing = false;
    this.stopping = false;
    this.lock?.release().catch(() => {});
    this.lock = null;
    this.onStep(null);
    this.onChange();
  }

  setRate(rate) {
    this.rate = rate;
    this.onChange();
  }

  /** The screen of a phone would go dark in the middle of the film. */
  async stayAwake() {
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (this.playing) this.lock = lock;
      else lock.release();
    } catch { /* it may go dark */ }
  }

  // ---------------------------------------------------------------- whoever takes over

  listen() {
    window.addEventListener('wheel', ({ ctrlKey, deltaY }) => {
      if (!ctrlKey && Math.abs(deltaY) > 2) this.pause();
      this.bySpace = false;
    }, { passive: true });

    window.addEventListener('keydown', (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const free = !event.target.closest?.('a, button, input, textarea, select, video, [contenteditable]');
      // The space bar holds the film, and lets it go on if it was the one that held it.
      if (event.key === ' ' && free && (this.playing || this.bySpace)) {
        event.preventDefault();
        const holds = this.playing && !this.stopping;
        this.toggle();
        this.bySpace = holds;
        return;
      }
      if (BY_HAND.includes(event.key) || (event.key === ' ' && free)) {
        this.pause();
        this.bySpace = false;
      }
    });

    // A finger that rests on the screen holds the film, one that moves takes over.
    let start = 0;
    window.addEventListener('touchstart', ({ touches }) => {
      start = touches[0].clientY;
      this.held = true;
    }, { passive: true });
    window.addEventListener('touchmove', ({ touches }) => {
      if (Math.abs(touches[0].clientY - start) > 9) this.pause();
    }, { passive: true });
    ['touchend', 'touchcancel'].forEach((end) => window.addEventListener(end, () => {
      this.held = false;
    }, { passive: true }));

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.playing) this.stayAwake();
    });
  }
}

/** Minutes and seconds, as on every player. */
export const asTime = (seconds) => {
  const whole = Math.max(0, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

/**
 * Turns the lights down: after a moment without the pointer the controls go, and with them the pointer.
 * `isOn` says whether the film plays.
 */
export function dimTheLights({ isOn, onChange }) {
  const REST = 2600;
  let timer = 0;
  let dark = false;
  let at = null;
  const set = (value) => {
    if (value === dark) return;
    dark = value;
    onChange(dark);
  };
  const wake = () => {
    set(false);
    clearTimeout(timer);
    if (isOn()) timer = setTimeout(() => set(isOn()), REST);
  };
  window.addEventListener('pointermove', ({ clientX, clientY }) => {
    // A table that shakes is nobody who wants something.
    if (at && Math.hypot(clientX - at.x, clientY - at.y) < 5) return;
    at = { x: clientX, y: clientY };
    wake();
  }, { passive: true });
  ['pointerdown', 'keydown'].forEach((sign) => window.addEventListener(sign, wake, { passive: true }));
  return wake;
}
