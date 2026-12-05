/** "John 3:16", "John 3:16–18", "John 3:16–18, 20" from a book name, chapter and verse numbers in any order. */
export function formatRef(bookName: string, chapter: number, verses: number[]): string {
  const v = [...new Set(verses)].sort((a, b) => a - b);
  if (!v.length) return `${bookName} ${chapter}`;
  const parts: string[] = [];
  let start = v[0];
  let prev = v[0];
  for (const n of [...v.slice(1), Number.NaN]) {
    if (n === prev + 1) {
      prev = n;
      continue;
    }
    parts.push(start === prev ? `${start}` : `${start}–${prev}`);
    start = prev = n;
  }
  return `${bookName} ${chapter}:${parts.join(', ')}`;
}
