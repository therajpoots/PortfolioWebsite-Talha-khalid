// The director: opens the acts in time, keeps the clock and the playhead, takes the input,
// and decides how fine the picture is drawn. What an act shows and how the camera moves in it
// stands in the file of the act.
//
// An act is an object with
//   scene            what it shows
//   plan(stage)      lays the camera keys, again after every change of size; returns the stills
//                    that stand for it when somebody asked for less motion
//   isOn(stage)      whether it can be seen at the playhead
//   draw(stage)      moves the camera, updates the scene and shows it

import { PerspectiveCamera, Vector3, WebGLRenderer } from 'three';
import { createDust } from './dust.js';
import { createHeart } from './heart.js';
import { shared } from './materials.js';
import { loadHeartbeat } from './signal.js';
import { Strip } from './strip.js';
import { applyOrbit, clamp, mix } from './track.js';

const MAX_PIXELS = 3.4e6;

// In the order in which they are drawn: a later act covers an earlier one.
const ORDER = ['brain', 'heart', 'artery', 'panel', 'globe', 'range', 'machine', 'ridge', 'workshop', 'helix'];

export async function createFilm({ canvas, stripCanvas, cues, papers, stops, bench, onTick, onLead, onReady, onCut, onFrame, calm }) {
  const small = window.matchMedia('(max-width: 899px), (max-height: 519px)').matches; // as in phone.css
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.autoClear = false;
  renderer.setClearColor(0x000000, 0);
  // To ask every shader for its errors makes the graphics card finish it at once, in the middle of the film.
  renderer.debug.checkShaderErrors = import.meta.env.DEV;

  const camera = new PerspectiveCamera(26, 1, 0.1, 400);
  const view = { width: 1, height: 1, narrow: false, reach: 1, scale: 1 };
  const state = {
    head: window.scrollY,
    lead: null,   // the exact position while the film plays by itself, see src/play.js
    time: 0,
    playing: !calm,
    calm,
    turn: 0,
    turnSpeed: 0,
    held: false,
    leanX: 0,
    leanY: 0,
    pointerX: 0,  // where the viewer leans to: the pointer, or the tilt of a phone
    pointerY: 0,
    aimX: 0,      // where the pointer or the finger was last
    aimY: 0,
    rush: 0,
    quality: 1,
  };

  const [heartbeat, heart] = await Promise.all([loadHeartbeat('/film/heartbeat.json'), createHeart({ light: small })]);
  const acts = { heart };
  const strip = new Strip(stripCanvas);
  const dust = createDust(small ? 170 : 340);
  let stills = [0];

  // Everything an act needs to know to draw itself.
  const stage = {
    camera,
    view,
    state,
    heartbeat,
    acts,
    onLead,
    head: 0,
    delta: 0,
    calm: false,
    inside: false,
    at: (name, part) => cues.at(name, part),
    top: (name) => cues.top(name),
    span: (name) => cues.span(name),
    /** Puts the camera on an orbit. `turn` is how much of the viewer's own turning it follows. */
    orbit(pose, { turn = 0.35 } = {}) {
      pose.azimuth += state.turn * turn + state.leanX * 2.4;
      pose.elevation += state.leanY * 1.6;
      // A fast scroll leans the camera into the curve and opens the lens a little.
      pose.roll = (pose.roll ?? 0) + state.rush * 2.2;
      pose.fov *= 1 + Math.abs(state.rush) * 0.05;
      applyOrbit(camera, pose, view);
    },
    show(scene, from = camera) {
      renderer.clearDepth();
      renderer.render(scene, from);
    },
  };

  function plan() {
    stills = Object.values(acts).flatMap((act) => act.plan(stage)).sort((a, b) => a - b);
  }

  // ------------------------------------------------------------------ cuts instead of motion

  let cutting = false;
  const nearestStill = (position) => stills.reduce(
    (best, still) => (Math.abs(still - position) < Math.abs(best - position) ? still : best),
    stills[0],
  );
  function cutTo(target) {
    if (cutting || nearestStill(target) === state.head) return;
    cutting = true;
    onCut(true);
    setTimeout(() => {
      state.head = nearestStill(window.scrollY);
      cutting = false;
      onCut(false);
      schedule();
    }, 170);
  }

  // ------------------------------------------------------------------ size

  function resize() {
    view.width = window.innerWidth;
    view.height = canvas.parentElement.clientHeight || window.innerHeight;
    const aspect = view.width / view.height;
    view.narrow = aspect < 0.92;
    view.reach = clamp(0.98 / aspect, 1, 1.95);
    // On very large screens the type grows, see base.css, and the words in the scenes grow with it.
    view.scale = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
    const wanted = Math.min(window.devicePixelRatio || 1, small ? 1.8 : 2) * state.quality;
    const limit = Math.sqrt(MAX_PIXELS / (view.width * view.height));
    const ratio = Math.max(0.6, Math.min(wanted, limit));
    renderer.setPixelRatio(ratio);
    renderer.setSize(view.width, view.height, false);
    shared.uPixel.value = Math.max(1, ratio);
    renderer.getDrawingBufferSize(shared.uScreen.value);
    strip.resize();
    plan();
  }

  // ------------------------------------------------------------------ warming up

  // Buffers and pictures go to the graphics card when a scene is drawn for the first time. That
  // happens here, in one pixel and one scene at a time, and not in the middle of a camera move.
  const cold = [];
  const warm = (object) => new Promise((resolve) => {
    cold.push({ object, resolve });
    schedule();
  });
  function warmUp({ object, resolve }) {
    const parts = [];
    object.traverse((part) => {
      parts.push([part, part.visible, part.frustumCulled]);
      part.visible = true;
      part.frustumCulled = false;
    });
    renderer.setScissorTest(true);
    renderer.setScissor(0, 0, 1, 1);
    renderer.render(object, camera);
    renderer.setScissorTest(false);
    parts.forEach(([part, visible, culled]) => {
      part.visible = visible;
      part.frustumCulled = culled;
    });
    resolve();
  }

  // ------------------------------------------------------------------ one frame

  const drift = new Vector3();
  const tint = [1, 0.7, 0.6];

  function drawFrame(delta) {
    const { head } = state;
    const live = state.playing;
    if (live) {
      state.time += delta;
      heartbeat.advance(delta * (state.held ? 0.35 : 1));
    }
    shared.uTime.value = state.time;
    stage.head = head;
    stage.delta = delta;
    stage.calm = state.calm && !live;
    stage.inside = false;
    if (cold.length) warmUp(cold.shift());
    renderer.clear();

    // Drifting dust lies behind everything.
    drift.set(state.leanX * 0.8, -head * 0.006, -head * 0.002);
    dust.update({ drift, tint, view });
    renderer.render(dust.scene, dust.camera);

    ORDER.forEach((name) => {
      const act = acts[name];
      if (act?.isOn(stage)) act.draw(stage);
    });
    if (head < stage.at('title', 0) + view.height * 1.3) strip.draw(heartbeat, heart.lead);
    // Whatever on the page moves with the film, moves in the same frame.
    onFrame?.(head, delta);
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
    // Whoever scrolls the page does it first, see src/play.js.
    const driven = onTick?.(now) ?? false;

    const target = state.lead ?? window.scrollY;
    const gap = target - state.head;
    if (state.calm) cutTo(target);
    else state.head = Math.abs(gap) < 0.3 || Math.abs(gap) > view.height * 6 ? target : state.head + gap * (1 - Math.exp(-delta * 7.5));
    const ease = 1 - Math.exp(-delta * 3.2);
    state.rush += ((state.calm ? 0 : clamp(gap / view.height, -1, 1)) - state.rush) * ease;
    state.leanX += ((state.calm ? 0 : state.pointerX) - state.leanX) * ease;
    state.leanY += ((state.calm ? 0 : state.pointerY) - state.leanY) * ease;
    if (!state.held) {
      state.turn += state.turnSpeed * delta;
      state.turnSpeed *= Math.exp(-delta * 2.2);
      // Once the page moves on, the scene turns back to its mark.
      if (Math.abs(gap) > 1) state.turn *= Math.exp(-delta * 2.6);
    }

    drawFrame(delta);
    if (state.playing) watchSpeed(delta);
    const moving = (!state.calm && Math.abs(target - state.head) > 0.3) || state.held || Math.abs(state.turnSpeed) > 0.5;
    if (state.playing || moving || driven) schedule();
  }

  function schedule() {
    if (scheduled || hidden) return;
    scheduled = true;
    request = requestAnimationFrame(frame);
  }

  // If the machine cannot keep up, draw fewer pixels instead of fewer frames. Once it has kept up for
  // a while it may try a finer picture again, and waits twice as long after every step back.
  const speed = { late: 0, pace: 1 / 60, before: 0, calm: 0, patience: 10 };
  function watchSpeed(delta) {
    if (delta > 0.09 || state.locked) return;
    speed.late += ((delta > 0.0225 ? 1 : 0) - speed.late) * 0.035;
    speed.pace += (delta - speed.pace) * 0.035;
    speed.calm = speed.late < 0.08 ? speed.calm + delta : 0;
    if (speed.late > 0.36) {
      if (!speed.before) speed.before = speed.pace;
      if (state.quality > 0.52) {
        state.quality = Math.max(0.5, state.quality * 0.84);
        speed.patience *= 2;
      } else if (speed.pace > speed.before * 0.9) {
        // A quarter of the pixels and no faster: something else sets the pace, a phone that saves
        // its battery for example. Then the picture may as well be sharp.
        state.quality = 1;
        state.locked = true;
      } else {
        return;
      }
    } else if (speed.calm > speed.patience && state.quality < 1) {
      state.quality = Math.min(1, state.quality / 0.84);
    } else {
      return;
    }
    speed.late = 0;
    speed.calm = 0;
    resize();
  }

  // ------------------------------------------------------------------ input

  function grab(element) {
    let lastX = 0;
    let lastTime = 0;
    element.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || event.target.closest('a, button, input, h1, h2, h3, p, li, code, video')) return;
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
      point(event);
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

  function point(event) {
    state.aimX = (event.clientX / view.width) * 2 - 1;
    state.aimY = (event.clientY / view.height) * 2 - 1;
    state.pointed = state.time;
    if (event.pointerType === 'touch') return;
    state.pointerX = state.aimX;
    state.pointerY = state.aimY;
  }
  window.addEventListener('pointermove', point, { passive: true });
  window.addEventListener('pointerdown', point, { passive: true });

  // A phone has no pointer, but one can tilt it: the scene leans with it like a hologram on a card.
  // Where the browser would have to ask for permission first, it stays as it is.
  const tilts = small && 'DeviceOrientationEvent' in window && !DeviceOrientationEvent.requestPermission;
  if (tilts) {
    const rest = { gamma: null, beta: null };
    window.addEventListener('deviceorientation', ({ gamma, beta }) => {
      if (gamma === null || beta === null) return;
      // However the phone is held, that soon counts as straight.
      rest.gamma = rest.gamma === null ? gamma : mix(rest.gamma, gamma, 0.012);
      rest.beta = rest.beta === null ? beta : mix(rest.beta, beta, 0.012);
      state.pointerX = clamp((gamma - rest.gamma) / 11, -2, 2);
      state.pointerY = clamp((beta - rest.beta) / 11, -2, 2);
    }, { passive: true });
  }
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

  // ------------------------------------------------------------------ the other acts

  // They load as soon as somebody moves, or after a moment of rest. One at a time, with room in
  // between for input, and with shaders compiled ahead so that no scene stutters.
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
  /** Something that joins the scene of an act that is already there. */
  const join = async (act, name, make) => {
    await breathe();
    const thing = await make();
    await breathe();
    await renderer.compileAsync(thing.object, camera, act.scene);
    await warm(thing.object);
    act.join(name, thing);
    schedule();
  };
  const open = async (name, make) => {
    await breathe();
    const act = await make();
    await breathe();
    await renderer.compileAsync(act.scene, act.camera ?? camera);
    await warm(act.scene);
    acts[name] = act;
    plan();
    schedule();
    return act;
  };

  const { uniforms } = heart;
  const light = small;
  const scenes = [
    { cue: 'wards', load: async () => {
      const { createScanner } = await import('./scanner.js');
      await join(heart, 'scanner', () => createScanner({ light, uniforms }));
    } },
    { cue: 'upec', load: async () => {
      const { createDevice } = await import('./device.js');
      await join(heart, 'device', () => createDevice({ uniforms }));
    } },
    { cue: 'degree', load: async () => {
      const { createCap } = await import('./cap.js');
      await join(heart, 'cap', () => createCap({ light }));
    } },
    { cue: 'age', load: async () => {
      const { createLeads } = await import('./leads.js');
      await join(heart, 'leads', () => createLeads({ heartbeat, light }));
    } },
    { cue: 'artery', load: async () => {
      const { createArtery } = await import('./artery.js');
      await open('artery', () => createArtery({ light }));
      await heart.polish();
    } },
    { cue: 'decoder', load: async () => {
      const { createBrain } = await import('./brain.js');
      await open('brain', () => createBrain({ light }));
    } },
    // The hand hangs in the scene of the brain.
    { cue: 'rehab', after: 'decoder', load: async () => {
      const { createHand } = await import('./hand.js');
      await join(acts.brain, 'hand', () => createHand({ light }));
    } },
    { cue: 'medargue', load: async () => {
      const { createPanel } = await import('./panel.js');
      await open('panel', async () => createPanel({ light }));
    } },
    { cue: 'papers', load: async () => {
      const { createRange } = await import('./range.js');
      await open('range', async () => createRange({ papers, light }));
    } },
    { cue: 'pulse', load: async () => {
      const { createMachine } = await import('./machine.js');
      await open('machine', async () => createMachine({ stops, light }));
    } },
    { cue: 'tour', load: async () => {
      const { createGlobe } = await import('./globe.js');
      await open('globe', () => createGlobe({ light }));
    } },
    { cue: 'biosim', load: async () => {
      const { createRidge } = await import('./ridge.js');
      await open('ridge', () => createRidge({ light }));
    } },
    { cue: 'workshop', load: async () => {
      const { createWorkshop } = await import('./workshop.js');
      await open('workshop', () => createWorkshop({ items: bench, light }));
    } },
    { cue: 'teaching', load: async () => {
      const { createHelix } = await import('./helix.js');
      await open('helix', async () => createHelix({ light }));
    } },
  ];

  const missing = new Set(scenes.map(({ cue }) => cue));

  // Whoever starts in the middle of the page gets the scene there first.
  const distance = ({ cue }) => {
    const away = cues.top(cue) - state.head;
    return away < -view.height ? 1e6 - away : Math.abs(away);
  };
  const rest = (async () => {
    await started;
    while (scenes.length) {
      scenes.sort((a, b) => distance(a) - distance(b));
      const next = scenes.find(({ cue }) => cue === scenes[0].after) ?? scenes[0];
      scenes.splice(scenes.indexOf(next), 1);
      try {
        await next.load();
      } catch (error) {
        // One scene less; the page and the other scenes go on.
        console.warn('A scene could not be opened.', error);
      }
      missing.delete(next.cue);
    }
    schedule();
  })();

  return {
    state,
    acts,
    heartbeat,
    missing,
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
    /** Passes a wish on to an act, for example  tell('brain', 'think', 'left'). */
    tell(name, wish, value) {
      acts[name]?.[wish]?.(value);
      schedule();
    },
    play(on) {
      state.playing = on;
      before = performance.now();
      schedule();
    },
    wake: schedule,
    /** While the film plays by itself it is told exactly where it is; a page only scrolls by whole dots. */
    lead(position) {
      state.lead = position;
    },
    /** Whether the scenes that come into view next have arrived. */
    isReady: (position) => ![...missing].some((cue) => {
      const away = cues.top(cue) - position;
      return away > -view.height && away < view.height * 1.1;
    }),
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
