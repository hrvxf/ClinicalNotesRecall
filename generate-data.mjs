import fs from 'node:fs';
import { noteContains } from './match.js';

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const errors = [];

// ---- Terms: one markdown table per "## Section" ----
const terms = [];
let section = null;
for (const line of fs.readFileSync('source-terms.md', 'utf8').split('\n')) {
  const heading = line.match(/^##\s+(.+)$/);
  if (heading) { section = heading[1].trim(); continue; }
  if (!section || !line.startsWith('|')) continue;
  const cells = line.split('|').slice(1, -1).map((c) => c.trim());
  if (cells[0] === 'Term' || /^-+$/.test(cells[0])) continue;
  const [term, abbr = '', description = ''] = cells;
  if (!term) continue;
  const id = slug(term);
  if (terms.some((t) => t.id === id)) errors.push(`Duplicate term: ${term}`);
  terms.push({
    id,
    category: section,
    term,
    abbreviations: abbr ? abbr.split(/\s+or\s+/).map((a) => a.trim()).filter(Boolean) : [],
    description
  });
}
const byName = new Map(terms.map((t) => [t.term.toLowerCase(), t]));

// ---- Notes: "## Note" blocks with Plain / Shorthand / Uses ----
const notes = [];
for (const block of fs.readFileSync('source-notes.md', 'utf8').split(/^##\s+/m).slice(1)) {
  const field = (name) => block.match(new RegExp(`\\*\\*${name}:\\*\\*\\s*(.+)`))?.[1].trim();
  const title = block.split('\n')[0].trim();
  const plain = field('Plain'), shorthand = field('Shorthand'), uses = field('Uses');
  if (!plain || !shorthand || !uses) { errors.push(`${title}: needs Plain, Shorthand and Uses`); continue; }
  const ids = [];
  for (const name of uses.split(';').map((s) => s.trim()).filter(Boolean)) {
    const t = byName.get(name.toLowerCase());
    if (!t) errors.push(`${title}: unknown term "${name}"`);
    else if (!t.abbreviations.length) errors.push(`${title}: "${name}" has no abbreviation to check`);
    else if (!noteContains(shorthand, t)) errors.push(`${title}: shorthand doesn't contain ${t.abbreviations.join(' or ')} (${name})`);
    else ids.push(t.id);
  }
  notes.push({ id: `note-${notes.length + 1}`, plain, shorthand, uses: ids });
}

if (errors.length) {
  console.error(errors.map((e) => `✗ ${e}`).join('\n'));
  process.exit(1);
}
fs.writeFileSync('data.json', JSON.stringify({ terms, notes }, null, 2) + '\n');
console.log(`Generated ${terms.length} terms and ${notes.length} practice notes.`);
