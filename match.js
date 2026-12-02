// Shared by the app and generate-data.mjs so the drills mark notes the same way the generator validates them.
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Normalise a typed abbreviation for exact comparison: ignore case, spaces and full stops; "A^" means "Â". */
export const normalise = (s = '') => s.toLowerCase().replace(/[\s.]/g, '').replace(/a\^/g, 'â');

/** True when a typed abbreviation matches any accepted form of a term. */
export const abbreviationMatches = (typed, term) =>
  !!typed.trim() && term.abbreviations.some((a) => normalise(a) === normalise(typed));

/** True when a free-text note contains any accepted abbreviation for a term as a standalone token. */
export function noteContains(note, term) {
  const text = ` ${note.toLowerCase().replace(/a\^/g, 'â')} `;
  return term.abbreviations.some((a) => {
    const token = a.toLowerCase().replace(/\.$/, '');
    return new RegExp(`(^|[^a-z0-9])${reEsc(token)}\\.?(?=$|[^a-z0-9])`).test(text);
  });
}
