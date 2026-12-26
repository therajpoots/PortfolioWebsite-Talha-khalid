// The screenshots are playing cards. They fly in spinning, land face up, go under the next card,
// and at the end the whole hand opens like a fan. Everything follows the playhead of the film, so
// scrolling back deals the cards back. Only `transform` and `opacity` change, which costs no layout.

const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const mix = (a, b, t) => a + (b - a) * t;
const ramp = (low, high, value) => {
  const t = clamp((value - low) / (high - low));
  return t * t * (3 - 2 * t);
};

// Every card lies a little differently on the pile.
const LEAN = [-7, 5, -3, 8, -5, 4];

const REST = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, size: 1, shade: 0 };
const blend = (a, b, t) => Object.fromEntries(Object.keys(REST).map((name) => [name, mix(a[name], b[name], t)]));

export class Deck {
  /** `last` is the place of the last card on the list. With `fan` all cards open like a fan after it. */
  constructor(element, { fan = false, from = 1 } = {}) {
    this.element = element;
    this.from = from;
    this.cards = [...element.querySelectorAll('.card')].map((card, i) => {
      // Cards on the pile lie below, the one in the air above.
      card.style.zIndex = String(i);
      return { card, cover: card.querySelector('.card__shade'), place: '', dark: '', seen: null };
    });
    this.fan = fan;
    this.measure();
  }

  measure() {
    this.width = this.element.clientWidth;
    this.height = this.element.clientHeight;
    this.top = this.element.getBoundingClientRect().top + window.scrollY;
  }

  /** Where card i is while the list stands at `place`, counted in cards. */
  pose(i, place) {
    const { width, height, from, cards } = this;
    const arrive = ramp(i - 0.52, i + 0.24, place);
    const leave = ramp(i + 0.72, i + 1.2, place);
    // From a corner of the room, one and a half turns around the long side.
    const away = 1 - arrive;
    const hand = {
      x: from * away * width * 0.95,
      y: away * height * 0.62 - Math.sin(Math.PI * arrive) * height * 0.2,
      z: Math.sin(Math.PI * arrive) * 240 - away * 420,
      rx: away * -38,
      ry: away * 540 * from,
      rz: away * 48 * from,
      size: 1,
      shade: 0,
    };
    const pile = {
      x: -from * width * 0.03 + LEAN[i % LEAN.length] * 1.6, y: height * 0.035 + (i % 3) * 5, z: -90 - (cards.length - i) * 6, rx: 0, ry: 0, rz: LEAN[i % LEAN.length], size: 0.92, shade: 0.62,
    };
    let pose = blend(hand, pile, this.fan || cards.length > 1 ? leave : 0);
    if (this.fan) {
      const open = ramp(cards.length - 0.42, cards.length + 0.12, place);
      if (open > 0) {
        const middle = (cards.length - 1) / 2;
        const angle = (i - middle) * 12.5;
        const radius = width * 0.74;
        const bend = (angle * Math.PI) / 180;
        pose = blend(pose, {
          x: Math.sin(bend) * radius + width * 0.03, y: (1 - Math.cos(bend)) * radius + height * 0.02, z: i * 4, rx: 0, ry: 0, rz: angle, size: 0.47, shade: 0,
        }, open);
      }
    } else if (cards.length === 1) {
      // A single card flies on once its part of the film is over.
      const over = ramp(0.86, 1.5, place);
      pose = blend(pose, { x: from * width * 0.9, y: -height * 0.9, z: 260, rx: 30, ry: -400 * from, rz: -40 * from, size: 0.9, shade: 0 }, over);
    }
    return { pose, seen: arrive > 0.002 && (cards.length > 1 || place < 1.5) };
  }

  update(place) {
    this.cards.forEach((entry, i) => {
      const { pose, seen } = this.pose(i, place);
      this.put(entry, seen, pose.shade, () => {
        const { x, y, z, rx, ry, rz, size } = pose;
        return `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateZ(${rz.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${size.toFixed(4)})`;
      });
    });
  }

  /** Without motion the cards lie on the table, one at a time. */
  lay(index) {
    this.cards.forEach((entry, i) => this.put(entry, i === index, 0, () => 'none'));
  }

  /** Touches only what has changed. This runs with every frame. */
  put(entry, seen, shade, transform) {
    if (seen !== entry.seen) {
      entry.seen = seen;
      entry.card.style.visibility = seen ? 'visible' : 'hidden';
    }
    if (!seen) return;
    const place = transform();
    if (place !== entry.place) {
      entry.place = place;
      entry.card.style.transform = place;
    }
    const dark = shade.toFixed(2);
    if (dark !== entry.dark) {
      entry.dark = dark;
      entry.cover.style.opacity = dark;
    }
  }
}
