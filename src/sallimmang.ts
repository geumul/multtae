// The one place this app talks to sallimmang. It asks for one type, `event`, and nothing else. The token stays here and
// never reaches a page. See README: a read token can read every type, so the type is named in this file only.
import { isDay } from './days.ts';

export const EVENT_TYPE = 'event';
const PAGE_SIZE = 200;
// Fetched in the order sallimmang keeps (created first), not sorted by it: sorted paging can skip an event whose day
// changes while the pages are being read. So every page is read, and the list is sorted here. The ceiling is far past
// any list this page has to show; if it's ever hit, the page says so rather than showing a part.
const MAX_PAGES = 100;

export type Event = { id: string; title: string; day: string; place: string | undefined };

export type Upcoming = { ok: true; events: Event[]; more: boolean } | { ok: false; reason: string };

export type Fetch = (url: string, init: { headers: Record<string, string>; signal: AbortSignal }) => Promise<Response>;

export type ClientOptions = { base: string; token: string; fetch?: Fetch; timeoutMs?: number };

export type Client = {
  upcoming(range: { from: string; to?: string }): Promise<Upcoming>;
};

export function sallimmangClient({ base, token, fetch: send = fetch, timeoutMs = 5000 }: ClientOptions): Client {
  const root = base.replace(/\/+$/, '');

  async function pageOf(range: { from: string; to?: string }, cursor: string | undefined) {
    const params = new URLSearchParams({ 'data.day.from': range.from, limit: String(PAGE_SIZE) });
    if (range.to !== undefined) params.set('data.day.to', range.to);
    if (cursor !== undefined) params.set('cursor', cursor);
    const response = await send(`${root}/api/types/${EVENT_TYPE}/entries?${params}`, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`sallimmang answered ${response.status}`);
    return readPage(await response.json());
  }

  return {
    async upcoming(range) {
      try {
        const events: Event[] = [];
        let cursor: string | undefined;
        for (let page = 1; ; page++) {
          const result = await pageOf(range, cursor);
          events.push(...result.events);
          if (result.next === null) return { ok: true, events: soonestFirst(events), more: false };
          if (page === MAX_PAGES) return { ok: true, events: soonestFirst(events), more: true };
          cursor = result.next;
        }
      } catch (error) {
        return { ok: false, reason: error instanceof Error ? error.message : 'unknown' };
      }
    },
  };
}

// Soonest day first; events on the same day by title, then id, so the same list comes out every time.
function soonestFirst(events: Event[]): Event[] {
  return events.sort((a, b) => a.day.localeCompare(b.day) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}

// Only the parts this page uses. A day that isn't a day is dropped, so it can't land on the wrong date. An empty place
// (null) is "not given", not an error. A field that isn't on the entry at all (taken off the type) is different: it
// means the type changed under us, so the whole list is refused rather than shown with "Place not given" on every event.
const FIELDS = ['title', 'day', 'place'] as const;

function readPage(body: unknown): { events: Event[]; next: string | null } {
  if (typeof body !== 'object' || body === null || !Array.isArray((body as { entries?: unknown }).entries)) {
    throw new Error('sallimmang sent a list that is not a list of entries');
  }
  const { entries, next } = body as { entries: unknown[]; next?: unknown };
  if (next !== null && typeof next !== 'string') throw new Error('sallimmang sent a next page that is not text');

  const events: Event[] = [];
  for (const entry of entries) {
    if (typeof entry !== 'object' || entry === null) continue;
    const { id, type, data } = entry as { id?: unknown; type?: unknown; data?: unknown };
    if (type !== EVENT_TYPE || typeof id !== 'string' || typeof data !== 'object' || data === null) continue;
    for (const field of FIELDS) {
      if (!Object.hasOwn(data, field)) throw new Error(`sallimmang's event type has no "${field}" field any more`);
    }
    const { title, day, place } = data as { title?: unknown; day?: unknown; place?: unknown };
    if (!isDay(day)) continue;
    events.push({
      id,
      title: typeof title === 'string' && title.trim() !== '' ? title : 'Untitled event',
      day,
      place: typeof place === 'string' && place.trim() !== '' ? place : undefined,
    });
  }
  return { events, next: next ?? null };
}
