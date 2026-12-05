// Light formatting for AI answers. Models are asked for plain paragraphs but sometimes add **bold**, *italics* or a list;
// this turns that into structure for React to draw, so nothing is ever inserted as HTML.

export type Inline = { text: string; bold?: boolean; italic?: boolean };
export type Block =
  | { type: 'p'; lines: Inline[][] }
  | { type: 'heading'; inline: Inline[] }
  | { type: 'ul' | 'ol'; items: Inline[][] };

/** **bold**, __bold__, *italic* and _italic_. An unfinished marker (while the answer is still arriving) stays as text. */
export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*([^*]+)\*\*|__([^_]+)__|\*([^*\s][^*]*?)\*|(?<![\w])_([^_\s][^_]*?)_(?![\w])/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    if (m[1] ?? m[2]) out.push({ text: (m[1] ?? m[2])!, bold: true });
    else out.push({ text: (m[3] ?? m[4])!, italic: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

const BULLET = /^\s*[-*•]\s+/;
const NUMBER = /^\s*\d+[.)]\s+/;
const HEADING = /^\s*#{1,6}\s+/;

export function parseRichText(text: string): Block[] {
  const blocks: Block[] = [];
  for (const chunk of text.replace(/\r/g, '').split(/\n\s*\n/)) {
    const lines = chunk.split('\n').filter((l) => l.trim());
    if (!lines.length) continue;
    let para: string[] = [];
    let list: { type: 'ul' | 'ol'; items: string[] } | null = null;
    const flushPara = () => {
      if (para.length) blocks.push({ type: 'p', lines: para.map((l) => parseInline(l.trim())) });
      para = [];
    };
    const flushList = () => {
      if (list) blocks.push({ type: list.type, items: list.items.map(parseInline) });
      list = null;
    };
    for (const line of lines) {
      const kind = BULLET.test(line) ? 'ul' : NUMBER.test(line) ? 'ol' : null;
      if (HEADING.test(line)) {
        flushPara();
        flushList();
        blocks.push({ type: 'heading', inline: parseInline(line.replace(HEADING, '').replace(/#+\s*$/, '').trim()) });
      } else if (kind) {
        flushPara();
        if (list && list.type !== kind) flushList();
        list ??= { type: kind, items: [] };
        list.items.push(line.replace(kind === 'ul' ? BULLET : NUMBER, '').trim());
      } else if (list && /^\s{2,}/.test(line)) {
        list.items[list.items.length - 1] += ` ${line.trim()}`; // a wrapped list item
      } else {
        flushList();
        para.push(line);
      }
    }
    flushPara();
    flushList();
  }
  return blocks;
}

/** The answer as plain text, for copying: markers removed. */
export function plainText(text: string): string {
  return parseRichText(text)
    .map((b) => {
      const s = (xs: Inline[]) => xs.map((x) => x.text).join('');
      if (b.type === 'p') return b.lines.map(s).join('\n');
      if (b.type === 'heading') return s(b.inline);
      return b.items.map((it, i) => `${b.type === 'ol' ? `${i + 1}.` : '•'} ${s(it)}`).join('\n');
    })
    .join('\n\n');
}
