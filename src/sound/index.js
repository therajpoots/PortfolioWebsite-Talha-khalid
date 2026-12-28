// The sound of the film. It loads when somebody switches it on, and follows the picture from then on.

import { clamp } from '../film/track.js';
import { load } from '../surely.js';
import { CHANNELS, layDesk } from './desk.js';
import { Studio } from './studio.js';

const LOUD = 0.85;
const QUIET = 0.004;

async function loadBeats(studio) {
  const { rate, first, second } = await load('/sound/heart.json', 'json');
  const cut = (beats) => beats.map((beat) => studio.recorded(beat, rate, 1 / 500));
  // Both sounds are cut with a little silence before them, the second with less.
  return { first: cut(first.beats), second: cut(second.beats), lead: first.before - second.before };
}

// The recordings of voices, and the sounds that begin shortly before somebody comes to them.
const VOICES = {
  argument: ['brainwaves', 'hand', 'argument'],
  dictation: ['cards', 'signals', 'dictation'],
};

/**
 * context    opened by the click that asked for sound; browsers insist on that
 * film       the picture, from src/film/index.js
 * cues       where everything stands on the page
 * narrator   who speaks between the chapters
 * lists      how many entries the lists have that turn pages and deal cards
 */
export async function createSound({ context, film, cues, narrator, lists }) {
  const studio = new Studio(context);
  studio.beats = await loadBeats(studio);
  studio.voices = {};
  const playing = new Map();
  const lay = () => layDesk((name, part) => cues.at(name, part));
  let desk = lay();
  let on = false;

  /** Which entry of a list is open, or -1 before the first. */
  const entry = (cue, position) => {
    const place = Math.floor(((position - cues.top(cue)) / cues.span(cue)) * lists[cue]);
    return clamp(place, -1, lists[cue] - 1);
  };

  /** What the sounds hear of the picture. An act that has not arrived yet is silent. */
  const listen = (position) => {
    const { acts, heartbeat, state } = film;
    return {
      heartbeat,
      time: state.time,
      cap: acts.heart.heard.cap,
      brain: acts.brain?.heard.hands,
      grip: acts.brain?.heard.grip,
      debate: acts.panel?.heard.debate ?? 0,
      pens: acts.ridge?.heard,
      spoken: acts.voice?.heard,
      things: acts.workshop?.heard ?? {},
      paper: entry('range', position),
      part: entry('machine', position),
      card: entry('tour', position),
      line: narrator.index,
    };
  };

  function open(name) {
    const { make, room } = CHANNELS[name];
    const channel = studio.channel(room);
    playing.set(name, { ...channel, sound: make(studio, channel.level), silent: 0 });
    return playing.get(name);
  }

  function shut(name) {
    const { sound, close } = playing.get(name);
    sound.stop?.();
    close();
    playing.delete(name);
  }

  /** Whoever speaks has to be there before somebody comes. */
  async function call(name) {
    studio.voices[name] = null;
    try {
      studio.voices[name] = await context.decodeAudioData(await load(`/sound/${name}.mp3`, 'arrayBuffer'));
    } catch {
      // Then the picture speaks for itself.
    }
  }

  return {
    /** The marks have moved. */
    lay() {
      desk = lay();
    },

    /** Runs with every frame of the film. */
    follow(position, delta) {
      if (!on || context.state !== 'running') return;
      const levels = desk.sample(position);
      levels.score = narrator.loudness;
      Object.entries(VOICES).forEach(([name, signs]) => {
        if (!(name in studio.voices) && signs.some((sign) => levels[sign] > 0)) call(name);
      });
      const scene = { ...listen(position), desk: levels };
      Object.keys(CHANNELS).forEach((name) => {
        const level = clamp(levels[name]);
        const channel = playing.get(name) ?? (level > QUIET ? open(name) : null);
        if (!channel) return;
        studio.glide(channel.level.gain, level, 0.07);
        channel.silent = level > QUIET ? 0 : channel.silent + delta;
        if (channel.silent > 1) shut(name);
        else channel.sound.update(scene);
      });
    },

    /** Fades in or out. */
    turn(wanted) {
      on = wanted;
      const { gain } = studio.master;
      gain.cancelScheduledValues(studio.now);
      gain.setTargetAtTime(on ? LOUD : 0, studio.now, on ? 0.35 : 0.08);
      if (on) context.resume();
      else {
        setTimeout(() => {
          if (!on) context.suspend();
        }, 600);
      }
    },

    /** Nobody hears a page that is hidden, or a picture that stands still. */
    rest(resting) {
      if (!on) return;
      if (resting) context.suspend();
      else context.resume();
    },
  };
}
