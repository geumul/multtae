# multtae

물때, the tide table a fisherman plans the week by. Shows what's on, soonest first, with the day and the place.

It's the first of two apps on top of [sallimmang](https://github.com/geumul/sallimmang), built to find out where
sallimmang gets in the way. The events live in sallimmang. This page only reads them. Nothing is stored here, and
there's no login and no form that writes.

**What the page promises:** the what's-on page shows events only. The server asks sallimmang for the event type and
nothing else, and the token you make in step 5 can't open anything else. A token that says `every type, also ones added later` on sallimmang's
**Tokens** page was made before you could tick types: make a new one as in step 5, then delete the old one.

## Quickstart

**1. Start sallimmang.** Do steps 1 to 3 of [its README](https://github.com/geumul/sallimmang#quickstart) and leave it
running. It's up when it says `Server listening at http://127.0.0.1:3000`.

**2. Get multtae.** In a second terminal:

```
git clone https://github.com/geumul/multtae.git
cd multtae
```

Nothing to install, it only needs the Node you already have (24 or newer).

**3. Load the types.** Open <http://127.0.0.1:3000/admin>, log in, choose **Load types from a file**, pick `types.json`
from the `multtae` folder and press **See what it changes**, then **Load**. You now have an Event with a Title, a Day
and a Place. If that sallimmang had an `event` type before, read what it says it will change first.

**4. Add some events.** Choose **Event**, then **Add an entry**. Fill in the title and the day. The place is optional:
leave it empty and the page says **Place not given**. Day is required on the type, so every event has one; an entry with an empty day isn't listed.

**5. Make a read token.** Choose **Tokens**, name it `multtae`, keep **Read**, tick **Event**, press **Make token**
and copy it. It's shown once.

**6. Start multtae,** with your token pasted in.

Mac and Linux:

```
SALLIMMANG_TOKEN=paste-it-here npm start
```

Windows, in PowerShell:

```
$env:SALLIMMANG_TOKEN='paste-it-here'; npm start
```

It's up when it says `multtae listening at http://127.0.0.1:3200`. Open <http://127.0.0.1:3200> in your browser.

If it stops at once, the last lines say what's missing: a token, or a time zone name it doesn't know.

## What the page says

| When | The page says |
| --- | --- |
| Nothing from today on | `Nothing upcoming.` |
| Filters that match nothing | What was asked, like `Nothing upcoming at Harbour Hall on Thursday, 24 December 2026.` |
| sallimmang can't be reached, or answers with an error | `Can't get the list right now. Try again in a moment.` It never shows an empty list or a number in its place, because somebody might stay home on the strength of "nothing on". |
| An event with no place | `Place not given` |
| An event with no day | not listed |
| A field taken off the type (Title, Day or Place) | `Can't get the list right now.` The terminal says which field is gone. Empty is not the same as gone: an empty place is `Place not given`, a removed one refuses the list. |

**Upcoming** means dated today or later. A day in the past is set aside, and the list starts from today.

## Settings

Set these the same way as the token, before you start it.

| Setting | Without it | What it does |
| --- | --- | --- |
| `SALLIMMANG_TOKEN` | doesn't start | A read token from sallimmang. Only this app sees it. |
| `SALLIMMANG_URL` | `http://127.0.0.1:3000` | Where sallimmang is. |
| `PORT` | `3200` | The port this page listens on. |
| `MULTTAE_HOST` | `127.0.0.1` | Who can reach this page. As it is, only this machine. `0.0.0.0` is every machine that can reach yours. |
| `MULTTAE_TIMEZONE` | the computer's own | The time zone "today" is in, like `Asia/Seoul`. Set it if the computer's clock isn't where the events are. |

**On a server,** put a proxy that does https in front, like nginx or Caddy, and have it send everything on to
`http://127.0.0.1:3200`. The page works without JavaScript, and has no login, so anybody who can reach it can read it.

## Tests

```
npm test
```

They run against a stand-in for sallimmang, written from its README, so they don't need one running.

Built by [geumul](https://github.com/geumul/byeori).

## License

[MIT](LICENSE).
