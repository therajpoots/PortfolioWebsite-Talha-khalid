// What UPEC records, all three at the same moment: the ECG, the heart sounds as a phonocardiogram, and the
// pulse that arrives in the finger a fifth of a second later. The heart sounds are those one can hear with
// the sound on, see src/sound.

import { clamp, smooth } from './track.js';

const PEN = 'rgba(255, 236, 226, 0.92)';
const SOUND = 'rgba(255, 105, 116, 0.95)';
const SECONDS = 4.6;       // that fit between the edge and the pen
const FIRST = 0.075;       // from the start of a beat to the middle of its first sound
const TRANSIT = 0.2;       // from the heart to the finger

/** The pulse wave: a steep rise, a slow fall, and the small echo when the valve closes. */
const pulseWave = (t) => smooth(0, 0.13, t) * Math.exp(-Math.max(0, t - 0.13) * 3.1) + 0.2 * Math.exp(-(((t - 0.4) / 0.085) ** 2));

export class Traces {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.beats = null;
    this.measure();
  }

  measure() {
    const { canvas } = this;
    this.ratio = Math.min(2, window.devicePixelRatio || 1);
    this.width = canvas.clientWidth;
    this.height = canvas.clientHeight;
    canvas.width = Math.round(this.width * this.ratio);
    canvas.height = Math.round(this.height * this.ratio);
  }

  async load() {
    const response = await fetch('/sound/heart.json');
    const { rate, first, second } = await response.json();
    this.beats = { rate, first, second };
  }

  /** `shown` fades the strip in and out, 0 to 1. */
  draw(heartbeat, shown) {
    const { canvas, context, ratio, width, height } = this;
    const opacity = shown.toFixed(3);
    if (canvas.parentElement.style.opacity !== opacity) canvas.parentElement.style.opacity = opacity;
    if (shown < 0.01) return;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.lineJoin = 'round';
    const row = height / 3;
    const pen = width - 6;
    const second = pen / SECONDS;
    const beats = heartbeat.past(SECONDS + 1.2);
    this.electrical(heartbeat, { pen, second, middle: row * 0.68, tall: row * 0.42 });
    this.acoustic(beats, { pen, second, middle: row * 1.52, tall: row * 0.46, systole: 0.344 - 0.0017 * (heartbeat.rhythm.rate - 69) });
    this.optical(beats, { pen, second, foot: row * 2.86, tall: row * 0.62 });
  }

  stroke(color, width) {
    const { context } = this;
    context.strokeStyle = color;
    context.lineWidth = width;
    context.stroke();
  }

  electrical({ history, size, written, fs, fraction, electrodes }, { pen, second, middle, tall }) {
    const { context } = this;
    const [x, y, z] = electrodes[4].vector;
    const count = Math.min(size - 2, Math.ceil(SECONDS * fs));
    context.beginPath();
    for (let back = 0; back < count; back += 1) {
      const slot = (written - 1 - back + size * 2) % size;
      const value = history[0][slot] * x + history[1][slot] * y + history[2][slot] * z;
      context.lineTo(pen - ((back + fraction) / fs) * second, middle - value * tall);
    }
    this.stroke(PEN, 1.6);
  }

  acoustic(beats, { pen, second, middle, tall, systole }) {
    const { context } = this;
    context.beginPath();
    context.moveTo(0, middle);
    if (this.beats) {
      const { rate, first, second: after } = this.beats;
      beats.forEach(({ ago, premature }, turn) => {
        [[first, FIRST, premature ? 0.7 : 1], [after, FIRST + systole, premature ? 0.3 : 0.85]].forEach(([sound, delay, loud]) => {
          const beat = sound.beats[turn % sound.beats.length];
          for (let i = 0; i < beat.length; i += 2) {
            const age = ago - delay + sound.before - i / rate;
            if (age < 0) return;
            context.lineTo(pen - age * second, middle - (beat[i] / 500) * tall * loud);
          }
        });
      });
    }
    context.lineTo(pen, middle);
    this.stroke(SOUND, 1.2);
  }

  optical(beats, { pen, second, foot, tall }) {
    const { context } = this;
    context.beginPath();
    for (let x = 0; x <= pen; x += 2) {
      const ago = (pen - x) / second;
      // The pulse of the last beat that had reached the finger by then, on what was left of the one before.
      let level = 0;
      beats.forEach((beat) => {
        const t = beat.ago - TRANSIT - ago;
        if (t > 0) level = Math.max(level * 0.2, 0) + pulseWave(t) * (beat.premature ? 0.45 : 1);
      });
      context.lineTo(x, foot - clamp(level, 0, 1.15) * tall);
    }
    this.stroke(PEN, 1.6);
  }
}
