// multtae: what's on, read from sallimmang. Reads only. The token is read from the environment and never sent to a page.
import { createServer } from 'node:http';
import { todayIn } from './days.ts';
import { createHandler } from './app.ts';
import { sallimmangClient } from './sallimmang.ts';

const token = process.env.SALLIMMANG_TOKEN ?? '';
if (token === '') {
  console.error('multtae needs a read token from sallimmang: set SALLIMMANG_TOKEN, then start it again. README has the steps.');
  process.exit(1);
}

const base = process.env.SALLIMMANG_URL ?? 'http://127.0.0.1:3000';
const timeZone = process.env.MULTTAE_TIMEZONE || undefined;
try {
  todayIn(timeZone);
} catch {
  console.error(`MULTTAE_TIMEZONE is "${timeZone}", which isn't a time zone name like Asia/Seoul. Fix it and start again.`);
  process.exit(1);
}

const port = Number(process.env.PORT ?? 3200);
const host = process.env.MULTTAE_HOST ?? '127.0.0.1';

const handler = createHandler({
  client: sallimmangClient({ base, token }),
  today: () => todayIn(timeZone),
  log: (message) => console.error(`${new Date().toISOString()} ${message}`),
});

createServer((request, response) => {
  handler(request, response).catch((error: unknown) => {
    console.error(`${new Date().toISOString()} ${error instanceof Error ? error.message : String(error)}`);
    if (!response.headersSent) response.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('Something went wrong on the server. Try again in a moment.');
  });
}).listen(port, host, () => {
  console.log(`multtae listening at http://${host}:${port}, reading ${base}`);
});
