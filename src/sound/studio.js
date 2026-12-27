// The studio: the parts every sound of the film is made of. Only the heart and the voices are
// recordings; everything else is calculated here, in the moment somebody wants to hear it.

const NOISE_SECONDS = 3;

export class Studio {
  constructor(context) {
    this.context = context;
    this.master = context.createGain();
    this.master.gain.value = 0;
    // Whatever comes together, it never gets louder than this.
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 8;
    limiter.ratio.value = 10;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.24;
    this.master.connect(limiter).connect(context.destination);

    this.noise = this.buffer(NOISE_SECONDS, (data) => {
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    });
    this.hall = this.createHall();
  }

  get now() {
    return this.context.currentTime;
  }

  /** The room around the sounds: an echo made of noise that dies away and gets darker. */
  createHall() {
    const { context } = this;
    const hall = context.createConvolver();
    hall.buffer = this.buffer(2.1, (data, rate) => {
      let dark = 0;
      const fade = Math.exp(-3 / rate);
      let level = 1;
      for (let i = 0; i < data.length; i += 1) {
        const share = 0.62 - 0.5 * (i / data.length);
        dark += (Math.random() * 2 - 1 - dark) * share;
        level *= fade;
        data[i] = i < rate * 0.011 ? 0 : dark * level;
      }
    }, 2);
    hall.connect(this.master);
    return hall;
  }

  /** A buffer that `fill` writes, once for each channel. */
  buffer(seconds, fill, channels = 1) {
    const { sampleRate } = this.context;
    const buffer = this.context.createBuffer(channels, Math.max(1, Math.round(seconds * sampleRate)), sampleRate);
    for (let channel = 0; channel < channels; channel += 1) fill(buffer.getChannelData(channel), sampleRate, channel);
    return buffer;
  }

  /** The strip of one sound on the mixing desk, with its share of the room. */
  channel(send = 0.2) {
    const level = this.context.createGain();
    const room = this.context.createGain();
    level.gain.value = 0;
    room.gain.value = send;
    level.connect(this.master);
    level.connect(room).connect(this.hall);
    return {
      level,
      close() {
        level.disconnect();
        room.disconnect();
      },
    };
  }

  filter(type, frequency, q = 0.7, gain = 0) {
    const filter = this.context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    filter.gain.value = gain;
    return filter;
  }

  side(pan) {
    const side = this.context.createStereoPanner();
    side.pan.value = pan;
    return side;
  }

  /** Moves a parameter softly. */
  glide(param, value, time = 0.05) {
    param.setTargetAtTime(value, this.now, time);
  }

  // ---------------------------------------------------------------- what goes on and on

  /** A buffer without end, from any place in it. */
  loop(out, buffer, { gain = 1, rate = 1, pan = 0 } = {}) {
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = rate;
    const level = this.context.createGain();
    level.gain.value = gain;
    source.connect(level).connect(this.side(pan)).connect(out);
    source.start(0, Math.random() * buffer.duration);
    return { source, gain: level.gain, stop: () => source.stop() };
  }

  /** Air: noise in a band. */
  hiss(out, { type = 'bandpass', frequency = 800, q = 0.7, gain = 0, pan = 0 } = {}) {
    const filter = this.filter(type, frequency, q);
    const { source, gain: level, stop } = this.loop(filter, this.noise);
    const after = this.context.createGain();
    after.gain.value = gain;
    level.value = 1;
    filter.connect(after).connect(this.side(pan)).connect(out);
    return { source, filter, gain: after.gain, stop };
  }

  /** A tone without end. */
  drone(out, { type = 'sine', frequency = 220, gain = 0, pan = 0 } = {}) {
    const source = this.context.createOscillator();
    source.type = type;
    source.frequency.value = frequency;
    const level = this.context.createGain();
    level.gain.value = gain;
    source.connect(level).connect(this.side(pan)).connect(out);
    source.start();
    return { source, frequency: source.frequency, gain: level.gain, stop: () => source.stop() };
  }

  // ---------------------------------------------------------------- what happens once

  /** Attack and decay on a gain. Returns the moment it is over. */
  shape(param, at, attack, gain, decay) {
    param.setValueAtTime(0.0001, at);
    param.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + attack);
    param.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    return at + attack + decay;
  }

  /** A tone that dies away. */
  pluck(out, { at = this.now, frequency, to = frequency, type = 'sine', attack = 0.003, decay = 0.4, gain = 0.2, pan = 0 }) {
    const source = this.context.createOscillator();
    source.type = type;
    source.frequency.setValueAtTime(frequency, at);
    if (to !== frequency) source.frequency.exponentialRampToValueAtTime(to, at + attack + decay * 0.7);
    const level = this.context.createGain();
    const end = this.shape(level.gain, at, attack, gain, decay);
    source.connect(level).connect(this.side(pan)).connect(out);
    source.start(at);
    source.stop(end + 0.02);
  }

  /** A puff of noise in a band that may move. */
  puff(out, { at = this.now, frequency, to = frequency, type = 'bandpass', q = 1.2, attack = 0.003, decay = 0.1, gain = 0.2, pan = 0 }) {
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    const filter = this.filter(type, frequency, q);
    filter.frequency.setValueAtTime(frequency, at);
    if (to !== frequency) filter.frequency.exponentialRampToValueAtTime(to, at + attack + decay * 0.8);
    const level = this.context.createGain();
    const end = this.shape(level.gain, at, attack, gain, decay);
    source.connect(filter).connect(level).connect(this.side(pan)).connect(out);
    source.start(at, Math.random() * (NOISE_SECONDS - 1.5));
    source.stop(end + 0.02);
  }

  /** Plays a buffer once. */
  play(out, buffer, { at = this.now, gain = 1, rate = 1, pan = 0 } = {}) {
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const level = this.context.createGain();
    level.gain.value = gain;
    source.connect(level).connect(this.side(pan)).connect(out);
    source.start(at);
    return { source, gain: level.gain };
  }

  /** Brings a slow recording to the speed of this device, with a smooth curve between its samples. */
  recorded(values, rate, scale) {
    const at = (i) => values[Math.min(values.length - 1, Math.max(0, i))] * scale;
    return this.buffer(values.length / rate, (data, sampleRate) => {
      for (let i = 0; i < data.length; i += 1) {
        const place = (i / sampleRate) * rate;
        const k = Math.floor(place);
        const f = place - k;
        const [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
        data[i] = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
      }
    });
  }
}
