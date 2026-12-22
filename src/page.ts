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

const STYLE = `
body { font-family: system-ui, sans-serif; line-height: 1.5; max-width: 40rem; margin: 0 auto; padding: 1rem; overflow-wrap: break-word; }
header p { margin: 0; color: #444; }
form p { margin: 0.75rem 0; }
label { display: block; font-weight: 600; }
input, select, button { font: inherit; min-height: 2.75rem; box-sizing: border-box; }
input, select { width: 100%; }
button { padding: 0 1rem; border: 2px solid #1c3f94; border-radius: 4px; background: #fff; color: #1c3f94; cursor: pointer; }
button.main { background: #1c3f94; color: #fff; }
button:focus-visible, input:focus-visible, select:focus-visible, a:focus-visible { outline: 3px solid #1c3f94; outline-offset: 2px; }
ol { padding-left: 1.25rem; }
li { margin: 0.5rem 0; }
li > time, li > strong, li > span { display: block; }
.missing { color: #555; font-style: italic; }
.notice { border: 2px solid #1c3f94; border-radius: 4px; padding: 0.5rem 0.75rem; }
`;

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
<h1>What's on</h1>
<p><span lang="ko">물때</span>, multtae: the tide table a fisherman plans the week by.</p>
</header>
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
    return html`<p>${nothingUpcoming(view, filtered)}</p>`;
  }
  return html`<ol>
${view.events.map((event) => html`<li><time datetime="${event.day}">${dayLabel(event.day)}</time>
<strong>${event.title}</strong>
${event.place === undefined ? html`<span class="missing">Place not given</span>` : html`<span>${event.place}</span>`}</li>`)}
</ol>${view.more ? html`<p class="notice">There are more events than this page shows. Pick a day to see them.</p>` : ''}`;
}

// Says what was asked: "Nothing upcoming at Harbour Hall on Sunday, 27 December 2026."
function nothingUpcoming(view: View, filtered: boolean): string {
  if (!filtered) return 'Nothing upcoming.';
  const at = view.place === undefined ? '' : ` at ${view.place}`;
  const on = view.day === undefined ? '' : ` on ${dayLabel(view.day)}`;
  return `Nothing upcoming${at}${on}.`;
}
