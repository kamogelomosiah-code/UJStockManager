// Reads a stream of server-sent events and yields the data of each event (multi-line data joined), as text.
// Comment lines (": keep-alive") and other fields are skipped.
export async function* sseData(body) {
  const dec = new TextDecoder();
  let buf = '';
  const dataOf = (block) =>
    block
      .split('\n')
      .filter((l) => l.startsWith('data:'))
      .map((l) => l.slice(5).replace(/^ /, ''))
      .join('\n');
  for await (const chunk of body) {
    buf += dec.decode(chunk, { stream: true }).replace(/\r\n/g, '\n');
    let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const data = dataOf(buf.slice(0, i));
      buf = buf.slice(i + 2);
      if (data) yield data;
    }
  }
  const rest = dataOf(buf + dec.decode());
  if (rest) yield rest;
}

/** Each event's data parsed as JSON; events that aren't JSON (such as [DONE]) are skipped. */
export async function* sseJson(body) {
  for await (const data of sseData(body)) {
    try {
      yield JSON.parse(data);
    } catch {
      /* not JSON */
    }
  }
}
