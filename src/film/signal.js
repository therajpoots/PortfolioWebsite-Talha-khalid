// The heartbeat. Biosim, my signal library, produced the heart's electrical vector in 3D
// (public/film/heartbeat.json). An ECG lead is that vector seen from one direction.

const HISTORY_SECONDS = 16;

// Where the chest electrodes sit, as degrees around the heart: 0 is straight in front.
const ELECTRODES = [
  { name: 'V1', angle: -30 },
  { name: 'V2', angle: 0 },
  { name: 'V3', angle: 16 },
  { name: 'V4', angle: 34 },
  { name: 'V5', angle: 58 },
  { name: 'V6', angle: 90 },
];

export async function loadHeartbeat(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return new Heartbeat(await response.json());
}

class Heartbeat {
  constructor({ fs, unit, leads, rhythms }) {
    this.fs = fs;
    this.electrodes = ELECTRODES.map((electrode) => ({ ...electrode, vector: leads[electrode.name] }));
    this.rhythms = {};
    Object.entries(rhythms).forEach(([name, { length, beats, vcg }]) => {
      const channels = vcg.map((steps) => {
        const values = new Float32Array(steps.length);
        let sum = 0;
        steps.forEach((step, i) => {
          sum += step;
          values[i] = sum * unit;
        });
        return values;
      });
      this.rhythms[name] = { length, beats, channels, rate: Math.round((beats.length / length) * 60) };
    });

    this.size = Math.round(HISTORY_SECONDS * fs);
    this.history = [0, 1, 2].map(() => new Float32Array(this.size));
    this.written = 0;
    this.fraction = 0;
    this.time = 0;
    this.sinceAtria = 9;
    this.sinceVentricles = 9;
    this.sinceEctopic = 9;
    this.fibrillating = 0;
    this.select('sinus');
    this.advance(HISTORY_SECONDS);
  }

  select(name) {
    this.name = name;
    this.rhythm = this.rhythms[name];
    this.time = 0;
  }

  /** Moves the heart forward by some seconds and records what it does. */
  advance(seconds) {
    const { fs, history, size } = this;
    const { channels, length, beats } = this.rhythm;
    const samples = channels[0].length;
    const due = seconds * fs + this.fraction;
    const whole = Math.floor(due);
    this.fraction = due - whole;
    for (let step = 0; step < whole; step += 1) {
      const at = Math.floor(this.time * fs) % samples;
      const slot = this.written % size;
      for (let k = 0; k < 3; k += 1) history[k][slot] = channels[k][at];
      this.written += 1;
      this.time = (this.time + 1 / fs) % length;
    }

    // How long ago each part last fired. The peak of the R wave comes a little after the start.
    this.sinceAtria += seconds;
    this.sinceVentricles += seconds;
    this.sinceEctopic += seconds;
    const passed = (moment) => (this.time - moment + length) % length;
    beats.forEach(([p, r, premature]) => {
      if (p !== null) this.sinceAtria = Math.min(this.sinceAtria, passed(p));
      if (premature) this.sinceEctopic = Math.min(this.sinceEctopic, passed(r - 0.07));
      else this.sinceVentricles = Math.min(this.sinceVentricles, passed(r - 0.035));
    });
    this.fibrillating += ((this.name === 'afib' ? 1 : 0) - this.fibrillating) * Math.min(1, seconds * 3);
  }

  /** The beats of the last seconds: how long ago each began, and whether it was an extra beat. */
  past(seconds) {
    const { beats, length } = this.rhythm;
    const found = [];
    for (let round = 0; round * length < seconds; round += 1) {
      beats.forEach(([, r, premature]) => {
        const ago = ((this.time - r + 0.035 + length) % length) + round * length;
        if (ago < seconds) found.push({ ago, premature: Boolean(premature) });
      });
    }
    return found.sort((a, b) => b.ago - a.ago);
  }

  /** The recording direction for somebody who looks at the heart from this angle. */
  lead(angle, out) {
    const list = this.electrodes;
    const turned = ((((angle + 180) % 360) + 360) % 360) - 180;
    const radians = (turned * Math.PI) / 180;
    const free = [0.92 * Math.sin(radians), 0.62, -0.92 * Math.cos(radians)];
    let vector = free;
    let label = turned > 90 || turned < -90 ? 'Back' : 'Right side';
    if (turned >= list[0].angle && turned <= list.at(-1).angle) {
      const i = Math.min(list.length - 2, list.findLastIndex((entry) => entry.angle <= turned));
      const t = (turned - list[i].angle) / (list[i + 1].angle - list[i].angle);
      vector = list[i].vector.map((value, k) => value + (list[i + 1].vector[k] - value) * t);
      label = t < 0.36 ? list[i].name : t > 0.64 ? list[i + 1].name : `${list[i].name}–${list[i + 1].name}`;
    } else {
      const edge = turned > 90 || turned < -150 ? list.at(-1) : list[0];
      const away = Math.min(Math.abs(turned - edge.angle), 360 - Math.abs(turned - edge.angle));
      const t = Math.min(1, away / 40);
      vector = free.map((value, k) => edge.vector[k] + (value - edge.vector[k]) * t);
      if (away < 9) label = edge.name;
    }
    out.x = vector[0];
    out.y = vector[1];
    out.z = vector[2];
    out.label = label;
    return out;
  }
}
