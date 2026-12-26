// Twelve leads: the same heartbeat, recorded from twelve directions at once. Every signal runs
// outwards along the direction its lead really looks from. The six limb leads stand upright around
// the heart, the six chest leads lie around it, and the rings are ECG paper bent into circles.

import {
  AdditiveBlending, DataTexture, DoubleSide, FloatType, Group, Mesh, NearestFilter, PlaneGeometry, RGBAFormat, ShaderMaterial, Vector3,
} from 'three';
import { label, showLabels } from './labels.js';
import { shared } from './materials.js';
import { ribbons } from './ribbons.js';
import { contour } from './shaders.js';
import { DEGREES } from './track.js';

const CENTRE = [0.5, 2.9, 0];
const FROM = 8.4;       // where a signal leaves the heart
const REACH = 11;       // and how far it runs
const SECONDS = 1.6;    // of signal on one ray
const KEPT = 1024;      // samples in the texture

// Degrees in the frontal plane, clockwise from the patient's left, as in every textbook.
const LIMBS = { I: 0, II: 60, III: 120, aVF: 90, aVL: -30, aVR: -150 };

function directions(electrodes) {
  const limbs = Object.entries(LIMBS).map(([name, angle]) => {
    const [c, s] = [Math.cos(angle * DEGREES), Math.sin(angle * DEGREES)];
    // The signal is a vector with x to the left, y to the feet and z to the back.
    return { name, chest: 0, lead: [c * 0.95, s * 0.95, 0], way: [c, -s, 0], up: [s, c, 0] };
  });
  const chest = electrodes.map(({ name, angle, vector }) => (
    { name, chest: 1, lead: vector, way: [Math.sin(angle * DEGREES), 0, Math.cos(angle * DEGREES)], up: [0, 1, 0] }
  ));
  return [...limbs, ...chest];
}

const paperVertex = /* glsl */`
  varying vec2 vPlace;
  void main() {
    vPlace = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const paperFragment = /* glsl */`
  precision highp float;
  ${contour}
  uniform float uPixel;
  uniform float uFade;
  uniform float uHalf;     // 1: only the half in front, where the chest electrodes are
  varying vec2 vPlace;
  void main() {
    float r = length(vPlace);
    float seconds = (r - ${FROM.toFixed(2)}) / ${REACH.toFixed(2)} * ${SECONDS.toFixed(2)};
    float field = seconds / 0.04;                      // one small square of ECG paper
    float slope = gradient(field);
    float fine = isoline(field, slope, 1.0 * uPixel);
    float coarse = isoline(field / 5.0, slope / 5.0, 1.3 * uPixel);
    float edge = smoothstep(-0.02, 0.1, seconds) * (1.0 - smoothstep(0.55, 1.0, seconds / ${SECONDS.toFixed(2)}));
    float turn = atan(vPlace.x, -vPlace.y);
    float front = mix(1.0, smoothstep(-1.05, -0.5, turn) * (1.0 - smoothstep(1.6, 2.1, turn)), uHalf);
    vec3 light = vec3(0.62, 0.05, 0.075) * (fine * 0.10 + coarse * 0.34) * edge * front;
    gl_FragColor = vec4(light * uFade, 0.0);
    #include <colorspace_fragment>
  }
`;

export function createLeads({ heartbeat, light }) {
  const list = directions(heartbeat.electrodes);
  const samples = new Float32Array(KEPT * 4);
  const texture = new DataTexture(samples, KEPT, 1, RGBAFormat, FloatType);
  texture.minFilter = NearestFilter;
  texture.magFilter = NearestFilter;

  const uniforms = {
    uSamples: { value: texture },
    uNewest: { value: 0 },
    uLimbs: { value: 1 },
    uChest: { value: 1 },
  };
  const rays = ribbons({
    lines: list.length,
    steps: light ? 190 : 320,
    width: 2.0,
    uniforms,
    perLine: {
      aLead: (line) => list[line].lead,
      aWay: (line) => list[line].way,
      aUp: (line) => list[line].up,
      aChest: (line) => [list[line].chest],
    },
    common: 'varying float vShown;',
    course: /* glsl */`
      uniform sampler2D uSamples;
      uniform float uNewest;
      uniform float uLimbs;
      uniform float uChest;
      vec3 heart(float back) {
        float place = mod(uNewest - back, ${KEPT.toFixed(1)});
        float whole = floor(place);
        vec3 a = texelFetch(uSamples, ivec2(int(whole), 0), 0).xyz;
        vec3 b = texelFetch(uSamples, ivec2(int(mod(whole + 1.0, ${KEPT.toFixed(1)})), 0), 0).xyz;
        return mix(a, b, place - whole);
      }
      vec3 course(float along) {
        float value = dot(heart(along * ${(SECONDS * heartbeat.fs).toFixed(1)}), aLead);
        vHeat = min(1.0, abs(value) * 1.6);
        vShown = mix(uLimbs, uChest, aChest);
        float grow = smoothstep(0.0, 0.05, along);
        return vec3(${CENTRE.map((n) => n.toFixed(2)).join(', ')})
          + aWay * (${FROM.toFixed(2)} + along * ${REACH.toFixed(2)})
          + aUp * value * 1.7 * grow;
      }
    `,
    shade: /* glsl */`
      vec3 shade(float along) {
        float ends = smoothstep(0.0, 0.03, along) * (1.0 - smoothstep(0.72, 1.0, along));
        vec3 quiet = vec3(0.85, 0.30, 0.26);
        vec3 loud = vec3(1.7, 1.25, 1.05);
        return mix(quiet, loud, vHeat) * ends * vShown;
      }
    `,
  });

  const paper = (half) => {
    const size = (FROM + REACH) * 2;
    const mesh = new Mesh(new PlaneGeometry(size, size), new ShaderMaterial({
      uniforms: { uPixel: shared.uPixel, uFade: { value: 0 }, uHalf: { value: half } },
      vertexShader: paperVertex,
      fragmentShader: paperFragment,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      premultipliedAlpha: true,
    }));
    mesh.position.set(...CENTRE);
    return mesh;
  };
  const upright = paper(0);
  const lying = paper(1);
  lying.rotation.x = -Math.PI / 2;

  const names = list.map(({ name, way }) => {
    const sprite = label(name, { size: 16 });
    sprite.position.fromArray(way).multiplyScalar(FROM + REACH * 0.92).add(new Vector3(...CENTRE));
    return sprite;
  });
  const object = new Group();
  object.add(upright, lying, rays, ...names);

  return {
    object,
    update({ camera, view, limbs, chest }) {
      object.visible = limbs + chest > 0.01;
      if (!object.visible) return;
      const { history, size, written, fraction } = heartbeat;
      for (let i = 0; i < KEPT; i += 1) {
        const slot = (written - KEPT + i + size * 2) % size;
        samples[i * 4] = history[0][slot];
        samples[i * 4 + 1] = history[1][slot];
        samples[i * 4 + 2] = history[2][slot];
      }
      texture.needsUpdate = true;
      uniforms.uNewest.value = KEPT - 2 + fraction;
      uniforms.uLimbs.value = limbs;
      uniforms.uChest.value = chest;
      upright.material.uniforms.uFade.value = limbs;
      lying.material.uniforms.uFade.value = chest;
      object.updateMatrixWorld(true);
      showLabels(names.slice(0, 6), camera, view, limbs);
      showLabels(names.slice(6), camera, view, chest);
    },
  };
}
