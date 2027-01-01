/**
 * Counting letters as people see them, and which files a box takes.
 *
 * Why it exists: `string.length` calls one emoji or one Bangla cluster several
 * letters, and `maxLength` can cut it in half (case 35).
 * Load-bearing: no imports; tools/checks/kit-controls.mjs runs this file alone.
 */

/** The letters of `s` as a person sees them; code points where the browser cannot tell. */
export function letters(s: string): string[] {
  const Seg = (Intl as unknown as { Segmenter?: new () => { segment(s: string): Iterable<{ segment: string }> } }).Segmenter;
  return Seg ? Array.from(new Seg().segment(s), (p) => p.segment) : Array.from(s);
}

/**
 * The edit from `before` to `after`, held to `max` letters. Only the part that
 * was put in is shortened, so typing into a full field changes nothing and the
 * end of the text is never eaten. `caret` is where the insert now ends.
 */
export function clip(before: string, after: string, max: number): { text: string; caret: number | null } {
  const a = letters(before);
  const b = letters(after);
  if (b.length <= max || b.length <= a.length) return { text: after, caret: null };
  let start = 0;
  while (start < a.length && a[start] === b[start]) start++;
  let end = 0;
  while (end < a.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  const room = Math.max(0, max - start - end);
  const head = b.slice(0, start).concat(b.slice(start, b.length - end).slice(0, room)).join('');
  return { text: head + b.slice(b.length - end).join(''), caret: head.length };
}

/** An `<input accept>` list, for files that were dropped and so skipped the picker. */
export function accepts(file: { name: string; type: string }, accept: string): boolean {
  const list = accept.split(',').map((a) => a.trim().toLowerCase()).filter(Boolean);
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return !list.length || list.some((a) =>
    a.startsWith('.') ? name.endsWith(a) : a.endsWith('/*') ? type.startsWith(a.slice(0, -1)) : type === a,
  );
}

export function __selfcheck(): string {
  const family = '👨‍👩‍👧';
  if (letters(`a${family}`).length !== 2) throw new Error('letters: an emoji is one letter');
  const cases: [string, string, number, string][] = [
    ['abc', 'abcd', 3, 'abc'], // typing when full
    ['abc', 'aXbc', 3, 'abc'], // and in the middle
    ['ab', `ab${family}${family}`, 3, `ab${family}`], // a paste ends on a whole emoji
    ['ad', 'abcd', 3, 'abd'],
    ['abcdef', 'abcde', 3, 'abcde'], // already too long: deleting still works
    ['', 'hello', 10, 'hello'],
  ];
  for (const [before, after, max, want] of cases)
    if (clip(before, after, max).text !== want) throw new Error(`clip("${before}", "${after}", ${max}) is not "${want}"`);
  const csv = { name: 'Lifts.CSV', type: 'text/csv' };
  if (!accepts(csv, '.csv') || !accepts(csv, 'text/*') || accepts(csv, 'image/*') || !accepts(csv, ''))
    throw new Error('accepts: wrong answer');
  return 'text ok';
}
