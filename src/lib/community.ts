// The community feed: verses readers shared, with what they took from them. Reading is open to everyone; posting needs an account.
import { useEffect, useState } from 'react';
import { serverInfo, TOKEN_KEY } from '../cloud/api.ts';
import { API_URL } from '../config.ts';

export interface Post {
  id: string;
  name: string;
  book: string;
  chapter: number;
  verses: number[];
  translation: string;
  text: string;
  note: string;
  createdAt: number;
  mine: boolean;
}

export interface NewPost {
  book: string;
  chapter: number;
  verses: number[];
  translation: string;
  text: string;
  note: string;
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = localStorage.getItem(TOKEN_KEY);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('No connection. Check your internet and try again');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(res.status === 401 ? 'Please sign in again' : data?.error?.message || 'Something went wrong. Please try again');
  return data as T;
}

export const listPosts = (page = 1) => call<{ posts: Post[]; more: boolean }>('GET', `/api/posts?page=${page}`);
export const createPost = (post: NewPost) => call<{ post: Post }>('POST', '/api/posts', post).then((r) => r.post);
export const deletePost = (id: string) => call<{ ok: true }>('DELETE', `/api/posts/${encodeURIComponent(id)}`);

/** Lets the feed know a post was added or removed elsewhere in the app. */
const listeners = new Set<() => void>();
export const onFeedChange = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
export const feedChanged = () => listeners.forEach((l) => l());

/** null while we ask the server, then whether the community is switched on here. */
export function useCommunityAvailable(): boolean | null {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    serverInfo(API_URL).then((i) => live && setOn(Boolean(i?.community)));
    return () => {
      live = false;
    };
  }, []);
  return on;
}
