// Files get lost: a connection drops for a second, a phone changes from one cell to the next. Whatever
// the page needs from the network it asks for here, and asks again when it does not come. Without that a
// single lost file leaves a hole that stays until somebody loads the page again.

const PAUSES = [350, 1100, 2800]; // milliseconds before the second attempt, the third, and the fourth
const PATIENCE = 40000;           // no complete answer after that: it is lost

/** Waits, but not longer than until the device is online again. */
export const pause = (milliseconds) => new Promise((resolve) => {
  const go = () => {
    clearTimeout(timer);
    globalThis.removeEventListener('online', go);
    resolve();
  };
  const timer = setTimeout(go, milliseconds);
  globalThis.addEventListener('online', go);
});

/**
 * Repeats a task that failed. What no repetition can mend has `final` set and is thrown at once. What is
 * thrown after the last attempt has `lost` set: later, on a better connection, it may still succeed.
 */
export async function surely(task) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await task();
    } catch (error) {
      if (error.final) throw error;
      if (attempt >= PAUSES.length) throw Object.assign(new Error(String(error)), { lost: true });
      await pause(PAUSES[attempt]);
    }
  }
}

/** A file, read as 'json', 'arrayBuffer' or 'blob'. */
export const load = (url, how) => surely(async () => {
  const response = await fetch(url, { signal: AbortSignal.timeout(PATIENCE) });
  if (!response.ok) throw Object.assign(new Error(`${url}: ${response.status}`), { final: response.status === 404 });
  return response[how]();
});

// ------------------------------------------------------------------ the program itself

const parts = JSON.parse(globalThis.document?.getElementById('parts')?.textContent ?? '{}');
const brought = new Map();

/** Puts a file into the cache of the browser, once. */
function bring(file) {
  if (!brought.has(file)) {
    brought.set(file, load(file, 'arrayBuffer').then(() => true, (error) => {
      brought.delete(file);
      throw error;
    }));
  }
  return brought.get(file);
}

/**
 * Opens a part of the program, `name` is its file in src. Until lately browsers remembered a module that
 * got lost for as long as the page was open, and did not even try again. So its files are fetched first,
 * see vite.config.js, and the import finds them in the cache. If they are gone, the site has changed since
 * the page was opened, and it has to start again, see index.html.
 */
export async function part(name, open) {
  try {
    await Promise.all((parts[name] ?? []).map(bring));
  } catch (error) {
    if (error.final) window.startAgain();
    throw error;
  }
  try {
    return await open();
  } catch (error) {
    window.startAgain();
    throw Object.assign(new Error(String(error)), { lost: true });
  }
}

/** For what nobody waits for: goes on trying for some minutes, and then lets it be. */
export async function patiently(task) {
  for (let round = 1; round < 9; round += 1) {
    try {
      await task();
      return;
    } catch {
      await pause(3000 * round);
    }
  }
}

// ------------------------------------------------------------------ pictures and typefaces

/** Asks again for every picture that did not come. Until it is there it leaves its place empty. */
export function mendPictures() {
  const attempts = new WeakMap();
  const mend = async (picture) => {
    const attempt = attempts.get(picture) ?? 0;
    attempts.set(picture, attempt + 1);
    picture.dataset.lost = '';
    // It was near the screen a moment ago, so there is nothing to wait for.
    picture.loading = 'eager';
    if (attempt > 7) return;
    await pause(Math.min(15000, 500 * 2 ** attempt));
    if (picture.srcset) picture.srcset = `${picture.srcset}`;
    else picture.src = `${picture.src}`;
  };
  document.addEventListener('error', ({ target }) => {
    if (target instanceof HTMLImageElement && target.getAttribute('src')) mend(target);
  }, true);
  document.addEventListener('load', ({ target }) => {
    if (target instanceof HTMLImageElement) delete target.dataset.lost;
  }, true);
  [...document.images].filter((picture) => picture.getAttribute('src') && picture.complete && !picture.naturalWidth).forEach(mend);
}

const nameOf = (family) => family.replace(/["']/g, '');

/** The browser asks only once for a typeface. One that did not come is added again by hand. */
export function mendTypefaces(whenMended) {
  const mending = new Set();
  const mend = async (face) => {
    const family = nameOf(face.family);
    if (mending.has(family)) return;
    mending.add(family);
    const rule = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules])
      .find((entry) => entry instanceof CSSFontFaceRule && nameOf(entry.style.getPropertyValue('font-family')) === family);
    const [, url] = rule.style.getPropertyValue('src').match(/url\(["']?([^"')]+)/);
    const { weight, stretch } = face;
    for (let round = 0; round < 6; round += 1) {
      try {
        const fresh = new FontFace(family, await load(url, 'arrayBuffer'), { weight, stretch });
        document.fonts.add(await fresh.load());
        whenMended();
        return;
      } catch {
        await pause(6000);
      }
    }
  };
  document.fonts.addEventListener('loadingerror', ({ fontfaces }) => fontfaces.forEach(mend));
  [...document.fonts].filter(({ status }) => status === 'error').forEach(mend);
}

/** Waits for a typeface before words are drawn with it, but not for ever: any words are better than none. */
export async function typeface(family) {
  const isHere = () => [...document.fonts].some((face) => nameOf(face.family) === family && face.status === 'loaded');
  for (let i = 0; i < 40 && !isHere(); i += 1) {
    await new Promise((resolve) => {
      setTimeout(resolve, 150);
    });
  }
}
