import { useEffect, useState } from 'react';
import { BOSS_MOBS, FRIENDLY_MOBS, HOSTILE_MOBS, MINIBOSS_MOBS } from '../constants/gameData';
import { getCriticalAssets, loadAsset, preloadAll } from '../services/assetLoader';
import { logger } from '../services/logger';

const log = logger.scope('Loading');

// Image of a mob by name, whatever its category
const ALL_MOB_IMAGES = { ...FRIENDLY_MOBS, ...HOSTILE_MOBS, ...MINIBOSS_MOBS, ...BOSS_MOBS };

/**
 * Preload what the first screen shows, once, on mount (DEBT-016).
 * @returns {{ isLoaded: boolean, percent: number }}
 */
export const useStartupAssets = (themeId, skills) => {
    const [percent, setPercent] = useState(0);
    const [isLoaded, setIsLoaded] = useState(false);

    useEffect(() => {
        let cancelled = false;
        const mobImages = Object.values(skills).map((s) => ALL_MOB_IMAGES[s.currentMob]);
        const { images, sounds } = getCriticalAssets(themeId, mobImages);
        const started = performance.now();
        preloadAll([...images, ...sounds], {
            load: loadAsset,
            onProgress: (p) => { if (!cancelled) setPercent(p); },
        }).then(({ loaded, failed }) => {
            if (cancelled) return;
            if (failed.length > 0) log.warn('Some startup assets failed to load', failed);
            log.info(`Startup assets ready: ${loaded.length} loaded in ${Math.round(performance.now() - started)} ms`);
            setIsLoaded(true);
        });
        return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []); // Once on mount: theme and mobs of the first screen

    return { isLoaded, percent };
};
