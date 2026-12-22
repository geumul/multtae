import type { IncomingMessage, ServerResponse } from 'node:http';
import { isDay } from './days.ts';
import { renderPage, type View } from './page.ts';
import type { Client, Event } from './sallimmang.ts';

export type AppOptions = {
  client: Client;
  // Today's day as "YYYY-MM-DD". Given, so a test can say what day it is.
  today: () => string;
  log: (message: string) => void;
};

// Only the one page. Everything else is a 404, and anything but GET is a 405: nothing here is written to.
export function createHandler({ client, today, log }: AppOptions) {
  return async function handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    if (request.method !== 'GET') return send(response, 405, 'Only GET is allowed here.', { allow: 'GET' });
    // parse, not new URL: "//" isn't an address at all, and that's a 404 like any other wrong one.
    const url = URL.parse(request.url ?? '/', 'http://multtae.local');
    if (url?.pathname !== '/') return send(response, 404, 'Not here. The what\'s-on page is at /.');

    const now = today();
    const notes: string[] = [];
    let day = url.searchParams.get('day') ?? undefined;
    const place = url.searchParams.get('place') || undefined;
    if (day !== undefined && day !== '' && !isDay(day)) {
      notes.push('That isn\'t a day, so the list isn\'t narrowed by it.');
      day = undefined;
    } else if (day !== undefined && day !== '' && day < now) {
      notes.push('That day has passed. The list starts from today.');
      day = undefined;
    } else if (day === '') {
      day = undefined;
    }

    const from = day ?? now;
    const result = await client.upcoming(day === undefined ? { from } : { from, to: day });
    if (!result.ok) log(`sallimmang couldn't be read: ${result.reason}`);

    const found = result.ok ? result.events : undefined;
    const events = found?.filter((event) => place === undefined || event.place === place);
    const view: View = {
      today: now,
      day,
      place,
      places: placesOf(found ?? [], place),
      events,
      more: result.ok && result.more,
      notice: notes.length === 0 ? undefined : notes.join(' '),
    };
    const page = renderPage(view).text;
    return send(response, result.ok ? 200 : 503, page, { 'content-type': 'text/html; charset=utf-8' });
  };
}

// The place in the address is always one of the choices, even when no event is on it or sallimmang can't be asked, so
// the box never shows "All places" while the list is still filtered by one.
function placesOf(events: Event[], chosen: string | undefined): string[] {
  const places = new Set<string>();
  if (chosen !== undefined) places.add(chosen);
  for (const event of events) if (event.place !== undefined) places.add(event.place);
  return [...places].sort((a, b) => a.localeCompare(b));
}

function send(response: ServerResponse, status: number, body: string, headers: Record<string, string> = {}): void {
  response.writeHead(status, {
    'content-type': 'text/plain; charset=utf-8',
    'cache-control': 'no-store',
    'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'",
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    ...headers,
  });
  response.end(body);
}
