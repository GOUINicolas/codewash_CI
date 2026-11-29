import { afterEach, describe, expect, it, vi } from 'vitest';
import { getBugReportConfig } from '../config/bugReport';
import { resetClock, setClock } from '../utils/clock';
import {
  buildMailto,
  buildReport,
  collectEnvironment,
  deliverReport,
  downloadText,
  MAX_FILE_BYTES,
  summarizeReport,
  toFormData,
  validateReport,
} from './bugReport';

afterEach(() => {
  resetClock();
  vi.restoreAllMocks();
});

const file = (name, size = 10, type = 'image/png') => new File([new Uint8Array(size)], name, { type });
const form = (overrides = {}) => ({ description: 'The boss never dies', steps: 'Fight boss', replyEmail: '', includeLogs: true, includeSave: true, ...overrides });
const sampleReport = () => {
  setClock(() => Date.parse('2026-11-29T10:00:00Z'));
  return buildReport({
    form: form(),
    logs: [{ level: 'error', message: 'x' }],
    save: { heroSkills_v23_p1: '{}' },
    environment: { appVersion: '1.0', userAgent: 'UA' },
    files: [file('shot.png', 3)],
  });
};

describe('getBugReportConfig', () => {
  it('reads and trims the Vite variables', () => {
    expect(getBugReportConfig({ VITE_BUG_REPORT_ENDPOINT: ' http://x ', VITE_BUG_REPORT_EMAIL: 'a@b.c', VITE_APP_VERSION: '2' }))
      .toEqual({ endpoint: 'http://x', contactEmail: 'a@b.c', appVersion: '2' });
  });

  it('defaults to nothing configured', () => {
    expect(getBugReportConfig({})).toEqual({ endpoint: '', contactEmail: '', appVersion: 'dev' });
    expect(getBugReportConfig()).toHaveProperty('endpoint');
  });
});

describe('validateReport', () => {
  it('accepts a described report with valid files', () => {
    expect(validateReport({ description: 'Something broke here', files: [file('a.png'), file('save.json')] })).toEqual([]);
  });

  it('requires a description', () => {
    expect(validateReport({ description: ' short ' })).toHaveLength(1);
    expect(validateReport({ description: undefined })).toHaveLength(1);
  });

  it('checks the reply e-mail only when given', () => {
    expect(validateReport({ description: 'long enough text', replyEmail: 'nope' })).toEqual(['The e-mail address does not look valid.']);
    expect(validateReport({ description: 'long enough text', replyEmail: 'kid@home.fr' })).toEqual([]);
  });

  it('rejects unsupported, too large and too many files', () => {
    const big = { name: 'big.png', size: MAX_FILE_BYTES + 1 };
    const errors = validateReport({
      description: 'long enough text',
      files: [file('virus.exe'), big, file('noext'), file('1.png'), file('2.png'), file('3.png')],
    });
    expect(errors).toEqual([
      'You can attach up to 5 files.',
      '"virus.exe" is not a supported file type.',
      '"big.png" is larger than 10 MB.',
      '"noext" is not a supported file type.',
    ]);
  });
});

describe('buildReport', () => {
  it('bundles form, logs, save, environment and file metadata', () => {
    expect(sampleReport()).toEqual({
      schemaVersion: 1,
      id: `bug-${Date.parse('2026-11-29T10:00:00Z')}`,
      createdAt: '2026-11-29T10:00:00.000Z',
      description: 'The boss never dies',
      steps: 'Fight boss',
      replyEmail: '',
      environment: { appVersion: '1.0', userAgent: 'UA' },
      logs: [{ level: 'error', message: 'x' }],
      save: { heroSkills_v23_p1: '{}' },
      attachments: [{ name: 'shot.png', size: 3, type: 'image/png' }],
    });
  });

  it('leaves out logs and save when the player unticks them', () => {
    const r = buildReport({ form: form({ includeLogs: false, includeSave: false, steps: undefined }), logs: [1], save: { a: 1 } });
    expect(r.logs).toEqual([]);
    expect(r.save).toEqual({});
    expect(r.steps).toBe('');
  });
});

describe('formatting', () => {
  it('toFormData puts the JSON report and every file', () => {
    const data = toFormData(sampleReport(), [file('a.png'), file('b.log', 2, 'text/plain')]);
    expect(JSON.parse(data.get('report')).description).toBe('The boss never dies');
    expect(data.getAll('attachments').map((f) => f.name)).toEqual(['a.png', 'b.log']);
  });

  it('summary and mailto mention the report id', () => {
    const r = sampleReport();
    expect(summarizeReport(r)).toContain(r.id);
    expect(summarizeReport({ ...r, steps: '', environment: {} })).toContain('(not given)');
    const link = buildMailto('dev@team.io', r);
    expect(link.startsWith('mailto:dev%40team.io?subject=')).toBe(true);
    expect(decodeURIComponent(link)).toContain('The boss never dies');
  });
});

describe('deliverReport', () => {
  const deps = () => ({ download: vi.fn(), openUrl: vi.fn() });

  it('POSTs to the endpoint and returns the receipt id', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: 'srv-1' }) });
    const d = deps();
    const result = await deliverReport({ report: sampleReport(), files: [file('a.png')], config: { endpoint: 'http://r', contactEmail: '' }, fetchImpl, ...d });
    expect(result).toEqual({ status: 'sent', receiptId: 'srv-1' });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('http://r');
    expect(init.method).toBe('POST');
    expect(init.body.getAll('attachments')).toHaveLength(1);
    expect(d.download).not.toHaveBeenCalled();
  });

  it('uses the report id as receipt when the server sends no JSON', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, json: async () => { throw new Error('empty'); } });
    const r = sampleReport();
    const result = await deliverReport({ report: r, config: { endpoint: 'http://r' }, fetchImpl, ...deps() });
    expect(result.receiptId).toBe(r.id);
  });

  it('falls back to download + e-mail when the server fails', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    const d = deps();
    const r = sampleReport();
    const result = await deliverReport({ report: r, config: { endpoint: 'http://r', contactEmail: 'dev@team.io' }, fetchImpl, ...d });
    expect(result).toEqual({ status: 'fallback', reason: 'The report server answered 500.' });
    expect(d.download).toHaveBeenCalledWith(`${r.id}.json`, expect.stringContaining('The boss never dies'));
    expect(d.openUrl).toHaveBeenCalledWith(expect.stringMatching(/^mailto:/));
  });

  it('falls back when offline', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('Failed to fetch'));
    const result = await deliverReport({ report: sampleReport(), config: { endpoint: 'http://r', contactEmail: 'a@b.c' }, fetchImpl, ...deps() });
    expect(result.reason).toContain('Failed to fetch');
  });

  it('goes straight to e-mail when no endpoint is configured', async () => {
    const fetchImpl = vi.fn();
    const result = await deliverReport({ report: sampleReport(), config: { endpoint: '', contactEmail: 'a@b.c' }, fetchImpl, ...deps() });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(result.status).toBe('fallback');
  });

  it('throws when nothing is configured', async () => {
    await expect(deliverReport({ report: sampleReport(), config: { endpoint: '', contactEmail: '' }, ...deps() }))
      .rejects.toThrow('No contact e-mail is configured');
  });
});

describe('browser helpers', () => {
  it('collectEnvironment reads navigator, screen and location', () => {
    const win = { navigator: { userAgent: 'UA', language: 'fr', onLine: true }, screen: { width: 1, height: 2 }, innerWidth: 3, innerHeight: 4, location: { href: 'http://g' } };
    expect(collectEnvironment(win, '9')).toEqual({ appVersion: '9', userAgent: 'UA', language: 'fr', screen: '1x2', viewport: '3x4', url: 'http://g', online: true });
    expect(collectEnvironment({ innerWidth: 1, innerHeight: 1 }, '9').screen).toBeUndefined();
  });

  it('downloadText clicks a temporary link', () => {
    const click = vi.fn();
    const remove = vi.fn();
    const a = { click, remove };
    const doc = { createElement: vi.fn(() => a), body: { appendChild: vi.fn() } };
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:1');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    downloadText('r.json', '{}', doc);
    expect(a).toMatchObject({ href: 'blob:1', download: 'r.json' });
    expect(click).toHaveBeenCalledOnce();
    expect(remove).toHaveBeenCalledOnce();
  });
});
