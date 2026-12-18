import type { BookingView } from "./types";

export type LookupResult =
  | { kind: "ok"; view: Extract<BookingView, { found: true }> }
  | { kind: "not_found" }
  | { kind: "too_many" }
  | { kind: "error" };

export async function lookup(ref: string): Promise<LookupResult> {
  try {
    const res = await fetch(`/api/bookings/${encodeURIComponent(ref)}`, { cache: "no-store" });
    if (res.status === 404) return { kind: "not_found" };
    if (res.status === 429) return { kind: "too_many" };
    if (!res.ok) return { kind: "error" };
    const view = (await res.json()) as BookingView;
    return view.found ? { kind: "ok", view } : { kind: "not_found" };
  } catch {
    return { kind: "error" };
  }
}

const KEY = (ref: string) => `wait:${ref}`;

/** Remember the last answer so the wait screen shows instantly and survives going offline. */
export function saveLast(view: Extract<BookingView, { found: true }>, at: number) {
  try { sessionStorage.setItem(KEY(view.ref), JSON.stringify({ view, at })); } catch {}
}

export function loadLast(ref: string): { view: Extract<BookingView, { found: true }>; at: number } | null {
  try {
    const raw = sessionStorage.getItem(KEY(ref));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
