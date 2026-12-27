// The construction kit for every machine in the film. Its corners and edges are superellipses, the
// curve of every corner on the page. Each solid brings its own contour lines: `aField` counts them
// along the surface, so they run as offset contours over a face and as slices around an edge.

import { BufferAttribute, BufferGeometry, Euler, Matrix4, Quaternion, Vector3 } from 'three';

const POWER = 4;

/** Radius of a superellipse in a direction, for |x|^n + |y|^n = 1. */
export function reach(angle, power = POWER) {
  return 1 / (Math.abs(Math.cos(angle)) ** power + Math.abs(Math.sin(angle)) ** power) ** (1 / power);
}

/** A closed skin over rows and columns of points. `place` returns [x, y, z, field]. */
function skin(rows, columns, place, { closed = false } = {}) {
  const position = new Float64Array(rows * columns * 3);
  const field = new Float32Array(rows * columns);
  for (let row = 0, k = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1, k += 1) {
      const [x, y, z, value] = place(row, column);
      position[k * 3] = x;
      position[k * 3 + 1] = y;
      position[k * 3 + 2] = z;
      field[k] = value;
    }
  }

  /** Writes the step from one place to another, and says whether there is one at all. */
  const step = (from, to, out) => {
    out[0] = position[to * 3] - position[from * 3];
    out[1] = position[to * 3 + 1] - position[from * 3 + 1];
    out[2] = position[to * 3 + 2] - position[from * 3 + 2];
    return out[0] * out[0] + out[1] * out[1] + out[2] * out[2] > 1e-12;
  };
  const down = [0, 0, 0];
  const around = [0, 0, 0];
  const normal = new Float32Array(position.length);
  for (let row = 0, k = 0; row < rows; row += 1) {
    const here = row * columns;
    const above = (closed ? (row + rows - 1) % rows : Math.max(0, row - 1)) * columns;
    const below = (closed ? (row + 1) % rows : Math.min(rows - 1, row + 1)) * columns;
    for (let column = 0; column < columns; column += 1, k += 3) {
      const [before, after] = [(column + columns - 1) % columns, (column + 1) % columns];
      step(above + column, below + column, down);
      // Where a row has shrunk to a point or a line, its neighbour knows the direction.
      if (!step(here + before, here + after, around) && !step(below + before, below + after, around)) step(above + before, above + after, around);
      const x = around[1] * down[2] - around[2] * down[1];
      const y = around[2] * down[0] - around[0] * down[2];
      const z = around[0] * down[1] - around[1] * down[0];
      const length = Math.sqrt(x * x + y * y + z * z) || 1;
      normal[k] = -x / length;
      normal[k + 1] = -y / length;
      normal[k + 2] = -z / length;
    }
  }

  const last = closed ? rows : rows - 1;
  const index = new Uint32Array(last * columns * 6);
  for (let row = 0, k = 0; row < last; row += 1) {
    const here = row * columns;
    const below = ((row + 1) % rows) * columns;
    for (let column = 0; column < columns; column += 1, k += 6) {
      const next = (column + 1) % columns;
      index[k] = here + column;
      index[k + 1] = below + column;
      index[k + 2] = here + next;
      index[k + 3] = here + next;
      index[k + 4] = below + column;
      index[k + 5] = below + next;
    }
  }
  return { position, normal, field, index };
}

/**
 * A plate in the plane z = 0 with rounded corners and edges. Its rows are offset contours of the
 * outline: inner radius = outer radius - distance, like every box inside a box on the page.
 */
export function plate({ width, height, depth, corner = Math.min(width, height) * 0.3, edge = depth * 0.3, spacing = 0.2, detail = 7, back = true }) {
  const [a, b] = [width / 2, height / 2];
  const inmost = Math.min(a, b);
  const rows = [];
  const face = [inmost, (inmost + corner) / 2, corner, (corner + edge) / 2, edge]
    .filter((inset, i, all) => inset <= inmost && inset >= edge && (i === 0 || inset < all[i - 1] - 1e-6));
  face.forEach((inset) => rows.push([inset, depth / 2]));
  const steps = 5;
  for (let i = 1; i <= steps; i += 1) {
    const angle = (i / steps) * (Math.PI / 2);
    const r = reach(angle, 2.6);
    rows.push([edge * (1 - Math.sin(angle) * r), depth / 2 - edge * (1 - Math.cos(angle) * r)]);
  }
  const half = rows.length;
  if (back) for (let i = half - 1; i >= 0; i -= 1) rows.push([rows[i][0], -rows[i][1]]);
  else rows.push([0, -depth / 2]);

  let length = 0;
  const along = rows.map((row, i) => {
    if (i) length += Math.hypot(row[0] - rows[i - 1][0], row[1] - rows[i - 1][1]);
    return length;
  });
  const start = along[half - 1];
  const columns = detail * 4;
  return skin(rows.length, columns, (row, column) => {
    const [inset, z] = rows[row];
    const quarter = Math.floor(column / detail);
    const angle = ((column % detail) / (detail - 1)) * (Math.PI / 2) + quarter * (Math.PI / 2);
    const radius = Math.max(corner - inset, 0);
    const r = reach(angle) * radius;
    const [sx, sy] = [quarter === 0 || quarter === 3 ? 1 : -1, quarter < 2 ? 1 : -1];
    return [
      sx * Math.max(0, a - inset - radius) + Math.cos(angle) * r,
      sy * Math.max(0, b - inset - radius) + Math.sin(angle) * r,
      z,
      (along[row] - start) / spacing,
    ];
  });
}

/** Turns a profile of [radius, height] points around the y axis. */
export function turned(profile, { segments = 48, spacing = 0.2, closed = false } = {}) {
  let length = 0;
  const along = profile.map((point, i) => {
    if (i) length += Math.hypot(point[0] - profile[i - 1][0], point[1] - profile[i - 1][1]);
    return length;
  });
  // On a closed profile the number of lines has to come out even, or there would be a seam.
  const scale = closed
    ? Math.max(1, Math.round((length + Math.hypot(profile[0][0] - profile.at(-1)[0], profile[0][1] - profile.at(-1)[1])) / spacing)) / (length || 1)
    : 1 / spacing;
  return skin(profile.length, segments, (row, column) => {
    const angle = (column / segments) * Math.PI * 2;
    const [r, y] = profile[row];
    return [r * Math.sin(angle), y, r * Math.cos(angle), along[row] * scale];
  }, { closed });
}

/** A round disc or drum with a rounded edge, standing on the y axis. */
export function drum({ radius, height, edge = Math.min(radius, height) * 0.25, hole = 0, spacing = 0.2, segments = 40 }) {
  const profile = [[hole, height / 2]];
  if (hole) profile.unshift([hole, -height / 2]);
  if (radius - edge > hole + 1e-3) profile.push([(hole + radius - edge) / 2, height / 2], [radius - edge, height / 2]);
  for (let i = 1; i <= 4; i += 1) {
    const angle = (i / 4) * (Math.PI / 2);
    const r = reach(angle, 2.6);
    profile.push([radius - edge + Math.sin(angle) * r * edge, height / 2 - edge + Math.cos(angle) * r * edge]);
  }
  const top = profile.slice(hole ? 1 : 0);
  for (let i = top.length - 1; i >= 0; i -= 1) profile.push([top[i][0], -top[i][1]]);
  return turned(profile, { segments, spacing });
}

/** More points on a smooth curve through the given ones, for pipes without corners. */
export function curve(points, fine = 6) {
  const out = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    for (let k = 0; k < fine; k += 1) {
      const f = k / fine;
      out.push(b.map((value, n) => (
        value + 0.5 * f * (c[n] - a[n] + f * (2 * a[n] - 5 * value + 4 * c[n] - d[n] + f * (3 * (value - c[n]) + d[n] - a[n])))
      )));
    }
  }
  out.push(points.at(-1));
  return out;
}

/**
 * A pipe along points. The lines run around it like rings. `radius` is a number or a function of the
 * place on the pipe, 0 to 1; a pair of numbers makes it flat, and `power` 4 gives it square shoulders.
 */
export function pipe(points, radius, { sides = 10, spacing = 0.2, power = 2 } = {}) {
  const path = points.map((point) => new Vector3(...point));
  const across = new Vector3();
  const over = new Vector3();
  const forward = new Vector3();
  let side = null;
  let length = 0;
  const frames = path.map((point, i) => {
    forward.subVectors(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)]).normalize();
    if (!side) side = new Vector3(Math.abs(forward.y) > 0.9 ? 1 : 0, Math.abs(forward.y) > 0.9 ? 0 : 1, 0);
    across.crossVectors(forward, side).normalize();
    over.crossVectors(across, forward).normalize();
    side.copy(over);
    if (i) length += point.distanceTo(path[i - 1]);
    return { point, across: across.clone(), over: over.clone(), length };
  });
  return skin(frames.length, sides, (row, column) => {
    const angle = (column / sides) * Math.PI * 2;
    const { point, across: u, over: v, length: along } = frames[row];
    const r = typeof radius === 'function' ? radius(row / (frames.length - 1)) : radius;
    const [wide, high] = Array.isArray(r) ? r : [r, r];
    const round = reach(angle, power);
    const [c, s] = [Math.cos(angle) * round * wide, Math.sin(angle) * round * high];
    return [point.x + u.x * c + v.x * s, point.y + u.y * c + v.y * s, point.z + u.z * c + v.z * s, along / spacing];
  });
}

/**
 * A frame: a plate with a hole that leaves `wall` standing all around. With `round` the hole is a
 * circle, as in the housing of a fan. It lies in the plane z = 0.
 */
export function frame({ width, height, depth, wall, corner = Math.min(width, height) * 0.2, round = false, spacing = 0.2, detail = 12 }) {
  const [a, b] = [width / 2, height / 2];
  const edge = Math.min(depth, wall) * 0.22;
  const outer = (inset, quarter, angle) => {
    const radius = Math.max(corner - inset, 0.001);
    const r = reach(angle) * radius;
    const [sx, sy] = [quarter === 0 || quarter === 3 ? 1 : -1, quarter < 2 ? 1 : -1];
    return [sx * (a - inset - radius) + Math.cos(angle) * r, sy * (b - inset - radius) + Math.sin(angle) * r];
  };
  const inner = (inset, quarter, angle) => {
    if (!round) return outer(wall - inset, quarter, angle);
    const r = Math.min(a, b) - wall + inset;
    return [Math.cos(angle) * r, Math.sin(angle) * r];
  };
  const z = depth / 2;
  // Once around the section: over the front, down the hole, back along the rear and up the outside.
  const rows = [
    [outer, 0, z - edge], [outer, edge * 0.3, z - edge * 0.3], [outer, edge, z],
    [inner, edge, z], [inner, edge * 0.3, z - edge * 0.3], [inner, 0, z - edge],
    [inner, 0, 0], [inner, 0, edge - z], [inner, edge * 0.3, edge * 0.3 - z], [inner, edge, -z],
    [outer, edge, -z], [outer, edge * 0.3, edge * 0.3 - z], [outer, 0, edge - z], [outer, 0, 0],
  ].reverse();
  const place = ([shape, inset, height_], column) => {
    const quarter = Math.floor(column / detail);
    const angle = ((column % detail) / (detail - 1)) * (Math.PI / 2) + quarter * (Math.PI / 2);
    const [x, y] = shape(inset, quarter, angle);
    return [x, y, height_];
  };
  // The lines are counted along the section in the middle of one side.
  let length = 0;
  const along = rows.map((row, i) => {
    const here = place(row, 0);
    if (i) length += Math.hypot(...here.map((value, k) => value - place(rows[i - 1], 0)[k]));
    return length;
  });
  const scale = Math.max(1, Math.round(length / spacing)) / length;
  return skin(rows.length, detail * 4, (row, column) => [...place(rows[row], column), along[row] * scale], { closed: true });
}

/** Twisted blades around the z axis, as in every fan of a computer. */
export function blades({ count = 9, inner, outer, chord = 1, lean = 0.6, sweep = 0.5, spacing = 0.2 }) {
  const parts = [];
  for (let k = 0; k < count; k += 1) {
    const start = (k / count) * Math.PI * 2;
    const rows = 7;
    const columns = 12;
    parts.push(skin(rows, columns, (row, column) => {
      const t = row / (rows - 1);
      const radius = inner + (outer - inner) * t;
      const around = (column / columns) * Math.PI * 2;
      const wide = chord * (0.72 + 0.5 * t) * 0.5;
      const u = Math.cos(around) * wide;
      const thick = -Math.sin(around) * 0.045 * chord;
      const twist = lean * (1.15 - 0.45 * t);
      const angle = start + sweep * t * t + (u * Math.cos(twist)) / radius;
      return [radius * Math.cos(angle), radius * Math.sin(angle), u * Math.sin(twist) + thick, (radius - inner) / spacing];
    }));
  }
  return parts;
}

/**
 * Puts solids together into one geometry, one draw call.
 * parts: [{ solid, at?, turn?, scale?, tone? }]. A tone of 1 is a part that can light up.
 */
export function assemble(parts) {
  const pieces = parts.flatMap(({ solid, at = [0, 0, 0], turn = [0, 0, 0], scale = 1, tone = 0 }) => {
    const matrix = new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(scale, scale, scale));
    return (Array.isArray(solid) ? solid : [solid]).map((piece) => ({ piece, m: matrix.elements, scale, tone }));
  });
  const count = pieces.reduce((sum, { piece }) => sum + piece.field.length, 0);
  const corners = pieces.reduce((sum, { piece }) => sum + piece.index.length, 0);
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const field = new Float32Array(count);
  const tones = new Float32Array(count);
  const index = new (count > 65535 ? Uint32Array : Uint16Array)(corners);
  let first = 0;
  let corner = 0;
  pieces.forEach(({ piece, m, scale, tone }) => {
    const { position: from, normal: facing } = piece;
    for (let i = 0; i < from.length; i += 3) {
      const k = first * 3 + i;
      for (let axis = 0; axis < 3; axis += 1) {
        const [a, b, c] = [m[axis], m[axis + 4], m[axis + 8]];
        position[k + axis] = a * from[i] + b * from[i + 1] + c * from[i + 2] + m[axis + 12];
        normal[k + axis] = (a * facing[i] + b * facing[i + 1] + c * facing[i + 2]) / scale;
      }
    }
    field.set(piece.field, first);
    tones.fill(tone, first, first + piece.field.length);
    for (let i = 0; i < piece.index.length; i += 1) index[corner + i] = first + piece.index[i];
    first += piece.field.length;
    corner += piece.index.length;
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(normal, 3));
  geometry.setAttribute('aField', new BufferAttribute(field, 1));
  geometry.setAttribute('aTone', new BufferAttribute(tones, 1));
  geometry.setIndex(new BufferAttribute(index, 1));
  return geometry;
}

/** Waits until the next picture has been shown, so that a scene can be built between two of them. */
export const nextPicture = () => new Promise((resolve) => {
  if (document.hidden) setTimeout(resolve);
  else requestAnimationFrame(() => setTimeout(resolve));
});
