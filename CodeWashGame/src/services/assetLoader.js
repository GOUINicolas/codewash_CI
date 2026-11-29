/**
 * Startup asset loading (DEBT-016).
 *
 * Only what the first screen needs is preloaded (theme background and logo,
 * skill icons, the mobs on the visible cards, UI sounds). Everything else is
 * loaded on demand: drawer images when a drawer is first opened, background
 * music when the first battle starts, mob sounds when they play.
 *
 * Progress is reported as a percentage for the loading screen. A file that
 * fails or takes too long does not block the game: it counts as done and is
 * reported.
 */
import { BASE_ASSETS, THEME_CONFIG } from '../constants/gameData';

export const DEFAULT_TIMEOUT_MS = 8000;

// Short UI sounds used on the very first clicks (small WAV files)
const UI_SOUND_URLS = [
    'assets/sounds/ui/click.wav',
    'assets/sounds/ui/actioncard_left.wav',
    'assets/sounds/ui/actioncard_right.wav',
];

const unique = (list) => [...new Set(list.filter(Boolean))];

const urlFromCss = (css) => {
    const match = /url\(['"]?([^'")]+)['"]?\)/.exec(css || '');
    return match ? match[1] : null;
};

/**
 * Assets the first screen needs.
 * @param {string} themeId - active theme
 * @param {string[]} mobImages - images of the mobs shown on the visible cards
 */
export const getCriticalAssets = (themeId, mobImages = []) => {
    const theme = THEME_CONFIG[themeId] || THEME_CONFIG.minecraft;
    const images = unique([
        urlFromCss(theme.style && theme.style.backgroundImage),
        theme.assets && theme.assets.logo,
        ...Object.values(BASE_ASSETS.skillIcons),
        ...mobImages,
    ]);
    return { images, sounds: [...UI_SOUND_URLS] };
};

/** Percentage (0-100, integer) of `done` out of `total`. 100 when there is nothing to load. */
export const toPercent = (done, total) => (total === 0 ? 100 : Math.floor((done / total) * 100));

/**
 * Wrap a loader so it always settles: resolves `true` when loaded, `false`
 * on error or after `timeoutMs`.
 */
export const withTimeout = (load, timeoutMs, schedule = setTimeout, cancel = clearTimeout) => (url) =>
    new Promise((resolve) => {
        let settled = false;
        const finish = (ok) => {
            if (settled) return;
            settled = true;
            cancel(timer);
            resolve(ok);
        };
        const timer = schedule(() => finish(false), timeoutMs);
        Promise.resolve()
            .then(() => load(url))
            .then(() => finish(true), () => finish(false));
    });

/**
 * Preload a list of URLs in parallel.
 * @param {string[]} urls
 * @param {object} options
 * @param {(url: string) => Promise<unknown>} options.load - loads one URL
 * @param {(percent: number, done: number, total: number) => void} [options.onProgress]
 * @param {number} [options.timeoutMs]
 * @returns {Promise<{ loaded: string[], failed: string[] }>}
 */
export const preloadAll = async (urls, { load, onProgress = () => {}, timeoutMs = DEFAULT_TIMEOUT_MS, schedule, cancel }) => {
    const list = unique(urls);
    const safeLoad = withTimeout(load, timeoutMs, schedule, cancel);
    const loaded = [];
    const failed = [];
    let done = 0;
    onProgress(toPercent(0, list.length), 0, list.length);
    await Promise.all(list.map(async (url) => {
        const ok = await safeLoad(url);
        (ok ? loaded : failed).push(url);
        done += 1;
        onProgress(toPercent(done, list.length), done, list.length);
    }));
    return { loaded, failed };
};

/** Browser image loader. */
export const loadImage = (url, ImageImpl = Image) => new Promise((resolve, reject) => {
    const img = new ImageImpl();
    img.onload = () => resolve(url);
    img.onerror = () => reject(new Error(`Could not load ${url}`));
    img.src = url;
});

/** Browser audio loader: resolves once the browser can play the file. */
export const loadAudio = (url, AudioImpl = Audio) => new Promise((resolve, reject) => {
    const audio = new AudioImpl();
    audio.preload = 'auto';
    audio.addEventListener('canplaythrough', () => resolve(url), { once: true });
    audio.addEventListener('error', () => reject(new Error(`Could not load ${url}`)), { once: true });
    audio.src = url;
});

/** Pick the right loader from the file extension. */
export const loadAsset = (url, loaders = { image: loadImage, audio: loadAudio }) =>
    (/\.(wav|mp3|ogg)$/i.test(url) ? loaders.audio(url) : loaders.image(url));
