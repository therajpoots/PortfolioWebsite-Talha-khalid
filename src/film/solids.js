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
  const position = [];
  const field = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const [x, y, z, value] = place(row, column);
      position.push(x, y, z);
      field.push(value);
    }
  }
  const at = (row, column) => {
    const i = (row * columns + ((column + columns) % columns)) * 3;
    return [position[i], position[i + 1], position[i + 2]];
  };
  const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const long = (v) => Math.hypot(...v);

  const normal = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const above = closed ? (row + rows - 1) % rows : Math.max(0, row - 1);
      const below = closed ? (row + 1) % rows : Math.min(rows - 1, row + 1);
      const down = minus(at(below, column), at(above, column));
      let around = minus(at(row, column + 1), at(row, column - 1));
      // Where a row has shrunk to a point or a line, its neighbour knows the direction.
      if (long(around) < 1e-6) around = minus(at(below, column + 1), at(below, column - 1));
      if (long(around) < 1e-6) around = minus(at(above, column + 1), at(above, column - 1));
      const cross = [
        around[1] * down[2] - around[2] * down[1],
        around[2] * down[0] - around[0] * down[2],
        around[0] * down[1] - around[1] * down[0],
      ];
      const length = long(cross) || 1;
      normal.push(-cross[0] / length, -cross[1] / length, -cross[2] / length);
    }
  }

  const index = [];
  const last = closed ? rows : rows - 1;
  for (let row = 0; row < last; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const next = (column + 1) % columns;
      const below = ((row + 1) % rows) * columns;
      const [a, b, c, d] = [row * columns + column, row * columns + next, below + column, below + next];
      index.push(a, c, b, b, c, d);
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
  const position = [];
  const normal = [];
  const field = [];
  const tone = [];
  const index = [];
  const matrix = new Matrix4();
  const quaternion = new Quaternion();
  const point = new Vector3();
  parts.forEach(({ solid, at = [0, 0, 0], turn = [0, 0, 0], scale = 1, tone: level = 0 }) => {
    quaternion.setFromEuler(new Euler(...turn));
    matrix.compose(new Vector3(...at), quaternion, new Vector3(scale, scale, scale));
    (Array.isArray(solid) ? solid : [solid]).forEach((piece) => {
      const first = position.length / 3;
      for (let i = 0; i < piece.position.length; i += 3) {
        point.set(piece.position[i], piece.position[i + 1], piece.position[i + 2]).applyMatrix4(matrix);
        position.push(point.x, point.y, point.z);
        point.set(piece.normal[i], piece.normal[i + 1], piece.normal[i + 2]).applyQuaternion(quaternion);
        normal.push(point.x, point.y, point.z);
        tone.push(level);
      }
      field.push(...piece.field);
      piece.index.forEach((i) => index.push(first + i));
    });
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  geometry.setAttribute('aField', new BufferAttribute(new Float32Array(field), 1));
  geometry.setAttribute('aTone', new BufferAttribute(new Float32Array(tone), 1));
  geometry.setIndex(index);
  return geometry;
}
