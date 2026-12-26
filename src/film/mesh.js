// Reads the meshes written by tools/build_geometry.py and refines them. No three.js in here,
// so that it can run in a worker (mesh.worker.js) without loading the whole library twice.

const MILLIMETRES = 0.1; // the film works in centimetres

/**
 * `finer` refines the whole mesh once. `focus`, in centimetres, is for the parts the camera comes
 * close to: everything higher than `above` gets a second round, everything within `reach` of `point`
 * a third, and both are relaxed into smooth curves.
 */
export async function readMesh(url, { finer = true, focus = null } = {}) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const plain = response.body.pipeThrough(new DecompressionStream('gzip'));
  let mesh = decode(await new Response(plain).arrayBuffer());
  if (finer) mesh = refine(mesh);
  if (focus) mesh = polish(mesh, focus);
  const short = mesh.position.length / 3 <= 65536;
  return short ? { ...mesh, index: new Uint16Array(mesh.index) } : mesh;
}

function decode(buffer) {
  const head = new DataView(buffer);
  const vertices = head.getUint32(4, true);
  const corners = head.getUint32(8, true);
  const extraCount = head.getUint32(12, true);
  const low = [16, 20, 24].map((offset) => head.getFloat32(offset, true));
  const scale = head.getFloat32(28, true);
  let cursor = 32;
  const stream = (length) => {
    const bytes = new Uint8Array(buffer, cursor, length);
    cursor += length;
    return bytes;
  };

  const index = new Uint32Array(corners);
  const indexLow = stream(corners);
  const indexHigh = stream(corners);
  let highest = 0;
  for (let i = 0; i < corners; i += 1) {
    const code = indexLow[i] | (indexHigh[i] << 8);
    index[i] = highest - code;
    if (code === 0) highest += 1;
  }

  const position = new Float32Array(vertices * 3);
  for (let axis = 0; axis < 3; axis += 1) {
    const small = stream(vertices);
    const large = stream(vertices);
    let value = 0;
    for (let i = 0; i < vertices; i += 1) {
      const code = small[i] | (large[i] << 8);
      value += (code >> 1) ^ -(code & 1);
      position[i * 3 + axis] = (low[axis] + value * scale) * MILLIMETRES;
    }
  }

  const across = stream(vertices);
  const upwards = stream(vertices);
  const normal = new Float32Array(vertices * 3);
  let u = 0;
  let v = 0;
  for (let i = 0; i < vertices; i += 1) {
    u = (u + across[i]) & 255;
    v = (v + upwards[i]) & 255;
    let x = ((u << 24) >> 24) / 127;
    let y = ((v << 24) >> 24) / 127;
    const z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) {
      const folded = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1);
      y = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1);
      x = folded;
    }
    const length = Math.hypot(x, y, z) || 1;
    normal[i * 3] = x / length;
    normal[i * 3 + 1] = y / length;
    normal[i * 3 + 2] = z / length;
  }

  const extras = [];
  for (let k = 0; k < extraCount; k += 1) {
    const bytes = stream(vertices);
    const values = new Uint8Array(vertices);
    let value = 0;
    for (let i = 0; i < vertices; i += 1) {
      value = (value + bytes[i]) & 255;
      values[i] = value;
    }
    extras.push(values);
  }
  return { index, position, normal, extras };
}

// One round of subdivision. New points do not sit on the straight edge but on the curve that
// both end normals imply (Phong tessellation), so a small download still gives smooth contours.
// `wanted` decides edge by edge, so both triangles at an edge agree and no gaps open.
function refine({ index, position, normal, extras }, wanted = () => true) {
  const old = position.length / 3;
  const middles = new Map();
  const pairs = [];
  const middle = (a, b) => {
    const key = a < b ? a * old + b : b * old + a;
    let id = middles.get(key);
    if (id === undefined) {
      id = wanted(a, b) ? old + pairs.length / 2 : -1;
      middles.set(key, id);
      if (id >= 0) pairs.push(a, b);
    }
    return id;
  };

  const corners = [];
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]];
    const [ab, bc, ca] = [middle(a, b), middle(b, c), middle(c, a)];
    if (ab >= 0 && bc >= 0 && ca >= 0) {
      corners.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    } else if (ab < 0 && bc < 0 && ca < 0) {
      corners.push(a, b, c);
    } else {
      // On the border of a refined region: a fan from the first new point.
      const ring = [a, ab, b, bc, c, ca].filter((id) => id >= 0);
      const start = ring.findIndex((id) => id >= old);
      const [hub, ...rest] = [...ring.slice(start), ...ring.slice(0, start)];
      for (let k = 1; k < rest.length; k += 1) corners.push(hub, rest[k - 1], rest[k]);
    }
  }
  const fine = new Uint32Array(corners);

  const total = old + pairs.length / 2;
  const points = new Float32Array(total * 3);
  const normals = new Float32Array(total * 3);
  points.set(position);
  normals.set(normal);
  const levels = extras.map((values) => {
    const wide = new Uint8Array(total);
    wide.set(values);
    return wide;
  });

  for (let i = 0, id = old; i < pairs.length; i += 2, id += 1) {
    const a = pairs[i] * 3;
    const b = pairs[i + 1] * 3;
    let offA = 0;
    let offB = 0;
    for (let k = 0; k < 3; k += 1) {
      const half = (position[b + k] - position[a + k]) / 2;
      offA += half * normal[a + k];
      offB -= half * normal[b + k];
    }
    const sum = [0, 1, 2].map((k) => normal[a + k] + normal[b + k]);
    const length = Math.hypot(...sum) || 1;
    for (let k = 0; k < 3; k += 1) {
      const straight = (position[a + k] + position[b + k]) / 2;
      points[id * 3 + k] = straight - 0.375 * (offA * normal[a + k] + offB * normal[b + k]);
      normals[id * 3 + k] = sum[k] / length;
    }
    levels.forEach((values) => {
      values[id] = (values[pairs[i]] + values[pairs[i + 1]] + 1) >> 1;
    });
  }
  return { index: fine, position: points, normal: normals, extras: levels };
}

// From coarse to fine: refine, then iron out what is left of the larger triangles.
function polish(coarse, { above, point, reach }) {
  const high = ({ position }) => (i) => position[i * 3 + 1] > above;
  const near = ({ position }) => (i) => Math.hypot(
    position[i * 3] - point[0], position[i * 3 + 1] - point[1], position[i * 3 + 2] - point[2],
  ) < reach;
  return [high, near].reduce((mesh, choose) => {
    const chosen = choose(mesh);
    return iron(refine(mesh, (a, b) => chosen(a) && chosen(b)), above);
  }, iron(coarse, above));
}

function iron({ index, position, normal, extras }, above) {
  // How far a point may move: not at all at the border, freely 1.5 cm above it.
  const total = position.length / 3;
  const weight = new Float32Array(total);
  for (let i = 0; i < total; i += 1) {
    const t = Math.min(1, Math.max(0, (position[i * 3 + 1] - above) / 1.5));
    weight[i] = t * t * (3 - 2 * t);
  }
  const movable = Uint32Array.from(weight.keys()).filter((i) => weight[i] > 0);
  const corners = [];
  for (let i = 0; i < index.length; i += 3) {
    if (weight[index[i]] + weight[index[i + 1]] + weight[index[i + 2]] > 0) {
      corners.push(index[i], index[i + 1], index[i + 2]);
    }
  }

  // Who is next to whom: the neighbours of i stand at first[i] to first[i + 1] - 1. Going around
  // every triangle once meets each of them once. The closer they are, the more they count, or
  // long thin triangles would leave a zigzag.
  const first = new Uint32Array(total + 1);
  corners.forEach((corner) => {
    first[corner + 1] += 1;
  });
  for (let i = 0; i < total; i += 1) first[i + 1] += first[i];
  const beside = new Uint32Array(corners.length);
  const share = new Float32Array(corners.length);
  const filled = first.slice();
  for (let i = 0; i < corners.length; i += 1) {
    const here = corners[i];
    const other = corners[i % 3 === 2 ? i - 2 : i + 1];
    const [a, b] = [here * 3, other * 3];
    const apart = Math.hypot(position[b] - position[a], position[b + 1] - position[a + 1], position[b + 2] - position[a + 2]);
    beside[filled[here]] = b;
    share[filled[here]] = 1 / Math.max(1e-3, apart);
    filled[here] += 1;
  }
  movable.forEach((i) => {
    let sum = 0;
    for (let k = first[i]; k < first[i + 1]; k += 1) sum += share[k];
    for (let k = first[i]; k < first[i + 1]; k += 1) share[k] /= sum;
  });

  const before = new Float32Array(total * 3);
  const relax = (values, strength) => {
    before.set(values);
    for (let m = 0; m < movable.length; m += 1) {
      const i = movable[m];
      const here = i * 3;
      let [x, y, z] = [0, 0, 0];
      for (let k = first[i]; k < first[i + 1]; k += 1) {
        const other = beside[k];
        x += share[k] * before[other];
        y += share[k] * before[other + 1];
        z += share[k] * before[other + 2];
      }
      const pull = strength * weight[i];
      values[here] += pull * (x - before[here]);
      values[here + 1] += pull * (y - before[here + 1]);
      values[here + 2] += pull * (z - before[here + 2]);
    }
  };

  // Taubin's filter: a step inwards, then a slightly longer one outwards. Bumps go, volume stays.
  for (let round = 0; round < 10; round += 1) {
    relax(position, 0.6);
    relax(position, -0.63);
  }

  // The new shape needs new normals. They fade into the stored ones towards the border.
  const fresh = new Float32Array(total * 3);
  for (let i = 0; i < corners.length; i += 3) {
    const [a, b, c] = [corners[i] * 3, corners[i + 1] * 3, corners[i + 2] * 3];
    const [ux, uy, uz] = [position[b] - position[a], position[b + 1] - position[a + 1], position[b + 2] - position[a + 2]];
    const [vx, vy, vz] = [position[c] - position[a], position[c + 1] - position[a + 1], position[c + 2] - position[a + 2]];
    const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (let k = i; k < i + 3; k += 1) {
      const here = corners[k] * 3;
      fresh[here] += x;
      fresh[here + 1] += y;
      fresh[here + 2] += z;
    }
  }
  const settle = (values) => movable.forEach((i) => {
    const length = Math.hypot(values[i * 3], values[i * 3 + 1], values[i * 3 + 2]) || 1;
    for (let axis = i * 3; axis < i * 3 + 3; axis += 1) values[axis] /= length;
  });
  settle(fresh);
  movable.forEach((i) => {
    for (let axis = i * 3; axis < i * 3 + 3; axis += 1) normal[axis] += weight[i] * (fresh[axis] - normal[axis]);
  });
  for (let round = 0; round < 6; round += 1) relax(normal, 0.6);
  settle(normal);
  return { index, position, normal, extras };
}
