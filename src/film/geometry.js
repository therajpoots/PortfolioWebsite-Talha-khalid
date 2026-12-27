// Turns the numbers of a mesh file into a three.js geometry. The reading happens in a worker.

import { BufferAttribute, BufferGeometry, TextureLoader } from 'three';
import { load } from '../surely.js';
import { readMesh } from './mesh.js';

let worker = null;
let count = 0;
const waiting = new Map();

function startWorker() {
  const fresh = new Worker(new URL('./mesh.worker.js', import.meta.url), { type: 'module' });
  fresh.addEventListener('message', ({ data: { id, mesh, error } }) => {
    const { resolve, reject } = waiting.get(id);
    waiting.delete(id);
    if (error) reject(new Error(error));
    else resolve(mesh);
  });
  fresh.addEventListener('error', () => {
    // It has never started, its file got lost. The next mesh tries a new one.
    worker = null;
    waiting.forEach(({ reject }) => reject(new Error('The mesh worker failed')));
    waiting.clear();
  });
  return fresh;
}

function readInWorker(url, detail) {
  worker ??= startWorker();
  count += 1;
  const id = count;
  return new Promise((resolve, reject) => {
    waiting.set(id, { resolve, reject });
    worker.postMessage({ id, url: new URL(url, window.location.href).href, detail });
  });
}

/** `names` are the attribute names of the extra values stored per point, `detail` is explained in mesh.js. */
export async function loadMesh(url, names, detail) {
  let mesh;
  try {
    mesh = await readInWorker(url, detail);
  } catch {
    // Without the worker it costs a moment of standstill, but it is there.
    mesh = await readMesh(url, detail);
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(new BufferAttribute(mesh.index, 1));
  geometry.setAttribute('position', new BufferAttribute(mesh.position, 3));
  geometry.setAttribute('normal', new BufferAttribute(mesh.normal, 3));
  names.forEach((name, k) => geometry.setAttribute(name, new BufferAttribute(mesh.extras[k], 1, true)));
  return geometry;
}

/** A picture as a texture. */
export async function loadTexture(url) {
  const address = URL.createObjectURL(await load(url, 'blob'));
  try {
    return await new TextureLoader().loadAsync(address);
  } finally {
    URL.revokeObjectURL(address);
  }
}
