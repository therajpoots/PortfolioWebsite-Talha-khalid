import { turns } from './argument.json';
import { biosim, chapters, metrics, papers, pulse, workshop } from './content.js';
import { Cues } from './cues.js';
import { Deck } from './deck.js';
import { Narrator } from './narrator.js';
import { Player, RATES, asTime, dimTheLights } from './play.js';
import { mendPictures, mendTypefaces, part, patiently, pause, surely } from './surely.js';
import { FrameCounter, describeMachine } from './yours.js';

const root = document.documentElement;
const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const calmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

const cues = new Cues();
let film = null;
mendPictures();
mendTypefaces(() => remeasure());

/** Runs a task once, shortly before a chapter comes into view. */
function whenNear(selector, task) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    // Nothing on the page depends on these tasks; without them it shows what it came with.
    patiently(task);
  }, { rootMargin: '150% 0px' });
  observer.observe($(selector));
}

// ------------------------------------------------------------------ texts that hold still

const cards = $$('.beat').map((beat) => ({ card: $('.beat__card', beat), name: beat.dataset.cue }));
const panels = [
  { name: 'range', card: $('.range__panel') },
  ...$$('.walk').map((walk) => ({ name: walk.dataset.cue, card: $('.walk__panel', walk) })),
];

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
    const value = seen > 0.995 ? '' : seen.toFixed(3);
    // Only the look changes: the text stays reachable for the keyboard and for screen readers.
    if (card.style.opacity !== value) card.style.opacity = value;
  });
}

// ------------------------------------------------------------------ lists that follow the film

const AROUND = 3; // so many entries before and after the open one stay in sight

function followList({ cue, items, active, extra = 0, onChange }) {
  const total = items.length + extra;
  let current = -1;
  const set = (index) => {
    if (index === current) return;
    current = index;
    const first = clamp(index - AROUND, 0, Math.max(0, items.length - 1 - AROUND * 2));
    items.forEach((item, i) => {
      item.classList.toggle(active, i === index);
      item.classList.toggle('far', i < first || i > first + AROUND * 2);
      $('button', item).setAttribute('aria-expanded', String(i === index));
    });
    onChange?.(index);
  };
  items.forEach((item, i) => {
    const go = (behavior) => {
      player.pause();
      window.scrollTo({ top: cues.top(cue) + ((i + 0.5) / total) * cues.span(cue), behavior });
    };
    $('button', item).addEventListener('click', () => go(calmQuery.matches ? 'auto' : 'smooth'));
    // With the keyboard, entries that are folded away come up as soon as they have the focus.
    item.addEventListener('focusin', ({ target }) => {
      if (i !== current && target.matches(':focus-visible')) go('auto');
    });
  });
  /** Where the list stands, counted in entries. */
  return (position) => {
    const place = ((position - cues.top(cue)) / cues.span(cue)) * total;
    set(clamp(Math.floor(place), 0, items.length - 1));
    return place;
  };
}

const itemsOf = (cue) => $$(`[data-cue="${cue}"] .view`);
const paperNumber = $('[data-paper-number]');
const followPapers = followList({
  cue: 'range',
  items: $$('.summit'),
  active: 'summit--active',
  onChange(index) {
    paperNumber.textContent = index + 1;
  },
});
let stop = -1;
const followMachine = followList({
  cue: 'machine',
  items: itemsOf('machine'),
  active: 'view--active',
  onChange(index) {
    stop = index;
  },
});
const benchItems = itemsOf('workshop');
const followWorkshop = followList({ cue: 'workshop', items: benchItems, active: 'view--active' });

// ------------------------------------------------------------------ the cards

const videos = $$('.card video');
let tourVisible = false;
let screenIndex = 0;
const loadPosters = () => Promise.all(videos.map(async (video) => {
  if (video.poster) return;
  // Nobody tells when a poster gets lost, so it comes as a picture first.
  const picture = new Image();
  await surely(() => new Promise((resolve, reject) => {
    picture.onload = resolve;
    picture.onerror = reject;
    picture.src = video.dataset.poster;
  }));
  video.poster = video.dataset.poster;
}));
videos.forEach((video) => video.addEventListener('error', () => {
  // The recording got lost on the way. The next attempt starts from nothing.
  video.removeAttribute('src');
  pause(2500).then(playScreen);
}));
let curtain = 0;
let waiting = -1; // the recording that is about to begin
function playScreen() {
  videos.forEach((video, i) => {
    if (!video.paused && (i !== screenIndex || !tourVisible)) video.pause();
  });
  // To open a recording costs a few frames, so it waits until the page has come to rest. While the
  // film plays by itself the page never rests: then it waits until the card lies on the table.
  if (player.playing && tourVisible && waiting === screenIndex) return;
  clearTimeout(curtain);
  waiting = -1;
  const video = videos[screenIndex];
  if (!tourVisible || (video.src && !video.paused)) return;
  waiting = screenIndex;
  curtain = setTimeout(() => {
    waiting = -1;
    if (!video.src) video.src = video.dataset.src;
    if (!calmQuery.matches && film?.state.playing !== false) video.play().catch(() => {});
  }, player.playing ? 600 : 220);
}
const followTour = followList({
  cue: 'tour',
  items: itemsOf('tour'),
  active: 'view--active',
  extra: 1,
  onChange(index) {
    screenIndex = index;
    playScreen();
  },
});
new IntersectionObserver(([entry]) => {
  tourVisible = entry.isIntersecting;
  playScreen();
}, { rootMargin: '30% 0px' }).observe($('[data-deck="tour"]'));
whenNear('[data-cue="tour"]', loadPosters);

const tourDeck = new Deck($('[data-deck="tour"] .deck'), { fan: true });
const caseDeck = new Deck($('[data-deck="medargue"] .deck'));
const photoDecks = $$('[data-deck="workshop"] .deck').map((element) => ({
  deck: new Deck(element, { from: -1 }),
  step: Number(element.dataset.step),
}));
const portraitDeck = new Deck($('[data-deck="portrait"] .deck'), { from: -1 });
const decks = [tourDeck, caseDeck, portraitDeck, ...photoDecks.map(({ deck }) => deck)];

whenNear('[data-cue="machine"]', () => describeMachine($$('[data-yours]')));
const frames = new FrameCounter($('[data-yours="screen"]'));
const framesStop = pulse.parts.findIndex(({ id }) => id === 'screen');

const narrator = new Narrator($('#narrator'), cues);

/** What is being said at the table of MedArgue, for everybody who has the sound off. */
const caption = $('#caption');
let saying;
function showCaption() {
  const time = film.acts.panel?.heard.debate ?? 0;
  const turn = turns.findLast(({ from, to }) => time >= from && time < to + 0.5);
  if (turn === saying) return;
  saying = turn;
  caption.classList.toggle('caption--on', Boolean(turn));
  if (!turn) return;
  caption.classList.toggle('caption--against', turn.against === 1);
  caption.textContent = turn.says;
}

/** The text field under Bolo's orb: word by word what it hears, and then what it writes. */
const field = $('#field');
const fieldText = $('#field-text');
const sentenceButtons = $$('[data-sentence]');
let dictated = '';
function showDictation(position) {
  const heard = film.acts.voice?.heard;
  if (!heard) return;
  const seen = (ramp(cues.at('bolo', -0.3), cues.at('bolo', 0), position) * (1 - ramp(cues.at('bolo', 1.05), cues.at('bolo', 1.4), position))).toFixed(3);
  if (field.style.opacity !== seen) field.style.opacity = seen;
  const now = `${heard.id} ${heard.stage} ${heard.text}`;
  if (now === dictated) return;
  dictated = now;
  field.dataset.stage = heard.stage;
  fieldText.textContent = heard.text;
  sentenceButtons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.sentence === heard.id)));
}

/** The three signals of UPEC run while its device is open. */
let traces = null;
whenNear('[data-cue="upec"]', async () => {
  const { Traces } = await part('film/traces.js', () => import('./film/traces.js'));
  traces ??= new Traces($('#traces'));
  await traces.load();
});
function trace(position) {
  if (!traces) return;
  traces.draw(film.heartbeat, ramp(cues.at('upec', 0.12), cues.at('upec', 0.4), position) * (1 - ramp(cues.at('upec', 1), cues.at('upec', 1.35), position)));
}

/** Runs with every frame of the film. */
function withEveryFrame(position, delta) {
  // The very first picture is drawn before the film is handed over.
  if (film) {
    followFiduwave(position);
    sound?.follow(position, delta);
    trace(position);
    showCaption();
    showDictation(position);
  }
  if (calmQuery.matches) return;
  narrator.follow(position);
  deal(position);
  // Two stops earlier it begins to count, so that there is something to show.
  if (stop >= framesStop - 2 && stop <= framesStop) frames.tick(performance.now());
  else frames.rest();
}

/** Deals the cards. `position` is the playhead of the film, which follows the scroll softly. */
function deal(position) {
  const tour = ((position - cues.top('tour')) / cues.span('tour')) * (videos.length + 1);
  const talk = (position - cues.top('medargue')) / cues.span('medargue');
  const bench = ((position - cues.top('workshop')) / cues.span('workshop')) * benchItems.length;
  if (calmQuery.matches || root.classList.contains('no-film')) {
    tourDeck.lay(screenIndex);
    caseDeck.lay(0);
    portraitDeck.lay(0);
    photoDecks.forEach(({ deck, step }) => deck.lay(Math.floor(bench) === step ? 0 : -1));
    return;
  }
  tourDeck.update(tour);
  // The debate comes first, then its picture.
  caseDeck.update((talk - 0.42) * 1.7);
  photoDecks.forEach(({ deck, step }) => deck.update((bench - step - 0.2) * 1.75));
  // The portrait lands while it scrolls into the picture, and stays on the page.
  portraitDeck.update(Math.min(0.7, ((position + cues.view - portraitDeck.top) / cues.view) * 1.15 - 0.6));
}

// ------------------------------------------------------------------ chapters and the playhead

const bar = $('#bar');
const chapterLinks = $$('[data-chapter]');
const playhead = $('#playhead');
const reel = $$('[data-reel]').map((segment) => ({ segment, id: segment.dataset.reel }));
let chapter = '';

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
const playedRing = $('#playhead-done');
playedRing.setAttribute('d', superellipse(28, 24));

let last = 0; // where the page was, for the moment the window changes its size
function follow(position = window.scrollY) {
  last = position;
  reveal(position);
  followPapers(position);
  followMachine(position);
  followTour(position);
  if (tourVisible) playScreen();
  followWorkshop(position);
  if (!film || calmQuery.matches) deal(position);

  const current = cues.section(position);
  if (current.id !== chapter) {
    chapter = current.id;
    chapterLinks.forEach((link) => link.setAttribute('aria-current', String(link.dataset.chapter === chapter)));
    [bar, playhead].forEach((element) => {
      element.dataset.grade = current.grade;
    });
  }
  reel.forEach((part) => {
    const { from, to } = cues.stretch(part.id);
    const seen = clamp((position - from) / (to - from)).toFixed(3);
    if (seen === part.seen) return;
    part.seen = seen;
    part.segment.style.setProperty('--part', seen);
  });
  bar.classList.toggle('bar--opening', position < cues.view * 0.55);
  playhead.classList.toggle('playhead--opening', position < cues.view * 0.4);
  const missing = (1 - clamp(position / Math.max(1, cues.length))).toFixed(3);
  if (playedRing.style.strokeDashoffset !== missing) playedRing.style.strokeDashoffset = missing;
}

let ticking = false;
let scrolled = 0;
window.addEventListener('scroll', () => {
  // To ask for it later in the frame would cost a layout.
  scrolled = window.scrollY;
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    follow(scrolled);
  });
}, { passive: true });

function remeasure() {
  cues.measure();
  decks.forEach((deck) => deck.measure());
  if (player.track) player.lay();
  measureFilm();
  traces?.measure();
  film?.resize();
  sound?.lay();
  follow();
}
window.addEventListener('load', remeasure);
document.fonts.ready.then(remeasure);

// The film is 100lvh high. On phones the address bar comes and goes while one scrolls: that changes the
// window, but not this height and nothing on the page. Every other change moves everything.
const screenElement = $('#film');
const sizeOfScreen = () => `${window.innerWidth} x ${screenElement.clientHeight}`;
let size = sizeOfScreen();
window.addEventListener('resize', () => {
  if (sizeOfScreen() === size) return;
  size = sizeOfScreen();
  // Some phones shrink the page for their keyboard. Then the browser itself keeps the field in sight.
  if (document.activeElement?.matches('input')) {
    remeasure();
    return;
  }
  // In full screen, or with the phone turned, the same words stay in front of the reader.
  const place = cues.remember(last);
  cues.measure();
  const position = Math.round(cues.find(place));
  window.scrollTo({ top: position, behavior: 'instant' });
  film?.lead(null);
  if (!calmQuery.matches) film?.cut(position);
  remeasure();
});

// Whoever moves with the keyboard wants to see where: the film goes to the words with the focus.
document.addEventListener('focusin', ({ target }) => {
  const name = target.closest('.beat')?.dataset.cue;
  if (!name || !target.matches(':focus-visible')) return;
  const [first, last] = [cues.at(name, 0), cues.at(name, 1)];
  if (window.scrollY < first - 1 || window.scrollY > last + 1) window.scrollTo({ top: Math.ceil(first), behavior: 'auto' });
});

// ------------------------------------------------------------------ the film plays by itself

const idle = window.requestIdleCallback ?? ((task) => setTimeout(task, 60));
const player = new Player({
  cues,
  calm: () => calmQuery.matches,
  isLoud: () => audible,
  isReady: (position) => film?.isReady(position) ?? false,
  wake: () => film?.wake(),
  onStep: showTime,
  onChange: showPlayer,
});

// The controls go while somebody only watches, and a clear pane keeps the pointer out of the picture.
const lights = dimTheLights({
  isOn: () => player.playing && !player.stopping,
  onChange(dark) {
    root.classList.toggle('cinema', dark);
    $('#hush').hidden = !dark;
  },
});

// A local replay uses the same playhead as the film and stops on the comparison.
const fwReplay = $('#fw-replay');
const fwTest = $('#fw-test');
const fwSteps = $$('[data-fw-step]');
const fwNotes = $$('.fw-note');
let fwStep = -1;
let fwPlaying = false;
let fwOpen = false;
let fwSeen = false;
function setEyes(open) {
  fwOpen = open;
  fwTest.setAttribute('aria-pressed', String(open));
  fwTest.textContent = open ? 'Close eyes' : 'Open eyes';
  film?.tell('fiduwave', 'setEyes', open);
  fwNotes[3].querySelector('h3').textContent = open ? 'The peak almost disappears.' : 'The peak returns.';
  fwNotes[3].querySelector('p').textContent = open
    ? 'I run the same pipeline with eyes open. At 10 Hz, power is about 72 times lower in this recording. Same electrode, same scale.'
    : 'Back to the first recording. The 10 Hz peak stands out again. Compare the two runs without changing the scale.';
}
function followFiduwave(position) {
  if (!film?.acts.fiduwave) return;
  const fraction = (position - cues.top('fiduwave')) / cues.span('fiduwave');
  if (fwPlaying && (fraction >= 0.95 || window.scrollY >= cues.at('fiduwave', 0.96) || (calmQuery.matches && player.clock >= player.moment(cues.at('fiduwave', 0.95))))) {
    player.pause();
  }
  const step = Math.min(3, Math.floor(clamp(fraction) * 4));
  if (fraction >= -0.15 && fraction <= 1.15) {
    const fill = Math.round(clamp(fraction) * 400);
    if (fwReplay.dataset.fill !== String(fill)) {
      fwReplay.dataset.fill = String(fill);
      fwSteps.forEach((button, i) => button.style.setProperty('--progress', `${clamp(fill - 100*i, 0, 100)}%`));
    }
  }
  if (step === fwStep) return;
  fwStep = step;
  if (fraction >= 0.1) fwSeen = true;
  if (step < 3 && fwOpen) setEyes(false);
  if (step === 3) setEyes(true);
  fwNotes.forEach((note, i) => note.classList.toggle('is-current', step === i));
  fwSteps.forEach((button, i) => button.setAttribute('aria-current', String(step === i)));
  if (!fwPlaying) fwReplay.textContent = fwSeen ? 'Replay story' : 'Play story';
}
window.addEventListener('fiduwave-ready', () => {
  root.classList.add('fw-ready');
  remeasure();
  followFiduwave(window.scrollY);
});
function seekStory(fraction) {
  player.pause();
  const position = cues.at('fiduwave', fraction);
  window.scrollTo({ top: position, behavior: 'instant' });
  film?.cut(position);
  followFiduwave(position);
}
fwSteps.forEach((button, i) => button.addEventListener('click', () => seekStory((i + 0.5) / 4)));
fwTest.addEventListener('click', () => {
  const target = !fwOpen;
  seekStory(0.9);
  setEyes(target);
});
fwReplay.addEventListener('click', () => {
  if (fwPlaying) {
    player.pause();
    return;
  }
  setEyes(false);
  seekStory(0.02);
  fwPlaying = true;
  fwSeen = true;
  fwReplay.textContent = 'Stop story';
  fwReplay.classList.add('fw-running');
  player.play();
});

const ring = $('#play');
const rate = $('#rate');
const left = $('#left');
function showTime(position) {
  film?.lead(position);
  const time = position === null ? '' : asTime(player.left);
  if (left.textContent !== time) left.textContent = time;
}

function showPlayer() {
  if (fwPlaying && !player.playing) {
    fwPlaying = false;
    fwReplay.textContent = 'Replay story';
    fwReplay.classList.remove('fw-running');
  }
  const plays = player.playing && !player.stopping;
  const label = plays ? 'Pause the film' : 'Play the film';
  root.classList.toggle('playing', plays);
  ring.setAttribute('aria-label', label);
  ring.title = label;
  rate.textContent = `${player.rate}×`;
  rate.setAttribute('aria-label', `Speed of the film: ${player.rate} times`);
  lights();
}

/** The length of the film depends on the size of the window. It is only read when there is time. */
let measuring = false;
function measureFilm() {
  if (measuring) return;
  measuring = true;
  idle(() => {
    measuring = false;
    player.read();
    $('[data-length]').textContent = `${Math.round(player.length / 60)} min`;
  }, { timeout: 1500 });
}

$$('[data-play]').forEach((button) => button.addEventListener('click', ({ detail }) => {
  player.toggle();
  // After a click with the mouse the space bar belongs to the page again, and not to this button.
  if (detail > 0) button.blur();
  // A film has sound, unless somebody has switched it off before.
  if (player.playing && !audible && !silenced() && film?.state.playing !== false) setSound(true);
}));
rate.addEventListener('click', () => player.setRate(RATES[(RATES.indexOf(player.rate) + 1) % RATES.length]));

// ------------------------------------------------------------------ the sound

const soundButton = $('#sound');
const hearButton = $('#hear');
let audible = false;  // what the button says
let sound = null;     // the studio, once it has loaded
let context = null;
let loading = null;
let filmStarted;
const filmReady = new Promise((resolve) => {
  filmStarted = resolve;
});
const silenced = () => {
  try {
    return localStorage.getItem('sound') === 'off';
  } catch {
    return false;
  }
};

function showSound() {
  soundButton.setAttribute('aria-pressed', String(audible));
  hearButton.textContent = audible ? 'Mute' : 'Hear it';
}

async function loadSound() {
  const [{ createSound }] = await Promise.all([part('sound/index.js', () => import('./sound/index.js')), filmReady]);
  sound = await createSound({
    context, film, cues, narrator, lists: { range: papers.length, machine: pulse.parts.length, tour: pulse.views.length + 1 },
  });
}

async function setSound(on) {
  audible = on;
  showSound();
  if (player.track) player.lay();
  try {
    localStorage.setItem('sound', on ? 'on' : 'off');
  } catch { /* storage is off */ }
  if (!on) {
    sound?.turn(false);
    return;
  }
  // Browsers only allow sound that a click asked for, so the click itself has to open it.
  context ??= new AudioContext();
  context.resume();
  loading ??= loadSound();
  try {
    await loading;
    sound.turn(audible);
  } catch (error) {
    console.warn('There is no sound here.', error);
    loading = null;
    audible = false;
    showSound();
  }
}
[soundButton, hearButton].forEach((button) => button.addEventListener('click', () => setSound(!audible)));
document.addEventListener('visibilitychange', () => sound?.rest(document.hidden || !film.state.playing));

// ------------------------------------------------------------------ menu, copy, contact

const menu = $('#menu');
const menuButton = $('.bar__menu');
function toggleMenu(open) {
  if (open) player.pause();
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

$$('.more').forEach((button) => {
  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') !== 'true';
    if (open) player.pause();
    button.setAttribute('aria-expanded', String(open));
    button.textContent = open ? 'Less' : 'More';
    button.closest('.beat__card').classList.toggle('beat__card--open', open);
  });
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

// Email and WhatsApp open behind a picture that only people can read, see src/contact.js.
$('#reach-open').addEventListener('click', async ({ currentTarget }) => {
  if (currentTarget.getAttribute('aria-expanded') === 'true') return;
  currentTarget.setAttribute('aria-expanded', 'true');
  try {
    const { openGate } = await part('contact.js', () => import('./contact.js'));
    openGate();
    remeasure();
  } catch {
    // Lost on the way: the button works again.
    currentTarget.setAttribute('aria-expanded', 'false');
  }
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

/** What the daily job last read, see tools/update-papers.mjs. */
const liveNumbers = () => remembered('numbers', 3, () => getJson(metrics.live));

/** Citations, h-index and the counts of the papers. */
async function refreshCitations() {
  const numbers = await liveNumbers();
  if (!(numbers.updated > metrics.updated)) return;
  $$('[data-number]').forEach((element) => {
    element.textContent = numbers[element.dataset.number] ?? element.textContent;
  });
  const readOn = new Date(numbers.scholar ?? numbers.updated);
  $('[data-read-on]').textContent = readOn.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  papers.forEach(({ doi, cited }) => {
    const count = Math.max(cited, numbers.cited[doi] ?? 0);
    const element = $(`[data-cited="${doi}"]`);
    element.textContent = count;
    element.parentElement.hidden = count === 0;
  });
}

/** The big numbers count up to their value when they come into sight. */
function countUp() {
  if (calmQuery.matches) return;
  $$('[data-number]').forEach((element) => {
    const goal = Number(element.textContent);
    const start = performance.now();
    const step = (now) => {
      const t = clamp((now - start) / 1100);
      // Somebody may have brought a newer number in the meantime.
      if (t < 1) {
        element.textContent = Math.round(goal * (1 - (1 - t) ** 4));
        requestAnimationFrame(step);
      } else {
        element.textContent = goal;
      }
    };
    requestAnimationFrame(step);
  });
}

/** The newest versions of Pulse and Bolo. */
async function refreshVersions() {
  const numbers = await liveNumbers();
  ['pulse', 'bolo'].forEach((name) => {
    if (numbers[name]) $(`[data-${name}-version]`).textContent = numbers[name];
  });
}

const numbersReady = new Promise((resolve) => {
  whenNear('#papers', () => refreshCitations().finally(resolve));
});
new IntersectionObserver(([entry], observer) => {
  if (!entry.isIntersecting) return;
  observer.disconnect();
  numbersReady.then(countUp);
}, { threshold: 0.6 }).observe($('.numbers'));
whenNear('#pulse', refreshVersions);
whenNear('#bolo', refreshVersions);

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
  const { createFilm } = await part('film/index.js', () => import('./film/index.js'));
  const leadText = $('#strip-lead');
  const rateText = $('#strip-rate');
  const calm = calmQuery.matches;
  film = await createFilm({
    canvas: $('#film-canvas'),
    stripCanvas: $('#strip-canvas'),
    cues,
    papers: papers.map(({ doi, factor }) => ({ doi, factor })),
    stops: pulse.parts.map(({ id }) => id),
    bench: workshop.items.map(({ id }) => id),
    calm,
    onTick: (now) => player.step(now),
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
    onFrame: withEveryFrame,
  });
  filmStarted();

  $$('main > .act:not(.act--credits)').forEach((act) => film.grab(act));
  pressOne(document, 'data-rhythm', (name) => film.rhythm(name));
  pressOne(document, 'data-montage', (count) => film.tell('brain', 'wear', count));
  pressOne(document, 'data-hand', (hand) => film.tell('brain', 'think', hand));
  pressOne(document, 'data-grip', (grip) => film.tell('brain', 'grip', grip));
  pressOne(document, 'data-signal', (name) => film.tell('ridge', 'show', name));
  pressOne(document, 'data-noise', (name) => film.tell('ridge', 'spoil', name));
  pressOne(document, 'data-sentence', (id) => film.tell('voice', 'speak', id));
  $$('[data-wish]').forEach((button) => {
    button.addEventListener('click', () => film.tell(...button.dataset.wish.split(' ')));
  });
  film.rest.then(() => film.tell('ridge', 'show', biosim.signals[0].id));

  // The heart, the recordings and everything else that moves without the scroll, and what one hears of it.
  const [holdButton, holdInMenu] = [$('#motion'), $('#menu-motion')];
  const setMotion = (moves) => {
    holdButton.setAttribute('aria-pressed', String(!moves));
    hearButton.hidden = !moves;
    holdInMenu.textContent = moves ? 'Hold the scenes still' : 'Let the scenes move';
    film.play(moves);
    sound?.rest(!moves);
    playScreen();
  };
  [holdButton, holdInMenu].forEach((button) => button.addEventListener('click', () => setMotion(!film.state.playing)));
  setMotion(!calm);
  // For tests from the console.
  window.theFilm = Object.assign(film, { player });
  // Somebody may have pressed play before it was here.
  film.wake();
}

/** A lost file may come the next time. A browser that cannot show the film never will. */
async function openFilm() {
  try {
    await startFilm();
  } catch (error) {
    if (error.lost) {
      await pause(3000);
      openFilm();
      return;
    }
    console.warn('The film cannot play here, the page works without it.', error);
    root.classList.add('no-film');
    remeasure();
  }
}

// Whoever is faster than the connection sees that something is still on its way.
const waitingSign = $('#waiting');
let empty = 0;
const watch = setInterval(() => {
  const isReady = film ? film.isReady(last) : last < cues.view * 0.4;
  empty = isReady ? 0 : empty + 1;
  waitingSign.hidden = empty < 2;
  if (root.classList.contains('no-film') || film?.missing.size === 0) {
    clearInterval(watch);
    waitingSign.hidden = true;
  }
}, 400);

if (window.scrollY > cues.view * 0.5) $('#film').classList.add('film--late');
follow();
idle(openFilm, { timeout: 400 });
