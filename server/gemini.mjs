// Google Gemini, used for AI Explain, through the Interactions API (POST /v1beta/interactions, streamed).
// The key stays on the server (GEMINI_API_KEY) and goes in the x-goog-api-key header; the browser never sees it.
// Docs: https://ai.google.dev/api/interactions-api and https://ai.google.dev/gemini-api/docs/streaming

export const DEFAULT_GEMINI_MODEL = 'gemini-4-carbon';

export class GeminiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** The answer text of a finished (not streamed) interaction: the text in its model_output steps. */
export function interactionText(interaction) {
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  return steps
    .filter((s) => s?.type === 'model_output' && Array.isArray(s.content))
    .flatMap((s) => s.content.filter((c) => c?.type === 'text' && typeof c.text === 'string').map((c) => c.text))
    .join('');
}

/**
 * Reads the stream of server-sent events and yields the answer text as it arrives.
 * Text comes in step.delta events of model_output steps; thought steps (the model thinking) are skipped.
 */
export async function* readInteractionStream(body) {
  const dec = new TextDecoder();
  const stepType = new Map();
  let buf = '';
  const handle = function* (block) {
    const data = block
      .split('\n')
      .filter((l) => l.startsWith('data:'))
      .map((l) => l.slice(5).trimStart())
      .join('\n');
    if (!data || data === '[DONE]') return;
    let e;
    try {
      e = JSON.parse(data);
    } catch {
      return;
    }
    if (e?.event_type === 'error' || (e?.error && !e.event_type)) throw new GeminiError(502, e.error?.message || 'Gemini stopped');
    if (e?.event_type === 'step.start') stepType.set(e.index, e.step?.type);
    if (e?.event_type === 'step.delta' && e.delta?.type === 'text' && typeof e.delta.text === 'string' && stepType.get(e.index) !== 'thought') yield e.delta.text;
  };
  for await (const chunk of body) {
    buf += dec.decode(chunk, { stream: true }).replace(/\r\n/g, '\n');
    let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const block = buf.slice(0, i);
      buf = buf.slice(i + 2);
      yield* handle(block);
    }
  }
  if (buf.trim()) yield* handle(buf);
}

export function createGemini({ apiKey, model = DEFAULT_GEMINI_MODEL, fetchImpl = fetch, base = 'https://generativelanguage.googleapis.com/v1beta' }) {
  return {
    name: 'gemini',
    model,
    /** Yields pieces of the answer as they arrive. */
    async stream({ prompt, system }) {
      const res = await fetchImpl(`${base}/interactions`, {
        method: 'POST',
        headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify({
          model,
          input: prompt,
          ...(system ? { system_instruction: system } : {}),
          stream: true,
          store: false, // readers' questions are not kept by Google for later retrieval
        }),
        signal: AbortSignal.timeout(90_000),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new GeminiError(res.status, data?.error?.message || `Gemini answered HTTP ${res.status}`);
      }
      // If the answer comes back whole instead of streamed, hand it over in one piece.
      if ((res.headers.get('content-type') || '').includes('application/json')) {
        const text = interactionText(await res.json());
        return (async function* () {
          if (text) yield text;
        })();
      }
      return readInteractionStream(res.body);
    },
  };
}
