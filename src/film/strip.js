// The paper strip under the heart: time runs to the left, the newest moment is at the pen.
// One small square is 0.04 s and 0.1 mV, as on ECG paper at 25 mm/s and 10 mm/mV.

const PEN = 'rgba(255, 236, 226, 0.95)';
const GLOW = 'rgba(255, 74, 88, 0.34)';
const FINE = 'rgba(255, 120, 124, 0.075)';
const COARSE = 'rgba(255, 120, 124, 0.17)';

export class Strip {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.resize();
  }

  resize() {
    const { canvas } = this;
    this.ratio = Math.min(2, window.devicePixelRatio || 1);
    this.width = canvas.clientWidth;
    this.height = canvas.clientHeight;
    canvas.width = Math.round(this.width * this.ratio);
    canvas.height = Math.round(this.height * this.ratio);
    this.wide = this.width >= 900;
    // The pen stops just before the controls beside it.
    const controls = canvas.parentElement.querySelector('.strip__panel').getBoundingClientRect();
    const beside = controls.left - 22 > this.width * 0.4 ? controls.left - 22 : this.width * 0.62;
    this.pen = this.wide ? beside : this.width * 0.88;
    const scale = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
    this.square = (this.wide ? Math.min(6.4, this.height / 28) : 5) * scale;
  }

  draw(heartbeat, lead) {
    const { context, ratio, width, height, square, pen } = this;
    const { history, size, written, fs, fraction } = heartbeat;
    const perSecond = square * 25;
    const perMillivolt = square * 10;
    const baseline = height * (this.wide ? 0.56 : 0.62);

    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);

    const shift = ((written + fraction) / fs) * perSecond;
    this.grid(square, shift, FINE);
    this.grid(square * 5, shift, COARSE);

    context.beginPath();
    const count = Math.min(size - 2, Math.ceil((pen / perSecond) * fs) + 2);
    for (let back = 0; back < count; back += 1) {
      const slot = (written - 1 - back + size * 2) % size;
      const value = history[0][slot] * lead.x + history[1][slot] * lead.y + history[2][slot] * lead.z;
      const x = pen - ((back + fraction) / fs) * perSecond;
      const y = baseline - value * perMillivolt;
      if (back === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
      if (back === 0) this.tip = y;
    }
    context.lineJoin = 'round';
    context.strokeStyle = GLOW;
    context.lineWidth = square * 1.1;
    context.stroke();
    context.strokeStyle = PEN;
    context.lineWidth = Math.max(1.6, square * 0.27);
    context.stroke();

    context.beginPath();
    context.arc(pen, this.tip, square * 0.5, 0, Math.PI * 2);
    context.fillStyle = PEN;
    context.shadowColor = '#ff4a58';
    context.shadowBlur = 18;
    context.fill();
    context.shadowBlur = 0;

    // The paper fades out at both ends.
    context.globalCompositeOperation = 'destination-in';
    const fade = context.createLinearGradient(0, 0, width, 0);
    fade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    fade.addColorStop(0.1, 'rgba(0, 0, 0, 0.85)');
    fade.addColorStop(Math.min(0.96, pen / width), 'rgba(0, 0, 0, 1)');
    fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    context.fillStyle = fade;
    context.fillRect(0, 0, width, height);
    context.globalCompositeOperation = 'source-over';
  }

  grid(spacing, shift, color) {
    const { context, width, height } = this;
    context.beginPath();
    for (let x = width - (shift % spacing); x > 0; x -= spacing) {
      context.moveTo(x, 0);
      context.lineTo(x, height);
    }
    for (let y = height * (this.wide ? 0.56 : 0.62) % spacing; y < height; y += spacing) {
      context.moveTo(0, y);
      context.lineTo(width, y);
    }
    context.strokeStyle = color;
    context.lineWidth = 1;
    context.stroke();
  }
}
