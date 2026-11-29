#!/usr/bin/env node
/**
 * Minimal bug report receiver (DEBT-014).
 *
 * Use it to check that reports sent from the game are actually received:
 *
 *   npm run bug-receiver            # listens on http://localhost:8787/reports
 *   # in .env.local: VITE_BUG_REPORT_ENDPOINT=http://localhost:8787/reports
 *
 * Every report is written to `bug-reports/<report id>/` (report.json + the
 * attached files) and printed in the terminal. It is a test tool, not a
 * production server: no auth, no rate limit.
 */
import { createServer } from 'node:http';
import { mkdir, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const CORS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept',
};

const safeName = (name) => basename(String(name)).replace(/[^\w.-]/g, '_') || 'file';

const send = (res, status, body) => {
    res.writeHead(status, { ...CORS, 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
};

/**
 * @param {{ dir: string, log?: (msg: string) => void }} options
 * @returns {import('node:http').Server}
 */
export const createReceiver = ({ dir, log = console.log }) => createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
        res.writeHead(204, CORS);
        res.end();
        return;
    }
    if (req.method !== 'POST' || !req.url.startsWith('/reports')) {
        send(res, 404, { error: 'POST /reports only' });
        return;
    }
    try {
        const request = new Request(`http://localhost${req.url}`, {
            method: 'POST',
            headers: req.headers,
            body: req,
            duplex: 'half',
        });
        const form = await request.formData();
        const report = JSON.parse(form.get('report'));
        const id = safeName(report.id || `bug-${Date.now()}`);
        const target = join(dir, id);
        await mkdir(target, { recursive: true });
        await writeFile(join(target, 'report.json'), JSON.stringify(report, null, 2));
        const saved = [];
        for (const file of form.getAll('attachments')) {
            const name = safeName(file.name);
            await writeFile(join(target, name), Buffer.from(await file.arrayBuffer()));
            saved.push(name);
        }
        log(`Received ${id}: "${report.description}" (${report.logs?.length ?? 0} log entries, files: ${saved.join(', ') || 'none'}) -> ${target}`);
        send(res, 201, { id, files: saved });
    } catch (e) {
        log(`Rejected a report: ${e.message}`);
        send(res, 400, { error: e.message });
    }
});

/* v8 ignore start -- CLI entry point, exercised by `npm run bug-receiver` */
const isMain = import.meta.url === pathToFileURL(process.argv[1] || '').href;
if (isMain) {
    const port = Number(process.env.PORT || 8787);
    const dir = resolve(process.env.BUG_REPORT_DIR || 'bug-reports');
    createReceiver({ dir }).listen(port, () => {
        console.log(`Bug report receiver listening on http://localhost:${port}/reports, saving to ${dir}`);
    });
}
/* v8 ignore stop */
