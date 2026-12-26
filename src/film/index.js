// The director: decides which act is on, where the camera is, and how fast to draw.

import { CatmullRomCurve3, PerspectiveCamera, Vector3, WebGLRenderer } from 'three';
import { createArtery } from './artery.js';
import { createBrain } from './brain.js';
import { createDust } from './dust.js';
import { createGlobe } from './globe.js';
import { createHeart } from './heart.js';
import { shared } from './materials.js';
import { createRange } from './range.js';
import { createRidge } from './ridge.js';
import { loadHeartbeat } from './signal.js';
import { Strip } from './strip.js';
import { Track, applyOrbit, clamp, mix, project, smooth } from './track.js';

const MAX_PIXELS = 3.4e6;

export async function createFilm({ canvas, stripCanvas, cues, factors, onLead, onReady, onCut, calm }) {
  const small = window.matchMedia('(max-width: 899px)').matches;
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.autoClear = false;
  renderer.setClearColor(0x000000, 0);

  const camera = new PerspectiveCamera(26, 1, 0.1, 400);
  const view = { width: 1, height: 1, narrow: false, reach: 1 };
  const state = {
    head: window.scrollY,
    time: 0,
    playing: !calm,
    calm,
    turn: 0,
    turnSpeed: 0,
    held: false,
    leanX: 0,
    leanY: 0,
    pointerX: 0,
    pointerY: 0,
    summit: 0,
    quality: 1,
    slow: 0,
  };

  const [heartbeat, heart] = await Promise.all([loadHeartbeat('/film/heartbeat.json'), createHeart({ light: small })]);
  const acts = { heart };
  const strip = new Strip(stripCanvas);
  const lead = { x: 0, y: 0, z: 0, label: '' };
  const dust = createDust(small ? 170 : 340);
  let tracks = {};
  let approach = null;
  let stills = [];

  // ------------------------------------------------------------------ camera plan

  function plan() {
    const at = (name, part) => cues.at(name, part);
    const heartKeys = [
      { at: at('title', 0), azimuth: 50, elevation: 5, distance: 54, x: 0.5, y: 3.1, z: 0, fov: 26, shiftX: 0.40, shiftY: 0.13, narrowX: 0.24, narrowY: 0.42, device: 0 },
      { at: at('title', 1), azimuth: 36, elevation: 8, distance: 45, y: 3.2, shiftY: 0.04 },
      { at: at('wards', -0.2), azimuth: 18, elevation: 12, distance: 42, shiftX: 0.38, shiftY: 0, y: 3.4, narrowX: 0, narrowY: 0.36 },
      { at: at('wards', 0.95), azimuth: -14, elevation: 14, distance: 38 },
      { at: at('upec', 0.12), azimuth: 30, elevation: 6, distance: 43, shiftX: -0.42, y: 2.6, device: 1 },
      { at: at('upec', 0.95), azimuth: 52, elevation: 4, distance: 40, shiftX: -0.42, device: 1 },
      { at: at('age', 0.12), azimuth: 126, elevation: 12, distance: 42, shiftX: 0.38, y: 3.2, device: 0 },
      { at: at('age', 0.95), azimuth: 188, elevation: 18, distance: 38 },
      { at: at('artery', -0.12), azimuth: 344, elevation: 14, distance: 27, x: -0.2, y: 5.6, z: -0.6, shiftX: 0.12, narrowY: 0.1 },
    ];
    const contactKeys = [
      { at: at('contact', 0) - view.height * 0.9, azimuth: 96, elevation: -6, distance: 62, x: 0.5, y: 2.9, z: 0, fov: 26, shiftX: 0.36, shiftY: 0, device: 0, narrowY: 0.36 },
      { at: at('contact', 0), azimuth: 46, elevation: 5, distance: 45, hold: true },
    ];
    const brainKeys = [
      { at: at('artery', 0.55), azimuth: 10, elevation: -34, distance: 96, x: 0, y: 1.2, z: 0, fov: 30, shiftX: 0, shiftY: 0, narrowY: 0, small: 0 },
      { at: at('artery', 1), azimuth: 18, elevation: -22, distance: 58, narrowY: 0.1 },
      { at: at('decoder', 0.08), azimuth: 48, elevation: 16, distance: 47, shiftX: 0.45, narrowY: 0.34 },
      { at: at('decoder', 0.95), azimuth: 72, elevation: 26, distance: 45 },
      { at: at('rehab', 0.15), azimuth: 158, elevation: 46, distance: 47, shiftX: -0.46 },
      { at: at('rehab', 0.95), azimuth: 182, elevation: 50, distance: 46 },
      { at: at('medargue', 0.15), azimuth: 262, elevation: 14, distance: 43, shiftX: 0.40 },
      { at: at('medargue', 0.95), azimuth: 286, elevation: 8, distance: 46, shiftX: 0.40 },
      { at: at('papers', -0.35), azimuth: 312, elevation: 2, distance: 74, shiftX: 0.40, shiftY: 0.12 },
      { at: at('papers', 0.55), azimuth: 338, elevation: -4, distance: 118, shiftX: 0.44, shiftY: -0.28, narrowY: 0.1 },
    ];

    const sites = acts.range?.sites ?? [];
    const step = cues.span('range') / Math.max(1, sites.length);
    const first = cues.top('range');
    const landKeys = [
      { at: at('papers', -0.75), px: -4.5, py: 5.6, pz: 13, tx: 3, ty: 21, tz: -20, fov: 44, shiftX: 0.1, shiftY: 0, narrowY: 0.1, active: -1 },
      { at: at('papers', 0.1), px: -4.2, py: 4.6, pz: 7, tx: 4.5, ty: 4.2, tz: -30, shiftX: 0.24, narrowY: 0.24 },
      { at: at('papers', 0.95), px: -2.6, py: 3.2, pz: 0, tx: 5.2, ty: 2.0, tz: -22, shiftX: 0.3 },
    ];
    sites.forEach(({ top, factor }, i) => {
      const distance = 5 + top.y * 1.5;
      const lift = Math.max(1.25, top.y * 0.72 + 1.05);
      const last = i === sites.length - 1;
      const pose = (drift) => ({
        px: top.x - distance * (0.44 + drift * 0.1),
        py: lift + drift * 0.25,
        pz: top.z + distance * (0.92 - drift * 0.12),
        tx: top.x - 0.15 * distance * 0.4,
        ty: factor ? top.y * 0.56 : 0.25,
        tz: top.z,
        shiftX: 0.36,
        narrowY: 0.32,
      });
      landKeys.push({ at: first + step * (i + 0.22), ...pose(0), active: i });
      landKeys.push({ at: first + step * (i + (last ? 1 : 0.78)), ...pose(1), active: i });
    });
    if (sites.length) {
      const { top } = sites.at(-1);
      landKeys.push({ at: at('pulse', -0.3), px: top.x - 5, py: top.y + 7, pz: top.z + 17, tx: top.x, ty: top.y + 24, tz: top.z - 12, shiftX: 0.2 });
      landKeys.push({ at: at('pulse', 0.05), px: top.x - 4, py: top.y + 15, pz: top.z + 17, tx: top.x, ty: top.y + 70, tz: top.z - 14, shiftX: 0.2 });
    }

    const globeKeys = [
      { at: at('pulse', -1), azimuth: 0, elevation: 0, distance: 74, x: 0, y: 0, z: 0, fov: 30, shiftX: 0.3, shiftY: 0.62, narrowY: 0.6, turn: 20, drawn: 0, glow: 1 },
      { at: at('pulse', -0.3), distance: 44, shiftX: 0.34, shiftY: 0.34, narrowY: 0.44, turn: 38 },
      { at: at('pulse', 0.08), distance: 26, shiftX: 0.46, shiftY: 0.02, narrowY: 0.42, turn: 54, drawn: 0.05 },
      { at: at('pulse', 0.95), distance: 24.5, shiftX: 0.46, turn: 84, drawn: 1 },
      { at: at('tour', -0.35), distance: 19, shiftX: 0.6, shiftY: -0.35, narrowY: 0, turn: 96, glow: 0.8, drawn: 0 },
      { at: at('tour', 0.02), distance: 15.5, shiftX: 0.72, shiftY: -0.8, narrowY: -0.5, turn: 104, glow: 0.42, drawn: 0 },
      { at: at('tour', 0.95), distance: 15.5, shiftX: 0.3, shiftY: -0.95, narrowY: -0.6, turn: 176, glow: 0.32 },
      { at: at('biosim', -0.1), distance: 26, shiftX: 0.2, shiftY: -1.5, narrowY: -1.4, turn: 196, glow: 0 },
    ];
    const ridgeKeys = [
      { at: at('biosim', -0.9), azimuth: -62, elevation: 9, distance: 34, x: 0, y: -0.6, z: -6, fov: 32, shiftX: 0.3, shiftY: 0, narrowY: 0.4 },
      { at: at('biosim', 0.1), azimuth: -26, elevation: 24, distance: 30, shiftX: 0.48 },
      { at: at('biosim', 0.95), azimuth: -10, elevation: 30, distance: 28, shiftX: 0.48 },
      { at: at('biosim', 1) + view.height, azimuth: 6, elevation: 40, distance: 33 },
    ];
    tracks = {
      heart: new Track(heartKeys),
      contact: new Track(contactKeys),
      brain: new Track(brainKeys),
      range: new Track(landKeys),
      globe: new Track(globeKeys),
      ridge: new Track(ridgeKeys),
    };
    approach = null;

    // For people who asked for less motion: no camera moves, only cuts between these frames.
    stills = [
      at('title', 0), at('wards', 0.5), at('upec', 0.5), at('age', 0.5), at('artery', 0.6), at('decoder', 0.5), at('rehab', 0.5),
      at('medargue', 0.5), at('papers', 0.4), ...sites.map((_, i) => first + step * (i + 0.5)), at('pulse', 0.7), at('tour', 0.3),
      at('tour', 0.8), at('biosim', 0.5), at('biosim', 1) + view.height * 1.5, at('contact', 0),
    ];
  }

  let cutting = false;
  function cutTo(target) {
    const nearest = stills.reduce((best, still) => (Math.abs(still - target) < Math.abs(best - target) ? still : best), stills[0]);
    if (cutting || nearest === state.head) return;
    cutting = true;
    onCut(true);
    setTimeout(() => {
      state.head = stills.reduce((best, still) => (Math.abs(still - window.scrollY) < Math.abs(best - window.scrollY) ? still : best), stills[0]);
      cutting = false;
      onCut(false);
      schedule();
    }, 170);
  }

  // From the last orbit around the heart into the wall of the left common carotid.
  function planApproach() {
    const pose = tracks.heart.sample(cues.at('artery', -0.12));
    applyOrbit(camera, pose, view);
    const from = camera.position.clone();
    const entry = acts.artery.entry(new Vector3());
    const above = entry.clone().setY(entry.y + 1.5);
    approach = {
      path: new CatmullRomCurve3([from, new Vector3(1.6, 8.4, 8.4), new Vector3(0.25, 9.3, 1.6), entry], false, 'centripetal'),
      aim: new CatmullRomCurve3([new Vector3(pose.x, pose.y, pose.z), new Vector3(-0.1, 8.6, -2.6), new Vector3(-0.25, 10.3, -2.8), above], false, 'centripetal'),
      entry,
      shiftX: view.narrow ? 0 : pose.shiftX,
      shiftY: view.narrow ? pose.narrowY : pose.shiftY,
    };
  }

  // ------------------------------------------------------------------ size

  function resize() {
    view.width = window.innerWidth;
    view.height = canvas.parentElement.clientHeight || window.innerHeight;
    const aspect = view.width / view.height;
    view.narrow = aspect < 0.92;
    view.reach = clamp(0.98 / aspect, 1, 1.95);
    const wanted = Math.min(window.devicePixelRatio || 1, small ? 1.8 : 2) * state.quality;
    const limit = Math.sqrt(MAX_PIXELS / (view.width * view.height));
    const ratio = Math.max(0.6, Math.min(wanted, limit));
    renderer.setPixelRatio(ratio);
    renderer.setSize(view.width, view.height, false);
    shared.uPixel.value = Math.max(1, ratio);
    strip.resize();
    plan();
  }

  // ------------------------------------------------------------------ one frame

  const drift = new Vector3();
  const tint = [1, 0.7, 0.6];
  const orbit = (pose, extraTurn = 0) => {
    pose.azimuth += extraTurn + state.leanX * 2.4;
    pose.elevation += state.leanY * 1.6;
    applyOrbit(camera, pose, view);
  };
  const show = (scene, cam) => {
    renderer.clearDepth();
    renderer.render(scene, cam);
  };

  function drawFrame(delta) {
    const { head } = state;
    const at = (name, part) => cues.at(name, part);
    const live = state.playing;
    if (live) {
      state.time += delta;
      heartbeat.advance(delta * (state.held ? 0.35 : 1));
    }
    shared.uTime.value = state.time;
    renderer.clear();

    // Drifting dust lies behind everything.
    drift.set(state.leanX * 0.8, -head * 0.006, -head * 0.002);
    dust.update({ drift, tint, view });
    renderer.render(dust.scene, dust.camera);

    // Act two may already be visible through the end of the artery, so it is drawn first.
    const fly = acts.artery ? clamp((head - at('artery', 0.26)) / (at('artery', 1.06) - at('artery', 0.26))) : 0;
    const brainOn = acts.brain && head > at('artery', 0.55) && head < at('papers', 0.6);
    if (brainOn) {
      orbit(tracks.brain.sample(head));
      const fade = smooth(at('artery', 0.55), at('artery', 0.8), head) * (1 - smooth(at('papers', 0.1), at('papers', 0.58), head));
      acts.brain.update({
        camera,
        fade,
        delta,
        show: smooth(at('decoder', -0.25), at('decoder', 0.06), head) * (1 - smooth(at('medargue', -0.2), at('medargue', 0.2), head)),
        active: smooth(at('decoder', -0.1), at('decoder', 0.1), head) * (1 - smooth(at('medargue', 0), at('medargue', 0.4), head)),
      });
      show(acts.brain.scene, camera);
    }

    const enter = acts.artery ? clamp((head - at('artery', -0.12)) / (at('artery', 0.26) - at('artery', -0.12))) : 0;
    const opening = head < at('artery', 0.26);
    const closing = head > at('contact', 0) - view.height * 0.9;
    let inside = false;
    if ((opening || closing) && head < at('contact', 1) + view.height * 2) {
      const pose = (closing ? tracks.contact : tracks.heart).sample(head);
      const device = pose.device;
      if (opening && enter > 0 && acts.artery) {
        if (!approach) planApproach();
        const t = enter;
        approach.path.getPoint(t, camera.position);
        approach.aim.getPoint(t, drift);
        camera.up.set(0, 1, 0);
        camera.lookAt(drift);
        const left = 1 - smooth(0, 0.5, t);
        project(camera, mix(26, view.narrow ? 88 : 74, smooth(0.1, 1, t)), view, approach.shiftX * left, approach.shiftY * left);
        inside = camera.position.distanceTo(approach.entry) < 0.40;
      } else {
        orbit(pose, state.turn);
        heartbeat.lead(pose.azimuth, lead);
        onLead(lead.label, heartbeat.rhythm.rate);
      }
      if (!inside) {
        heart.device.visible = device > 0.01;
        if (heart.device.visible) {
          const angle = ((pose.azimuth - 7) * Math.PI) / 180;
          const arrive = smooth(0, 1, device);
          heart.device.position.set(Math.sin(angle) * mix(20, 11.5, arrive), mix(-9, 1.3, arrive), Math.cos(angle) * mix(20, 11.5, arrive));
          heart.device.rotation.set(-0.16 + (1 - arrive) * 1.5, angle + 0.30 + (1 - arrive) * 1.8, 0.10 + Math.sin(state.time * 0.5) * 0.05, 'YXZ');
        }
        camera.updateMatrixWorld(true);
        const fade = closing ? smooth(at('contact', 0) - view.height * 0.9, at('contact', 0) - view.height * 0.2, head) : 1;
        heart.update({ heartbeat, camera, fade, calm: state.calm && !live, spotlight: smooth(0, 1, device) });
        show(heart.scene, camera);
      }
    }

    if (acts.artery && (inside || (!opening && head < at('artery', 1.06)))) {
      const flight = acts.artery;
      flight.update({ progress: fly, heartbeat, time: state.time, fade: 1, view, calm: state.calm && !live });
      show(flight.scene, inside ? camera : flight.camera);
    }

    const globeOn = acts.globe && head > at('pulse', -1) && head < at('biosim', -0.1);
    if (globeOn) {
      const pose = tracks.globe.sample(head);
      applyOrbit(camera, pose, view);
      acts.globe.update({
        camera,
        fade: pose.glow * smooth(at('pulse', -1), at('pulse', -0.45), head),
        turn: pose.turn + state.time * 0.9 + state.leanX * 4,
        drawn: pose.drawn,
      });
      show(acts.globe.scene, camera);
    }

    const rangeOn = acts.range && head > at('papers', -0.75) && head < at('pulse', 0.05);
    if (rangeOn) {
      const pose = tracks.range.sample(head);
      camera.position.set(pose.px + state.leanX * 0.25, pose.py + state.leanY * 0.12, pose.pz);
      camera.up.set(0, 1, 0);
      camera.lookAt(pose.tx, pose.ty, pose.tz);
      project(camera, view.narrow ? pose.fov * 1.3 : pose.fov, view, view.narrow ? 0.05 : pose.shiftX, view.narrow ? pose.narrowY : pose.shiftY);
      state.summit = pose.active;
      acts.range.update({
        camera,
        fade: smooth(at('papers', -0.75), at('papers', -0.25), head) * (1 - smooth(at('pulse', -0.45), at('pulse', 0.02), head)),
        active: pose.active,
        view,
      });
      show(acts.range.scene, camera);
    }

    const ridgeOn = acts.ridge && head > at('biosim', -0.9) && head < at('biosim', 1) + view.height;
    if (ridgeOn) {
      orbit(tracks.ridge.sample(head));
      acts.ridge.update({
        fade: smooth(at('biosim', -0.8), at('biosim', -0.1), head) * (1 - smooth(at('biosim', 1) + view.height * 0.2, at('biosim', 1) + view.height * 0.9, head)),
        delta,
        calm: !live,
      });
      show(acts.ridge.scene, camera);
    }

    if (head < at('title', 0) + view.height * 1.3) {
      strip.draw(heartbeat, lead);
    }
  }

  // ------------------------------------------------------------------ the loop

  let request = 0;
  let before = 0;
  let hidden = document.hidden;
  let scheduled = false;

  function frame(now) {
    scheduled = false;
    if (hidden) return;
    const delta = Math.min(0.1, (now - before) / 1000 || 0.016);
    before = now;

    const target = window.scrollY;
    const gap = target - state.head;
    if (state.calm) cutTo(target);
    else state.head = Math.abs(gap) < 0.3 || Math.abs(gap) > view.height * 6 ? target : state.head + gap * (1 - Math.exp(-delta * 7.5));
    const ease = 1 - Math.exp(-delta * 3.2);
    state.leanX += ((state.calm ? 0 : state.pointerX) - state.leanX) * ease;
    state.leanY += ((state.calm ? 0 : state.pointerY) - state.leanY) * ease;
    if (!state.held) {
      state.turn += state.turnSpeed * delta;
      state.turnSpeed *= Math.exp(-delta * 2.2);
      // Once the page moves on, the heart turns back to its mark.
      if (Math.abs(gap) > 1) state.turn *= Math.exp(-delta * 2.6);
    }

    drawFrame(delta);
    if (state.playing) watchSpeed(delta);
    const moving = (!state.calm && Math.abs(target - state.head) > 0.3) || state.held || Math.abs(state.turnSpeed) > 0.5;
    if (state.playing || moving) schedule();
  }

  function schedule() {
    if (scheduled || hidden) return;
    scheduled = true;
    request = requestAnimationFrame(frame);
  }

  // If the machine cannot keep up, draw fewer pixels instead of fewer frames.
  function watchSpeed(delta) {
    if (delta > 0.09) return;
    state.slow = state.slow * 0.96 + (delta > 0.0225 ? 1 : 0) * 0.04;
    if (state.slow > 0.72 && state.quality > 0.5) {
      state.quality *= 0.84;
      state.slow = 0;
      resize();
    }
  }

  // ------------------------------------------------------------------ input

  function grab(element, enabled) {
    let lastX = 0;
    let lastTime = 0;
    element.addEventListener('pointerdown', (event) => {
      if (!enabled() || event.button !== 0 || event.target.closest('a, button, input, h1, p, code')) return;
      state.held = true;
      state.turnSpeed = 0;
      lastX = event.clientX;
      lastTime = event.timeStamp;
      element.setPointerCapture(event.pointerId);
      element.classList.add('stage-grab--held');
      schedule();
    });
    element.addEventListener('pointermove', (event) => {
      if (!state.held || !element.hasPointerCapture(event.pointerId)) return;
      const step = ((event.clientX - lastX) / view.width) * -230;
      state.turn += step;
      state.turnSpeed = mix(state.turnSpeed, step / Math.max(0.008, (event.timeStamp - lastTime) / 1000), 0.4);
      lastX = event.clientX;
      lastTime = event.timeStamp;
      schedule();
    });
    const release = () => {
      state.held = false;
      element.classList.remove('stage-grab--held');
    };
    element.addEventListener('pointerup', release);
    element.addEventListener('pointercancel', release);
    element.classList.add('stage-grab');
  }

  window.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    state.pointerX = (event.clientX / view.width) * 2 - 1;
    state.pointerY = (event.clientY / view.height) * 2 - 1;
  }, { passive: true });
  window.addEventListener('scroll', schedule, { passive: true });
  document.addEventListener('visibilitychange', () => {
    hidden = document.hidden;
    before = performance.now();
    schedule();
  });
  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());

  resize();
  await renderer.compileAsync(heart.scene, camera);
  drawFrame(0);
  onReady();
  before = performance.now();
  schedule();

  // The other acts load as soon as somebody moves, or after a moment of rest. One at a time, with
  // room in between for input, and with shaders compiled ahead so that no scene stutters.
  const signs = ['scroll', 'pointermove', 'pointerdown', 'keydown'];
  const started = new Promise((resolve) => {
    const go = () => {
      signs.forEach((sign) => window.removeEventListener(sign, go));
      resolve();
    };
    signs.forEach((sign) => window.addEventListener(sign, go, { passive: true, once: true }));
    setTimeout(go, window.scrollY > 0 ? 0 : 3500);
  });
  const breathe = () => new Promise((resolve) => {
    setTimeout(resolve, 30);
  });
  const prepare = async (name, make) => {
    await breathe();
    const act = await make();
    await breathe();
    await renderer.compileAsync(act.scene, act.camera ?? camera);
    acts[name] = act;
    plan();
    schedule();
  };
  const rest = (async () => {
    await started;
    await prepare('artery', () => createArtery({ light: small }));
    await heart.polish();
    schedule();
    await prepare('brain', () => createBrain());
    await prepare('range', async () => createRange({ factors, light: small }));
    await prepare('globe', () => createGlobe({ light: small }));
    await prepare('ridge', () => createRidge({ light: small }));
  })();

  return {
    state,
    heartbeat,
    rest,
    grab,
    resize() {
      resize();
      schedule();
    },
    rhythm(name) {
      heartbeat.select(name);
      schedule();
    },
    think(hand) {
      acts.brain?.think(hand);
      schedule();
    },
    wear(count) {
      acts.brain?.wear(count);
      schedule();
    },
    signal(name) {
      acts.ridge?.show(name);
      schedule();
    },
    play(on) {
      state.playing = on;
      before = performance.now();
      schedule();
    },
    /** Jumps the playhead to a scroll position without easing, for screenshots and tests. */
    cut(position) {
      state.head = position;
      schedule();
    },
    stop() {
      cancelAnimationFrame(request);
    },
  };
}
