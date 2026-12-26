import { readMesh } from './mesh.js';

self.addEventListener('message', async ({ data: { id, url, detail } }) => {
  try {
    const mesh = await readMesh(url, detail);
    const buffers = [mesh.index, mesh.position, mesh.normal, ...mesh.extras].map((array) => array.buffer);
    self.postMessage({ id, mesh }, buffers);
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
});
