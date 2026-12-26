// The stops of the Pulse tour also show what this browser says about the machine it runs on. That is
// little, and it stays in the page: nothing is sent anywhere.

function graphics() {
  const context = document.createElement('canvas').getContext('webgl2');
  const info = context?.getExtension('WEBGL_debug_renderer_info');
  const full = info ? context.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
  context?.getExtension('WEBGL_lose_context')?.loseContext();
  // "ANGLE (Intel, Intel(R) UHD Graphics (0x00009BC4) Direct3D11 vs_5_0 ps_5_0, D3D11)" and the like
  const inner = /^ANGLE \(([^,]*), (.*?)(?: \(0x[0-9a-f]+\))?(?: Direct3D.*| \/.*|, .*)\)$/i.exec(full);
  return (inner ? inner[2] : full)
    .replace(/^ANGLE Metal Renderer: /, '')
    .replace(/\((R|TM)\)/gi, '')
    .replace(/, or similar$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Each entry returns a sentence, or nothing if the browser keeps quiet. */
const ask = {
  gpu() {
    const name = graphics();
    return name && `Yours: ${name}.`;
  },
  cpu() {
    const threads = navigator.hardwareConcurrency;
    return threads && `Yours: ${threads} threads.`;
  },
  memory() {
    const size = navigator.deviceMemory;
    return size && `Yours: ${size >= 8 ? '8 GB or more' : `${size} GB`}, more a browser may not know.`;
  },
  async power() {
    const battery = await navigator.getBattery?.();
    if (!battery || (battery.charging && battery.level === 1 && battery.chargingTime === 0 && battery.dischargingTime === Infinity)) return '';
    return `Yours: ${Math.round(battery.level * 100)}%, ${battery.charging ? 'charging' : 'on battery'}.`;
  },
  network() {
    const { rtt, downlink } = navigator.connection ?? {};
    return rtt || downlink ? `Yours: about ${downlink} Mbit/s, ${rtt} ms.` : '';
  },
};

export function describeMachine(lines) {
  lines.forEach(async (line) => {
    const answer = await Promise.resolve(ask[line.dataset.yours]?.()).catch(() => '');
    if (!answer) return;
    line.textContent = answer;
    line.hidden = false;
  });
}

/** Counts the frames of this page the way Pulse counts those of a game. */
export class FrameCounter {
  constructor(line) {
    this.line = line;
    this.times = [];
    this.before = 0;
    this.shown = 0;
  }

  tick(now) {
    if (this.before && now - this.before < 250) this.times.push(now - this.before);
    this.before = now;
    if (this.times.length > 240) this.times.shift();
    if (this.times.length < 40 || now - this.shown < 500) return;
    this.shown = now;
    const mean = this.times.reduce((sum, time) => sum + time, 0) / this.times.length;
    const worst = [...this.times].sort((a, b) => b - a).slice(0, Math.max(1, Math.round(this.times.length / 100)));
    const low = worst.reduce((sum, time) => sum + time, 0) / worst.length;
    this.line.textContent = `This page on yours: ${Math.round(1000 / mean)} FPS, 1% low ${Math.round(1000 / low)}.`;
    this.line.hidden = false;
  }

  rest() {
    this.before = 0;
  }
}
