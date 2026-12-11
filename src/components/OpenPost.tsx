"use client";

import { useSyncExternalStore } from "react";

/**
 * Which post is open in the side panel. Held in a tiny client store so the panel opens
 * the instant you tap, with no server round trip. The address bar still gets `?post=id`
 * (via history, not navigation) so links and the Back button keep working.
 */
let current: string | null = null;
let ready = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
const fromUrl = () => new URL(window.location.href).searchParams.get("post");

function init() {
  if (ready || typeof window === "undefined") return;
  ready = true;
  current = fromUrl();
  window.addEventListener("popstate", () => { current = fromUrl(); notify(); });
}

function setPost(id: string | null) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set("post", id); else url.searchParams.delete("post");
  if (id !== current) window.history.pushState(null, "", url);
  current = id;
  notify();
}

export function usePostId(): string | null {
  return useSyncExternalStore(
    (cb) => { init(); listeners.add(cb); return () => { listeners.delete(cb); }; },
    () => { init(); return current; },
    () => null,
  );
}

export const closePost = () => setPost(null);

export function useOpenPost() {
  return (id: string) => setPost(id);
}

export function OpenPost({ id, className, children, label }: { id: string; className?: string; children: React.ReactNode; label?: string }) {
  const open = useOpenPost();
  return (
    <button type="button" onClick={() => open(id)} aria-label={label} className={className}>
      {children}
    </button>
  );
}
