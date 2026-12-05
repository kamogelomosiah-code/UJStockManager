import { Check, Send, Share2 } from 'lucide-react';
import { useState } from 'react';
import { TRANSLATION_BY_ID } from '../data/translations.ts';
import { createPost, feedChanged, useCommunityAvailable } from '../lib/community.ts';
import { link, readPath } from '../lib/router.ts';
import { useAccount } from '../state/account.tsx';
import { Sheet } from './Sheet.tsx';

interface Props {
  book: string;
  chapter: number;
  verses: number[];
  reference: string;
  text: string;
  translation: string;
  onClose: () => void;
  onPosted: () => void;
}

/** Share chosen verses: post them to the community with a thought, or send them to a friend. */
export function ShareSheet({ book, chapter, verses, reference, text, translation, onClose, onPosted }: Props) {
  const account = useAccount();
  const community = useCommunityAvailable();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [sent, setSent] = useState(false);
  const abbr = TRANSLATION_BY_ID[translation]?.abbr ?? translation;

  const post = async () => {
    setBusy(true);
    setError('');
    try {
      await createPost({ book, chapter, verses, translation, text, note: note.trim() });
      feedChanged();
      setDone(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const sendToFriend = async () => {
    const url = `${location.origin}${link(readPath(book, chapter, verses[0]))}`;
    const message = `“${text}”\n${reference} (${abbr})`;
    try {
      if (navigator.share) await navigator.share({ title: reference, text: message, url });
      else {
        await navigator.clipboard.writeText(`${message}\n${url}`);
        setSent(true);
      }
    } catch {
      /* the person closed the share menu */
    }
  };

  const signedIn = Boolean(account.user);

  return (
    <Sheet title="Share" onClose={onClose}>
      <blockquote className="mb-5 rounded-2xl bg-card p-4">
        <p className="line-clamp-5 font-serif text-[16px] leading-relaxed">{text}</p>
        <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-accent">
          {reference} · {abbr}
        </p>
      </blockquote>

      {done ? (
        <div className="mb-5 rounded-2xl bg-tonal p-4 text-on-tonal">
          <p className="flex items-center gap-2 font-semibold">
            <Check size={18} /> Shared with the community
          </p>
          <p className="mt-1 text-sm opacity-90">It’s on the home page under Community.</p>
          <div className="mt-3 flex gap-2">
            <a href={link('/community')} className="h-10 rounded-full bg-accent px-4 text-sm font-semibold leading-10 text-on-accent">
              See it
            </a>
            <button onClick={onPosted} className="h-10 rounded-full px-4 text-sm font-medium hover:bg-page/40">
              Keep reading
            </button>
          </div>
        </div>
      ) : community ? (
        <div className="mb-5">
          <label className="mb-1.5 block text-sm font-medium" htmlFor="share-note">
            What does this say to you? <span className="font-normal text-muted">(optional)</span>
          </label>
          <textarea
            id="share-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={600}
            rows={3}
            placeholder="What you understood, a prayer, or why it matters today"
            className="w-full resize-none rounded-2xl border-2 border-line bg-page px-4 py-3 text-base outline-none transition-colors focus:border-accent"
          />
          {error && <p className="mt-2 text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
          {signedIn ? (
            <button
              onClick={post}
              disabled={busy}
              className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent text-base font-medium text-on-accent shadow-sm transition hover:brightness-110 disabled:opacity-60"
            >
              <Send size={18} />
              {busy ? 'Sharing…' : 'Share with the community'}
            </button>
          ) : account.available ? (
            <div className="mt-3 rounded-2xl bg-card p-4 text-sm">
              <p className="mb-3 text-subtle">Sign in to post to the community. Reading and highlighting never need an account.</p>
              <a href={link('/signin')} className="inline-block h-10 rounded-full bg-accent px-5 font-semibold leading-10 text-on-accent">
                Sign in
              </a>
            </div>
          ) : null}
        </div>
      ) : null}

      <button onClick={sendToFriend} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-tonal text-base font-medium text-on-tonal transition hover:brightness-95">
        <Share2 size={18} />
        {sent ? 'Copied: paste it anywhere' : 'Send to a friend'}
      </button>
    </Sheet>
  );
}
