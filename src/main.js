import { biosim, chapters, papers, person, pulse } from './content.js';
import { Cues } from './cues.js';

const root = document.documentElement;
const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const calmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

const cues = new Cues();
let film = null;

/** Runs a task once, shortly before a chapter comes into view. */
function whenNear(selector, task) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    // Nothing on the page depends on these tasks; without them it shows what it came with.
    Promise.resolve().then(task).catch(() => {});
  }, { rootMargin: '150% 0px' });
  observer.observe($(selector));
}

// ------------------------------------------------------------------ texts that hold still

const cards = $$('.beat').map((beat) => ({ beat, card: $('.beat__card', beat), name: beat.dataset.cue }));
const panels = ['range', 'tour'].map((name) => ({ name, card: $(`.${name}__panel`) }));
const panelNames = new Set(panels.map(({ name }) => name));

const besideText = window.matchMedia('(min-width: 900px)');
const ramp = (low, high, value) => {
  const t = clamp((value - low) / (high - low));
  return t * t * (3 - 2 * t);
};

const stripElement = $('#strip');

function reveal(position) {
  const strip = (1 - ramp(0.03, 0.36, position / cues.view)).toFixed(3);
  if (stripElement.style.opacity !== strip) stripElement.style.opacity = strip;
  [...cards, ...panels].forEach(({ card, name }) => {
    const before = (cues.at(name, 0) - position) / cues.view;
    const after = (position - cues.at(name, 1)) / cues.view;
    let seen = 1 - Math.max(ramp(0.12, 0.62, before), ramp(0.02, 0.5, after));
    if (name === 'contact') seen = 1 - ramp(0.12, 0.62, before);
    if (name === 'artery') seen *= 1 - ramp(0.42, 0.6, (position - cues.top(name)) / cues.span(name));
    if (name === 'title') seen = 1 - ramp(0.02, 0.42, (position - cues.top(name)) / cues.view);
    else if (!besideText.matches && !panelNames.has(name)) seen = 1;
    const value = seen > 0.995 ? '' : seen.toFixed(3);
    // Only the look changes: the text stays reachable for the keyboard and for screen readers.
    if (card.style.opacity !== value) card.style.opacity = value;
  });
}

// ------------------------------------------------------------------ lists that follow the film

function followList({ cue, items, active, onChange }) {
  let current = -1;
  const set = (index) => {
    if (index === current) return;
    current = index;
    items.forEach((item, i) => {
      item.classList.toggle(active, i === index);
      $('button', item).setAttribute('aria-expanded', String(i === index));
    });
    onChange?.(index);
  };
  items.forEach((item, i) => {
    $('button', item).addEventListener('click', () => {
      const top = cues.top(cue) + ((i + 0.5) / items.length) * cues.span(cue);
      window.scrollTo({ top, behavior: calmQuery.matches ? 'auto' : 'smooth' });
    });
  });
  return (position) => {
    const part = (position - cues.top(cue)) / cues.span(cue);
    set(clamp(Math.floor(part * items.length), 0, items.length - 1));
    return part;
  };
}

const followPapers = followList({ cue: 'range', items: $$('.summit'), active: 'summit--active' });

const screens = $$('.monitor__screen');
let tourVisible = false;
let screenIndex = 0;
function loadPosters() {
  screens.forEach((screen) => {
    const video = $('video', screen);
    if (!video.poster) video.poster = video.dataset.poster;
  });
}
function playScreen() {
  screens.forEach((screen, i) => {
    const video = $('video', screen);
    screen.classList.toggle('monitor__screen--active', i === screenIndex);
    if (i === screenIndex && tourVisible) {
      if (!video.src) video.src = video.dataset.src;
      if (!calmQuery.matches && film?.state.playing !== false) video.play().catch(() => {});
    } else {
      video.pause();
    }
  });
}
const followTour = followList({
  cue: 'tour',
  items: $$('.view'),
  active: 'view--active',
  onChange(index) {
    screenIndex = index;
    playScreen();
  },
});
const monitor = $('.monitor');
new IntersectionObserver(([entry]) => {
  tourVisible = entry.isIntersecting;
  playScreen();
}, { rootMargin: '30% 0px' }).observe(monitor);
whenNear('#pulse', loadPosters);

// ------------------------------------------------------------------ chapters and the playhead

const bar = $('#bar');
const chapterLinks = $$('[data-chapter]');
const labels = new Map(chapters.map(({ id, label }) => [id, label]));
const playhead = $('#playhead');
const chapterName = $('#playhead-chapter');
let chapter = '';
let tilt = -1;

// A superellipse, |x|^4 + |y|^4 = r^4, like every corner on the page.
function superellipse(center, radius, exponent = 4) {
  const points = [];
  for (let i = 0; i <= 96; i += 1) {
    const angle = (i / 96) * Math.PI * 2 - Math.PI / 2;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const reach = radius / (Math.abs(c) ** exponent + Math.abs(s) ** exponent) ** (1 / exponent);
    points.push(`${(center + c * reach).toFixed(2)} ${(center + s * reach).toFixed(2)}`);
  }
  return `M${points.join('L')}Z`;
}
$('#playhead-track').setAttribute('d', superellipse(28, 24));
$('#playhead-done').setAttribute('d', superellipse(28, 24));

function follow() {
  const position = window.scrollY;
  reveal(position);
  followPapers(position);
  const tour = followTour(position);
  const settle = calmQuery.matches ? 0 : 1 - ramp(-0.12, 0.1, tour);
  if (settle !== tilt) {
    tilt = settle;
    monitor.style.setProperty('--tilt-x', `${(settle * 24).toFixed(2)}deg`);
    monitor.style.setProperty('--tilt-y', `${(settle * -16).toFixed(2)}deg`);
    monitor.style.setProperty('--grow', (1 - settle * 0.16).toFixed(3));
  }

  const current = cues.section(position);
  if (current.id !== chapter) {
    chapter = current.id;
    chapterName.textContent = labels.get(chapter);
    chapterLinks.forEach((link) => link.setAttribute('aria-current', String(link.dataset.chapter === chapter)));
    root.dataset.grade = current.grade;
  }
  bar.classList.toggle('bar--opening', position < cues.view * 0.55);
  playhead.classList.toggle('playhead--opening', position < cues.view * 0.4);
  playhead.style.setProperty('--played', clamp(position / Math.max(1, cues.length)).toFixed(4));
}

let ticking = false;
window.addEventListener('scroll', () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    follow();
  });
}, { passive: true });

let width = window.innerWidth;
let height = window.innerHeight;
function remeasure(force) {
  // On phones the address bar changes the height while scrolling; that alone is no reason to cut.
  if (!force && window.innerWidth === width && Math.abs(window.innerHeight - height) < 140) return;
  width = window.innerWidth;
  height = window.innerHeight;
  cues.measure();
  film?.resize();
  follow();
}
window.addEventListener('resize', () => remeasure(false));
window.addEventListener('load', () => remeasure(true));
document.fonts.ready.then(() => remeasure(true));

// ------------------------------------------------------------------ menu, copy, mail

const menu = $('#menu');
const menuButton = $('.bar__menu');
function toggleMenu(open) {
  menu.hidden = !open;
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.textContent = open ? 'Close' : 'Menu';
}
menuButton.addEventListener('click', () => toggleMenu(menu.hidden));
menu.addEventListener('click', (event) => {
  if (event.target.closest('a')) toggleMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !menu.hidden) {
    toggleMenu(false);
    menuButton.focus();
  }
});

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

$$('[data-copy]').forEach((button) => {
  const label = button.textContent;
  button.addEventListener('click', async () => {
    const source = document.getElementById(button.dataset.copy);
    if (await copy(source.textContent)) {
      button.textContent = 'Copied';
    } else {
      const range = document.createRange();
      range.selectNodeContents(source);
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
      button.textContent = 'Selected';
    }
    setTimeout(() => {
      button.textContent = label;
    }, 1800);
  });
});

$('#mail').addEventListener('click', async (event) => {
  const address = `${person.mail.user}@${person.mail.host}`;
  const line = $('#mail-line');
  const link = document.createElement('a');
  link.href = `mailto:${address}`;
  link.textContent = address;
  const note = document.createElement('span');
  note.className = 'mail__state';
  line.replaceChildren(link, note);
  if (await copy(address)) note.textContent = 'Copied to your clipboard';
  event.target.textContent = 'Copy it again';
});

// ------------------------------------------------------------------ numbers that stay current

async function remembered(key, hours, load) {
  try {
    const kept = JSON.parse(localStorage.getItem(key));
    if (kept && Date.now() - kept.when < hours * 3.6e6) return kept.value;
  } catch { /* nothing kept */ }
  const value = await load();
  try {
    localStorage.setItem(key, JSON.stringify({ when: Date.now(), value }));
  } catch { /* storage is off */ }
  return value;
}

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

async function refreshCitations() {
  const list = papers.map(({ doi }) => `doi:${doi}`).join(',');
  const counts = await remembered('citations', 24, async () => {
    const { message } = await getJson(
      `https://api.crossref.org/works?filter=${list}&select=DOI,is-referenced-by-count&rows=${papers.length}`,
    );
    return Object.fromEntries(message.items.map((item) => [item.DOI.toLowerCase(), item['is-referenced-by-count']]));
  });
  let total = 0;
  papers.forEach(({ doi, cited }) => {
    const count = Math.max(cited, counts[doi.toLowerCase()] ?? 0);
    total += count;
    $$(`[data-cited="${doi}"]`).forEach((element) => {
      element.textContent = count;
    });
  });
  $$('[data-cited-total]').forEach((element) => {
    element.textContent = total;
  });
}

async function refreshPulse() {
  const tag = await remembered('pulse-version', 6, async () => {
    const release = await getJson(`${pulse.repository.replace('github.com', 'api.github.com/repos')}/releases/latest`);
    return release.tag_name;
  });
  if (/^v?\d+(\.\d+)+$/.test(tag)) {
    $$('[data-pulse-version]').forEach((element) => {
      element.textContent = tag.replace(/^v/, '');
    });
  }
}

whenNear('#papers', refreshCitations);
whenNear('#pulse', refreshPulse);

// ------------------------------------------------------------------ the film

function pressOne(group, attribute, act) {
  const buttons = $$(`[${attribute}]`, group);
  buttons.forEach((button) => {
    button.addEventListener('click', () => {
      buttons.forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
      act(button.getAttribute(attribute));
    });
  });
}

function hasWebGL() {
  try {
    return Boolean(window.WebGL2RenderingContext && document.createElement('canvas').getContext('webgl2'))
      && 'DecompressionStream' in window;
  } catch {
    return false;
  }
}

async function startFilm() {
  if (!hasWebGL()) throw new Error('WebGL 2 is not available');
  const { createFilm } = await import('./film/index.js');
  const leadText = $('#strip-lead');
  const rateText = $('#strip-rate');
  const calm = calmQuery.matches;
  film = await createFilm({
    canvas: $('#film-canvas'),
    stripCanvas: $('#strip-canvas'),
    cues,
    factors: papers.map(({ factor }) => factor),
    calm,
    onLead(label, rate) {
      if (leadText.textContent !== label) leadText.textContent = label;
      if (rateText.textContent !== String(rate)) rateText.textContent = rate;
    },
    onReady() {
      $('#film').classList.add('film--playing');
    },
    onCut(cutting) {
      $('#film').classList.toggle('film--cutting', cutting);
    },
  });

  film.grab($('#top'), () => true);
  film.grab($('#contact'), () => true);
  pressOne(document, 'data-rhythm', (name) => film.rhythm(name));
  pressOne(document, 'data-montage', (count) => film.wear(Number(count)));
  pressOne(document, 'data-hand', (hand) => film.think(hand));
  pressOne(document, 'data-signal', (name) => film.signal(name));
  film.rest.then(() => film.think('left'));
  film.rest.then(() => film.signal(biosim.signals[0].id));

  const motion = $('#motion');
  const setMotion = (playing) => {
    motion.setAttribute('aria-pressed', String(!playing));
    motion.setAttribute('aria-label', playing ? 'Pause the motion' : 'Play the motion');
    film.play(playing);
    playScreen();
  };
  motion.addEventListener('click', () => setMotion(!film.state.playing));
  setMotion(!calm);
  window.theFilm = film;
}

if (window.scrollY > cues.view * 0.5) $('#film').classList.add('film--late');
follow();
const idle = window.requestIdleCallback ?? ((task) => setTimeout(task, 60));
idle(() => {
  startFilm().catch((error) => {
    console.warn('The film cannot play here, the page works without it.', error);
    root.classList.add('no-film');
    remeasure(true);
  });
}, { timeout: 400 });
