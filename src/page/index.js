// Turns src/content.js into the HTML of the page. Runs at build time (see vite.config.js),
// so the finished page is readable before, and without, any JavaScript.

import argument from '../argument.json' with { type: 'json' };
import dictation from '../dictation.json' with { type: 'json' };
import {
  artery, biosim, bolo, brain, chapters, colophon, contact, credits, heart, metrics, narrator, opening, papers,
  papersIntro, papersOutro, person, pulse, rhythms, site, teaching, workshop,
} from '../content.js';
import { html } from './html.js';

const external = html`target="_blank" rel="noopener"`;

const paragraphs = (text) => text.map((part) => html`<p>${part}</p>`);

const skills = (list) => html`
  <p class="took"><span class="took__label">Skills</span> ${list.join(', ')}</p>`;

/** The narrator between two chapters: a sentence that leads to the next cue, see src/narrator.js. */
const line = (cue) => html`
  <p class="line" data-cue="to-${cue}"><span class="line__words">${narrator[cue].split(/(?<=[.?!]) /).map((sentence) => html`<span>${sentence}</span> `)}</span></p>`;

/** What a project is, under its name. */
const what = (words) => words && html`<p class="what">${words}</p>`;

const textLink = ({ href, label }) => html`<a class="link" href="${href}" ${external}>${label}</a>`;

const suit = html`<svg class="card__suit" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.6C5.9 15.6 2.6 12.3 2.6 8.4c0-3 2.2-5.1 4.9-5.1 1.9 0 3.5 1 4.5 2.8 1-1.8 2.6-2.8 4.5-2.8 2.7 0 4.9 2.1 4.9 5.1 0 3.9-3.3 7.2-9.4 12.2z"></path></svg>`;

/** A picture as a playing card: its face with rank and suit, and a back drawn in contour lines. */
const card = ({ rank, title, media, index = 0, ratio }) => html`
  <figure class="card" data-index="${index}" style="--ratio: ${ratio.toFixed(4)}">
    <div class="card__face">
      <p class="card__head"><span class="card__rank" aria-hidden="true">${rank}${suit}</span><span class="card__title">${title}</span></p>
      ${media}
      <i class="card__shade"></i>
    </div>
    <div class="card__back" aria-hidden="true">${suit}</div>
  </figure>`;

function header() {
  return html`
    <header class="bar" id="bar">
      <a class="bar__name" href="#top">${person.name}</a>
      <nav class="bar__nav" aria-label="Chapters">
        ${chapters.filter((chapter) => chapter.nav).map((chapter) => html`
          <a href="#${chapter.id}" data-chapter="${chapter.id}">${chapter.label}</a>`)}
      </nav>
      <a class="button button--small" href="${person.cv}" download>CV</a>
      <button class="bar__menu" type="button" aria-expanded="false" aria-controls="menu">Menu</button>
      <div class="reel" aria-hidden="true">${chapters.map(({ id }) => html`<i data-reel="${id}"></i>`)}</div>
    </header>
    <div class="menu" id="menu" hidden>
      <nav aria-label="Chapters, menu">
        ${chapters.map((chapter) => html`<a href="#${chapter.id}">${chapter.label}</a>`)}
      </nav>
      <p class="actions">
        <a class="button" href="${person.cv}" download>Download CV</a>
        <button class="button button--quiet" type="button" id="menu-motion" data-needs-film>Hold the scenes still</button>
      </p>
    </div>`;
}

function title() {
  return html`
    <section class="act act--title" id="top" data-grade="heart" aria-label="Opening">
      <div class="beat" data-cue="title" style="--length: 1.45">
        <div class="beat__card beat__card--title">
          <h1 class="name" aria-label="${person.name}">
            ${person.name.split(' ').map((word) => html`<span class="name__word" aria-hidden="true">${word}</span>`)}
          </h1>
          <p class="lead">${opening.lead}</p>
          <p class="actions">
            <button class="button button--play" type="button" data-play data-needs-film>
              <svg viewBox="0 0 13 17" aria-hidden="true"><path d="M0 0v17l13-8.5z"></path></svg>
              Play the film <span class="button__length" data-length></span>
            </button>
            <a class="button button--quiet" href="${person.cv}" download>Download CV</a>
            <a class="button button--quiet button--wide-only" href="#credits">Skip to the credits</a>
          </p>
        </div>
      </div>
      <div class="strip" id="strip">
        <canvas class="strip__canvas" id="strip-canvas" aria-hidden="true"></canvas>
        <div class="strip__panel">
          <div class="strip__line">
            <p class="strip__reading" aria-live="off">
              <span id="strip-lead">V4</span> <span id="strip-rate">73</span> bpm
            </p>
            <button type="button" class="link" id="hear">Hear it</button>
          </div>
          <div class="choice" role="group" aria-label="Heart rhythm">
            ${rhythms.map((rhythm, index) => html`
              <button type="button" data-rhythm="${rhythm.id}" aria-pressed="${index === 0 ? 'true' : 'false'}">${rhythm.label}</button>`)}
          </div>
          <p class="strip__hint"><strong>Press play or scroll.</strong> Or turn the heart: the trace shows what an electrode would record from there.</p>
        </div>
      </div>
      ${line('wards')}
    </section>`;
}

/** What a phone keeps behind a button; larger screens show it right away. */
const more = (id, ...content) => html`
  <button type="button" class="more" aria-expanded="false" aria-controls="${id}-more">More</button>
  <div class="beat__more" id="${id}-more">${content}</div>`;

const picture = ({ src, width, height, alt }) => html`
  <img src="${src}" width="${width}" height="${height}" alt="${alt}" loading="lazy" decoding="async">`;

/** A chapter that consists of one beat takes its title as the heading of the chapter: `chapter` is its id. */
function beat(entry, options = {}) {
  const { side = 'left', length = 1.5, extra = null, chapter = null, beside = null } = options;
  const heading = chapter
    ? html`<h2 class="beat__title" id="${chapter}-title">${entry.title}</h2>`
    : html`<h3 class="beat__title">${entry.title}</h3>`;
  return html`
    <div class="beat" data-cue="${entry.cue}" style="--length: ${length}">
      <article class="beat__card beat__card--${side}">
        <p class="when">${entry.when}</p>
        ${heading}
        ${what(entry.what)}
        <div class="beat__text">${paragraphs(entry.text)}</div>
        ${extra}
        ${more(
          entry.cue,
          skills(entry.skills),
          entry.note && html`<p class="fine">${entry.note}</p>`,
          entry.link && html`<p class="actions">${textLink(entry.link)}</p>`,
        )}
      </article>
      ${entry.card && html`
        <div class="table table--${side === 'left' ? 'right' : 'left'}" data-deck="${entry.cue}">
          <div class="deck">${card({
            rank: entry.card.suit, title: entry.card.title, media: picture(entry.card), ratio: entry.card.width / entry.card.height,
          })}</div>
          ${entry.spoken && html`<p class="caption" id="caption" aria-hidden="true" data-needs-film data-lasts="${Math.ceil(argument.turns.at(-1).to - 1.5)}"></p>`}
        </div>`}
      ${beside}
    </div>`;
}

/** The three signals of UPEC under the device, drawn by src/film/traces.js. */
const traces = () => html`
  <div class="table table--left traces" data-needs-film aria-hidden="true">
    <div class="traces__paper">
      <canvas id="traces"></canvas>
      <span>ECG</span><span>Heart sounds</span><span>Pulse</span>
    </div>
  </div>`;

/** The heart: the machines around it, the studies, its age, and the way out of it. */
function heartActs() {
  const [wards, upec, degree, age] = heart;
  return html`
    <section class="act" id="heart" data-grade="heart" aria-labelledby="heart-title">
      <h2 class="visually-hidden" id="heart-title">Heart</h2>
      ${beat(wards, { side: 'left', length: 1.9 })}
      ${line('upec')}
      ${beat(upec, { side: 'right', length: 2.3, beside: traces() })}
      ${line('degree')}
    </section>
    <section class="act" id="education" data-grade="education" aria-labelledby="education-title">
      ${beat(degree, { side: 'left', length: 2, chapter: 'education' })}
      ${line('age')}
    </section>
    <section class="act" id="age" data-grade="heart" aria-labelledby="age-title">
      ${beat(age, { side: 'right', length: 2.1, chapter: 'age' })}
      <div class="beat" data-cue="artery" style="--length: 2.5">
        <article class="beat__card beat__card--caption">
          <h3 class="beat__title">${artery.title}</h3>
          ${paragraphs(artery.text)}
        </article>
      </div>
      ${line('decoder')}
    </section>`;
}

function brainAct() {
  const [decoder, rehab, medargue] = brain;
  const controls = html`
    <div class="controls" data-needs-film>
      <div class="choice" role="group" aria-label="Headset">
        <button type="button" data-montage="64" aria-pressed="true">64 electrodes</button>
        <button type="button" data-montage="3" aria-pressed="false">3 electrodes</button>
      </div>
      <div class="choice" role="group" aria-label="Imagined movement">
        <button type="button" data-hand="left" aria-pressed="true">Think left hand</button>
        <button type="button" data-hand="right" aria-pressed="false">Think right hand</button>
      </div>
      <button type="button" class="wish" data-wish="brain another">Another person</button>
    </div>`;
  const hand = html`
    <div class="controls" data-needs-film>
      <div class="choice" role="group" aria-label="Hand">
        <button type="button" data-grip="by itself" aria-pressed="true">By itself</button>
        <button type="button" data-grip="closed" aria-pressed="false">Close</button>
        <button type="button" data-grip="open" aria-pressed="false">Open</button>
      </div>
    </div>`;
  return html`
    <section class="act" id="brain" data-grade="brain" aria-labelledby="brain-title">
      <h2 class="visually-hidden" id="brain-title">Brain</h2>
      ${beat(decoder, { side: 'left', length: 2.2, extra: controls })}
      ${line('rehab')}
      ${beat(rehab, { side: 'right', length: 2, extra: hand })}
      ${line('medargue')}
      ${beat(medargue, { side: 'left', length: 2.3 })}
      ${line('papers')}
    </section>`;
}

const isMe = (author) => author === 'Khalid RT' || author === 'Khalid T';

function factorOf({ factor }) {
  if (factor) return html`<span class="summit__factor">${factor.toFixed(1)}</span>`;
  const reason = factor === 0 ? 'no impact factor' : 'impact factor not entered yet';
  return html`<span class="summit__factor summit__factor--none"><span class="visually-hidden">${reason}</span></span>`;
}

function flat({ factor }) {
  if (factor) return null;
  return html`<p class="summit__flat">${factor === 0
    ? 'Proceedings carry no impact factor, so this one stays flat.'
    : 'New here: the impact factor of this journal is still to be entered.'}</p>`;
}

function paper(entry, index) {
  return html`
    <li class="summit" data-index="${index}">
      <h3 class="summit__head">
        <button class="summit__row" type="button" aria-expanded="true" aria-controls="summit-${index}">
          ${factorOf(entry)}
          <span class="summit__journal">${entry.journal}</span>
          <span class="summit__year">${entry.online.slice(0, 4)}</span>
        </button>
      </h3>
      <div class="summit__more" id="summit-${index}">
        <div>
          <p class="summit__title">${entry.title}</p>
          <p class="summit__authors">
            ${entry.authors.map((author, position) => html`${position > 0 && ', '}${isMe(author) ? html`<strong>${author}</strong>` : author}`)}
          </p>
          <p class="summit__meta">
            <span>${entry.reference} (${entry.year})</span>
            <span ${entry.cited ? '' : html`hidden`}>Cited <span data-cited="${entry.doi}">${entry.cited}</span> times</span>
            <a class="link" href="https://doi.org/${entry.doi}" ${external}>Read the paper</a>
          </p>
          ${flat(entry)}
        </div>
      </div>
    </li>`;
}

const day = (moment) => new Date(moment).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

function papersAct() {
  const { citations, h, i10, updated } = metrics;
  const numbers = [
    { name: 'citations', value: citations, label: 'citations' },
    { name: 'h', value: h, label: 'h-index' },
    { name: 'i10', value: i10, label: 'i10-index' },
  ];
  return html`
    <section class="act" id="papers" data-grade="papers" aria-labelledby="papers-title">
      <div class="beat" data-cue="papers" style="--length: 1.7">
        <div class="beat__card beat__card--left">
          <h2 class="act__title" id="papers-title">${papersIntro.title}</h2>
          <div class="beat__text"><p>${papersIntro.text}</p></div>
          <dl class="numbers">
            ${numbers.map(({ name, value, label }) => html`
              <div><dt>${label}</dt><dd data-number="${name}">${value}</dd></div>`)}
          </dl>
          ${more('papers', html`
            <p class="fine">
              <a class="link" href="${person.links.scholar}" ${external}>Google Scholar</a>, read on
              <span data-read-on>${day(updated)}</span>. ${papersIntro.note}
            </p>`, skills(papersIntro.skills))}
        </div>
      </div>
      <div class="range" data-cue="range" style="--steps: ${papers.length}">
        <div class="range__panel">
          <ol class="summits">${papers.map(paper)}</ol>
          <p class="range__total"><span><span data-paper-number>1</span> of ${papers.length}.</span> <span>${papersOutro.text}</span></p>
        </div>
      </div>
      ${line('pulse')}
    </section>`;
}

/** A list whose entries open one after the other while the film moves on. */
const steps = (cue, entries) => html`
  <ol class="steps">
    ${entries.map(({ title, text, when, id, skills: used }, index) => html`
      <li class="view" data-index="${index}">
        <h3><button type="button" class="view__row" aria-expanded="true" aria-controls="${cue}-${index}">${title}</button></h3>
        <div class="view__more" id="${cue}-${index}"><div>
          ${when && html`<p class="when">${when}</p>`}
          <p>${text}</p>
          ${used && skills(used)}
          ${cue === 'machine' && html`<p class="yours" data-yours="${id}" hidden></p>`}
        </div></div>
      </li>`)}
  </ol>`;

function pulseAct() {
  return html`
    <section class="act" id="pulse" data-grade="pulse" aria-labelledby="pulse-title">
      <div class="beat" data-cue="pulse" style="--length: 1.9">
        <div class="beat__card beat__card--left">
          <h2 class="act__title" id="pulse-title">${pulse.title}</h2>
          ${what(pulse.what)}
          <div class="beat__text">${paragraphs(pulse.text)}</div>
          <p class="actions">
            <a class="button" href="${pulse.windows}">Download for Windows</a>
            <a class="button button--quiet" href="${pulse.repository}" ${external}><span class="wide-only">Source on&nbsp;</span>GitHub</a>
          </p>
          ${more('pulse', html`
            <div class="command">
              <code id="pulse-install">${pulse.linux}</code>
              <button type="button" class="command__copy" data-copy="pulse-install">Copy for Linux</button>
            </div>
            <p class="fine">Version <span data-pulse-version>${pulse.version}</span>. ${pulse.terms}</p>`, skills(pulse.skills))}
        </div>
      </div>
      <div class="walk" data-cue="machine" style="--steps: ${pulse.parts.length}">
        <div class="walk__panel">${steps('machine', pulse.parts)}</div>
      </div>
      <div class="walk walk--cards" data-cue="tour" style="--steps: ${pulse.views.length + 1}">
        <div class="walk__panel">
          ${steps('tour', pulse.views)}
          <div class="table" data-deck="tour">
            <div class="deck">
              ${pulse.views.map((view, index) => card({
                index,
                rank: view.card,
                title: view.title,
                ratio: view.width / view.height,
                media: html`
                  <video muted loop playsinline preload="none" data-poster="/media/${view.clip}.webp"
                    width="${view.width}" height="${view.height}" data-src="/media/${view.clip}.mp4"
                    aria-label="Screen recording of Pulse: ${view.title}"></video>`,
              }))}
            </div>
          </div>
        </div>
      </div>
      ${line('biosim')}
    </section>`;
}

function biosimAct() {
  return html`
    <section class="act" id="biosim" data-grade="biosim" aria-labelledby="biosim-title">
      <div class="beat" data-cue="biosim" style="--length: 2.1">
        <div class="beat__card beat__card--left">
          <h2 class="act__title" id="biosim-title">${biosim.title}</h2>
          ${what(biosim.what)}
          <div class="beat__text">${paragraphs(biosim.text)}</div>
          <div class="controls" data-needs-film>
            <div class="choice" role="group" aria-label="Signal">
              ${biosim.signals.map((signal, index) => html`
                <button type="button" data-signal="${signal.id}" aria-pressed="${index === 0 ? 'true' : 'false'}">${signal.label}</button>`)}
            </div>
            <div class="choice" role="group" aria-label="Noise">
              ${biosim.noises.map((noise, index) => html`
                <button type="button" data-noise="${noise.id}" aria-pressed="${index === 0 ? 'true' : 'false'}">${noise.label}</button>`)}
            </div>
          </div>
          ${more('biosim', html`
            <div class="command">
              <code id="biosim-install">${biosim.install}</code>
              <button type="button" class="command__copy" data-copy="biosim-install">Copy</button>
            </div>`, skills(biosim.skills), html`<p class="actions">${biosim.links.map(textLink)}</p>`)}
        </div>
      </div>
      ${line('fiduwave')}
    </section>`;
}

function fiduwaveAct() {
  const shots = [
    ['Recording', 'What changes when you open your eyes?', 'One person. Two EEG recordings. Follow the highlighted trace from the back of the head.'],
    ['Workspace', 'I built Fiduwave to follow a signal.', 'I open the recording, choose electrode Oz and connect it to a spectrum block. The pipeline keeps every setting.'],
    ['Spectrum', 'One rhythm rises above the rest.', 'With eyes closed, the strongest peak sits at 10 Hz. Each ridge is a four-second window. The bright front edge shows the average on a log scale.'],
    ['Comparison', 'The peak almost disappears.', 'I run the same pipeline with eyes open. At 10 Hz, power is about 72 times lower in this recording. Same electrode, same scale.'],
  ];
  return html`
    <section id="fiduwave" class="act" data-grade="fiduwave" aria-label="Fiduwave, offline signal analysis">
      <div class="beat" data-cue="fiduwave" style="--length: 5.3">
        <div class="beat__card fw-panel">
          <div class="fw-mast">
            <h2>Fiduwave</h2>
            <span>Offline signal analysis</span>
            <a class="link" ${external} href="https://therajpoots.github.io/Fiduwave/">Explore the app</a>
          </div>
          <figure class="fw-fallback">
            <video controls muted playsinline preload="none" width="1920" height="1080" poster="/media/fiduwave.webp"
              aria-label="Fiduwave workspace, a silent demo" src="/media/fiduwave.mp4"></video>
          </figure>
          <div class="fw-caption">
            <div class="fw-notes" aria-live="polite">
              ${shots.map(([label,title,copy],i) => html`<div class="fw-note"><span>0${i+1} / ${label}</span><h3>${title}</h3><p>${copy}</p></div>`)}
            </div>
            <div class="fw-console">
              <div class="fw-tools" data-needs-film>
                <button type="button" id="fw-replay">Play story</button>
                <button type="button" id="fw-test" aria-pressed="false">Open eyes</button>
              </div>
              <div class="fw-stops" data-needs-film role="group" aria-label="Jump to a scene">
                ${shots.map(([label], i) => html`<button type="button" data-fw-step="${i}" aria-label="${label}" title="${label}"><i></i></button>`)}
              </div>
              <div class="fw-links">
                <a href="https://therajpoots.github.io/Fiduwave/tutorials/" ${external}>97 tutorials</a>
                <a href="https://github.com/therajpoots/Fiduwave" ${external}>GitHub</a>
                <a href="https://github.com/therajpoots/Fiduwave/releases/latest" ${external}>Windows</a>
                <a href="https://doi.org/10.13026/C28G6P" ${external} title="Schalk, PhysioNet EEG Motor Movement/Imagery, subject 1, runs 1 and 2. ODC-BY 1.0">EEG data</a>
              </div>
            </div>
          </div>
        </div>
      </div>
      ${line('bolo')}
    </section>`;
}

function boloAct() {
  // The text field into which Bolo writes, see showDictation in src/main.js.
  const field = html`
    <div class="table table--right" data-needs-film aria-hidden="true">
      <p class="field" id="field"><span id="field-text"></span><i></i></p>
    </div>`;
  return html`
    <section class="act" id="bolo" data-grade="bolo" aria-labelledby="bolo-title">
      <div class="beat" data-cue="bolo" style="--length: 2.4">
        <div class="beat__card beat__card--left">
          <h2 class="act__title" id="bolo-title">${bolo.title}</h2>
          ${what(bolo.what)}
          <div class="beat__text">${paragraphs(bolo.text)}</div>
          <div class="controls" data-needs-film>
            <div class="choice" role="group" aria-label="What Bolo makes of it">
              ${dictation.sentences.map((sentence, index) => html`
                <button type="button" data-sentence="${sentence.id}" aria-pressed="${index === 0 ? 'true' : 'false'}">${sentence.label}</button>`)}
            </div>
          </div>
          <p class="actions">
            <a class="button" href="${bolo.windows}" ${external}>Download for Windows</a>
            <a class="button button--quiet" href="${bolo.repository}" ${external}><span class="wide-only">Source on&nbsp;</span>GitHub</a>
          </p>
          ${more('bolo', html`
            <div class="command">
              <code id="bolo-install">${bolo.install}</code>
              <button type="button" class="command__copy" data-copy="bolo-install">Copy for PowerShell</button>
            </div>
            <p class="fine">Version <span data-bolo-version>${bolo.version}</span>. ${bolo.terms}</p>`, skills(bolo.skills))}
        </div>
        ${field}
      </div>
      ${line('workshop')}
    </section>`;
}

function workshopAct() {
  return html`
    <section class="act" id="workshop" data-grade="workshop" aria-labelledby="workshop-title">
      <div class="walk" data-cue="workshop" style="--steps: ${workshop.items.length}; --step: 78svh">
        <div class="walk__panel">
          <div>
            <h2 class="act__title" id="workshop-title">${workshop.title}</h2>
            ${steps('workshop', workshop.items)}
          </div>
          <div class="table table--corner" data-deck="workshop">
            ${workshop.items.map((item, index) => item.photo && html`
              <div class="deck" data-step="${index}">${card({
                rank: item.when.slice(2), title: item.title, media: picture(item.photo), ratio: item.photo.width / item.photo.height,
              })}</div>`)}
          </div>
        </div>
      </div>
      ${line('teaching')}
    </section>`;
}

function teachingAct() {
  const { portrait } = teaching;
  return html`
    <section class="act act--teaching" id="teaching" data-grade="credits" aria-labelledby="teaching-title">
      <div class="beat" data-cue="teaching" style="--length: 1.9">
        <div class="beat__card beat__card--left">
          <p class="when">${teaching.when}</p>
          <h2 class="act__title" id="teaching-title">${teaching.title}</h2>
          <div class="beat__text">${paragraphs(teaching.text)}</div>
          ${more('teaching', skills(teaching.skills), html`<p class="fine" data-needs-film>${teaching.code}</p>`)}
        </div>
      </div>
      <div class="teaching">
        <div class="table table--portrait" data-deck="portrait">
          <div class="deck">${card({
            rank: 'RTK',
            title: person.name,
            ratio: portrait.width / portrait.height,
            media: html`
              <img src="${portrait.src}" srcset="${portrait.small} 412w, ${portrait.src} 824w" sizes="(min-width: 900px) 30vw, 70vw"
                width="${portrait.width}" height="${portrait.height}" alt="${portrait.alt}" loading="lazy" decoding="async">`,
          })}</div>
        </div>
        <div class="teaching__list">
          <h3>${teaching.coursesTitle}</h3>
          <dl class="courses">
            ${teaching.courses.map(({ when, list }) => html`
              <div><dt>${when}</dt><dd>${list.join(', ')}</dd></div>`)}
          </dl>
          <h3>${teaching.listTitle}</h3>
          <ul class="students">
            ${teaching.projects.map((project) => html`
              <li>
                <span class="students__title">${project.href
                  ? html`<a class="link" href="${project.href}" ${external}>${project.title}</a>`
                  : project.title}</span>
                <span class="students__text">${project.text}</span>
                <span class="students__field">${project.field}</span>
              </li>`)}
          </ul>
        </div>
      </div>
    </section>`;
}

function creditsAct() {
  return html`
    <section class="act act--credits" id="credits" data-grade="credits" data-cue="credits" aria-labelledby="credits-title">
      <h2 class="act__title credits__title" id="credits-title">Credits</h2>
      ${credits.map((group) => html`
        <div class="credit-group">
          <h3>${group.title}</h3>
          <dl>
            ${group.rows.map((row) => html`
              <div class="credit">
                <dt>${row.href ? textLink({ href: row.href, label: row.left }) : row.left}</dt>
                <dd>${row.right}${row.note && html`<span class="credit__note">${row.note}</span>`}</dd>
              </div>`)}
          </dl>
        </div>`)}
      <p class="credits__more">
        ${textLink({ href: person.links.github, label: 'All repositories on GitHub' })}
        <a class="link" href="${person.cv}" download>The same as a CV, in PDF</a>
      </p>
      ${line('contact')}
    </section>`;
}

/** The check before the address. What happens in it stands in src/contact.js. */
const gate = () => html`
  <form class="gate" id="gate" hidden>
    <img class="gate__picture" id="gate-picture" width="720" height="264" alt="Five letters, drawn as mountains in contour lines">
    <div class="gate__side">
      <label for="gate-answer">Which five letters rise out of the lines?</label>
      <div class="command">
        <input class="gate__answer" id="gate-answer" type="text" maxlength="9" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go">
        <button type="submit" class="command__copy" id="gate-open">Open</button>
      </div>
      <p class="fine" id="gate-note" role="status">${contact.gate}</p>
      <p class="gate__ways"><button type="button" class="link" id="gate-other">Another picture</button> ${textLink({ href: person.links.linkedin, label: 'LinkedIn instead' })}</p>
    </div>
  </form>
  <div class="reached" id="reached" hidden>
    <p class="actions">
      <a class="button" id="reached-mail">Write an email</a>
      <a class="button" id="reached-chat" ${external}>Message on WhatsApp</a>
      <a class="button button--quiet" href="${person.links.linkedin}" ${external}>LinkedIn</a>
    </p>
    <p class="reached__lines"><span id="reached-address"></span> <button type="button" class="link" data-copy="reached-address">Copy</button><br><span id="reached-number"></span> <button type="button" class="link" data-copy="reached-number">Copy</button></p>
  </div>`;

function contactAct() {
  const { links } = person;
  return html`
    <section class="act act--contact" id="contact" data-grade="heart" aria-labelledby="contact-title">
      <div class="beat" data-cue="contact" style="--length: 1">
        <div class="beat__card beat__card--left">
          <h2 class="act__title" id="contact-title">${contact.title}</h2>
          <p>${contact.text}</p>
          <p class="actions" id="reach">
            <button class="button" type="button" id="reach-open" aria-expanded="false" aria-controls="gate">Email and WhatsApp</button>
            <a class="button button--quiet" href="${links.linkedin}" ${external}>LinkedIn</a>
          </p>
          ${gate()}
          <p class="actions actions--links">
            ${textLink({ href: links.scholar, label: 'Google Scholar' })}
            ${textLink({ href: links.github, label: 'GitHub' })}
            ${textLink({ href: links.linktree, label: 'Linktree' })}
          </p>
          <p class="fine">${person.place}</p>
        </div>
      </div>
      <footer class="colophon">
        <p class="signature" lang="ur" dir="rtl">${person.nameUrdu}</p>
        ${colophon.map((line) => html`<p>${line}</p>`)}
      </footer>
    </section>`;
}

/** The buttons of the film: hold the scenes still, the speed, and play with the ring that shows how far it is. */
function playhead() {
  return html`
    <div class="playhead" id="playhead">
      <button class="playhead__small playhead__motion" id="motion" type="button" aria-pressed="false" aria-label="Hold the scenes still" title="Hold the scenes still">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path class="off" d="M2.5 12.5h4.7l2-6.4 3.5 12.4 2.3-6h6.5"></path>
          <path class="on" d="M2.5 12.5h19"></path>
        </svg>
      </button>
      <button class="playhead__small" id="sound" type="button" aria-pressed="false" aria-label="Sound" title="Sound">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3.5 9.6v4.8h3.3l4.4 3.7V5.9L6.8 9.6z"></path>
          <path class="on" d="M14.6 9.3a4 4 0 0 1 0 5.4M17.4 6.7a7.8 7.8 0 0 1 0 10.6"></path>
          <path class="off" d="M15.4 9.6l4.8 4.8M20.2 9.6l-4.8 4.8"></path>
        </svg>
      </button>
      <button class="playhead__small" id="rate" type="button" aria-label="Speed of the film: 1 times" title="Speed of the film">1×</button>
      <span class="playhead__left" id="left" aria-hidden="true"></span>
      <button class="playhead__button" id="play" type="button" data-play aria-label="Play the film" title="Play the film">
        <svg viewBox="0 0 56 56" aria-hidden="true">
          <path class="playhead__track" id="playhead-track" pathLength="1"></path>
          <path class="playhead__done" id="playhead-done" pathLength="1"></path>
          <path class="playhead__pause" d="M23 20v16M33 20v16"></path>
          <path class="playhead__play" d="M24 19.5v17l13-8.5z"></path>
        </svg>
      </button>
    </div>
    <div class="narrator" id="narrator" aria-hidden="true"></div>
    <p class="waiting" id="waiting" aria-hidden="true" hidden>Loading the scene</p>
    <div class="hush" id="hush" hidden></div>`;
}

function structuredData() {
  const { links } = person;
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: person.name,
    url: site.url,
    image: `${site.url}media/portrait.webp`,
    jobTitle: 'Biomedical engineer',
    worksFor: { '@type': 'CollegeOrUniversity', name: 'Riphah International University' },
    alumniOf: { '@type': 'CollegeOrUniversity', name: 'Riphah International University' },
    address: { '@type': 'PostalAddress', addressLocality: 'Lahore', addressCountry: 'PK' },
    sameAs: Object.values(links),
  }).replace(/</g, '\\u003c');
}

export function renderPage() {
  const body = html`
    <a class="skip" href="#credits">Skip the film and go to the credits</a>
    <div class="film" id="film" aria-hidden="true">
      <picture>
        <source srcset="/film/heart.avif" type="image/avif">
        <img class="film__poster" src="/film/heart.webp" width="900" height="900" alt="" fetchpriority="high" decoding="async">
      </picture>
      <canvas id="film-canvas"></canvas>
    </div>
    <div class="aperture" aria-hidden="true"><i></i><i></i></div>
    ${header()}
    <main id="main">
      ${title()}
      ${heartActs()}
      ${brainAct()}
      ${papersAct()}
      ${pulseAct()}
      ${biosimAct()}
      ${fiduwaveAct()}
      ${boloAct()}
      ${workshopAct()}
      ${teachingAct()}
      ${creditsAct()}
      ${contactAct()}
    </main>
    ${playhead()}`;
  return {
    body: body.toString().replace(/\n\s*\n/g, '\n'),
    head: `<script type="application/ld+json">${structuredData()}</script>`,
  };
}
