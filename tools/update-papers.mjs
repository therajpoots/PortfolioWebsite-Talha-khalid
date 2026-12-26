// Keeps the papers and the citation numbers of the site up to date. GitHub runs it once a day,
// see .github/workflows/papers.yml. By hand:
//
//   node tools/update-papers.mjs [folder for scholar.json]
//
// 1. It reads the public Google Scholar profile (its robots.txt allows /citations?user=) and writes
//    the numbers to scholar.json. The page loads that file live, so no new build is needed for it.
// 2. It looks for papers that are not in src/papers.json yet: on the profile, and in Crossref under
//    the ORCID iD. A paper is only added if Crossref knows it as published and lists the author.
//    Preprints and manuscripts under review are therefore never added.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCHOLAR = '5fxhlsQAAAAJ';
const ORCID = '0009-0000-0481-3525';
const PUBLISHED = new Set(['journal-article', 'proceedings-article', 'book-chapter', 'book']);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const papersFile = path.join(root, 'src', 'papers.json');
const numbersFile = path.join(root, 'src', 'scholar.json');
const output = process.argv[2];

const pause = (milliseconds) => new Promise((resolve) => {
  setTimeout(resolve, milliseconds);
});

async function load(url, headers = {}) {
  let problem;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (attempt) await pause(4000 * 3 ** attempt);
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
  });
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

// ------------------------------------------------------------------ the run

const papers = JSON.parse(await readFile(papersFile, 'utf8'));
const kept = JSON.parse(await readFile(numbersFile, 'utf8').catch(() => '{}'));

let scholar = null;
try {
  scholar = await readScholar();
} catch (error) {
  // The numbers of yesterday stay. New papers can still come from Crossref.
  console.log(`::warning::Google Scholar could not be read today: ${error.message}`);
}

const added = await findNew(papers, scholar?.list ?? []);
if (added.length) {
  papers.sort((a, b) => a.online.localeCompare(b.online));
  await writeFile(papersFile, `${JSON.stringify(papers, null, 2)}\n`);
  added.forEach(({ title, journal }) => console.log(`New paper: ${title} (${journal})`));
}

if (scholar) {
  const cited = Object.fromEntries(papers.flatMap(({ doi, title }) => {
    const entry = scholar.list.find((other) => sameTitle(other.title, title));
    return entry ? [[doi, entry.cited]] : [];
  }));
  const { citations, h, i10, years } = scholar;
  const numbers = { updated: new Date().toISOString(), profile: SCHOLAR, citations, h, i10, years, cited };
  const text = `${JSON.stringify(numbers, null, 2)}\n`;
  // The copy in src/ is what the page shows until the live file has arrived.
  if (added.length || !kept.updated) await writeFile(numbersFile, text);
  if (output) {
    await mkdir(output, { recursive: true });
    await writeFile(path.join(output, 'scholar.json'), text);
  }
  console.log(`${citations} citations, h-index ${h}, i10-index ${i10}, ${scholar.list.length} papers on the profile, ${papers.length} on the site`);
}
