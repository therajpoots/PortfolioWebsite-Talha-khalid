// Lines that keep their width in pixels. WebGL draws lines only one pixel wide, so every line here
// is a thin band that turns towards the camera. Its course is worked out in the vertex shader,
// which leaves nothing to compute or upload while a signal runs along it.

import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial } from 'three';
import { shared } from './materials.js';

/**
 * course: GLSL for  vec3 course(float along)  with along from 0 to 1; vLine is the line's place from 0 to 1.
 * shade:  GLSL for  vec3 shade(float along)   the colour, linear light, may be brighter than 1.
 * perLine: { aName: (line) => [numbers] } values that stay the same along a line.
 */
export function ribbons({ lines, steps, width = 1.6, perLine = {}, uniforms = {}, course, shade, common = '' }) {
  const count = lines * (steps + 1) * 2;
  const spot = new Float32Array(count * 3);
  const own = Object.entries(perLine).map(([name, value]) => {
    const size = value(0).length;
    return { name, size, value, data: new Float32Array(count * size) };
  });
  const index = [];
  let i = 0;
  for (let line = 0; line < lines; line += 1) {
    const values = own.map(({ value }) => value(line));
    for (let step = 0; step <= steps; step += 1) {
      for (let side = -1; side <= 1; side += 2) {
        spot.set([step / steps, lines > 1 ? line / (lines - 1) : 0, side], i * 3);
        own.forEach(({ size, data }, k) => data.set(values[k], i * size));
        if (step < steps) {
          if (side < 0) index.push(i, i + 1, i + 2);
          else index.push(i, i + 2, i + 1);
        }
        i += 1;
      }
    }
  }
  const geometry = new BufferGeometry();
  // three.js wants a position; the real one comes from the shader.
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('aSpot', new BufferAttribute(spot, 3));
  own.forEach(({ name, size, data }) => geometry.setAttribute(name, new BufferAttribute(data, size)));
  geometry.setIndex(index);

  const live = {
    uTime: shared.uTime,
    uPixel: shared.uPixel,
    uScreen: shared.uScreen,
    uFade: { value: 1 },
    uWidth: { value: width },
    ...uniforms,
  };
  const material = new ShaderMaterial({
    uniforms: live,
    vertexShader: /* glsl */`
      attribute vec3 aSpot;   // place on the line, which line, which side
      ${own.map(({ name, size }) => `attribute ${size === 1 ? 'float' : `vec${size}`} ${name};`).join('\n')}
      uniform float uTime;
      uniform float uPixel;
      uniform float uWidth;
      uniform vec2 uScreen;
      varying float vAlong;
      varying float vLine;
      varying float vSide;
      varying float vHeat;
      ${common}
      ${course}
      void main() {
        vHeat = 0.0;
        vLine = aSpot.y;
        vAlong = aSpot.x;
        const float step_ = ${(1 / steps).toFixed(6)};
        vec4 before = projectionMatrix * modelViewMatrix * vec4(course(max(0.0, aSpot.x - step_)), 1.0);
        vec4 after = projectionMatrix * modelViewMatrix * vec4(course(min(1.0, aSpot.x + step_)), 1.0);
        vec4 here = projectionMatrix * modelViewMatrix * vec4(course(aSpot.x), 1.0);
        vec2 way = (after.xy / max(after.w, 0.01) - before.xy / max(before.w, 0.01)) * uScreen;
        way = way / max(length(way), 1e-4);
        // One more pixel on both sides for the soft edge.
        float half_ = 0.5 * uWidth * uPixel + 1.0;
        vSide = aSpot.z * half_;
        here.xy += vec2(-way.y, way.x) * aSpot.z * half_ * 2.0 / uScreen * here.w;
        gl_Position = here;
      }
    `,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform float uTime;
      uniform float uPixel;
      uniform float uWidth;
      uniform float uFade;
      varying float vAlong;
      varying float vLine;
      varying float vSide;
      varying float vHeat;
      ${common}
      ${shade}
      void main() {
        float half_ = 0.5 * uWidth * uPixel;
        float cover = 1.0 - smoothstep(half_ - 0.6, half_ + 0.6, abs(vSide));
        gl_FragColor = vec4(shade(vAlong) * cover * uFade, 0.0);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    premultipliedAlpha: true,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}
