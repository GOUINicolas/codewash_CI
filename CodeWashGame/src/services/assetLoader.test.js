import { describe, expect, it, vi } from 'vitest';
import { BASE_ASSETS } from '../constants/gameData';
import {
  getCriticalAssets,
  loadAsset,
  loadAudio,
  loadImage,
  preloadAll,
  toPercent,
  withTimeout,
} from './assetLoader';

describe('getCriticalAssets', () => {
  it('lists the theme background, logo, skill icons and given mobs, without duplicates', () => {
    const { images, sounds } = getCriticalAssets('minecraft', ['assets/mobs/hostile/zombie.png', 'assets/mobs/hostile/zombie.png', undefined]);
    expect(images[0]).toBe('assets/themes/minecraft.png');
    expect(images).toContain('assets/themes/minecraft_logo.png');
    Object.values(BASE_ASSETS.skillIcons).forEach((icon) => expect(images).toContain(icon));
    expect(images.filter((i) => i.endsWith('zombie.png'))).toHaveLength(1);
    expect(images).not.toContain(undefined);
    expect(sounds).toContain('assets/sounds/ui/click.wav');
  });

  it('never preloads the heavy background music', () => {
    const { images, sounds } = getCriticalAssets('minecraft');
    expect([...images, ...sounds].some((u) => u.includes('/bgm/'))).toBe(false);
  });

  it('falls back to the minecraft theme for an unknown theme', () => {
    expect(getCriticalAssets('nope').images[0]).toBe('assets/themes/minecraft.png');
  });
});

describe('toPercent', () => {
  it.each([[0, 4, 0], [1, 4, 25], [1, 3, 33], [3, 3, 100], [0, 0, 100]])('%i/%i -> %i%%', (done, total, pct) => {
    expect(toPercent(done, total)).toBe(pct);
  });
});

describe('withTimeout', () => {
  it('resolves true on success and false on failure', async () => {
    await expect(withTimeout(() => Promise.resolve(), 1000)('a')).resolves.toBe(true);
    await expect(withTimeout(() => Promise.reject(new Error('x')), 1000)('a')).resolves.toBe(false);
    await expect(withTimeout(() => { throw new Error('sync'); }, 1000)('a')).resolves.toBe(false);
  });

  it('resolves false when the load hangs', async () => {
    vi.useFakeTimers();
    const pending = withTimeout(() => new Promise(() => {}), 500)('slow');
    vi.advanceTimersByTime(500);
    await expect(pending).resolves.toBe(false);
    vi.useRealTimers();
  });

  it('ignores a late result after the timeout', async () => {
    let finishLoad;
    let fire;
    const load = () => new Promise((r) => { finishLoad = r; });
    const pending = withTimeout(load, 500, (cb) => { fire = cb; return 1; }, () => {})('x');
    await Promise.resolve();
    fire();
    finishLoad();
    await expect(pending).resolves.toBe(false);
  });
});

describe('preloadAll', () => {
  it('loads every unique URL and reports progress up to 100%', async () => {
    const load = vi.fn((url) => (url === 'bad' ? Promise.reject(new Error('404')) : Promise.resolve()));
    const progress = [];
    const result = await preloadAll(['a', 'b', 'a', 'bad'], { load, onProgress: (p) => progress.push(p) });
    expect(load).toHaveBeenCalledTimes(3);
    expect(result.loaded.sort()).toEqual(['a', 'b']);
    expect(result.failed).toEqual(['bad']);
    expect(progress[0]).toBe(0);
    expect(progress.at(-1)).toBe(100);
    expect(progress).toEqual([...progress].sort((x, y) => x - y));
  });

  it('reports 100% immediately for an empty list', async () => {
    const onProgress = vi.fn();
    await preloadAll([], { load: vi.fn(), onProgress });
    expect(onProgress).toHaveBeenCalledWith(100, 0, 0);
  });

  it('works without a progress callback', async () => {
    await expect(preloadAll(['a'], { load: () => Promise.resolve() })).resolves.toEqual({ loaded: ['a'], failed: [] });
  });
});

describe('browser loaders', () => {
  class FakeImage {
    set src(url) {
      this.url = url;
      queueMicrotask(() => (url.includes('missing') ? this.onerror() : this.onload()));
    }
  }

  class FakeAudio {
    constructor() { this.listeners = {}; }

    addEventListener(name, cb) { this.listeners[name] = cb; }

    set src(url) {
      queueMicrotask(() => (url.includes('missing') ? this.listeners.error() : this.listeners.canplaythrough()));
    }
  }

  it('loadImage resolves on load and rejects on error', async () => {
    await expect(loadImage('ok.png', FakeImage)).resolves.toBe('ok.png');
    await expect(loadImage('missing.png', FakeImage)).rejects.toThrow('missing.png');
  });

  it('loadAudio resolves when playable and rejects on error', async () => {
    await expect(loadAudio('ok.wav', FakeAudio)).resolves.toBe('ok.wav');
    await expect(loadAudio('missing.wav', FakeAudio)).rejects.toThrow('missing.wav');
  });

  it('loadAsset picks the loader by extension', async () => {
    const loaders = { image: vi.fn(() => 'img'), audio: vi.fn(() => 'snd') };
    expect(loadAsset('a.WAV', loaders)).toBe('snd');
    expect(loadAsset('a.mp3', loaders)).toBe('snd');
    expect(loadAsset('a.png', loaders)).toBe('img');
  });
});
