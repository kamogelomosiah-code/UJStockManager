import { MessageCircleHeart, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { BOOK_BY_CODE, refName } from '../data/books.ts';
import { TRANSLATION_BY_ID } from '../data/translations.ts';
import { deletePost, feedChanged, listPosts, onFeedChange, useCommunityAvailable, type Post } from '../lib/community.ts';
import { formatRef } from '../lib/refs.ts';
import { link, readPath } from '../lib/router.ts';
import { timeAgo } from '../lib/time.ts';
import { STYLE_BY_ID } from '../lib/verseImage.ts';
import { useAccount } from '../state/account.tsx';

/** The feed on the home page: verses readers shared and what they took from them. */
export function CommunityFeed() {
  const available = useCommunityAvailable();
  const account = useAccount();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [more, setMore] = useState(false);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const r = await listPosts(1);
      setPosts(r.posts);
      setMore(r.more);
      setPage(1);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    if (available) void load();
  }, [available, load, account.user?.uid]);
  useEffect(() => onFeedChange(() => void load()), [load]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const r = await listPosts(page + 1);
      setPosts((p) => [...(p ?? []), ...r.posts.filter((x) => !p?.some((y) => y.id === x.id))]);
      setMore(r.more);
      setPage(page + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoadingMore(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await deletePost(id);
      setPosts((p) => p?.filter((x) => x.id !== id) ?? null);
      feedChanged();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (available === false) {
    return <Empty text="The community isn’t switched on for this site yet. Everything else works as usual." />;
  }

  return (
    <div>
      <div className="mb-5 flex items-start gap-3 rounded-3xl bg-card p-4">
        <MessageCircleHeart size={22} className="mt-0.5 shrink-0 text-accent" />
        <p className="text-[15px] leading-relaxed text-subtle">
          Verses other readers shared, and what they took from them. To share your own, tap a verse while reading and choose{' '}
          <strong className="font-semibold text-ink">Share</strong>, or share the verse of the day from the top of this page.
        </p>
      </div>
      {error && (
        <div className="mb-4 rounded-2xl bg-card p-4 text-center">
          <p className="mb-3">{error}</p>
          <button onClick={load} className="h-10 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent">
            Try again
          </button>
        </div>
      )}
      {!posts && !error ? (
        <div className="space-y-3" aria-label="Loading">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-3xl bg-card" />
          ))}
        </div>
      ) : posts && posts.length === 0 ? (
        <Empty text="Nothing shared yet. Be the first: open a chapter, tap a verse and choose Share." />
      ) : (
        <ul className="space-y-3">
          {posts?.map((p) => (
            <li key={p.id}>
              <PostCard post={p} onDelete={p.mine ? () => remove(p.id) : undefined} />
            </li>
          ))}
        </ul>
      )}
      {more && (
        <div className="mt-5 flex justify-center">
          <button onClick={loadMore} disabled={loadingMore} className="h-11 rounded-full bg-tonal px-6 text-sm font-medium text-on-tonal disabled:opacity-60">
            {loadingMore ? 'Loading…' : 'Show more'}
          </button>
        </div>
      )}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-3xl bg-card px-6 py-10 text-center text-subtle">{text}</p>;
}

export function PostCard({ post, onDelete }: { post: Post; onDelete?: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const book = BOOK_BY_CODE[post.book];
  const reference = book ? formatRef(refName(post.book), post.chapter, post.verses) : post.book;
  const look = post.style ? STYLE_BY_ID[post.style] : undefined;
  return (
    <article className="rounded-3xl bg-card p-5">
      <header className="mb-3 flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tonal text-sm font-semibold text-on-tonal" aria-hidden>
          {post.name.trim().charAt(0).toUpperCase() || 'A'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{post.mine ? `${post.name} (you)` : post.name}</p>
          <p className="text-xs text-muted">{timeAgo(post.createdAt)}</p>
        </div>
        {onDelete &&
          (confirm ? (
            <div className="flex items-center gap-1">
              <button onClick={() => setConfirm(false)} className="h-9 rounded-full px-3 text-sm hover:bg-tonal">
                Keep
              </button>
              <button onClick={onDelete} className="h-9 rounded-full bg-[#b3261e] px-3 text-sm font-medium text-white">
                Remove
              </button>
            </div>
          ) : (
            <button onClick={() => setConfirm(true)} aria-label="Remove your post" className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-tonal">
              <Trash2 size={17} />
            </button>
          ))}
      </header>
      {post.note && <p className="mb-3 whitespace-pre-line text-[15px] leading-relaxed">{post.note}</p>}
      <a
        href={book ? link(readPath(post.book, post.chapter, post.verses[0])) : link('/')}
        style={look ? { background: look.bg, color: look.ink } : undefined}
        className={`block rounded-2xl transition hover:brightness-[0.98] ${look ? 'px-6 py-7 text-center' : 'bg-page p-4'}`}
      >
        <p className={`font-serif leading-relaxed ${look ? 'text-[18px]' : 'text-[16px]'}`}>{post.text}</p>
        {look && <span className="mx-auto mt-4 block h-0.5 w-8 rounded-full" style={{ background: look.accent }} aria-hidden />}
        <p className={`mt-2 text-xs font-semibold uppercase tracking-wider ${look ? 'mt-3' : 'text-accent'}`} style={look ? { color: look.accent } : undefined}>
          {reference} · {TRANSLATION_BY_ID[post.translation]?.abbr ?? post.translation}
        </p>
      </a>
    </article>
  );
}
