// Camera moves. Keys are placed at scroll positions; between them runs a smooth curve, so the
// camera never changes speed abruptly. The curve never swings beyond its keys either, or the
// camera would dip into the ground on its way (monotone cubic, after Fritsch and Carlson).

export const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (low, high, value) => {
  const t = clamp((value - low) / (high - low));
  return t * t * (3 - 2 * t);
};

export class Track {
  /**
   * keys: [{ at, hold?, ...numbers }]. A number that a key leaves out keeps the value of the key
   * before. A key with hold: true is a point where the camera rests.
   */
  constructor(keys) {
    const names = new Set(keys.flatMap((key) => Object.keys(key)));
    names.delete('at');
    names.delete('hold');
    this.names = [...names];
    let previous = Object.fromEntries(this.names.map((name) => [name, 0]));
    this.keys = keys
      .map((key) => {
        previous = { ...previous, ...key, hold: key.hold ?? false };
        return previous;
      })
      .sort((a, b) => a.at - b.at);
    this.slopes = this.keys.map((key, i) => {
      const before = this.keys[i - 1];
      const after = this.keys[i + 1];
      const slope = {};
      this.names.forEach((name) => {
        slope[name] = 0;
        if (!before || !after || key.hold) return;
        const [left, right] = [key.at - before.at, after.at - key.at];
        const [in_, out] = [(key[name] - before[name]) / left, (after[name] - key[name]) / right];
        if (!(in_ * out > 0)) return;
        const [a, b] = [2 * right + left, right + 2 * left];
        slope[name] = (a + b) / (a / in_ + b / out);
      });
      return slope;
    });
    this.value = { ...this.keys[0] };
  }

  sample(at) {
    const { keys, slopes, names, value } = this;
    let i = 0;
    while (i < keys.length - 1 && keys[i + 1].at <= at) i += 1;
    const a = keys[i];
    const b = keys[i + 1];
    if (!b || at <= a.at) {
      names.forEach((name) => {
        value[name] = a[name];
      });
      return value;
    }
    const span = b.at - a.at;
    const t = (at - a.at) / span;
    const t2 = t * t;
    const t3 = t2 * t;
    names.forEach((name) => {
      value[name] = (2 * t3 - 3 * t2 + 1) * a[name]
        + (t3 - 2 * t2 + t) * span * slopes[i][name]
        + (3 * t2 - 2 * t3) * b[name]
        + (t3 - t2) * span * slopes[i + 1][name];
    });
    return value;
  }
}

export const DEGREES = Math.PI / 180;

/**
 * Puts a camera on an orbit around a target and shifts the picture so the text has room.
 * `fit` steps further back on a phone. `room` is the proportion, width to height, that the scene
 * needs on a large screen: in a window less wide than that the camera steps back as well.
 */
export function applyOrbit(camera, pose, view) {
  const fit = view.narrow ? view.reach * (pose.fit || 1) : Math.max(1, ((pose.room || 0) * view.height) / view.width);
  const azimuth = pose.azimuth * DEGREES;
  const elevation = pose.elevation * DEGREES;
  const distance = pose.distance * fit;
  camera.position.set(
    pose.x + distance * Math.sin(azimuth) * Math.cos(elevation),
    pose.y + distance * Math.sin(elevation),
    pose.z + distance * Math.cos(azimuth) * Math.cos(elevation),
  );
  aim(camera, pose, view);
}

/** Points the camera at the target of a pose, with its roll, its angle of view and its shift. */
export function aim(camera, pose, view) {
  camera.up.set(0, 1, 0);
  camera.lookAt(pose.x, pose.y, pose.z);
  if (pose.roll) camera.rotateZ(pose.roll * DEGREES);
  project(camera, pose.fov, view, view.narrow ? pose.narrowX ?? 0 : pose.shiftX, view.narrow ? pose.narrowY ?? 0.3 : pose.shiftY);
}

export function project(camera, fov, view, shiftX = 0, shiftY = 0) {
  camera.fov = fov;
  camera.aspect = view.width / view.height;
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[8] = -shiftX;
  camera.projectionMatrix.elements[9] = -shiftY;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld(true);
}
