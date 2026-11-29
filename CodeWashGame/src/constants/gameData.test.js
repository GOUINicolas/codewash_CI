import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { THEME_CONFIG } from './gameData';

const publicDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '../../public');

describe('theme assets', () => {
    Object.entries(THEME_CONFIG).forEach(([themeId, theme]) => {
        it(`${themeId} logo and memory card back exist`, () => {
            [theme.assets.logo, theme.assets.cardBack].forEach(assetPath => {
                expect(existsSync(resolve(publicDirectory, assetPath))).toBe(true);
            });
        });
    });
});
