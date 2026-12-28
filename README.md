# Rana Talha Khalid

The portfolio of a biomedical engineer, told as a film. Press play, or scroll: **[talha-biomedical.netlify.app](https://talha-biomedical.netlify.app/)**

![Eighteen moments of the film](docs/scenes.jpg)

The page is one long camera move, and your scroll position is the playhead. It starts at a beating heart, goes through an MRI scanner, takes the ECG device UPEC apart, puts a graduation cap on the heart, flies up the carotid artery to the brain and follows a nerve into a hand. Then come the papers as a mountain range, a computer that opens for [Pulse](https://github.com/therajpoots/pulse-system-monitor), [Biosim](https://github.com/therajpoots/Biosim) running live, a voice that [Bolo](https://github.com/therajpoots/bolo) writes down while a key is held, a new recorder and four older projects on a workbench, and the credits between two strands of DNA. Screenshots are dealt like playing cards. Between the chapters a narrator says one sentence that leads from what was to what comes.

**Play the film** scrolls by itself, at the pace of somebody who reads along: about seven minutes, or half of that at double speed. The controls fade, black bars close the picture to that of a cinema. Whoever scrolls, swipes or presses a key takes over at once; the space bar and a finger on the screen hold it.

**The sound** belongs to the picture and starts with the film, or with the loudspeaker beside it: heart sounds in step with the beating heart, a ward with a scanner, the blood in the carotid as an ultrasound device lets it be heard, alpha waves that go quiet on one side when a hand is imagined, doctors who argue, three sentences in Urdu for Bolo, and under the credits a name as a melody.

## What is real in it

| Scene | Where it comes from |
|---|---|
| Heart, coronary arteries, brain, hand, airways | [BodyParts3D](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/), an anatomical atlas. The outer heart wall is an offset contour of the atlas' blood pools |
| Heartbeat | the 3D heart vector from Biosim. The trace under the title is its projection onto the chest lead you look from, so turning the heart changes the ECG. The twelve leads show the same beat from their twelve real directions |
| Light in the muscle | activation times along the surface: sinus node, atria, right ventricle and apex, base. Extra beats start in the left ventricle and spread more slowly |
| The flight | the centre line of the left carotid in the atlas, relaxed where it bends tighter than a camera can follow. The red cells have the profile Evans and Fung measured in 1972 |
| Mountains | one per paper. Height is the journal impact factor (JCR 2026), one contour line per point |
| Citations, h-index, i10-index | Google Scholar, read once a day, see below |
| "Yours" in the tour of Pulse | what your own browser says about your machine. It stays in the page |
| Heart sounds | a real phonocardiogram, recording a0094 of the [PhysioNet/CinC Challenge 2016](https://physionet.org/content/challenge-2016/1.0.0/). First and second sound are struck one by one: the faster the heart, the shorter its systole; the longer the pause, the stronger the next beat |
| Alpha waves | ten a second, one half of the brain in each ear. Too slow for a tone, so a tone swells with them |
| The case at MedArgue | made up and spoken by synthetic voices, but the medicine holds: a depressed PR segment speaks for pericarditis, equal pulses do not rule out a dissection, a low D-dimer makes one unlikely |
| Biosim | the signals and the noise of the library itself, clean in front, 0 dB at the back. With the sound on, the pens are tones: clean in one ear, spoilt in the other |
| Bolo | a synthetic voice dictates, the rest is the program itself: what it heard and what it made of that, word for word. The orb is that voice, its contour lines the vowels, the fine ripples the hissing sounds. Only the moments at which single words appear are worked out |
| Hydrogel beams | the peak displacements of the COMSOL model |
| Liver | the heat equation around a probe, one contour line for every two degrees |
| DNA | B-DNA in its real proportions. The sequence is written in human codons: `ATG CGG GCC AAC GCC ACC GCC CTG CAC GCC AAG CAC GCC CTG ATC GAC TAA`, start, RANATALHAKHALID, stop. The same bases are the melody: A, C and G are notes already, T becomes an E |

Made up are the people under the electrodes, what the seven agents say and the exercises of the robotic arm. Work that is not published yet is named without results, and of the Xlectrographer there is only its outside: outline, sockets, buttons and closed shields, no circuit and no tracks.

Everything is drawn with contour lines, and every corner of the interface follows the same rule: one superellipse, with nested corners as offset contours (`src/styles/tokens.css`).

## Papers and citations

A job on GitHub (`.github/workflows/papers.yml`) runs twice a day:

1. It reads the public Google Scholar profile and writes the numbers to the branch `data`. The page loads them from there, so nobody has to build the site when a paper is cited.
2. It looks for new papers on the profile and in Crossref under the ORCID iD. Only what Crossref lists as published is added to `src/papers.json`; that commit makes Netlify build the site again, with one more mountain.

Google usually turns GitHub's servers away. Then the last numbers stay, plus the citations Crossref has counted since. A home connection gets an answer, so the same script can run on a PC once a day:

```powershell
powershell -File tools\scholar-from-this-pc.ps1 -Install   # and -Remove to end it
```

A journal that is missing in `src/journals.json` gives a flat ring until somebody enters its impact factor there.

## The address behind the picture

Email and phone number are nowhere in this repository or in the page, only an encrypted copy of them. To open it a visitor reads five letters that rise out of contour lines. The letters become the key (PBKDF2, then AES-GCM), in the browser, without a server and without a third party. For a new address or new pictures:

```bash
pip install numpy pillow scipy cryptography
python tools/build_contact.py "Anybody[wdth,wght].ttf" <mail address> <phone number>
```

## Light

three.js and nothing else. The first screen costs about 310 KB, the whole film with its five recordings about 2.2 MB. The anatomy is small meshes that a web worker refines once; the contour lines are computed in the shader instead of stored. Everything after the heart comes in one file. Scenes load one at a time, the nearest first, and are built between two pictures, so that nothing stutters while the film runs. The sound costs nothing until somebody wants it. Then it is 8 KB of code that calculates almost everything it plays, 6 KB of heartbeats and, each shortly before its scene, 137 KB of doctors and 83 KB of dictation.

There is a version for every visitor. Phones get their own layout, on their side as well. `prefers-reduced-motion` gets cuts instead of camera moves, and the film becomes a slide show. Browsers without WebGL 2 or JavaScript get stills. A slow graphics card gets fewer pixels instead of fewer frames. Text and search engines need none of it: the page is plain HTML, written at build time.

Connections lose files. Everything the page needs goes through `src/surely.js`, which asks again until it is there: scenes, pictures, typefaces and the program itself. Until then a line says that the scene is still on its way, and the film waits for it. If the site has changed since somebody opened it, the page starts again at the same place.

## Changing the content

All facts and texts are in **[`src/content.js`](src/content.js)**.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # writes dist/
```

Netlify builds and publishes every push to `main`. With `[skip netlify]` in the commit message it does not.

## Where things are

| Path | What it does |
|---|---|
| `src/content.js` | every sentence, the narrator's as well |
| `src/argument.json` | what the doctors say, and when |
| `src/dictation.json` | what is dictated to Bolo, what it wrote, and when |
| `src/papers.json`, `src/journals.json`, `src/scholar.json` | papers, impact factors, the last known numbers |
| `src/page/` | turns the content into HTML at build time |
| `src/main.js` | texts, lists, menu, live numbers |
| `src/surely.js` | asks again for every file that got lost on the way |
| `src/play.js` | the player: how long everything takes, and who takes over when |
| `src/narrator.js` | the sentences between the chapters |
| `src/sound/desk.js` | the mixing desk: which sound is how loud at which place |
| `src/sound/sounds.js` | how every sound is made |
| `src/deck.js` | the playing cards |
| `src/yours.js` | what the visitor's browser tells about its machine |
| `src/contact.js`, `src/contact.json` | the check before the address, and the sealed address |
| `src/film/index.js` | the director: acts, playhead, input, resolution |
| `src/film/*.js` | one file per scene or object, each says at the top what it shows |
| `src/film/solids.js` | the construction kit for all machines: plates, drums, pipes, frames |
| `src/styles/` | the look, starting with the contour rules in `tokens.css`; phones in `phone.css` |
| `tools/update-papers.mjs` | the daily job |
| `tools/build_geometry.py` | builds the anatomy in `public/film` from the atlas |
| `tools/build_noise.py` | adds the kinds of noise, made with Biosim |
| `tools/build_heart_sounds.py` | cuts the heart sounds out of the phonocardiogram |
| `tools/build_voices.py` | lets the doctors argue |
| `tools/build_dictation.py` | dictates to Bolo and writes down its answers |
| `tools/build_contact.py` | draws the pictures of the check and seals the address |
| `tools/build_fonts.py` | cuts the fonts down to the letters in use |

## Credits

- Anatomy: BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International. Meshes were combined, simplified and reshaped.
- Heart sounds: [PhysioNet/CinC Challenge 2016](https://physionet.org/content/challenge-2016/1.0.0/), Open Data Commons Attribution License 1.0. Liu et al., *An open access database for the evaluation of heart sound algorithms*, Physiol. Meas. 2016.
- Voices: [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), Apache License 2.0.
- Coastlines: [Natural Earth](https://www.naturalearthdata.com/), public domain.
- Typefaces: Anybody, Mona Sans and Noto Nastaliq Urdu, all under the SIL Open Font License 1.1.
