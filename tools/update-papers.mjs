// Keeps the papers and the citation numbers of the site up to date. GitHub runs it every day, see
// .github/workflows/papers.yml, and so can any PC, see tools/scholar-from-this-pc.ps1. By hand:
//
//   node tools/update-papers.mjs [folder for scholar.json] [--numbers-only]
//
// 1. It reads the public Google Scholar profile (its robots.txt allows /citations?user=) and writes
//    the numbers to scholar.json. The page loads that file live, so no new build is needed for it.
//    Google often turns the servers of GitHub away. Then the last numbers from the profile stay,
//    plus the citations that Crossref has counted since.
// 2. It looks for papers that are not in src/papers.json yet: on the profile, and in Crossref under
//    the ORCID iD. A paper is only added if Crossref knows it as published and lists the author.
//    Preprints and manuscripts under review are therefore never added.
// 3. It notes the newest versions of Pulse and Bolo, so that the page does not have to ask for them.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCHOLAR = '5fxhlsQAAAAJ';
const ORCID = '0009-0000-0481-3525';
const PUBLISHED = new Set(['journal-article', 'proceedings-article', 'book-chapter', 'book']);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const papersFile = path.join(root, 'src', 'papers.json');
const numbersFile = path.join(root, 'src', 'scholar.json');
const numbersOnly = process.argv.includes('--numbers-only');
const output = process.argv.slice(2).find((word) => !word.startsWith('--'));
const REPOSITORY = 'https://raw.githubusercontent.com/therajpoots/PortfolioWebsite-Talha-khalid';
const PROGRAMS = { pulse: 'pulse-system-monitor', bolo: 'bolo' };

const pause = (milliseconds) => new Promise((resolve) => {
  setTimeout(resolve, milliseconds);
});

async function load(url, headers = {}, attempts = 3) {
  let problem;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (attempt) await pause(3000 * 3 ** attempt);
    try {
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });
      if (response.ok) return await response.text();
      problem = new Error(`${response.status} from ${new URL(url).host}`);
    } catch (error) {
      problem = error;
    }
  }
  throw problem;
}

const crossref = async (query) => JSON.parse(await load(`https://api.crossref.org/works?${query}`, {
  'User-Agent': 'papers of talha-biomedical.netlify.app (https://github.com/therajpoots)',
})).message.items;

// ------------------------------------------------------------------ Google Scholar

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', hellip: '…' };
const plain = (markup) => markup
  .replace(/<[^>]+>/g, '')
  .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex, code) => String.fromCodePoint(parseInt(code, hex ? 16 : 10)))
  .replace(/&(\w+);/g, (whole, name) => entities[name] ?? whole)
  .trim();
const first = (pattern, markup) => pattern.exec(markup)?.[1] ?? '';

async function readScholar() {
  const page = await load(`https://scholar.google.com/citations?user=${SCHOLAR}&hl=en&pagesize=100`, {
    'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
    'Accept-Language': 'en-US,en;q=0.9',
    Accept: 'text/html,application/xhtml+xml',
  }, 2);
  // The table beside the list: citations, h-index and i10-index, each for all years and for the last five.
  const table = [...page.matchAll(/class="gsc_rsb_std">(\d+)</g)].map(([, value]) => Number(value));
  if (table.length < 6) throw new Error('Google Scholar answered without the numbers of the profile');
  const years = [...page.matchAll(/class="gsc_g_t"[^>]*>(\d+)</g)].map(([, value]) => value);
  const counts = [...page.matchAll(/class="gsc_g_al"[^>]*>(\d+)</g)].map(([, value]) => Number(value));
  const list = page.split('<tr class="gsc_a_tr">').slice(1).map((row) => ({
    title: plain(first(/class="gsc_a_at"[^>]*>(.*?)<\/a>/s, row)),
    cited: Number(first(/class="gsc_a_ac[^"]*">(\d+)</, row)) || 0,
  }));
  return {
    citations: table[0],
    h: table[2],
    i10: table[4],
    // A year without citations has no bar, so the two lists only belong together when they are as long.
    years: years.length === counts.length ? Object.fromEntries(years.map((year, i) => [year, counts[i]])) : {},
    list,
  };
}

// ------------------------------------------------------------------ comparing titles

const words = (title) => title.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean);

/** Two titles are the same paper if nearly all of their words agree. */
function sameTitle(a, b) {
  const [one, two] = [new Set(words(a)), new Set(words(b))];
  const shared = [...one].filter((word) => two.has(word)).length;
  return shared / Math.max(1, one.size, two.size) > 0.86;
}

// ------------------------------------------------------------------ new papers

const isHim = ({ family = '', given = '', ORCID: id = '' }) => id.endsWith(ORCID)
  || (/khalid/i.test(`${family} ${given}`) && /talha/i.test(`${family} ${given}`));

const proper = (name) => (name === name.toUpperCase() ? name.charAt(0) + name.slice(1).toLowerCase() : name);
const shorten = (author) => {
  if (isHim(author)) return 'Khalid RT';
  const letters = (author.given ?? '').split(/[\s.-]+/).filter(Boolean).map((part) => part[0].toUpperCase()).join('');
  return `${proper((author.family ?? author.name ?? '').trim())} ${letters}`.trim();
};

function describe(work) {
  const proceedings = work.type !== 'journal-article';
  const containers = work['container-title'] ?? [];
  const journal = proceedings ? containers.find((name) => /proceedings|conference/i.test(name)) ?? containers[0] : containers[0];
  const issue = work.issue ? `(${work.issue})` : '';
  const place = work['article-number'] ?? work.page?.replace('-', '–') ?? '';
  const [year, month = 1, day = 1] = work.created['date-parts'][0];
  return {
    doi: work.DOI.toLowerCase(),
    title: plain(work.title[0]).replace(/[\u2010\u2011]/g, '-').replace(/\s+/g, ' '),
    authors: work.author.map(shorten),
    journal: plain(journal ?? ''),
    reference: [`${work.volume ?? ''}${issue}`, place].filter(Boolean).join(', '),
    year: (work['published-print'] ?? work.published ?? work.issued)['date-parts'][0][0],
    online: [year, month, day].map((part) => String(part).padStart(2, '0')).join('-'),
    proceedings,
    cited: work['is-referenced-by-count'],
  };
}

async function findNew(papers, scholarList) {
  const known = (title, doi) => papers.some((paper) => paper.doi.toLowerCase() === doi?.toLowerCase() || sameTitle(paper.title, title));
  const candidates = await crossref(`filter=orcid:${ORCID}&rows=100&sort=created&order=desc`);
  for (const { title } of scholarList.filter((entry) => !known(entry.title))) {
    const found = await crossref(`rows=5&query.bibliographic=${encodeURIComponent(title)}`);
    candidates.push(...found.filter((work) => work.title?.[0] && sameTitle(work.title[0], title)));
    await pause(1000);
  }
  const added = [];
  candidates.forEach((work) => {
    if (!work.title?.[0] || !work.author || !PUBLISHED.has(work.type) || !work.author.some(isHim)) return;
    if (known(work.title[0], work.DOI)) return;
    const paper = describe(work);
    papers.push(paper);
    added.push(paper);
  });
  return added;
}

// ------------------------------------------------------------------ numbers without Google Scholar

/** The h-index: that many papers have been cited at least that many times. */
const hIndex = (counts) => counts.sort((a, b) => b - a).filter((count, i) => count > i).length;

async function countByCrossref(papers) {
  const works = await crossref(`filter=${papers.map(({ doi }) => `doi:${doi}`).join(',')}&select=DOI,is-referenced-by-count&rows=${papers.length}`);
  return Object.fromEntries(works.map((work) => [work.DOI.toLowerCase(), work['is-referenced-by-count']]));
}

/** The last numbers from the profile, plus what Crossref has counted since. */
function moveOn(before, counted) {
  const { base } = before;
  const cited = Object.fromEntries(Object.entries(base.cited).map(([doi, count]) => {
    const since = (counted[doi] ?? 0) - (base.counted[doi] ?? 0);
    return [doi, count + Math.max(0, since)];
  }));
  const counts = Object.values(cited);
  const more = counts.reduce((sum, count) => sum + count, 0) - Object.values(base.cited).reduce((sum, count) => sum + count, 0);
  return {
    ...before,
    citations: base.citations + more,
    h: Math.max(base.h, hIndex([...counts])),
    i10: Math.max(base.i10, counts.filter((count) => count >= 10).length),
    cited,
  };
}

/** The newest version of a program, read from the address to which its download page leads. */
async function readVersion(repository) {
  const address = `https://github.com/therajpoots/${repository}/releases/latest`;
  const { headers } = await fetch(address, { redirect: 'manual', signal: AbortSignal.timeout(30000) });
  return /\/tag\/v?(\d+(?:\.\d+)+)$/.exec(headers.get('location') ?? '')?.[1];
}

// ------------------------------------------------------------------ the run

const own = JSON.parse(await readFile(papersFile, 'utf8'));
// A PC may not have the newest list: papers are added on GitHub.
const papers = numbersOnly ? await load(`${REPOSITORY}/main/src/papers.json`, {}, 1).then(JSON.parse).catch(() => own) : own;
const built = JSON.parse(await readFile(numbersFile, 'utf8'));
const published = await load(`${REPOSITORY}/data/scholar.json`, {}, 1).then(JSON.parse).catch(() => built);
const before = published.scholar >= built.scholar ? published : built;

let scholar = null;
try {
  scholar = await readScholar();
} catch (error) {
  console.log(`::warning::Google Scholar did not answer (${error.message}). Going on with its numbers of ${before.scholar.slice(0, 10)} and Crossref.`);
}

if (!numbersOnly) {
  const added = await findNew(papers, scholar?.list ?? before.list ?? []);
  if (added.length) {
    papers.sort((a, b) => a.online.localeCompare(b.online));
    await writeFile(papersFile, `${JSON.stringify(papers, null, 2)}\n`);
    added.forEach(({ title, journal }) => console.log(`New paper: ${title} (${journal})`));
  }
}

const now = new Date().toISOString();
const counted = await countByCrossref(papers);
let numbers;
if (scholar) {
  const { citations, h, i10, years, list } = scholar;
  const cited = Object.fromEntries(papers.flatMap(({ doi, title }) => {
    const entry = list.find((other) => sameTitle(other.title, title));
    return entry ? [[doi, entry.cited]] : [];
  }));
  const base = { citations, h, i10, cited, counted };
  numbers = { updated: now, scholar: now, profile: SCHOLAR, citations, h, i10, years, cited, list, base };
} else {
  numbers = { ...moveOn(before, counted), updated: now };
}
for (const [name, repository] of Object.entries(PROGRAMS)) {
  numbers[name] = await readVersion(repository).catch(() => null) ?? before[name];
}
if (output) {
  await mkdir(output, { recursive: true });
  await writeFile(path.join(output, 'scholar.json'), `${JSON.stringify(numbers, null, 2)}\n`);
}
console.log(`${numbers.citations} citations, h-index ${numbers.h}, i10-index ${numbers.i10}, ${papers.length} papers on the site`);
