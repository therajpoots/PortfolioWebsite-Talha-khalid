// A few hundred motes in the projector beam. They give the eye something to measure the camera by.

import { AdditiveBlending, BufferAttribute, BufferGeometry, PerspectiveCamera, Points, Scene, ShaderMaterial, Vector3 } from 'three';
import { shared } from './materials.js';

const vertex = /* glsl */`
  attribute vec4 aSeed;
  uniform vec3 uDrift;
  uniform float uPixel;
  uniform float uTime;
  varying float vLight;
  void main() {
    vec3 box = vec3(26.0, 16.0, 22.0);
    vec3 p = aSeed.xyz * box - uDrift + vec3(sin(uTime * 0.11 + aSeed.w * 40.0), cos(uTime * 0.13 + aSeed.w * 31.0), 0.0) * 0.4;
    p = mod(p, box) - vec3(box.xy * 0.5, box.z);
    vec4 seen = projectionMatrix * vec4(p, 1.0);
    vLight = smoothstep(0.0, 4.0, -p.z) * (1.0 - smoothstep(14.0, 22.0, -p.z)) * (0.25 + 0.75 * aSeed.w);
    gl_PointSize = uPixel * mix(1.2, 3.4, aSeed.w * aSeed.w) * (7.0 / max(-p.z, 1.0));
    gl_Position = seen;
  }
`;

const fragment = /* glsl */`
  precision highp float;
  uniform vec3 uTint;
  varying float vLight;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float soft = 1.0 - smoothstep(0.1, 1.0, r);
    gl_FragColor = vec4(uTint * soft * vLight * 0.34, 0.0);
  }
`;

export function createDust(count) {
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i += 1) {
    const value = Math.sin((i + 1) * 12.9898) * 43758.5453;
    seeds[i] = value - Math.floor(value);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('aSeed', new BufferAttribute(seeds, 4));
  const uniforms = {
    uDrift: { value: new Vector3() },
    uTint: { value: new Vector3(1, 0.7, 0.6) },
    uPixel: shared.uPixel,
    uTime: shared.uTime,
  };
  const points = new Points(geometry, new ShaderMaterial({
    uniforms, vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, premultipliedAlpha: true,
  }));
  points.frustumCulled = false;
  const scene = new Scene();
  scene.add(points);
  const camera = new PerspectiveCamera(50, 1, 0.1, 60);
  return {
    scene,
    camera,
    update({ drift, tint, view }) {
      uniforms.uDrift.value.copy(drift);
      uniforms.uTint.value.set(...tint);
      camera.aspect = view.width / view.height;
      camera.updateProjectionMatrix();
    },
  };
}
