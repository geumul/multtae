import { dayLabel } from './days.ts';
import { html, raw, type Raw } from './html.ts';
import type { Event } from './sallimmang.ts';

export type View = {
  today: string;
  day: string | undefined;
  place: string | undefined;
  // Every place on the events the filters allow, so the list only offers places that have something on.
  places: string[];
  // undefined means sallimmang couldn't be asked. The page says so, and never shows an empty list in its place.
  events: Event[] | undefined;
  more: boolean;
  notice: string | undefined;
};

// The look is a printed tide table: a band of water, paper under it, and one line running down the days. Fonts are the
// reader's own and the wave is drawn in the page, because the page loads nothing from anywhere.
const STYLE = `
:root { color-scheme: light dark; --water: #0f3d57; --on-water: #fff; --on-water-soft: #cfe3ee; --paper: #f1f5f4; --card: #fff; --ink: #132530; --muted: #52646d; --line: #cddadc; --edge: #6c7f88; --press: #0f5f82; --on-press: #fff; --buoy: #c2462c; }
@media (prefers-color-scheme: dark) {
:root { --water: #123a52; --on-water: #f2f7f9; --on-water-soft: #bcd5e2; --paper: #0c161c; --card: #14232c; --ink: #e5eef1; --muted: #9eb2bb; --line: #2b3f4a; --edge: #708893; --press: #8ecdea; --on-press: #07222f; --buoy: #ff9478; }
}
body { margin: 0; font-family: system-ui, sans-serif; line-height: 1.5; background: var(--paper); color: var(--ink); overflow-wrap: anywhere; }
h1, h2 { font-family: Georgia, "Iowan Old Style", "Times New Roman", serif; line-height: 1.2; }
header { background: var(--water); color: var(--on-water); }
header div, main { max-width: 40rem; margin: 0 auto; padding: 0 1rem; }
header div { padding-top: 1.75rem; padding-bottom: 0.5rem; }
h1 { margin: 0; font-size: 2.75rem; font-weight: 700; }
header p { margin: 0.25rem 0 0; color: var(--on-water-soft); }
.wave { display: block; width: 100%; height: 12px; margin-top: -1px; fill: var(--water); }
main { padding-bottom: 2rem; }
a { color: var(--press); text-underline-offset: 0.2em; }
form { display: grid; gap: 0.75rem; margin: 1rem 0; padding: 1rem; background: var(--card); border: 1px solid var(--line); border-radius: 10px; }
form p { margin: 0; min-width: 0; }
@media (min-width: 36rem) { form { grid-template-columns: 1fr 1fr auto; align-items: end; } }
label { display: block; font-weight: 600; }
input, select, button { font: inherit; min-height: 2.75rem; box-sizing: border-box; border-radius: 6px; }
input, select { width: 100%; padding: 0.4rem 0.6rem; background: var(--card); color: var(--ink); border: 1px solid var(--edge); }
button { width: 100%; padding: 0 1.5rem; border: 2px solid var(--press); background: var(--press); color: var(--on-press); font-weight: 600; cursor: pointer; }
:focus-visible { outline: 3px solid var(--press); outline-offset: 2px; }
.days { margin: 1.5rem 0 0 0.375rem; border-left: 2px solid var(--line); padding-left: 1.25rem; }
h2 { position: relative; margin: 1.5rem 0 0.5rem; font-size: 1.25rem; }
section:first-child h2 { margin-top: 0; }
h2::before { content: ""; position: absolute; left: calc(-1.25rem - 8px); top: 0.4em; width: 8px; height: 8px; border: 3px solid var(--buoy); border-radius: 50%; background: var(--paper); }
ul { list-style: none; margin: 0; padding: 0; background: var(--card); border: 1px solid var(--line); border-radius: 10px; }
li { padding: 0.75rem 1rem; }
li + li { border-top: 1px solid var(--line); }
li > strong, li > span { display: block; }
li > strong { font-size: 1.125rem; }
li > span { color: var(--muted); }
.missing { font-style: italic; }
.notice, .said, [role=alert] { margin: 1rem 0; padding: 0.75rem 1rem; background: var(--card); border: 1px solid var(--line); border-radius: 10px; }
.notice { border: 2px solid var(--press); }
[role=alert] { border: 2px solid var(--buoy); border-left-width: 6px; }
@media (forced-colors: active) { header { border-bottom: 2px solid; } .wave { display: none; } h2::before { border-color: CanvasText; } }
`;

// The edge of the header. Decoration only, so nothing reads it out.
const WAVE = `<svg class="wave" aria-hidden="true" focusable="false"><defs><pattern id="wave" width="48" height="12" patternUnits="userSpaceOnUse"><path d="M0 0H48V4Q36 14 24 4T0 4Z"/></pattern></defs><rect width="100%" height="12" fill="url(#wave)"/></svg>`;

export function renderPage(view: View): Raw {
  const filtered = view.day !== undefined || view.place !== undefined;
  return html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>What's on · multtae</title>
<style>${raw(STYLE)}</style>
</head>
<body>
<header>
<div>
<h1>What's on</h1>
<p><span lang="ko">물때</span>, multtae: the tide table a fisherman plans the week by.</p>
</div>
</header>
${raw(WAVE)}
<main>
<form method="get" action="/">
<p><label for="day">Day</label><input id="day" name="day" type="date" min="${view.today}" value="${view.day ?? ''}"></p>
<p><label for="place">Place</label>
<select id="place" name="place">
<option value="">All places</option>
${view.places.map((place) => html`<option value="${place}"${place === view.place ? raw(' selected') : ''}>${place}</option>`)}
</select></p>
<p><button class="main">Show</button></p>
</form>
${view.notice === undefined ? '' : html`<p class="notice">${view.notice}</p>`}
${renderList(view, filtered)}
${filtered ? html`<p><a href="/">Show everything upcoming</a></p>` : ''}
</main>
</body>
</html>
`;
}

function renderList(view: View, filtered: boolean): Raw {
  if (view.events === undefined) {
    return html`<p role="alert">Can't get the list right now. Try again in a moment.</p>`;
  }
  if (view.events.length === 0) {
    return html`<p class="said">${nothingUpcoming(view, filtered)}</p>`;
  }
  return html`<div class="days">
${byDay(view.events).map(([day, events]) => html`<section>
<h2><time datetime="${day}">${dayLabel(day)}</time></h2>
<ul role="list">
${events.map((event) => html`<li><strong>${event.title}</strong>
${event.place === undefined ? html`<span class="missing">Place not given</span>` : html`<span>${event.place}</span>`}</li>
`)}</ul>
</section>
`)}</div>${view.more ? html`<p class="notice">There are more events than this page shows. Pick a day to see them.</p>` : ''}`;
}

// The events arrive soonest first, so one day's are next to each other.
function byDay(events: Event[]): [string, Event[]][] {
  const days: [string, Event[]][] = [];
  for (const event of events) {
    const last = days.at(-1);
    if (last !== undefined && last[0] === event.day) last[1].push(event);
    else days.push([event.day, [event]]);
  }
  return days;
}

// Says what was asked: "Nothing upcoming at Harbour Hall on Sunday, 27 December 2026."
function nothingUpcoming(view: View, filtered: boolean): string {
  if (!filtered) return 'Nothing upcoming.';
  const at = view.place === undefined ? '' : ` at ${view.place}`;
  const on = view.day === undefined ? '' : ` on ${dayLabel(view.day)}`;
  return `Nothing upcoming${at}${on}.`;
}
