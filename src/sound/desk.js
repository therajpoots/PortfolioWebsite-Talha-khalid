// The mixing desk: how loud every sound is at every place of the film. Its keys stand at the same marks as
// those of the camera, and what a key leaves out keeps the value of the key before.

import { Track } from '../film/track.js';
import * as sounds from './sounds.js';

/** Every sound with its share of the echo. */
export const CHANNELS = {
  heart: { make: sounds.heart, room: 0.22 },
  hospital: { make: sounds.hospital, room: 0.5 },
  scanner: { make: sounds.scanner, room: 0.35 },
  studies: { make: sounds.studies, room: 0.4 },
  clock: { make: sounds.clock, room: 0.35 },
  flow: { make: sounds.flow, room: 0.3 },
  neurons: { make: sounds.neurons, room: 0.12 },
  brainwaves: { make: sounds.brainwaves, room: 0.3 },
  hand: { make: sounds.hand, room: 0.4 },
  argument: { make: sounds.argument, room: 0.14 },
  wind: { make: sounds.wind, room: 0.3 },
  machine: { make: sounds.machine, room: 0.15 },
  cards: { make: sounds.cards, room: 0.35 },
  signals: { make: sounds.signals, room: 0.2 },
  dictation: { make: sounds.dictation, room: 0.18 },
  recorder: { make: sounds.recorder, room: 0.2 },
  servos: { make: sounds.servos, room: 0.2 },
  lungs: { make: sounds.lungs, room: 0.15 },
  beams: { make: sounds.beams, room: 0.25 },
  probe: { make: sounds.probe, room: 0.25 },
  melody: { make: sounds.melody, room: 0.55 },
  score: { make: sounds.score, room: 0.6 },
};

// Not a sound of its own: how near the ear is to the chest, how loud the crowd cheers, how many cells fire.
const HANDLES = { close: 0, cheer: 0, crowd: 0 };

/** Lays the keys, again after every change of size. `at` is that of the camera, see src/cues.js. */
export function layDesk(at) {
  const silence = { ...HANDLES, ...Object.fromEntries(Object.keys(CHANNELS).map((name) => [name, 0])) };
  const bench = (item, place) => at('workshop', (item + place) / 5);
  return new Track([
    { ...silence, at: at('title', 0), heart: 0.8, close: 0.5 },
    { at: at('wards', -0.7), heart: 0.75, close: 0.45 },
    // In the hospital the machines are louder than the heart. Then "Hearts do not", and only it is left.
    { at: at('wards', 0.02), heart: 0.3, close: 0.2, hospital: 0.8, scanner: 0.12 },
    { at: at('wards', 0.85), hospital: 0.8, scanner: 0.3 },
    { at: at('wards', 1.35), heart: 0.3, hospital: 0.5, scanner: 0.75 },
    { at: at('upec', -1.25), heart: 0.35, hospital: 0.5, scanner: 0.45 },
    { at: at('upec', -0.85), heart: 0.9, close: 0.7, hospital: 0, scanner: 0 },
    { at: at('upec', 0.1), heart: 1, close: 1 },
    { at: at('upec', 1.05), heart: 1, close: 1 },
    { at: at('degree', -0.6), heart: 0.6, close: 0.35, studies: 0 },
    { at: at('degree', -0.3), studies: 0.7 },
    { at: at('degree', 0.1), heart: 0.42, close: 0.2, studies: 0.7, cheer: 0 },
    { at: at('degree', 0.98), studies: 0.7, cheer: 0.08 },
    { at: at('degree', 1.3), heart: 0.25, studies: 0.85, cheer: 1 },
    { at: at('age', -1.0), studies: 0.85, cheer: 0.75 },
    { at: at('age', -0.35), heart: 0.55, close: 0.4, studies: 0, cheer: 0 },
    { at: at('age', 0.1), heart: 0.7, close: 0.55, clock: 0.9 },
    { at: at('age', 0.95), clock: 0.7 },
    // Into the artery: now the heart is heard from inside.
    { at: at('artery', 0.05), heart: 0.6, close: 0.15, clock: 0, flow: 0.15 },
    { at: at('artery', 0.4), heart: 0.5, close: 0.05, flow: 0.9 },
    { at: at('artery', 0.95), heart: 0.3, flow: 0.7, neurons: 0, crowd: 0 },
    // Everything talks at once, and then two rhythms come out of it.
    { at: at('decoder', -1.35), heart: 0.12, flow: 0, neurons: 0.24, crowd: 0.8, brainwaves: 0.1 },
    { at: at('decoder', -0.75), heart: 0, neurons: 0.28, crowd: 1, brainwaves: 0.15 },
    { at: at('decoder', 0.05), neurons: 0.12, crowd: 0, brainwaves: 0.75 },
    { at: at('decoder', 0.98), neurons: 0.12, brainwaves: 0.75 },
    { at: at('rehab', -1.0), neurons: 0.16, brainwaves: 0.35, hand: 0 },
    { at: at('rehab', -0.4), neurons: 0.24, crowd: 0.2, brainwaves: 0, hand: 0.4 },
    { at: at('rehab', 0.1), neurons: 0.07, crowd: 0, hand: 0.9 },
    { at: at('rehab', 1), neurons: 0.06, hand: 0.9 },
    { at: at('medargue', -0.75), neurons: 0, hand: 0.35, argument: 0 },
    { at: at('medargue', -0.3), hand: 0, argument: 0.52 },
    { at: at('medargue', 1.1), argument: 0.52 },
    { at: at('papers', -1.25), argument: 0.15 },
    { at: at('papers', -0.85), argument: 0, wind: 0 },
    { at: at('papers', 0.05), wind: 0.75 },
    { at: at('range', 0.9), wind: 0.8 },
    { at: at('pulse', -0.9), wind: 0.5, machine: 0 },
    { at: at('pulse', 0), wind: 0, machine: 0.55 },
    { at: at('machine', 0.1), machine: 0.8 },
    { at: at('machine', 0.95), machine: 0.8, cards: 0 },
    { at: at('tour', -0.2), machine: 0.25, cards: 0.6 },
    { at: at('tour', 0.1), machine: 0, cards: 0.75 },
    { at: at('tour', 1), cards: 0.7 },
    { at: at('biosim', -0.8), cards: 0, signals: 0 },
    { at: at('biosim', 0.05), signals: 0.7 },
    { at: at('biosim', 1), signals: 0.7 },
    { at: at('bolo', -0.8), signals: 0, dictation: 0 },
    { at: at('bolo', -0.15), dictation: 0.62 },
    { at: at('bolo', 1.12), dictation: 0.62 },
    { at: at('workshop', -0.9), dictation: 0, recorder: 0 },
    { at: bench(0, 0), recorder: 0.8 },
    { at: bench(0, 0.7), recorder: 0.8, servos: 0 },
    { at: bench(1, 0.15), recorder: 0, servos: 0.8 },
    { at: bench(1, 0.75), servos: 0.8, lungs: 0 },
    { at: bench(2, 0.15), servos: 0, lungs: 0.9, heart: 0.25, close: 0.4 },
    { at: bench(2, 0.75), lungs: 0.9, heart: 0.25, beams: 0 },
    { at: bench(3, 0.15), lungs: 0, heart: 0, beams: 0.9 },
    { at: bench(3, 0.75), beams: 0.9, probe: 0 },
    { at: bench(4, 0.15), beams: 0, probe: 0.8 },
    { at: at('workshop', 1.3), probe: 0.7, melody: 0 },
    { at: at('teaching', -0.6), probe: 0, melody: 0.5 },
    { at: at('teaching', 0.2), melody: 0.7 },
    { at: at('credits', 0), melody: 0.85 },
    { at: at('contact', -1.6), melody: 0.7, heart: 0 },
    { at: at('contact', -0.7), melody: 0.2, heart: 0.6, close: 0.4 },
    { at: at('contact', 0), melody: 0.08, heart: 0.8, close: 0.55 },
  ]);
}
