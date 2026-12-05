import { Check, Copy, Share2, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { TRANSLATION_BY_ID } from '../data/translations.ts';
import { explain, type ExplainKind } from '../lib/ai.ts';
import { setHighlight } from '../lib/highlights.ts';
import type { HighlightColor } from '../lib/types.ts';
import { ShareSheet } from './ShareSheet.tsx';
import { Sheet } from './Sheet.tsx';

const COLORS: { id: HighlightColor; label: string }[] = [
  { id: 'yellow', label: 'Yellow' },
  { id: 'green', label: 'Green' },
  { id: 'blue', label: 'Blue' },
  { id: 'pink', label: 'Pink' },
];

interface Props {
  book: string;
  chapter: number;
  verses: number[];
  reference: string;
  text: string;
  refs: string[];
  /** The colour all chosen verses share, if any. */
  current: HighlightColor | null;
  /** Translation id (see src/data/translations.ts). */
  translation: string;
  ai: boolean;
  onDone: () => void;
}

/** The bar that appears when verses are tapped: highlight colours, copy, and "Explain" (AI). */
export function VerseActions({ book, chapter, verses, reference, text, refs, current, translation, ai, onDone }: Props) {
  const [explaining, setExplaining] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [copied, setCopied] = useState(false);
  const abbr = TRANSLATION_BY_ID[translation]?.abbr ?? translation;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`“${text}” ${reference} (${abbr})`);
      setCopied(true);
      setTimeout(onDone, 700);
    } catch {
      /* clipboard blocked: nothing to do */
    }
  };

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" role="toolbar" aria-label="Verse actions">
        <div className="sheet-panel mx-auto max-w-xl rounded-[28px] bg-card px-4 pb-3 pt-3 shadow-[0_4px_24px_rgb(0_0_0/0.18)]">
          <div className="mb-2 flex items-center gap-2">
            <p className="min-w-0 flex-1 truncate text-sm font-semibold">{reference}</p>
            <button onClick={onDone} aria-label="Clear selection" className="-mr-1 flex h-9 w-9 items-center justify-center rounded-full hover:bg-tonal">
              <X size={18} />
            </button>
          </div>
          <div className="flex items-center gap-1">
            <div className="flex items-center gap-1.5" role="group" aria-label="Highlight">
              {COLORS.map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    setHighlight(refs, current === c.id ? null : c.id);
                    onDone();
                  }}
                  aria-label={current === c.id ? `Remove ${c.label.toLowerCase()} highlight` : `Highlight ${c.label.toLowerCase()}`}
                  aria-pressed={current === c.id}
                  className={`swatch-${c.id} h-8 w-8 rounded-full border-2 transition active:scale-90 ${current === c.id ? 'border-ink' : 'border-transparent'}`}
                />
              ))}
            </div>
            <span className="flex-1" />
            <button onClick={() => setSharing(true)} aria-label="Share" className="flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full text-sm font-medium hover:bg-tonal sm:px-3">
              <Share2 size={17} />
              <span className="hidden sm:inline">Share</span>
            </button>
            <button onClick={copy} aria-label={copied ? 'Copied' : 'Copy'} className="flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full text-sm font-medium hover:bg-tonal sm:px-3">
              {copied ? <Check size={17} /> : <Copy size={17} />}
              <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
            </button>
            {ai && (
              <button
                onClick={() => setExplaining(true)}
                className="ml-1 flex h-10 items-center gap-1.5 rounded-full bg-accent px-3.5 text-sm font-semibold text-on-accent shadow-sm transition hover:brightness-110 active:scale-[0.98]"
              >
                <Sparkles size={16} />
                Explain
              </button>
            )}
          </div>
        </div>
      </div>
      {sharing && (
        <ShareSheet
          book={book}
          chapter={chapter}
          verses={verses}
          reference={reference}
          text={text}
          translation={translation}
          onClose={() => setSharing(false)}
          onPosted={onDone}
        />
      )}
      {explaining && <ExplainSheet reference={reference} text={text} translation={translation} onClose={() => setExplaining(false)} />}
    </>
  );
}

const KINDS: { id: Exclude<ExplainKind, 'question'>; label: string }[] = [
  { id: 'meaning', label: 'Meaning' },
  { id: 'context', label: 'Background' },
  { id: 'apply', label: 'Live it' },
];

export function ExplainSheet({ reference, text, translation, onClose }: { reference: string; text: string; translation: string; onClose: () => void }) {
  const [kind, setKind] = useState<ExplainKind>('meaning');
  const [question, setQuestion] = useState('');
  const [asked, setAsked] = useState('');
  const [answer, setAnswer] = useState('');
  const [state, setState] = useState<'loading' | 'done' | 'failed'>('loading');
  const [error, setError] = useState('');
  const [run, setRun] = useState(0);
  const cache = useRef(new Map<string, string>());

  useEffect(() => {
    const key = `${kind}|${asked}`;
    const hit = cache.current.get(key);
    if (hit) {
      setAnswer(hit);
      setState('done');
      return;
    }
    const ctrl = new AbortController();
    setAnswer('');
    setError('');
    setState('loading');
    explain({ kind, reference, text, translation: TRANSLATION_BY_ID[translation]?.name ?? translation, question: kind === 'question' ? asked : undefined }, setAnswer, ctrl.signal).then(
      (full) => {
        cache.current.set(key, full);
        setState('done');
      },
      (e: Error) => {
        if (e.name === 'AbortError') return;
        setError(e.message);
        setState('failed');
      },
    );
    return () => ctrl.abort();
  }, [kind, asked, reference, text, translation, run]);

  const ask = (e: FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    setAsked(q);
    setKind('question');
  };

  return (
    <Sheet
      title={
        <span className="flex items-center gap-2">
          <Sparkles size={18} className="text-accent" />
          {reference}
        </span>
      }
      onClose={onClose}
      footer={
        <form onSubmit={ask} className="flex items-center gap-2">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={300}
            placeholder="Ask a question about this passage"
            className="h-11 min-w-0 flex-1 rounded-full bg-card px-4 text-[15px] outline-none ring-accent focus:ring-2"
          />
          <button type="submit" disabled={!question.trim()} className="h-11 rounded-full bg-accent px-4 text-sm font-semibold text-on-accent disabled:opacity-40">
            Ask
          </button>
        </form>
      }
    >
      <blockquote className="mb-4 line-clamp-3 border-l-4 border-tonal pl-3 font-serif text-[15px] italic text-subtle">{text}</blockquote>
      <div className="mb-4 flex flex-wrap gap-2" role="tablist">
        {KINDS.map((k) => (
          <button
            key={k.id}
            role="tab"
            aria-selected={kind === k.id}
            onClick={() => setKind(k.id)}
            className={`h-9 rounded-full border px-4 text-sm font-medium transition-colors ${
              kind === k.id ? 'border-transparent bg-tonal text-on-tonal' : 'border-line hover:bg-card'
            }`}
          >
            {k.label}
          </button>
        ))}
        {asked && (
          <button
            role="tab"
            aria-selected={kind === 'question'}
            onClick={() => setKind('question')}
            className={`h-9 max-w-full truncate rounded-full border px-4 text-sm font-medium ${kind === 'question' ? 'border-transparent bg-tonal text-on-tonal' : 'border-line hover:bg-card'}`}
          >
            Your question
          </button>
        )}
      </div>
      {kind === 'question' && <p className="mb-2 text-sm font-semibold">{asked}</p>}
      <div aria-live="polite" className="min-h-24 whitespace-pre-line text-[16px] leading-relaxed">
        {state === 'failed' ? (
          <div className="rounded-2xl bg-card p-4">
            <p className="mb-3">{error}</p>
            <button onClick={() => setRun((n) => n + 1)} className="h-10 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent">
              Try again
            </button>
          </div>
        ) : answer ? (
          <>
            {answer}
            {state === 'loading' && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-accent align-middle" />}
          </>
        ) : (
          <div className="space-y-2.5" aria-label="Thinking">
            {[92, 86, 95, 60].map((w, i) => (
              <div key={i} className="h-3.5 animate-pulse rounded-full bg-card" style={{ width: `${w}%` }} />
            ))}
          </div>
        )}
      </div>
      {state === 'done' && <p className="mt-4 text-xs text-muted">Written by AI. It can make mistakes, so read it alongside the passage.</p>}
    </Sheet>
  );
}
