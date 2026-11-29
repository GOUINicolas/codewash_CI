import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Characterization tests for soundManager.js (DEBT-002).
 *
 * The module keeps state at module level (BGM singleton, SFX volume), so each
 * test re-imports a fresh copy. `Audio` does not exist in Node: a fake records
 * every instance created.
 */

let created;

class FakeAudio {
  constructor(src) {
    this.src = src;
    this.volume = 1;
    this.listeners = {};
    this.play = vi.fn(() => Promise.resolve());
    this.pause = vi.fn();
    created.push(this);
  }

  addEventListener(name, cb) {
    this.listeners[name] = cb;
  }
}

const load = async () => {
  vi.resetModules();
  return import('./soundManager');
};

beforeEach(() => {
  created = [];
  vi.stubGlobal('Audio', FakeAudio);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('SFX volume', () => {
  it('defaults to 0.5 and can be changed', async () => {
    const sm = await load();
    expect(sm.getSfxVolume()).toBe(0.5);
    sm.setSfxVolume(0.2);
    expect(sm.getSfxVolume()).toBe(0.2);
  });
});

describe('playUISound', () => {
  it('plays the mapped file at the SFX volume', async () => {
    const sm = await load();
    sm.setSfxVolume(0.7);
    sm.playUISound('click');
    expect(created).toHaveLength(1);
    expect(created[0].src).toBe('assets/sounds/ui/click.wav');
    expect(created[0].volume).toBe(0.7);
    expect(created[0].play).toHaveBeenCalledOnce();
  });

  it('ignores unknown sounds', async () => {
    const sm = await load();
    sm.playUISound('nope');
    expect(created).toHaveLength(0);
  });

  it('swallows playback rejections', async () => {
    vi.stubGlobal('Audio', class extends FakeAudio {
      constructor(src) {
        super(src);
        this.play = vi.fn(() => Promise.reject(new Error('blocked')));
      }
    });
    const sm = await load();
    expect(() => sm.playUISound('fail')).not.toThrow();
  });

  it.each([
    ['playActionCardLeft', 'actioncard_left'],
    ['playActionCardRight', 'actioncard_right'],
    ['playClick', 'click'],
    ['playDeath', 'death'],
    ['playFail', 'fail'],
    ['playLevelUp', 'levelup'],
    ['playNotification', 'notification'],
    ['playSuccessfulHit', 'successful_hit'],
    ['playAchievement', 'notification'],
  ])('%s plays %s.wav', async (fn, file) => {
    const sm = await load();
    sm[fn]();
    expect(created[0].src).toBe(`assets/sounds/ui/${file}.wav`);
  });

  it('exposes the list of UI sound names', async () => {
    const sm = await load();
    expect(sm.UI_SOUND_NAMES).toEqual([
      'actioncard_left', 'actioncard_right', 'click', 'death',
      'fail', 'levelup', 'notification', 'successful_hit',
    ]);
  });
});

describe('mob sounds', () => {
  it.each([
    ['playMobHurt', 'Enderman', 'assets/sounds/mob/endermen/hurt.wav'],
    ['playMobDeath', 'Magma Cube', 'assets/sounds/mob/magmacube/death.wav'],
    ['playMobSay', 'Bunny', 'assets/sounds/mob/rabbit/say.wav'],
  ])('%s(%s) plays %s', async (fn, mob, path) => {
    const sm = await load();
    sm[fn](mob);
    expect(created[0].src).toBe(path);
    expect(created[0].volume).toBe(0.5);
  });

  it.each(['playMobHurt', 'playMobDeath', 'playMobSay'])('%s ignores unmapped mobs', async (fn) => {
    const sm = await load();
    sm[fn]('Herobrine');
    expect(created).toHaveLength(0);
  });
});

describe('BGM manager', () => {
  it('is a singleton', async () => {
    const sm = await load();
    expect(sm.getBGMManager()).toBe(sm.getBGMManager());
  });

  it('starts a random track at volume 0.3', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const bgm = (await load()).getBGMManager();
    bgm.play();
    expect(created).toHaveLength(1);
    expect(created[0].src).toBe('assets/sounds/bgm/calm1.wav');
    expect(created[0].volume).toBe(0.3);
    expect(bgm.isPlaying).toBe(true);
  });

  it('never repeats the current track when moving on', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const bgm = (await load()).getBGMManager();
    bgm.play();
    created[0].listeners.ended();
    expect(created[0].src).toBe('assets/sounds/bgm/calm2.wav');
    expect(created).toHaveLength(1);
  });

  it('reuses the same Audio element on a second play', async () => {
    const bgm = (await load()).getBGMManager();
    bgm.play();
    bgm.play();
    expect(created).toHaveLength(1);
    expect(created[0].play).toHaveBeenCalledTimes(2);
  });

  it('setVolume applies to the playing track', async () => {
    const bgm = (await load()).getBGMManager();
    bgm.setVolume(0.1);
    bgm.play();
    bgm.setVolume(0.9);
    expect(created[0].volume).toBe(0.9);
  });

  it('toggle pauses then resumes', async () => {
    const bgm = (await load()).getBGMManager();
    bgm.toggle();
    expect(bgm.isPlaying).toBe(true);
    bgm.toggle();
    expect(bgm.isPlaying).toBe(false);
    expect(created[0].pause).toHaveBeenCalledOnce();
  });

  it('pause and playNextTrack do nothing before the first play', async () => {
    const bgm = (await load()).getBGMManager();
    bgm.pause();
    bgm.playNextTrack();
    expect(created).toHaveLength(0);
    expect(bgm.isPlaying).toBe(false);
  });

  it('with a single track, keeps playing it', async () => {
    const bgm = (await load()).getBGMManager();
    bgm.tracks = ['only.wav'];
    expect(bgm.getRandomTrack()).toBe(0);
    bgm.currentTrackIndex = 0;
    expect(bgm.getRandomTrack()).toBe(0);
  });
});
