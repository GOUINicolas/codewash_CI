import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.js';

// Test configuration (DEBT-002). Reuses the Vite config so tests see the
// same plugins and aliases as the game.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'node',
      include: ['src/**/*.test.{js,jsx}', 'scripts/**/*.test.js'],
      coverage: {
        provider: 'v8',
        reporter: ['text', 'html', 'lcov'],
        reportsDirectory: './coverage',
        // Only files that already have characterization tests are measured.
        // Add a file here in the same PR that adds its tests, then raise the
        // thresholds below. Do not widen this list without tests.
        include: [
          'src/utils/gameUtils.js',
          'src/utils/achievementUtils.js',
          'src/utils/mobDisplayUtils.js',
          'src/utils/soundManager.js',
          'src/utils/random.js',
          'src/utils/clock.js',
          'src/utils/phantomUtils.js',
          'src/utils/saveData.js',
          'src/services/storage.js',
          'src/game/battle.js',
          'src/services/logger.js',
          'src/services/bugReport.js',
          'src/services/assetLoader.js',
          'src/config/bugReport.js',
          'scripts/bug-report-receiver.mjs',
        ],
        // Quality gate: `vitest run --coverage` fails below these numbers.
        // Never lower them without a DEBT.md entry explaining why.
        thresholds: {
          lines: 90,
          statements: 90,
          functions: 90,
          branches: 80,
        },
      },
    },
  }),
);
