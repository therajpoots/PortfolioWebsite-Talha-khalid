# Rana Talha Khalid

The portfolio of a biomedical engineer, told as a film you scroll: **[talha-biomedical.netlify.app](https://talha-biomedical.netlify.app/)**

![The opening: a heart drawn in contour lines beside the name](public/og.jpg)

The page is one camera move. It starts at a beating heart, enters the left carotid artery, comes out at the brain, crosses a mountain range of nine papers, rises to a globe for [Pulse](https://github.com/therajpoots/pulse-system-monitor) and [Biosim](https://github.com/therajpoots/Biosim), and ends with the credits. Your scroll position is the playhead.

## What is real in it

| Scene | Where it comes from |
|---|---|
| Heart, coronary arteries, brain | [BodyParts3D](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/), an anatomical atlas. The outer heart wall is an offset contour of the atlas' blood pools |
| The flight | the centre line of the left carotid in the same atlas, relaxed where it bends tighter than a camera can follow |
| Heartbeat | the 3D heart vector from Biosim. The trace is its projection onto the chest lead you look from, V1 to V6, so turning the heart changes the ECG |
| Light in the muscle | activation times along the surface: sinus node, atria, right ventricle and apex, base. Extra beats start in the left ventricle and spread more slowly |
| Red blood cells | the profile Evans and Fung measured in 1972 |
| Mountains | height is the journal impact factor (JCR 2026), one contour line per point |
| Citations, Pulse version | asked live from Crossref and GitHub, with the last known numbers as a fallback |

Everything is drawn with contour lines, and every corner of the interface follows the same rule: one superellipse, with nested corners as offset contours (`src/styles/tokens.css`).

## Light

three.js, no framework, no model files bigger than 120 KB. The whole anatomy is 230 KB: small meshes that are refined once in a web worker, and contour lines computed in the shader instead of stored. Text, layout and search engines need none of it: the page is plain HTML, written at build time.

There is a version for every visitor: `prefers-reduced-motion` gets cuts instead of camera moves, browsers without WebGL 2 or JavaScript get stills, and a slow graphics card gets fewer pixels instead of fewer frames.

## Changing the content

All facts and texts are in **[`src/content.js`](src/content.js)**. Add a paper there and the list, the citation count and the mountain range follow.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # writes dist/
```

Netlify builds and publishes every push to `main`.

## Where things are

| Path | What it does |
|---|---|
| `src/content.js` | every fact and sentence |
| `src/page/` | turns the content into HTML at build time |
| `src/main.js` | texts, lists, menu, live numbers |
| `src/film/index.js` | the director: camera keys, acts, resolution |
| `src/film/*.js` | one file per act: heart, artery, brain, range, globe, ridge |
| `src/styles/` | the look, starting with the contour rules in `tokens.css` |
| `tools/build_geometry.py` | builds the anatomy in `public/film` from the atlas |
| `tools/build_fonts.py` | cuts the fonts down to the letters in use |

## Credits

- Anatomy: BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International. Meshes were combined, simplified and reshaped.
- Coastlines: [Natural Earth](https://www.naturalearthdata.com/), public domain.
- Typefaces: Anybody, Mona Sans and Noto Nastaliq Urdu, all under the SIL Open Font License 1.1.
