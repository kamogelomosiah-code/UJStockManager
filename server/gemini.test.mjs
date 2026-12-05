import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGemini, interactionText } from './gemini.mjs';

const sse = (chunks) =>
  new Response(
    new ReadableStream({
      start(c) {
        for (const ch of chunks) c.enqueue(new TextEncoder().encode(ch));
        c.close();
      },
    }),
    { status: 200, headers: { 'content-type': 'text/event-stream' } },
  );

const ev = (type, o) => `event: ${type}\r\ndata: ${JSON.stringify({ ...o, event_type: type })}\r\n\r\n`;

test('Gemini (Interactions API): key in a header, model, system text and prompt sent; only the answer text is streamed', async () => {
  let seen;
  const gemini = createGemini({
    apiKey: 'secret',
    model: 'gemini-4-carbon',
    fetchImpl: async (url, init) => {
      seen = { url, init };
      const events =
        ev('interaction.created', { interaction: { id: 'i1', status: 'in_progress' } }) +
        ev('step.start', { index: 0, step: { type: 'thought' } }) +
        ev('step.delta', { index: 0, delta: { type: 'thought_summary', text: 'thinking…' } }) +
        ev('step.delta', { index: 0, delta: { type: 'text', text: 'hidden thought' } }) +
        ev('step.stop', { index: 0 }) +
        ev('step.start', { index: 1, step: { type: 'model_output' } }) +
        ev('step.delta', { index: 1, delta: { type: 'text', text: 'Hello ' } }) +
        ev('step.delta', { index: 1, delta: { type: 'text', text: 'there' } }) +
        ev('step.stop', { index: 1 }) +
        ev('interaction.completed', { interaction: { id: 'i1', status: 'completed' } }) +
        'event: done\r\ndata: [DONE]\r\n\r\n';
      // Split mid-event, as a network would.
      return sse([events.slice(0, 333), events.slice(333, 700), events.slice(700)]);
    },
  });
  const out = [];
  for await (const t of await gemini.stream({ prompt: 'John 3:16', system: 'Be kind' })) out.push(t);
  assert.equal(out.join(''), 'Hello there');
  assert.equal(seen.url, 'https://generativelanguage.googleapis.com/v1beta/interactions');
  assert.equal(seen.init.method, 'POST');
  assert.equal(seen.init.headers['x-goog-api-key'], 'secret');
  assert.ok(!seen.url.includes('secret'), 'the key is never put in the address');
  assert.deepEqual(JSON.parse(seen.init.body), { model: 'gemini-4-carbon', input: 'John 3:16', system_instruction: 'Be kind', stream: true, store: false });
});

test('Gemini: a refused request or an error event becomes an error with Google’s message', async () => {
  const refused = createGemini({ apiKey: 'k', fetchImpl: async () => Response.json({ error: { message: 'API key not valid' } }, { status: 400 }) });
  await assert.rejects(refused.stream({ prompt: 'x' }), /API key not valid/);
  const broken = createGemini({ apiKey: 'k', fetchImpl: async () => sse([ev('error', { error: { code: 'internal', message: 'Model overloaded' } })]) });
  await assert.rejects(async () => {
    for await (const _ of await broken.stream({ prompt: 'x' }));
  }, /Model overloaded/);
});

test('Gemini: an answer that comes back whole is used as one piece', async () => {
  const whole = { id: 'i1', steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'text', text: 'All at once' }] }] };
  assert.equal(interactionText(whole), 'All at once');
  const gemini = createGemini({ apiKey: 'k', fetchImpl: async () => Response.json(whole) });
  const out = [];
  for await (const t of await gemini.stream({ prompt: 'x' })) out.push(t);
  assert.deepEqual(out, ['All at once']);
});
