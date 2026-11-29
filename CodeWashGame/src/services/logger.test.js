import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetClock, setClock } from '../utils/clock';
import { createLogger, installGlobalHandlers, logger } from './logger';

const fakeSink = () => ({ debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), log: vi.fn() });

afterEach(() => resetClock());

describe('createLogger', () => {
  it('records entries with time, level, scope and serialized errors', () => {
    setClock(() => Date.parse('2026-01-01T00:00:00Z'));
    const log = createLogger({ sink: fakeSink() });
    log.scope('Test').error('boom', new Error('bad'));
    const [entry] = log.getEntries();
    expect(entry).toMatchObject({ time: '2026-01-01T00:00:00.000Z', level: 'error', scope: 'Test', message: 'boom' });
    expect(entry.data).toMatchObject({ name: 'Error', message: 'bad' });
    expect(entry.data.stack).toBeTruthy();
  });

  it('prints to the sink, but debug only in dev', () => {
    const sink = fakeSink();
    const prod = createLogger({ sink }).scope('S');
    prod.debug('hidden');
    prod.info('shown', { a: 1 });
    expect(sink.debug).not.toHaveBeenCalled();
    expect(sink.info).toHaveBeenCalledWith('[S] shown', { a: 1 });

    const dev = createLogger({ sink, isDev: true }).scope('S');
    dev.debug('visible');
    expect(sink.debug).toHaveBeenCalledWith('[S] visible');
  });

  it('falls back to sink.log for missing methods', () => {
    const sink = { log: vi.fn() };
    createLogger({ sink }).scope('S').warn('w');
    expect(sink.log).toHaveBeenCalledWith('[S] w');
  });

  it('keeps only the last `capacity` entries', () => {
    const log = createLogger({ sink: fakeSink(), capacity: 3 });
    const s = log.scope('S');
    ['a', 'b', 'c', 'd', 'e'].forEach((m) => s.info(m));
    expect(log.getEntries().map((e) => e.message)).toEqual(['c', 'd', 'e']);
    log.clear();
    expect(log.getEntries()).toEqual([]);
  });

  it('notifies subscribers only for entries with a player message', () => {
    const log = createLogger({ sink: fakeSink() });
    const listener = vi.fn();
    const unsubscribe = log.subscribe(listener);
    log.scope('S').error('internal only');
    log.scope('S').warn('w', undefined, 'Tell the player');
    expect(listener).toHaveBeenCalledOnce();
    expect(listener.mock.calls[0][0]).toMatchObject({ level: 'warn', userMessage: 'Tell the player' });
    unsubscribe();
    log.scope('S').error('e', undefined, 'again');
    expect(listener).toHaveBeenCalledOnce();
  });

  it('delivers a notice raised before anyone subscribed, once', () => {
    const log = createLogger({ sink: fakeSink() });
    log.scope('S').error('early', undefined, 'Early problem');
    const first = vi.fn();
    log.subscribe(first);
    expect(first).toHaveBeenCalledWith(expect.objectContaining({ userMessage: 'Early problem' }));
    const second = vi.fn();
    log.subscribe(second);
    expect(second).not.toHaveBeenCalled();
  });

  it('getEntries returns copies', () => {
    const log = createLogger({ sink: fakeSink() });
    log.scope('S').info('x');
    log.getEntries()[0].message = 'changed';
    expect(log.getEntries()[0].message).toBe('x');
  });
});

describe('installGlobalHandlers', () => {
  it('records uncaught errors and rejections, and can be removed', () => {
    const target = new EventTarget();
    const log = createLogger({ sink: fakeSink() });
    const listener = vi.fn();
    log.subscribe(listener);
    const uninstall = installGlobalHandlers(target, log);

    const err = new Event('error');
    err.message = 'kaput';
    err.error = new Error('kaput');
    target.dispatchEvent(err);
    const rej = new Event('unhandledrejection');
    rej.reason = 'nope';
    target.dispatchEvent(rej);
    const noMessage = new Event('error');
    target.dispatchEvent(noMessage);

    expect(log.getEntries().map((e) => e.message)).toEqual(['kaput', 'Unhandled promise rejection', 'Uncaught error']);
    expect(listener).toHaveBeenCalledTimes(2);

    uninstall();
    target.dispatchEvent(new Event('error'));
    expect(log.getEntries()).toHaveLength(3);
  });
});

describe('shared logger', () => {
  it('exists and is usable', () => {
    expect(typeof logger.scope('X').info).toBe('function');
  });
});
