// A stand-in for sallimmang, written from its README. Serves one canned list per request, and records what was asked.
import { createServer, type Server } from 'node:http';

export type Entry = { id: string; type: string; version: number; data: Record<string, unknown>; createdAt: string; updatedAt: string };
export type Asked = { path: string; query: URLSearchParams; authorization: string | undefined };
export type Reply = { status?: number; body?: unknown } | ((asked: Asked) => { status?: number; body?: unknown });

export async function stubSallimmang(reply: Reply): Promise<{ url: string; asked: Asked[]; close: () => Promise<void> }> {
  const asked: Asked[] = [];
  const server: Server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://stub.local');
    const record: Asked = { path: url.pathname, query: url.searchParams, authorization: request.headers.authorization };
    asked.push(record);
    const answer = typeof reply === 'function' ? reply(record) : reply;
    response.writeHead(answer.status ?? 200, { 'content-type': 'application/json' });
    response.end(JSON.stringify(answer.body ?? { entries: [], next: null }));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as { port: number };
  return {
    url: `http://127.0.0.1:${port}`,
    asked,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

export function eventEntry(id: string, data: Record<string, unknown>, type = 'event'): Entry {
  return { id, type, version: 1, data, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' };
}
