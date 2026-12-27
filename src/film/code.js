// A name, written the way a cell would read it: one codon for every letter, between a start and a stop.
// The helix of src/film/helix.js is built from it, and src/sound/sounds.js plays it as a melody.

// The most common human codon for every amino acid the name needs.
const CODONS = { R: 'CGG', A: 'GCC', N: 'AAC', T: 'ACC', L: 'CTG', H: 'CAC', K: 'AAG', I: 'ATC', D: 'GAC' };

export const NAME = 'RANATALHAKHALID';
export const CODE = ['ATG', ...[...NAME].map((letter) => CODONS[letter]), 'TAA'].join('');
