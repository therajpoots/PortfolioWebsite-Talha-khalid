// Turns src/content.js into the HTML of the page. Runs at build time (see vite.config.js),
// so the finished page is readable before, and without, any JavaScript.

import {
  artery, biosim, brain, chapters, colophon, contact, credits, heart, opening, papers,
  papersIntro, papersOutro, person, pulse, rhythms, site, teaching,
} from '../content.js';
import { html } from './html.js';

const external = html`target="_blank" rel="noopener"`;

const paragraphs = (text) => text.map((part) => html`<p>${part}</p>`);

const skills = (list) => html`
  <p class="took"><span class="took__label">What it took</span> ${list.join(', ')}</p>`;

const textLink = ({ href, label }) => html`<a class="link" href="${href}" ${external}>${label}</a>`;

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
    </header>
    <div class="menu" id="menu" hidden>
      <nav aria-label="Chapters, menu">
        ${chapters.map((chapter) => html`<a href="#${chapter.id}">${chapter.label}</a>`)}
      </nav>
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
            <a class="button" href="${person.cv}" download>Download CV</a>
            <a class="button button--quiet button--wide-only" href="#credits">Skip to the credits</a>
            <span class="scroll-cue">Scroll to play</span>
          </p>
        </div>
      </div>
      <div class="strip" id="strip">
        <canvas class="strip__canvas" id="strip-canvas" aria-hidden="true"></canvas>
        <div class="strip__panel">
          <p class="strip__reading" aria-live="off">
            <span id="strip-lead">V4</span> <span id="strip-rate">73</span> bpm
          </p>
          <div class="choice" role="group" aria-label="Heart rhythm">
            ${rhythms.map((rhythm, index) => html`
              <button type="button" data-rhythm="${rhythm.id}" aria-pressed="${index === 0 ? 'true' : 'false'}">${rhythm.label}</button>`)}
          </div>
          <p class="strip__hint"><strong>Scroll to play.</strong> Or turn the heart: the trace shows what an electrode would record from there.</p>
        </div>
      </div>
    </section>`;
}

function beat(entry, options = {}) {
  const { side = 'left', length = 1.5, extra = null } = options;
  return html`
    <div class="beat" data-cue="${entry.cue}" style="--length: ${length}">
      <article class="beat__card beat__card--${side}">
        <p class="when">${entry.when}</p>
        <h3 class="beat__title">${entry.title}</h3>
        ${paragraphs(entry.text)}
        ${entry.image && html`
          <img class="shot" src="${entry.image.src}" width="${entry.image.width}" height="${entry.image.height}"
            alt="${entry.image.alt}" loading="lazy" decoding="async">`}
        ${extra}
        ${skills(entry.skills)}
        ${entry.note && html`<p class="fine">${entry.note}</p>`}
        ${entry.link && html`<p class="actions">${textLink(entry.link)}</p>`}
      </article>
    </div>`;
}

function heartAct() {
  const [wards, upec, age] = heart;
  return html`
    <section class="act" id="heart" data-grade="heart" aria-labelledby="heart-title">
      <h2 class="visually-hidden" id="heart-title">Heart</h2>
      ${beat(wards, { side: 'left', length: 1.45 })}
      ${beat(upec, { side: 'right', length: 1.7 })}
      ${beat(age, { side: 'left', length: 1.55 })}
      <div class="beat" data-cue="artery" style="--length: 2.3">
        <article class="beat__card beat__card--caption">
          <h3 class="beat__title">${artery.title}</h3>
          <p>${artery.text}</p>
        </article>
      </div>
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
    </div>`;
  return html`
    <section class="act" id="brain" data-grade="brain" aria-labelledby="brain-title">
      <h2 class="visually-hidden" id="brain-title">Brain</h2>
      ${beat(decoder, { side: 'left', length: 1.9, extra: controls })}
      ${beat(rehab, { side: 'right', length: 1.4 })}
      ${beat(medargue, { side: 'left', length: 1.6 })}
    </section>`;
}

const isMe = (author) => author === 'Khalid RT' || author === 'Khalid T';

function paper(entry, index) {
  const factor = entry.factor
    ? html`<span class="summit__factor">${entry.factor.toFixed(1)}</span>`
    : html`<span class="summit__factor summit__factor--none"><span class="visually-hidden">no impact factor</span></span>`;
  return html`
    <li class="summit" data-index="${index}" data-doi="${entry.doi}">
      <h3 class="summit__head">
        <button class="summit__row" type="button" aria-expanded="true" aria-controls="summit-${index}">
          ${factor}
          <span class="summit__journal">${entry.journal}</span>
          <span class="summit__year">${entry.year}</span>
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
            <span>Cited <span data-cited="${entry.doi}">${entry.cited}</span> times</span>
            <a class="link" href="https://doi.org/${entry.doi}" ${external}>Read the paper</a>
          </p>
          ${!entry.factor && html`<p class="summit__flat">Proceedings carry no impact factor, so this one stays flat.</p>`}
        </div>
      </div>
    </li>`;
}

function papersAct() {
  const total = papers.reduce((sum, entry) => sum + entry.cited, 0);
  return html`
    <section class="act" id="papers" data-grade="papers" aria-labelledby="papers-title">
      <div class="beat" data-cue="papers" style="--length: 1.5">
        <div class="beat__card beat__card--left">
          <h2 class="act__title" id="papers-title">${papersIntro.title}</h2>
          <p>${papersIntro.text}</p>
          <p class="fine">${papersIntro.note}</p>
          ${skills(papersIntro.skills)}
        </div>
      </div>
      <div class="range" data-cue="range" style="--steps: ${papers.length}">
        <div class="range__panel">
          <ol class="summits">${papers.map(paper)}</ol>
          <p class="range__total">
            Cited <strong data-cited-total>${total}</strong> times so far, counted by Crossref.
            ${papersOutro.text}
          </p>
        </div>
      </div>
    </section>`;
}

function pulseAct() {
  return html`
    <section class="act" id="pulse" data-grade="pulse" aria-labelledby="pulse-title">
      <div class="beat" data-cue="pulse" style="--length: 1.75">
        <div class="beat__card beat__card--left">
          <h2 class="act__title" id="pulse-title">${pulse.title}</h2>
          ${paragraphs(pulse.text)}
          <p class="actions">
            <a class="button" href="${pulse.windows}">Download for Windows</a>
            <a class="button button--quiet" href="${pulse.repository}" ${external}>Source on GitHub</a>
          </p>
          <div class="command">
            <code id="pulse-install">${pulse.linux}</code>
            <button type="button" class="command__copy" data-copy="pulse-install">Copy for Linux</button>
          </div>
          <p class="fine">Version <span data-pulse-version>${pulse.version}</span>. ${pulse.terms}</p>
          ${skills(pulse.skills)}
        </div>
      </div>
      <div class="tour" data-cue="tour" style="--steps: ${pulse.views.length}">
        <div class="tour__panel">
          <ol class="tour__list">
            ${pulse.views.map((view, index) => html`
              <li class="view" data-index="${index}">
                <h3><button type="button" class="view__row" aria-expanded="true" aria-controls="view-${index}">${view.title}</button></h3>
                <div class="view__more" id="view-${index}"><p>${view.text}</p></div>
              </li>`)}
          </ol>
          <div class="monitor">
            ${pulse.views.map((view, index) => html`
              <figure class="monitor__screen" data-index="${index}" style="--ratio: ${(view.width / view.height).toFixed(4)}">
                <video muted loop playsinline preload="none" data-poster="/media/${view.clip}.webp"
                  width="${view.width}" height="${view.height}" data-src="/media/${view.clip}.mp4"
                  aria-label="Screen recording of Pulse: ${view.title}"></video>
              </figure>`)}
          </div>
        </div>
      </div>
    </section>`;
}

function biosimAct() {
  return html`
    <section class="act" id="biosim" data-grade="biosim" aria-labelledby="biosim-title">
      <div class="beat" data-cue="biosim" style="--length: 1.9">
        <div class="beat__card beat__card--left">
          <h2 class="act__title" id="biosim-title">${biosim.title}</h2>
          ${paragraphs(biosim.text)}
          <div class="controls" data-needs-film>
            <div class="choice" role="group" aria-label="Signal">
              ${biosim.signals.map((signal, index) => html`
                <button type="button" data-signal="${signal.id}" aria-pressed="${index === 0 ? 'true' : 'false'}">${signal.label}</button>`)}
            </div>
          </div>
          <div class="command">
            <code id="biosim-install">${biosim.install}</code>
            <button type="button" class="command__copy" data-copy="biosim-install">Copy</button>
          </div>
          ${skills(biosim.skills)}
          <p class="actions">${biosim.links.map(textLink)}</p>
        </div>
      </div>
    </section>`;
}

function teachingAct() {
  const { portrait } = teaching;
  return html`
    <section class="act act--teaching" id="teaching" data-grade="credits" aria-labelledby="teaching-title">
      <div class="teaching">
        <figure class="portrait">
          <img src="${portrait.src}" srcset="${portrait.small} 412w, ${portrait.src} 824w" sizes="(min-width: 900px) 30vw, 70vw"
            width="${portrait.width}" height="${portrait.height}" alt="${portrait.alt}" loading="lazy" decoding="async">
        </figure>
        <div class="teaching__text">
          <p class="when">${teaching.when}</p>
          <h2 class="act__title" id="teaching-title">${teaching.title}</h2>
          ${paragraphs(teaching.text)}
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
    <section class="act act--credits" id="credits" data-grade="credits" aria-labelledby="credits-title">
      <h2 class="act__title credits__title" id="credits-title">Credits</h2>
      ${credits.map((group) => html`
        <div class="credit-group">
          <h3>${group.title}</h3>
          <dl>
            ${group.rows.map((row) => html`
              <div class="credit">
                <dt>${row.left}</dt>
                <dd>${row.right}${row.note && html`<span class="credit__note">${row.note}</span>`}</dd>
              </div>`)}
          </dl>
        </div>`)}
      <p class="credits__more">
        ${textLink({ href: person.links.github, label: 'All repositories on GitHub' })}
        <a class="link" href="${person.cv}" download>The same as a CV, in PDF</a>
      </p>
    </section>`;
}

function contactAct() {
  const { links } = person;
  return html`
    <section class="act act--contact" id="contact" data-grade="heart" aria-labelledby="contact-title">
      <div class="beat" data-cue="contact" style="--length: 1">
        <div class="beat__card beat__card--left">
          <h2 class="act__title" id="contact-title">${contact.title}</h2>
          <p>${contact.text}</p>
          <p class="actions">
            <button class="button" type="button" id="mail">Show my email address</button>
            <a class="button button--quiet" href="${links.linkedin}" ${external}>LinkedIn</a>
          </p>
          <p class="mail" id="mail-line" aria-live="polite"></p>
          <p class="actions actions--links">
            ${textLink({ href: links.scholar, label: 'Google Scholar' })}
            ${textLink({ href: links.researchgate, label: 'ResearchGate' })}
            ${textLink({ href: links.github, label: 'GitHub' })}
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

function playhead() {
  return html`
    <div class="playhead" id="playhead">
      <span class="playhead__chapter" id="playhead-chapter" aria-hidden="true">Opening</span>
      <button class="playhead__button" id="motion" type="button" aria-pressed="false" aria-label="Pause the motion">
        <svg viewBox="0 0 56 56" aria-hidden="true">
          <path class="playhead__track" id="playhead-track" pathLength="1"></path>
          <path class="playhead__done" id="playhead-done" pathLength="1"></path>
          <path class="playhead__pause" d="M23 20v16M33 20v16"></path>
          <path class="playhead__play" d="M24 19.5v17l13-8.5z"></path>
        </svg>
      </button>
    </div>`;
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
    <div class="aperture" aria-hidden="true"></div>
    ${header()}
    <main id="main">
      ${title()}
      ${heartAct()}
      ${brainAct()}
      ${papersAct()}
      ${pulseAct()}
      ${biosimAct()}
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
