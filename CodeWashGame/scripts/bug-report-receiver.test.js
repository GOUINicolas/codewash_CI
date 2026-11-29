import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildReport, deliverReport } from '../src/services/bugReport';
import { createReceiver } from './bug-report-receiver.mjs';

/**
 * End-to-end check that a report sent by the game is received (DEBT-014):
 * the real deliverReport() posts to the real receiver over HTTP.
 */
let dir;
let server;
let url;
const messages = [];

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'bug-reports-'));
  server = createReceiver({ dir, log: (m) => messages.push(m) });
  await new Promise((r) => server.listen(0, r));
  url = `http://localhost:${server.address().port}/reports`;
});

afterEach(async () => {
  await new Promise((r) => server.close(r));
  await rm(dir, { recursive: true, force: true });
});

describe('bug report receiver', () => {
  it('stores the report and its attachments', async () => {
    const report = buildReport({ form: { description: 'Boss is invincible' }, logs: [{ message: 'oops' }], save: { k: 'v' } });
    const shot = new File([new Uint8Array([1, 2, 3])], '../../evil name.png', { type: 'image/png' });
    const result = await deliverReport({ report, files: [shot], config: { endpoint: url }, fetchImpl: fetch });

    expect(result).toEqual({ status: 'sent', receiptId: report.id });
    const files = await readdir(join(dir, report.id));
    expect(files.sort()).toEqual(['evil_name.png', 'report.json']);
    const stored = JSON.parse(await readFile(join(dir, report.id, 'report.json'), 'utf8'));
    expect(stored.description).toBe('Boss is invincible');
    expect(stored.save).toEqual({ k: 'v' });
    expect([...(await readFile(join(dir, report.id, 'evil_name.png')))]).toEqual([1, 2, 3]);
    expect(messages.at(-1)).toContain('Boss is invincible');
  });

  it('answers CORS preflight', async () => {
    const res = await fetch(url, { method: 'OPTIONS' });
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
  });

  it('rejects other routes and malformed bodies', async () => {
    expect((await fetch(url.replace('/reports', '/nope'))).status).toBe(404);
    const bad = new FormData();
    bad.append('report', 'not json');
    const res = await fetch(url, { method: 'POST', body: bad });
    expect(res.status).toBe(400);
    expect(messages.at(-1)).toContain('Rejected');
  });

  it('names a report without id', async () => {
    const body = new FormData();
    body.append('report', JSON.stringify({ description: 'no id' }));
    const res = await fetch(url, { method: 'POST', body });
    expect(res.status).toBe(201);
    expect((await res.json()).id).toMatch(/^bug-\d+$/);
  });
});
