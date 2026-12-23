import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { createHandler } from '../src/app.ts';
import { sallimmangClient } from '../src/sallimmang.ts';
import { eventEntry, stubSallimmang, type Reply } from './stub.ts';

const TODAY = '2026-12-22';
const TOKEN = 'slm_read_token_for_the_tests_only_0123456789';

// Starts multtae on a free port against a stub, and returns a function that asks it for a path.
async function multtaeFor(reply: Reply, { today = TODAY } = {}) {
  const sallimmang = await stubSallimmang(reply);
  const logged: string[] = [];
  const handler = createHandler({
    client: sallimmangClient({ base: sallimmang.url, token: TOKEN, timeoutMs: 2000 }),
    today: () => today,
    log: (message) => logged.push(message),
  });
  const server: Server = createServer((request, response) => void handler(request, response));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as { port: number };
  const get = async (path: string, init: RequestInit = {}) => {
    const response = await fetch(`http://127.0.0.1:${port}${path}`, { redirect: 'manual', ...init });
    return { status: response.status, headers: response.headers, body: await response.text() };
  };
  return {
    get,
    asked: sallimmang.asked,
    logged,
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await sallimmang.close();
    },
  };
}

// The list, as the page shows it: one line per event, in order.
// Each line is the day it's under, its title and its place, with " | " between them.
function listed(body: string): string[] {
  const words = (markup: string) => markup.replace(/<[^>]+>/g, '\n').split('\n').map((part) => part.trim()).filter(Boolean);
  return [...body.matchAll(/<section>([\s\S]*?)<\/section>/g)].flatMap(([, section]) => {
    const [, heading] = /<h2>([\s\S]*?)<\/h2>/.exec(section)!;
    return [...section.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(([, item]) => [...words(heading), ...words(item)].join(' | '));
  });
}

test('asks sallimmang for the event type only, with the token, never the other types', async () => {
  const app = await multtaeFor({ body: { entries: [], next: null } });
  try {
    await app.get('/');
    await app.get('/?day=2026-12-30&place=Dock%20hall');
    assert.ok(app.asked.length >= 2);
    for (const asked of app.asked) {
      assert.equal(asked.path, '/api/types/event/entries');
      assert.equal(asked.authorization, `Bearer ${TOKEN}`);
    }
  } finally {
    await app.close();
  }
});

test('lists upcoming events soonest first, leaves out a day-less event, says when there is no place', async () => {
  const app = await multtaeFor({
    body: {
      entries: [
        eventEntry('b', { title: 'Knot class', day: '2026-12-23', place: null }),
        eventEntry('c', { title: 'No date', day: null, place: 'Hall' }),
        eventEntry('a', { title: 'Harbour quiz', day: '2026-12-24', place: 'Dock hall' }),
      ],
      next: null,
    },
  });
  try {
    const { status, body } = await app.get('/');
    assert.equal(status, 200);
    assert.deepEqual(listed(body), [
      'Wednesday, 23 December 2026 | Knot class | Place not given',
      'Thursday, 24 December 2026 | Harbour quiz | Dock hall',
    ]);
    assert.doesNotMatch(body, /No date/);
  } finally {
    await app.close();
  }
});

test('events on one day sit under one heading for it', async () => {
  const app = await multtaeFor({
    body: {
      entries: [
        eventEntry('a', { title: 'Quiz', day: '2026-12-24', place: 'Hall' }),
        eventEntry('b', { title: 'Walk', day: '2026-12-23', place: 'Pier' }),
        eventEntry('c', { title: 'Carols', day: '2026-12-24', place: 'Pier' }),
      ],
      next: null,
    },
  });
  try {
    const { body } = await app.get('/');
    assert.equal(body.match(/<h2>/g)?.length, 2);
    assert.equal(body.match(/Thursday, 24 December 2026/g)?.length, 1);
    assert.deepEqual(listed(body), [
      'Wednesday, 23 December 2026 | Walk | Pier',
      'Thursday, 24 December 2026 | Carols | Pier',
      'Thursday, 24 December 2026 | Quiz | Hall',
    ]);
  } finally {
    await app.close();
  }
});

test('says nothing is upcoming, instead of showing an empty list', async () => {
  const app = await multtaeFor({ body: { entries: [], next: null } });
  try {
    const { status, body } = await app.get('/');
    assert.equal(status, 200);
    assert.match(body, /Nothing upcoming\./);
  } finally {
    await app.close();
  }
});

test('when sallimmang is down, says it cannot get the list and never shows a count in its place', async () => {
  const app = await multtaeFor({ status: 500, body: { error: { message: 'broken' } } });
  try {
    const { status, body } = await app.get('/');
    assert.equal(status, 503);
    assert.match(body, /Can't get the list right now/);
    assert.doesNotMatch(body, /Nothing upcoming/);
    assert.ok(app.logged.some((line) => line.includes('sallimmang couldn\'t be read')));
  } finally {
    await app.close();
  }
});

test('when a list is not a list, says it cannot get the list', async () => {
  const app = await multtaeFor({ body: { something: 'else' } });
  try {
    const { status, body } = await app.get('/');
    assert.equal(status, 503);
    assert.match(body, /Can't get the list right now/);
  } finally {
    await app.close();
  }
});

test('follows the next page until there is none', async () => {
  let call = 0;
  const app = await multtaeFor(({ query }) => {
    call += 1;
    if (query.get('cursor') === null) {
      return { body: { entries: [eventEntry('a', { title: 'First', day: '2026-12-23', place: 'Hall' })], next: 'NEXT1' } };
    }
    return { body: { entries: [eventEntry('b', { title: 'Second', day: '2026-12-24', place: 'Hall' })], next: null } };
  });
  try {
    const { body } = await app.get('/');
    assert.equal(call, 2);
    assert.equal(app.asked[1].query.get('cursor'), 'NEXT1');
    assert.deepEqual(listed(body).map((line) => line.split(' | ').slice(1).join(', ')), ['First, Hall', 'Second, Hall']);
  } finally {
    await app.close();
  }
});

test('an event moved to an earlier day while the pages are read is still listed, in day order', async () => {
  // Created order: page 1 has the two later events; page 2 has one that sallimmang now says is on the 23rd.
  const app = await multtaeFor(({ query }) => {
    if (query.get('cursor') === null) {
      return {
        body: {
          entries: [
            eventEntry('a', { title: 'Late quiz', day: '2026-12-28', place: 'Hall' }),
            eventEntry('b', { title: 'Mid walk', day: '2026-12-26', place: 'Pier' }),
          ],
          next: 'NEXT1',
        },
      };
    }
    return { body: { entries: [eventEntry('c', { title: 'Moved knot class', day: '2026-12-23', place: 'Hall' })], next: null } };
  });
  try {
    const { body } = await app.get('/');
    assert.equal(app.asked[0].query.get('sort'), null);
    assert.deepEqual(listed(body).map((line) => line.split(' | ').slice(1).join(', ')), [
      'Moved knot class, Hall',
      'Mid walk, Pier',
      'Late quiz, Hall',
    ]);
  } finally {
    await app.close();
  }
});

test('3,000 upcoming events are all counted, and none is left out past 2,000', async () => {
  const total = 3000;
  const app = await multtaeFor(({ query }) => {
    const page = Number(query.get('cursor') ?? 0);
    const from = page * 200;
    const entries = [];
    for (let i = from; i < Math.min(from + 200, total); i++) {
      // Day 1 is the last one, so the first page holds the events that sort last.
      const day = `2026-12-${String(31 - (i % 30)).padStart(2, '0')}`;
      entries.push(eventEntry(`e${i}`, { title: `Event ${i}`, day, place: 'Hall' }));
    }
    return { body: { entries, next: from + 200 < total ? String(page + 1) : null } };
  });
  try {
    const { status, body } = await app.get('/');
    assert.equal(status, 200);
    assert.equal(app.asked.length, 15);
    assert.equal(listed(body).length, total);
    assert.doesNotMatch(body, /There are more events/);
  } finally {
    await app.close();
  }
});

test('a day filter asks for that day only, and a day that has passed is set aside', async () => {
  const app = await multtaeFor({ body: { entries: [], next: null } });
  try {
    await app.get('/?day=2026-12-30');
    assert.equal(app.asked[0].query.get('data.day.from'), '2026-12-30');
    assert.equal(app.asked[0].query.get('data.day.to'), '2026-12-30');

    const past = await app.get('/?day=2026-12-01');
    assert.match(past.body, /That day has passed/);
    assert.equal(app.asked[1].query.get('data.day.from'), TODAY);
    assert.equal(app.asked[1].query.get('data.day.to'), null);
  } finally {
    await app.close();
  }
});

test('a day that is not a day is set aside with a sentence, not passed on', async () => {
  const app = await multtaeFor({ body: { entries: [], next: null } });
  try {
    const { body } = await app.get('/?day=2026-02-30');
    assert.match(body, /That isn&#39;t a day/);
    assert.equal(app.asked[0].query.get('data.day.to'), null);
  } finally {
    await app.close();
  }
});

test('a place filter shows only that place, and offers the places on the list', async () => {
  const app = await multtaeFor({
    body: {
      entries: [
        eventEntry('a', { title: 'Quiz', day: '2026-12-24', place: 'Dock hall' }),
        eventEntry('b', { title: 'Walk', day: '2026-12-25', place: 'Pier' }),
      ],
      next: null,
    },
  });
  try {
    const { body } = await app.get('/?place=Pier');
    assert.deepEqual(listed(body).map((line) => line.split(' | ').slice(1).join(', ')), ['Walk, Pier']);
    assert.match(body, /<option value="Dock hall">/);
    assert.match(body, /<option value="Pier" selected>/);
  } finally {
    await app.close();
  }
});

test('the place in the address stays selected when nothing is on it, and says what was asked', async () => {
  const app = await multtaeFor({ body: { entries: [], next: null } });
  try {
    const { body } = await app.get('/?day=2026-12-24&place=Harbour%20Hall');
    assert.match(body, /<option value="Harbour Hall" selected>/);
    assert.match(body, /Nothing upcoming at Harbour Hall on Thursday, 24 December 2026\./);
    assert.match(body, /<a href="\/">Show everything upcoming<\/a>/);
  } finally {
    await app.close();
  }
});

test('the place in the address stays selected when sallimmang cannot be asked', async () => {
  const app = await multtaeFor({ status: 500, body: { error: { message: 'broken' } } });
  try {
    const { body } = await app.get('/?place=Harbour%20Hall');
    assert.match(body, /<option value="Harbour Hall" selected>/);
    assert.match(body, /Can't get the list right now/);
    assert.match(body, /Show everything upcoming/);
  } finally {
    await app.close();
  }
});

test('an unfiltered page has no way to show everything, because it already does', async () => {
  const app = await multtaeFor({ body: { entries: [], next: null } });
  try {
    const { body } = await app.get('/');
    assert.match(body, /Nothing upcoming\./);
    assert.doesNotMatch(body, /Show everything upcoming/);
  } finally {
    await app.close();
  }
});

test('a title with HTML in it is shown as text', async () => {
  const app = await multtaeFor({
    body: { entries: [eventEntry('a', { title: '<img src=x onerror=alert(1)>', day: '2026-12-24', place: 'A & B' })], next: null },
  });
  try {
    const { body } = await app.get('/');
    assert.doesNotMatch(body, /<img/);
    assert.match(body, /&#60;img/);
    assert.match(body, /A &#38; B/);
  } finally {
    await app.close();
  }
});

test('the token never reaches the page, and only GET is answered', async () => {
  const app = await multtaeFor({ body: { entries: [], next: null } });
  try {
    const page = await app.get('/');
    assert.doesNotMatch(page.body, new RegExp(TOKEN));
    const post = await app.get('/', { method: 'POST', body: 'x=1' });
    assert.equal(post.status, 405);
    for (const wrong of ['/anything', '//', '///', '//?day=2026-12-24']) {
      assert.equal((await app.get(wrong)).status, 404, wrong);
    }
    assert.match(page.headers.get('content-security-policy') ?? '', /default-src 'none'/);
  } finally {
    await app.close();
  }
});

test('a place that is not on the event type at all refuses the list, instead of saying Place not given on every event', async () => {
  const app = await multtaeFor({
    body: {
      entries: [
        eventEntry('a', { title: 'Knot class', day: '2026-12-23', place: null }),
        eventEntry('b', { title: 'Quiz', day: '2026-12-24' }),
      ],
      next: null,
    },
  });
  try {
    const { status, body } = await app.get('/');
    assert.equal(status, 503);
    assert.match(body, /Can't get the list right now/);
    assert.doesNotMatch(body, /Place not given/);
    assert.ok(app.logged.some((line) => line.includes('"place"')));
  } finally {
    await app.close();
  }
});

test('a title or a day taken off the type refuses the list too, and a null place is still not given', async () => {
  const noTitle = await multtaeFor({ body: { entries: [eventEntry('a', { day: '2026-12-24', place: 'Hall' })], next: null } });
  try {
    const { status } = await noTitle.get('/');
    assert.equal(status, 503);
    assert.ok(noTitle.logged.some((line) => line.includes('"title"')));
  } finally {
    await noTitle.close();
  }

  const noDay = await multtaeFor({ body: { entries: [eventEntry('a', { title: 'Quiz', place: 'Hall' })], next: null } });
  try {
    const { status } = await noDay.get('/');
    assert.equal(status, 503);
    assert.ok(noDay.logged.some((line) => line.includes('"day"')));
  } finally {
    await noDay.close();
  }
});
