// What the film sounds like. Each of these makes one sound and changes it with the picture. Where it is
// heard, and how loud, stands on the mixing desk in desk.js.

import { CODE } from '../film/code.js';
import { clamp, mix, smooth } from '../film/track.js';

const chance = (low, high) => low + Math.random() * (high - low);

/** Tells when a beat of the heart has begun: `since` starts again from zero. */
function onBeat(act) {
  let before = 9;
  return (since) => {
    if (since < before - 0.08) act(before);
    before = since;
  };
}

/** Tells when a number has changed, but not the first time. */
function onChange(act) {
  let before;
  return (value) => {
    if (before !== undefined && value !== before) act(value, before);
    before = value;
  };
}

// ---------------------------------------------------------------- the body

/** A real phonocardiogram, beat by beat in step with the heart on the screen. */
export function heart(studio, out) {
  const { beats } = studio;
  const chest = studio.filter('lowpass', 400, 0.6);
  // A small loudspeaker cannot move as slowly as a heart. A little distortion adds overtones it can
  // play, and what is too low for any of them goes.
  const drive = studio.context.createWaveShaper();
  drive.curve = Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * 4.2 + 0.5) - Math.tanh(0.5));
  const level = studio.context.createGain();
  level.gain.value = 0.27;
  drive.connect(studio.filter('highpass', 58, 0.7)).connect(studio.filter('peaking', 260, 0.7, 12)).connect(chest).connect(level).connect(out);
  // The membrane of the stethoscope: only the higher part, which every loudspeaker has.
  const membrane = studio.context.createGain();
  drive.connect(studio.filter('highpass', 210, 0.6)).connect(studio.filter('lowpass', 1500, 0.6)).connect(membrane).connect(out);
  let turn = 0;
  let rate = 73;

  /** Both sounds of one beat. The faster the heart, the sooner the second follows the first. */
  const strike = (loud, louder) => (pause) => {
    // The longer the pause, the fuller the heart and the stronger the next beat.
    const full = clamp(0.5 + 0.6 * pause, 0.6, 1.2);
    const quick = 1 + (rate - 69) * 0.0012;
    const systole = 0.344 - 0.0017 * (rate - 69);
    const at = studio.now;
    studio.play(drive, beats.first[turn % beats.first.length], { at, gain: loud * full, rate: quick });
    studio.play(drive, beats.second[turn % beats.second.length], {
      at: at + systole + beats.lead, gain: louder * full, rate: quick,
    });
    turn += 1;
  };
  const usual = onBeat(strike(1, 0.85));
  // An extra beat finds the heart half empty: it is weak, and its second sound hardly there.
  const early = onBeat(strike(0.7, 0.35));
  return {
    update({ heartbeat, desk }) {
      rate = heartbeat.rhythm.rate;
      studio.glide(chest.frequency, 210 + 1200 * desk.close ** 1.4, 0.2);
      studio.glide(membrane.gain, 0.5 * Math.min(1, desk.close * 2.2), 0.2);
      usual(heartbeat.sinceVentricles);
      early(heartbeat.sinceEctopic);
    },
  };
}

/** The blood in the carotid as an ultrasound device lets it be heard: the faster, the higher. */
export function flow(studio, out) {
  const stream = studio.hiss(out, { frequency: 300, q: 1.2, gain: 0.05 });
  const depth = studio.hiss(out, { type: 'lowpass', frequency: 150, gain: 0.12 });
  return {
    update({ heartbeat }) {
      const t = Math.min(heartbeat.sinceVentricles, heartbeat.sinceEctopic) - 0.1;
      // Up within 70 ms, down until the valve closes, and a small second wave from it.
      const push = smooth(0, 0.07, t) * (1 - 0.92 * smooth(0.08, 0.36, t));
      const speed = 0.16 + 0.84 * push + 0.2 * Math.exp(-(((t - 0.44) / 0.09) ** 2));
      studio.glide(stream.filter.frequency, 150 + 980 * speed, 0.02);
      studio.glide(stream.gain, 0.03 + 0.42 * speed ** 1.4, 0.02);
      studio.glide(depth.gain, 0.05 + 0.25 * speed, 0.04);
    },
    stop() {
      stream.stop();
      depth.stop();
    },
  };
}

// ---------------------------------------------------------------- the hospital

/** Two monitors, this patient's and one next door, and a ventilator. */
export function hospital(studio, out) {
  const air = studio.hiss(out, { frequency: 950, q: 0.7, pan: -0.45 });
  const room = studio.hiss(out, { type: 'lowpass', frequency: 260, gain: 0.05 });
  let nextDoor = studio.now + 0.6;
  let breath = studio.now + 0.9;
  const beep = onBeat(() => {
    studio.pluck(out, { frequency: 988, attack: 0.008, decay: 0.15, gain: 0.1, pan: 0.2 });
    studio.pluck(out, { frequency: 1976, attack: 0.008, decay: 0.1, gain: 0.02, pan: 0.2 });
  });
  return {
    update({ heartbeat }) {
      const { now } = studio;
      beep(heartbeat.sinceVentricles);
      if (now > nextDoor) {
        studio.pluck(out, { frequency: 784, attack: 0.008, decay: 0.14, gain: 0.02, pan: 0.85 });
        nextDoor = now + 0.91;
      }
      if (now > breath) {
        // In with pressure, a valve clicks, and out by itself.
        air.gain.setTargetAtTime(0.075, now, 0.25);
        air.filter.frequency.setTargetAtTime(1250, now, 0.4);
        air.gain.setTargetAtTime(0, now + 1.15, 0.05);
        studio.puff(out, { at: now + 1.18, frequency: 1900, q: 3, decay: 0.05, gain: 0.05, pan: -0.45 });
        air.filter.frequency.setTargetAtTime(620, now + 1.25, 0.1);
        air.gain.setTargetAtTime(0.05, now + 1.3, 0.1);
        air.gain.setTargetAtTime(0, now + 1.8, 0.3);
        breath = now + 4.4;
      }
    },
    stop() {
      air.stop();
      room.stop();
    },
  };
}

/** The magnetic field of a scanner switches, and its coils knock and buzz with it. */
export function scanner(studio, out) {
  const coils = studio.buffer(4.6, (data, rate) => {
    const knock = (at, tones, seconds, gain) => {
      const first = Math.round(at * rate);
      const length = Math.round(seconds * rate);
      for (let i = 0; i < length && first + i < data.length; i += 1) {
        const t = i / rate;
        let value = 0;
        tones.forEach(([frequency, share]) => {
          value += share * Math.sin(6.28318 * frequency * t);
        });
        data[first + i] += Math.tanh(value * 1.7) * Math.min(1, t * 1200) * Math.exp((-3.4 * t) / seconds) * gain;
      }
    };
    for (let k = 0; k < 10; k += 1) knock(k * 0.235, [[415, 1], [830, 0.6], [1245, 0.3]], 0.075, 0.7);
    for (let k = 0; k < 138; k += 1) knock(2.5 + k * 0.0145, [[688, 1], [1376, 0.45]], 0.012, 0.42);
  });
  const wall = studio.filter('lowpass', 700, 0.6);
  wall.connect(out);
  const running = studio.loop(wall, coils, { gain: 0.5 });
  return {
    update({ desk }) {
      studio.glide(wall.frequency, 420 + 3600 * desk.scanner ** 2, 0.15);
    },
    stop: running.stop,
  };
}

// ---------------------------------------------------------------- the studies

/** So many hands that nobody can tell them apart. */
function clapping(studio) {
  const grain = studio.noise.getChannelData(0);
  return studio.buffer(2.9, (data, rate) => {
    for (let n = 0; n < 330; n += 1) {
      const first = Math.floor(Math.random() * data.length);
      const from = Math.floor(Math.random() * (grain.length - 4000));
      const length = Math.round(rate * chance(0.004, 0.011));
      const gain = 0.12 + 0.88 * Math.random() ** 3;
      // A hollow hand rings for a moment: a resonance after a puff of air.
      const turn = 2 * Math.cos((6.28318 * chance(850, 2300)) / rate);
      const ring = Math.exp((-3.14159 * chance(260, 620)) / rate);
      let [y1, y2] = [0, 0];
      for (let i = 0; i < length * 5; i += 1) {
        const push = i < length ? grain[from + i] * (1 - i / length) : 0;
        const y = push + ring * turn * y1 - ring * ring * y2;
        y2 = y1;
        y1 = y;
        data[(first + i) % data.length] += y * gain * 0.1;
      }
    }
  });
}

/** The cap lands, and later everybody throws theirs and cheers. */
export function studies(studio, out) {
  const hands = clapping(studio);
  const crowd = studio.context.createGain();
  crowd.gain.value = 0;
  crowd.connect(out);
  const rows = [[0.9, -0.7], [1, 0.1], [1.13, 0.7]].map(([rate, pan]) => studio.loop(crowd, hands, { gain: 0.5, rate, pan }));
  const throat = studio.filter('bandpass', 820, 1.1);
  const shouting = studio.context.createGain();
  shouting.gain.value = 0;
  throat.connect(shouting).connect(out);
  const people = Array.from({ length: 8 }, (_, i) => studio.drone(throat, { type: 'sawtooth', frequency: chance(240, 420), gain: 0.05, pan: i / 4 - 0.9 }));
  let shout = 0;
  let before = 0;
  return {
    update({ cap, desk }) {
      const { now } = studio;
      if (before > 0.3 && before < 0.96 && cap >= 0.96 && cap < 1.02) {
        studio.pluck(out, { frequency: 105, to: 62, decay: 0.24, gain: 0.4 });
        studio.puff(out, { type: 'lowpass', frequency: 900, decay: 0.12, gain: 0.2 });
        [1047, 1319, 1568, 2093].forEach((frequency, i) => (
          studio.pluck(out, { at: now + 0.12 + i * 0.09, frequency, decay: 1.1, gain: 0.045, pan: i * 0.2 - 0.3 })
        ));
      }
      if (before <= 1.03 && cap > 1.03 && cap < 1.4) {
        studio.puff(out, { frequency: 380, to: 1900, q: 0.9, attack: 0.28, decay: 0.5, gain: 0.3 });
      }
      before = cap;
      studio.glide(crowd.gain, desk.cheer * 0.34, 0.12);
      studio.glide(shouting.gain, desk.cheer ** 2 * 0.3, 0.25);
      if (now > shout) {
        people.forEach(({ frequency }) => frequency.setTargetAtTime(chance(250, 520), now, chance(0.1, 0.35)));
        shout = now + 0.55;
      }
    },
    stop() {
      [...rows, ...people].forEach((part) => part.stop());
    },
  };
}

/** Time goes by while somebody asks how old a heart looks. */
export function clock(studio, out) {
  let next = studio.now + 0.4;
  let tock = false;
  return {
    update() {
      if (studio.now < next - 0.06) return;
      studio.puff(out, { at: next, frequency: tock ? 2300 : 2900, q: 5, decay: 0.035, gain: 0.35 });
      studio.pluck(out, { at: next, frequency: tock ? 560 : 660, type: 'triangle', decay: 0.05, gain: 0.1 });
      tock = !tock;
      next = Math.max(next + 1, studio.now);
    },
  };
}

// ---------------------------------------------------------------- the brain

/**
 * Alpha waves come ten times a second, far too slow for a tone. So a soft tone swells ten times a
 * second, one in each ear for each half of the brain. Whichever half thinks of a movement goes quiet.
 */
export function brainwaves(studio, out) {
  const { context } = studio;
  const half = (pan, pitch) => {
    const swell = context.createGain();
    const level = context.createGain();
    swell.gain.value = 0.5;
    level.gain.value = 0;
    swell.connect(level).connect(studio.side(pan)).connect(out);
    const tones = [
      studio.drone(swell, { type: 'triangle', frequency: pitch, gain: 0.55 }),
      studio.drone(swell, { frequency: pitch * 2.003, gain: 0.22 }),
      studio.drone(swell, { frequency: pitch * 3.01, gain: 0.08 }),
    ];
    const wave = context.createOscillator();
    const depth = context.createGain();
    wave.frequency.value = 10;
    depth.gain.value = 0.5;
    wave.connect(depth).connect(swell.gain);
    wave.start();
    return { level: level.gain, wave, tones };
  };
  const [left, right] = [half(-0.75, 147), half(0.75, 147.6)];
  return {
    update({ brain, time }) {
      const [quietLeft, quietRight] = brain ? [brain.x, brain.y] : [0, 0];
      [[left, quietLeft, 0], [right, quietRight, 2.1]].forEach(([side, quiet, phase]) => {
        // They come and go, as they do in everybody who closes his eyes.
        const swelling = 0.72 + 0.28 * Math.sin(time * 1.4 + phase) * Math.sin(time * 0.53 + phase);
        studio.glide(side.level, 0.3 * swelling * (1 - 0.92 * quiet), 0.18);
        studio.glide(side.wave.frequency, 10 + 0.7 * Math.sin(time * 0.37 + phase * 2), 0.5);
      });
    },
    stop() {
      [left, right].forEach(({ wave, tones }) => {
        wave.stop();
        tones.forEach((tone) => tone.stop());
      });
    },
  };
}

/** Nerve cells through a loudspeaker, the way every laboratory listens to them: each impulse is a click. */
export function neurons(studio, out) {
  const train = studio.buffer(2.6, (data, rate) => {
    for (let n = 0; n < 150; n += 1) {
      const first = Math.floor(Math.random() * (data.length - 200));
      const width = rate * chance(0.00016, 0.0004);
      const gain = 0.1 + 0.9 * Math.random() ** 4;
      const sign = Math.random() < 0.25 ? -1 : 1;
      for (let i = 0; i < width * 9; i += 1) {
        const x = (i - width * 3) / width;
        data[first + i] += sign * gain * (1 - x * x) * Math.exp((-x * x) / 2);
      }
    }
  });
  const cable = studio.filter('lowpass', 4200, 0.6);
  cable.connect(out);
  const cells = [[0.9, -0.6], [1.07, 0.55], [0.62, 0]].map(([rate, pan]) => ({ rate, ...studio.loop(cable, train, { gain: 0, rate, pan }) }));
  return {
    update({ desk }) {
      cells.forEach(({ source, gain, rate }, i) => {
        studio.glide(gain, i === 0 ? 0.8 : desk.crowd, 0.2);
        studio.glide(source.playbackRate, rate * (1 + 0.9 * desk.crowd), 0.3);
      });
    },
    stop() {
      cells.forEach((cell) => cell.stop());
    },
  };
}

/** The bones of the fingers click when the hand closes, one after the other. */
export function hand(studio, out) {
  const fingers = [0.16, 0.32, 0.48, 0.64, 0.8];
  let before = 0;
  return {
    update({ grip = 0 }) {
      fingers.forEach((mark, i) => {
        const closes = before < mark && grip >= mark;
        const opens = before >= mark && grip < mark;
        if (!closes && !opens) return;
        const pitch = [523, 587, 659, 784, 880][i];
        studio.pluck(out, { frequency: pitch, type: 'triangle', decay: 0.11, gain: closes ? 0.34 : 0.15, pan: i * 0.2 - 0.6 });
        studio.puff(out, { frequency: 2600, q: 2, decay: 0.03, gain: closes ? 0.26 : 0.1, pan: i * 0.2 - 0.6 });
      });
      before = grip;
    },
  };
}

/** A recording of voices that follows the clock of the picture. A place below zero is silence. */
function speaking(studio, out) {
  let source = null;
  let started = 0;
  const stop = () => {
    source?.stop();
    source = null;
  };
  return {
    follow(voices, place) {
      if (!voices) return;
      const runs = place > 0 && place < voices.duration - 0.05;
      if (source && (!runs || Math.abs(studio.now - started - place) > 0.3)) stop();
      if (!runs || source) return;
      source = studio.context.createBufferSource();
      source.buffer = voices;
      source.connect(out);
      source.start(0, place);
      started = studio.now - place;
    },
    stop,
  };
}

/** The doctors argue: whoever speaks is lit. */
export function argument(studio, out) {
  const { follow, stop } = speaking(studio, out);
  return {
    update({ debate }) {
      follow(studio.voices.argument, debate);
    },
    stop,
  };
}

/** Somebody dictates: a key goes down, Bolo answers with its two tones, and then there is the voice. */
export function dictation(studio, out) {
  const { follow, stop } = speaking(studio, out);
  const press = onChange((held) => {
    const { now } = studio;
    studio.puff(out, { frequency: held ? 1500 : 2300, q: 0.9, decay: 0.035, gain: held ? 0.5 : 0.3 });
    studio.pluck(out, { frequency: held ? 170 : 230, decay: 0.05, gain: held ? 0.3 : 0.16 });
    // The tones are those of the program.
    (held ? [587, 880] : [880, 587]).forEach((frequency, i) => (
      studio.pluck(out, { at: now + 0.06 + i * 0.065, frequency, attack: 0.012, decay: 0.12, gain: 0.09 })
    ));
  });
  const write = onChange((stage) => {
    if (stage === 'wrote') studio.pluck(out, { frequency: 1175, type: 'triangle', attack: 0.01, decay: 0.3, gain: 0.05 });
  });
  return {
    update({ spoken }) {
      if (!spoken) return;
      press(spoken.held);
      write(spoken.stage);
      follow(studio.voices.dictation, spoken.file);
    },
    stop,
  };
}

// ---------------------------------------------------------------- the papers and the machine

/** Wind over the mountains, and a page that turns for every paper. */
export function wind(studio, out) {
  const gusts = [
    { ...studio.hiss(out, { frequency: 380, q: 1.6, pan: -0.5 }), pitch: 380, pace: 0.31 },
    { ...studio.hiss(out, { frequency: 690, q: 2.4, pan: 0.5 }), pitch: 690, pace: 0.23 },
    { ...studio.hiss(out, { type: 'lowpass', frequency: 170 }), pitch: 170, pace: 0.17 },
  ];
  const turnPage = onChange(() => {
    const { now } = studio;
    studio.puff(out, { at: now, type: 'highpass', frequency: 1500, to: 4200, attack: 0.07, decay: 0.16, gain: 0.24, pan: -0.3 });
    studio.puff(out, { at: now + 0.12, frequency: 3600, to: 1500, q: 0.8, attack: 0.05, decay: 0.13, gain: 0.28, pan: 0.25 });
  });
  return {
    update({ time, paper }) {
      gusts.forEach(({ gain, filter, pitch, pace }, i) => {
        const blows = 0.5 + 0.5 * Math.sin(time * pace + i * 2) * Math.sin(time * pace * 2.3 + i);
        studio.glide(gain, 0.12 + 0.3 * blows ** 2, 0.4);
        studio.glide(filter.frequency, pitch * (0.8 + 0.55 * blows), 0.5);
      });
      turnPage(paper);
    },
    stop() {
      gusts.forEach((gust) => gust.stop());
    },
  };
}

/** The computer: its fans, and the beep of a ward monitor, because that is what Pulse is. */
export function machine(studio, out) {
  const housing = studio.filter('lowpass', 420, 0.7);
  housing.connect(out);
  const parts = [
    studio.drone(housing, { type: 'sawtooth', frequency: 117, gain: 0.07 }),
    studio.drone(housing, { type: 'sawtooth', frequency: 118.4, gain: 0.055 }),
    studio.hiss(out, { type: 'lowpass', frequency: 760, gain: 0.2 }),
    studio.hiss(out, { frequency: 2300, q: 0.6, gain: 0.03 }),
  ];
  let next = studio.now + 0.5;
  const lookAt = onChange((part) => {
    if (part >= 0) studio.pluck(out, { frequency: 1568, to: 2093, decay: 0.09, gain: 0.1, pan: 0.3 });
  });
  return {
    update({ part }) {
      lookAt(part);
      if (studio.now < next) return;
      studio.pluck(out, { frequency: 1175, attack: 0.008, decay: 0.15, gain: 0.1, pan: 0.15 });
      next = studio.now + 1;
    },
    stop() {
      parts.forEach((piece) => piece.stop());
    },
  };
}

/** Cards fall on the table, and far away data goes around the world. */
export function cards(studio, out) {
  let next = studio.now + 0.4;
  const deal = onChange(() => {
    studio.puff(out, { frequency: 2700, to: 800, q: 0.8, decay: 0.1, gain: 0.6, pan: 0.25 });
    studio.pluck(out, { at: studio.now + 0.03, frequency: 210, to: 110, decay: 0.1, gain: 0.4, pan: 0.25 });
  });
  return {
    update({ card }) {
      deal(card);
      if (studio.now < next) return;
      studio.pluck(out, { frequency: chance(1300, 3100), decay: 0.7, gain: 0.04, pan: chance(-0.9, 0.9) });
      next = studio.now + chance(0.25, 1.1);
    },
  };
}

/** The signal of Biosim as a tone: the pen goes up, the tone goes up. Clean in one ear, spoilt in the other. */
export function signals(studio, out) {
  const dull = studio.filter('lowpass', 1500, 0.7);
  dull.connect(out);
  const clean = studio.drone(out, { type: 'triangle', frequency: 196, gain: 0.12, pan: -0.4 });
  const spoilt = studio.drone(dull, { type: 'sawtooth', frequency: 196, gain: 0.05, pan: 0.5 });
  const mains = [[50, 0.12], [100, 0.1], [150, 0.08], [250, 0.05]].map(([frequency, share]) => ({ share, ...studio.drone(out, { frequency }) }));
  return {
    update({ pens }) {
      if (!pens) return;
      const pitch = (value) => 196 * 2 ** (clamp(value, -1.3, 1.7) * 0.85);
      studio.glide(clean.frequency, pitch(pens.clean), 0.012);
      studio.glide(spoilt.frequency, pitch(pens.spoilt), 0.008);
      mains.forEach(({ gain, share }) => studio.glide(gain, share * pens.hum, 0.2));
    },
    stop() {
      [clean, spoilt, ...mains].forEach((tone) => tone.stop());
    },
  };
}

// ---------------------------------------------------------------- the workshop

/** Two plugs click in, then somebody makes a fist: that is what a muscle sounds like. */
export function recorder(studio, out) {
  const muscle = studio.hiss(out, { frequency: 130, q: 0.5 });
  const { now } = studio;
  [0.25, 0.5].forEach((wait, i) => {
    studio.puff(out, { at: now + wait, frequency: 3200, q: 2, decay: 0.03, gain: 0.3, pan: i - 0.5 });
    studio.pluck(out, { at: now + wait + 0.02, frequency: 420, decay: 0.03, gain: 0.12, pan: i - 0.5 });
  });
  return {
    update({ time }) {
      const fist = smooth(0.1, 0.35, time % 2.6) * (1 - smooth(1.1, 1.5, time % 2.6));
      studio.glide(muscle.gain, fist * chance(0.5, 1.6), 0.02);
    },
    stop: muscle.stop,
  };
}

/** The servos of the arm, as fast as its joints really turn. */
export function servos(studio, out) {
  const gears = studio.filter('lowpass', 1100, 1.2);
  gears.connect(out);
  const motor = studio.drone(gears, { type: 'sawtooth', frequency: 90 });
  const whine = studio.drone(gears, { type: 'square', frequency: 270 });
  const teeth = studio.hiss(out, { frequency: 2500, q: 1.5 });
  return {
    update({ things }) {
      const speed = clamp((things.arm?.speed ?? 0) / 1.6);
      studio.glide(motor.frequency, 85 + 170 * speed, 0.05);
      studio.glide(whine.frequency, 255 + 560 * speed, 0.05);
      studio.glide(motor.gain, 0.16 * speed ** 0.7, 0.04);
      studio.glide(whine.gain, 0.045 * speed, 0.04);
      studio.glide(teeth.gain, 0.05 * speed, 0.04);
    },
    stop() {
      [motor, whine, teeth].forEach((part) => part.stop());
    },
  };
}

/** Breath through a stethoscope: in is louder and brighter than out. */
export function lungs(studio, out) {
  const breath = studio.hiss(out, { frequency: 420, q: 0.6 });
  return {
    update({ things }) {
      const air = things.lungs?.flow ?? 0;
      studio.glide(breath.gain, 0.5 * Math.abs(air) ** 1.2 * (air > 0 ? 1 : 0.6), 0.06);
      studio.glide(breath.filter.frequency, air > 0 ? 520 : 330, 0.15);
    },
    stop: breath.stop,
  };
}

/** The pulse presses on the hydrogel. */
export function beams(studio, out) {
  const press = onBeat(() => {
    const at = studio.now + 0.12;
    studio.pluck(out, { at, frequency: 124, to: 82, attack: 0.03, decay: 0.42, gain: 0.32 });
    studio.pluck(out, { at, frequency: 372, to: 246, attack: 0.03, decay: 0.3, gain: 0.16 });
    studio.puff(out, { at, type: 'lowpass', frequency: 420, attack: 0.04, decay: 0.22, gain: 0.34 });
  });
  return {
    update({ heartbeat }) {
      press(Math.min(heartbeat.sinceVentricles, heartbeat.sinceEctopic));
    },
  };
}

/** The probe hums and the tissue around it simmers. */
export function probe(studio, out) {
  const hum = [[100, 0.06], [200, 0.04], [300, 0.025]].map(([frequency, gain]) => studio.drone(out, { frequency, gain }));
  const steam = studio.hiss(out, { type: 'highpass', frequency: 3800 });
  let next = 0;
  return {
    update({ things }) {
      const heat = things.liver?.heat ?? 0;
      studio.glide(steam.gain, 0.1 * heat, 0.3);
      if (studio.now < next) return;
      studio.puff(out, { frequency: chance(2500, 6500), q: 4, decay: 0.014, gain: 0.9 * heat * Math.random(), pan: chance(-0.6, 0.6) });
      next = studio.now + chance(0.015, 0.09);
    },
    stop() {
      [...hum, steam].forEach((part) => part.stop());
    },
  };
}

// ---------------------------------------------------------------- the credits and the narrator

const note = (halfTones) => 261.63 * 2 ** (halfTones / 12);

/**
 * The helix as a melody, one note for every base. A, C and G are notes already, and T becomes an E:
 * together they are one soft chord, whatever is written. Three of them are a codon, a codon is a letter,
 * and the letters are the name in src/film/code.js.
 */
export function melody(studio, out) {
  const NOTE = { C: 0, T: 4, G: 7, A: 9 };
  const PACE = 0.29;
  const BASS = [[-15, -3, 0], [-19, -7, 0], [-24, -5, 4], [-17, -5, 2]]; // A minor, F, C, G
  let next = studio.now + 0.25;
  let base = 0;
  return {
    update() {
      while (next < studio.now + 0.12) {
        const place = base % 3;
        const round = Math.floor(base / CODE.length);
        const up = place === 0 ? 0 : 12;
        const pitch = note(NOTE[CODE[base % CODE.length]] + up + (round % 2 && place === 2 ? 12 : 0));
        const pan = Math.sin(base * 0.9) * 0.5;
        const loud = place === 0 ? 0.15 : 0.09;
        studio.pluck(out, { at: next, frequency: pitch, attack: 0.004, decay: 1.5, gain: loud, pan });
        studio.pluck(out, { at: next, frequency: pitch * 3.01, attack: 0.002, decay: 0.28, gain: loud * 0.16, pan });
        if (base % 12 === 0) {
          BASS[Math.floor(base / 12) % 4].forEach((tone, i) => (
            studio.pluck(out, { at: next, frequency: note(tone), type: 'triangle', attack: 0.5, decay: 3.4, gain: i ? 0.045 : 0.1, pan: i * 0.4 - 0.4 })
          ));
        }
        base += 1;
        next = Math.max(next + PACE * (place === 2 ? 1.02 : 0.99), studio.now);
      }
    },
  };
}

// One chord under each sentence. It begins in minor and arrives in major.
const CHORDS = [
  [-15, -8, 0, 4], [-19, -12, -3, 0], [-24, -12, -5, 4], [-17, -10, -1, 2], [-22, -10, -3, 5], [-15, -8, 0, 7], [-19, -7, 0, 4],
  [-24, -12, 0, 7], [-22, -10, -3, 2], [-17, -5, 2, 7], [-19, -7, 0, 9], [-17, -5, -1, 7], [-24, -12, 4, 12],
];

/** A soft chord that swells while the narrator speaks. */
export function score(studio, out) {
  const veil = studio.filter('lowpass', 520, 0.5);
  veil.connect(out);
  const strings = CHORDS[0].flatMap((_, i) => [-1, 1].map((side) => ({
    i, side, ...studio.drone(veil, { type: 'sawtooth', frequency: 110, gain: 0.05, pan: side * 0.6 }),
  })));
  let chord = -1;
  return {
    update({ line, desk }) {
      studio.glide(veil.frequency, mix(280, 900, desk.score), 0.4);
      if (line < 0 || line === chord) return;
      strings.forEach(({ i, side, frequency }) => {
        const pitch = note(CHORDS[line % CHORDS.length][i]) * (1 + side * 0.0016);
        if (chord < 0) frequency.value = pitch;
        else studio.glide(frequency, pitch, 0.1);
      });
      chord = line;
    },
    stop() {
      strings.forEach((string) => string.stop());
    },
  };
}
