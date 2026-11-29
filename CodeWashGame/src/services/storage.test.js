import { describe, expect, it, vi } from 'vitest';
import { logger } from './logger';
import {
  createMemoryBackend,
  createStorage,
  DEFAULT_PARENT_STATUS,
  DEFAULT_PROFILE_NAMES,
  STORAGE_KEYS,
} from './storage';

const setup = (initial = {}) => {
  const backend = createMemoryBackend(initial);
  const onError = vi.fn();
  return { backend, onError, storage: createStorage(backend, { onError }) };
};

const throwingBackend = () => ({
  getItem: () => { throw new Error('denied'); },
  setItem: () => { throw new Error('quota'); },
  removeItem: () => { throw new Error('denied'); },
});

describe('key names (public save format: must never change silently)', () => {
  it('keeps the historic keys', () => {
    expect(STORAGE_KEYS.profileSave(2)).toBe('heroSkills_v23_p2');
    expect(STORAGE_KEYS.legacySave).toBe('heroSkills_v23');
    expect(STORAGE_KEYS.currentProfile).toBe('currentProfile_v1');
    expect(STORAGE_KEYS.profileNames).toBe('heroProfileNames_v1');
    expect(STORAGE_KEYS.parentStatus).toBe('heroParentStatus_v1');
    expect(STORAGE_KEYS.borderEffect(3)).toBe('borderEffect_p3');
    expect(STORAGE_KEYS.borderColor(1)).toBe('borderColor_p1');
    expect(STORAGE_KEYS.phantomLastSpawn).toBe('phantomEvent_lastSpawn_v1');
  });
});

describe('low level helpers', () => {
  it('getJSON returns the fallback and reports corrupted data', () => {
    const { storage, onError } = setup({ k: '{oops' });
    expect(storage.getJSON('k', 'fb')).toBe('fb');
    expect(onError).toHaveBeenCalledOnce();
    expect(onError.mock.calls[0][0]).toContain('Corrupted');
  });

  it('getJSON returns the fallback for a missing key without reporting', () => {
    const { storage, onError } = setup();
    expect(storage.getJSON('missing', 1)).toBe(1);
    expect(onError).not.toHaveBeenCalled();
  });

  it('setJSON / getJSON round trip', () => {
    const { storage } = setup();
    storage.setJSON('k', { a: [1, 2] });
    expect(storage.getJSON('k')).toEqual({ a: [1, 2] });
  });

  it('never throws when the backend fails, and reports each failure', () => {
    const onError = vi.fn();
    const storage = createStorage(throwingBackend(), { onError });
    expect(storage.getRaw('a')).toBeNull();
    expect(storage.setRaw('a', 1)).toBe(false);
    expect(() => storage.remove('a')).not.toThrow();
    expect(storage.readCurrentProfile()).toBe(1);
    expect(onError).toHaveBeenCalledTimes(4);
  });

  it('reports to the shared logger (with a player message) when no onError is given', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const listener = vi.fn();
    const unsubscribe = logger.subscribe(listener);
    createStorage(createMemoryBackend({ k: '{' })).getJSON('k', null);
    createStorage({ setItem: () => { throw new Error('quota'); } }).setRaw('k', 1);
    createStorage({ getItem: () => { throw new Error('denied'); } }).getRaw('k');
    expect(error).toHaveBeenCalledTimes(3);
    expect(listener.mock.calls.map((c) => c[0].userMessage)).toEqual([
      'Some saved data was damaged and has been reset.',
      'Your progress could not be saved. Check that storage is not full or disabled.',
    ]);
    unsubscribe();
    error.mockRestore();
  });
});

describe('profile save', () => {
  it('reads the profile key', () => {
    const { storage } = setup({ heroSkills_v23_p2: '{"theme":"kpop"}' });
    expect(storage.readProfileSave(2)).toEqual({ theme: 'kpop' });
  });

  it('falls back to the legacy key for profile 1 only', () => {
    const { storage } = setup({ heroSkills_v23: '{"theme":"spy"}' });
    expect(storage.readProfileSave(1)).toEqual({ theme: 'spy' });
    expect(storage.readProfileSave(2)).toBeNull();
  });

  it('prefers the profile key over the legacy key', () => {
    const { storage } = setup({ heroSkills_v23: '{"theme":"old"}', heroSkills_v23_p1: '{"theme":"new"}' });
    expect(storage.readProfileSave(1)).toEqual({ theme: 'new' });
  });

  it('writes { skills, theme, stats } in that shape', () => {
    const { storage, backend } = setup();
    storage.writeProfileSave(3, { skills: { a: 1 }, theme: 't', stats: { s: 2 }, extra: 'ignored' });
    expect(JSON.parse(backend.dump().heroSkills_v23_p3)).toEqual({ skills: { a: 1 }, theme: 't', stats: { s: 2 } });
  });

  it('removeProfileSave also removes the legacy save for profile 1', () => {
    const { storage, backend } = setup({ heroSkills_v23: '{}', heroSkills_v23_p1: '{}', heroSkills_v23_p2: '{}' });
    storage.removeProfileSave(1);
    expect(Object.keys(backend.dump())).toEqual(['heroSkills_v23_p2']);
    storage.removeProfileSave(2);
    expect(backend.dump()).toEqual({});
  });
});

describe('profiles', () => {
  it('current profile defaults to 1 and round trips as a number', () => {
    const { storage } = setup();
    expect(storage.readCurrentProfile()).toBe(1);
    storage.writeCurrentProfile(3);
    expect(storage.readCurrentProfile()).toBe(3);
  });

  it('names and parent status have defaults (fresh copies)', () => {
    const { storage } = setup();
    const names = storage.readProfileNames();
    expect(names).toEqual(DEFAULT_PROFILE_NAMES);
    names[1] = 'changed';
    expect(storage.readProfileNames()).toEqual(DEFAULT_PROFILE_NAMES);
    expect(storage.readParentStatus()).toEqual(DEFAULT_PARENT_STATUS);
  });

  it('corrupted names fall back to defaults instead of crashing the app', () => {
    const { storage } = setup({ heroProfileNames_v1: 'not json' });
    expect(storage.readProfileNames()).toEqual(DEFAULT_PROFILE_NAMES);
  });

  it('resetProfile wipes one profile and keeps the others', () => {
    const { storage, backend } = setup({
      heroSkills_v23_p2: '{}',
      heroSkills_v23_p3: '{}',
      heroProfileNames_v1: JSON.stringify({ 1: 'Ana', 2: 'Bob', 3: 'Cy' }),
      heroParentStatus_v1: JSON.stringify({ 1: true, 2: true, 3: true }),
    });
    storage.resetProfile(2);
    const dump = backend.dump();
    expect(dump.heroSkills_v23_p2).toBeUndefined();
    expect(dump.heroSkills_v23_p3).toBe('{}');
    expect(JSON.parse(dump.heroProfileNames_v1)).toEqual({ 1: 'Ana', 2: 'Player 2', 3: 'Cy' });
    expect(JSON.parse(dump.heroParentStatus_v1)).toEqual({ 1: true, 2: false, 3: true });
  });
});

describe('cosmetics and phantom', () => {
  it('border defaults and round trip', () => {
    const { storage } = setup();
    expect(storage.readBorderEffect(1)).toBe('solid');
    expect(storage.readBorderColor(1)).toBe('#FFD700');
    storage.writeCosmetics(1, { borderEffect: 'rainbow', borderColor: '#000' });
    expect(storage.readBorderEffect(1)).toBe('rainbow');
    expect(storage.readBorderColor(1)).toBe('#000');
    expect(storage.readBorderEffect(2)).toBe('solid');
  });

  it('phantom last spawn defaults to 0', () => {
    const { storage } = setup();
    expect(storage.readPhantomLastSpawn()).toBe(0);
    storage.writePhantomLastSpawn(123456);
    expect(storage.readPhantomLastSpawn()).toBe(123456);
  });
});

describe('exportAll', () => {
  it('returns every known key that has a value, and nothing else', () => {
    const { storage } = setup({
      heroSkills_v23_p1: '{}',
      borderColor_p3: '#fff',
      currentProfile_v1: '1',
      unrelated: 'x',
    });
    expect(storage.exportAll()).toEqual({
      heroSkills_v23_p1: '{}',
      borderColor_p3: '#fff',
      currentProfile_v1: '1',
    });
  });
});
