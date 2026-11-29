# Technical Debt Register

Living document. Every refactoring PR must reference an item below (`DEBT-xxx`),
and statuses must be kept up to date. New debt, including debt we introduce, is
added here as soon as it is discovered.

- **Version:** 0.1 (before any refactoring)
- **Team:** Benoit and Nicolas
- **Baseline commit:** `<commit-hash-of-first-push>` (fill in)
- **Last updated:** 2026-11-29

**Legend**

| Field | Values |
|---|---|
| Impact | 1 (cosmetic) to 5 (breaks the game or loses player data) |
| Likelihood | 1 (rare) to 5 (happens regularly or on every change) |
| Effort | S (under half a day), M (1 to 2 days), L (3+ days) |
| Priority | P0 (before any refactor), P1, P2, P3 |
| Status | `Open`, `In progress`, `Done`, `Won't fix` |

Items marked **(to verify)** come from reading the code and have not yet been
reproduced at runtime.

---

## 1. Map of the codebase

### 1.1 Modules and dependencies

```mermaid
flowchart TD
    main[main.jsx] --> App[App.jsx<br/>state + game logic]

    App --> SkillCard[skills/SkillCard.jsx<br/>card + battle UI]
    SkillCard --> Minigames[skills/minigames/<br/>SkillMinigame + six games]
    App --> Drawers[drawers/<br/>Menu, Settings, Cosmetics]
    App --> Modals[modals/<br/>Reset, BugReport]
    App --> Phantom[PhantomEvent.jsx]
    App --> UI[ui/<br/>GlobalStyles, Toast, Hearts...]

    App --> gameUtils[utils/gameUtils.js<br/>RNG, XP, damage]
    App --> achUtils[utils/achievementUtils.js]
    App --> sound[utils/soundManager.js]
    App --> data[constants/gameData.jsx<br/>themes, skills, asset paths]
    App --> ach[constants/achievements.js]

    SkillCard --> gameUtils
    SkillCard --> sound
    achUtils --> ach
    gameUtils --> data
    Drawers --> ProfileCard[profile/ProfileCard.jsx]

    Electron[electron/main.cjs] -. loads .-> dist[dist/index.html<br/>build of main.jsx]
```

### 1.2 Where the state lives

| State | Location | Persisted? |
|---|---|---|
| Skills per profile (level, XP, difficulty, current mobs, badges) | `App.jsx` `useState`, key `heroSkills_v23_p{1,2,3}` | `localStorage` |
| Active theme | inside the same save object (`theme`) | `localStorage` |
| Stats (achievements counters) | inside the same save object (`stats`) | `localStorage` |
| Current profile, profile names, parent status | `App.jsx`, keys `currentProfile_v1`, `heroProfileNames_v1`, `heroParentStatus_v1` | `localStorage` |
| Border effect and colour | `App.jsx`, keys `borderEffect_p{n}`, `borderColor_p{n}` | `localStorage` |
| Phantom event cooldown | `PhantomEvent.jsx` | `localStorage` |
| Volumes (music, SFX) | `App.jsx` + `soundManager.js` module-level variables | to verify |
| Battle state, challenge, mic state | `App.jsx` and `SkillCard.jsx` `useState` (about 60 hooks in total) | no |

### 1.3 Where the I/O happens

| I/O | Where | Notes |
|---|---|---|
| Persistence | `App.jsx` (27 `localStorage` calls), `PhantomEvent.jsx` (2) | Spread over many keys, no storage module |
| Audio | `soundManager.js`, `SkillCard.jsx` (6 `new Audio`) | Two places create audio directly |
| Speech recognition | `App.jsx` (`webkitSpeechRecognition`, 4 uses) | Documented in `docs/MICROPHONE_FEATURE.md` |
| Network | `index.css` (Google Fonts), `SkillCard.jsx` and `ProfileCard.jsx` (`transparenttextures.com`), `App.jsx` (`placehold.co` fallback) | No game API today. A trivia feature would be the first |
| Randomness | `gameUtils.js`, `SkillCard.jsx`, `App.jsx` (34 `Math.random` calls) | Not injectable |
| Time | `PhantomEvent.jsx`, `achievementUtils.js` (2 `Date.now`), plus 28 `setTimeout` | Not injectable |
| Fullscreen | `App.jsx` | Browser API called directly |
| Desktop shell | `electron/main.cjs` | Window creation only |

---

## 2. Baseline metrics

Captured **before any refactoring**. To reproduce, run each command from the
repository root.

### 2.1 File sizes (measured with `wc -l`)

| File | Lines |
|---|---|
| `src/App.jsx` | 1,492 |
| `src/components/ui/GlobalStyles.jsx` | 1,302 |
| `src/components/skills/SkillCard.jsx` | 778 |
| `src/constants/gameData.jsx` | 416 |
| `src/utils/gameUtils.js` | 363 |
| `src/components/drawers/CosmeticsDrawer.jsx` | 322 |
| `src/constants/achievements.js` | 318 |
| `src/utils/soundManager.js` | 287 |
| `src/components/drawers/MenuDrawer.jsx` | 262 |
| `src/components/drawers/MenuDrawer_old.jsx` | 231 |
| Total source (`src/` and `electron/`) | about 7,045 |

Other measures taken with `grep`:

| Measure | Value |
|---|---|
| Lines over 200 characters in `App.jsx` and `SkillCard.jsx` | 29 |
| `useState` calls (`App.jsx` / `SkillCard.jsx` / all `src`) | 31 / 16 / 60 |
| `useEffect` calls (all `src`) | 18 |
| `console.*` calls in `App.jsx` | 28 (0 after DEBT-018) |
| `public/assets/` total size | about 242 MB (sounds about 201 MB, items 18 MB, mobs 18 MB) |

### 2.2 Metrics still to capture

| Metric | Tool | Command | Baseline | Latest (2026-11-29) |
|---|---|---|---|---|
| Test coverage | Vitest + `@vitest/coverage-v8` | `npx vitest run --coverage` | 0% (no tests existed) | 97.9% lines on measured modules; `gameUtils.js` 95.1% |
| Cyclomatic complexity | ESLint `complexity` rule (or `plato`) | `npx eslint . --rule '{"complexity":["warn",10]}'` | TBD | Not rerun after refactoring |
| Duplication | `jscpd` | `npx jscpd src --min-lines 5` | TBD | Not rerun after deduplication |
| Lint errors | ESLint | `npm run lint` | TBD | Not rerun after lint fixes |
| Dependency graph | `madge` | `npx madge --image graph.svg src/App.jsx` | TBD | Not measured |
| Startup time | Chrome DevTools, Lighthouse | Record Performance, note time to first interactive | TBD | Not measured |
| Build size | Vite | `npm run build`, then note the `dist/` size | TBD | Not measured |

---

## 3. Debt items

| ID | Location | Smell or issue | Impact | Risk (I × L) | Effort | Priority | Status |
|---|---|---|---|---|---|---|---|
| DEBT-001 | repo root, `package-lock.json`, `README.md` | Setup is undocumented and fragile (see details) | 3 | 3 × 5 = 15 | S | P0 | Done |
| DEBT-002 | whole repo | Resolved: characterization tests for the pure modules and a coverage gate; UI flows still untested (see DEBT-004) | 5 | 5 × 5 = 25 | M | P0 | Done |
| DEBT-003 | `.github/workflows/codewash_CI.yaml`, `.github/workflows/build-exe.yml` | Quality checks now gate executable releases; first GitHub Actions run of the workflow-run gate is pending verification | 4 | 4 × 5 = 20 | M | P0 | In progress |
| DEBT-004 | `App.jsx` (whole file) | Resolved (first pass): game rules in game/battle.js; speech and UI state remain in App.jsx (DEBT-008) | 4 | 4 × 5 = 20 | L | P1 | Done |
| DEBT-005 | `SkillCard.jsx`, `components/skills/minigames/` | Resolved: six minigames have dedicated components and Math/Writing answer handling is shared | 4 | 4 × 4 = 16 | L | P1 | Done |
| DEBT-006 | `App.jsx`, `PhantomEvent.jsx` | Resolved: services/storage.js owns all keys and parsing, utils/saveData.js migrates old saves | 5 | 5 × 3 = 15 | M | P1 | Done |
| DEBT-007 | `gameUtils.js`, `SkillCard.jsx`, `App.jsx` | Resolved: randomness and time go through utils/random.js and utils/clock.js | 4 | 4 × 5 = 20 | M | P1 | Done |
| DEBT-008 | `App.jsx` (speech code) | Speech recognition remains tied to `webkitSpeechRecognition` and the component; unsupported mic use now shows a fallback message | 3 | 3 × 3 = 9 | M | P2 | In progress |
| DEBT-009 | `constants/gameData.jsx` (`THEME_CONFIG`) | Themes reference files that do not exist: `kpop_memorycard.jpg`, `pokemon_memorycard.jpg`, `spy_memorycard.jpg`, `spy_logo.png` | 3 | 3 × 5 = 15 | S | P1 | Open |
| DEBT-010 | `constants/gameData.jsx` (`THEME_CONFIG.spy`) | The `spy` theme uses `minecraft.png` as its background | 2 | 2 × 5 = 10 | S | P2 | Open |
| DEBT-011 | `constants/gameData.jsx` | Themes only rename skills and bosses. Mobs, items, badges, sounds and mini-game images remain Minecraft-specific (`mobs: {}` for 3 of 4 themes). Hardcoded Minecraft names everywhere (`TNT`, `Netherite`, `Ender Dragon`...) | 3 | 3 × 5 = 15 | L | P2 | Open |
| DEBT-012 | `constants/gameData.jsx`, `constants/assets.js` | Asset paths duplicated across two files, and `assets.js` contains placeholder paths that don't exist | 2 | 2 × 3 = 6 | S | P3 | Open |
| DEBT-013 | `components/drawers/MenuDrawer_old.jsx` | Resolved: unreferenced duplicate drawer file was removed | 1 | 1 × 5 = 5 | S | P3 | Done |
| DEBT-014 | `components/modals/BugReportModal.jsx` | Stub: shows a message and does nothing | 3 | 3 × 5 = 15 | M | P2 | Done |
| DEBT-015 | `components/ui/GlobalStyles.jsx` | 1,302 lines of CSS inside JSX, mixed with Tailwind | 2 | 2 × 3 = 6 | M | P3 | Open |
| DEBT-016 | `public/assets/` | 242 MB of assets (201 MB of sound) with no loading strategy. Likely cause of the sluggish startup (to verify) | 4 | 4 × 5 = 20 | M | P1 | In progress |
| DEBT-017 | `index.css`, `SkillCard.jsx`, `ProfileCard.jsx`, `App.jsx` | Runtime dependency on third-party hosts (Google Fonts, `transparenttextures.com`, `placehold.co`). Breaks offline and in the desktop app | 2 | 2 × 3 = 6 | S | P3 | Done |
| DEBT-018 | `App.jsx` (about 28 `console.*` calls, `catch` blocks at lines 167 to 236, 990, 1077) | Errors are logged and swallowed: failures are silent for the player and impossible to report | 3 | 3 × 4 = 12 | M | P2 | Done |
| DEBT-019 | `electron/main.cjs`, `package.json` | Desktop build is Windows-only with no way to check the packaged result in CI. Devtools disabled in production, which hides errors from support | 2 | 2 × 2 = 4 | S | P3 | Open |
| DEBT-020 | `index.html`, `package.json` | Default `<title>eliott-rpg-game</title>`, references `/vite.svg`, package name `eliott-rpg-game`, version `0.0.0` | 1 | 1 × 5 = 5 | S | P3 | Open |

### DEBT-001: Setup is undocumented and fragile

- **Found while:** launching the project for the first time.
- **Symptoms observed:**
  1. `ENOENT ... package.json`: the project sits in a `CodeWashGame/` subfolder of the repo, so npm run at the repo root found nothing.
  2. `vite: not found`: dependencies were not installed.
  3. `EUSAGE ... package-lock.json`: `npm ci` could not find the lock file.
- **Impact:** a newcomer loses time before reaching a running game, and `.github/workflows/` in a subfolder would be ignored by GitHub.
- **Resolution:**
  1. Kept the project in `CodeWashGame/` instead of moving it to the repo
     root: the CI workflow uses it as its working directory. The README
     states that every npm command runs from this folder.
  2. `package-lock.json` is committed.
  3. `.gitignore` covers `node_modules/`, `dist/`, `release/`, `coverage/`,
     logs and editor/OS files.
  4. `README.md` documents dependencies, install and run commands, and a
     troubleshooting table for the three errors found.
  5. `engines` field added to `package.json` (`^22.12.0 || ^24.0.0 || >=26.0.0`),
     matching the vitest requirement. `CodeWashGame/.npmrc` sets
     `engine-strict=true` so an unsupported Node stops `npm ci` with a clear
     message. `CodeWashGame/.nvmrc` pins Node 22.
  6. Not done: setup scripts (`scripts/setup.sh`, `scripts/setup.ps1`).
     Judged unnecessary now that `engine-strict` reports version problems.
- **Done when:** a newcomer goes from `git clone` to a running game in under
  10 minutes without asking a question. Checked on a fresh clone with Node 22.

### DEBT-002: No tests, no coverage, no safety net

- **Resolution:**
  1. Vitest configured in `CodeWashGame/vitest.config.js` (reuses the Vite
     config). `npm test` runs the suite, `npm run test:coverage` adds coverage.
  2. Characterization tests freeze today's behaviour of the pure modules:
     `gameUtils`, `achievementUtils`, `mobDisplayUtils`, `soundManager`
     (170 tests). Randomness is controlled by mocking `Math.random` until
     DEBT-007 makes it injectable; `Audio` is faked.
  3. Quality gate: coverage thresholds (90% lines/statements/functions, 80%
     branches) on the files listed in `coverage.include`. A file joins the
     list in the same PR that adds its tests.
  4. README documents how to run the tests and what to do when one fails.
- **Residual debt:** `App.jsx` and the components have no tests. They become
  testable once DEBT-007, DEBT-006 and DEBT-004 extract their logic.

### DEBT-007: Non-deterministic code

- **Resolution:**
  1. `utils/random.js`: one injectable random source (`random`, `randomInt`,
     `randomIndex`, `pick`, `shuffle`) with `setRandomSource()` /
     `resetRandomSource()` and a seeded generator (`createSeededRandom`).
     Helpers keep the old formulas, so a given random value gives the same
     result as before (characterization tests unchanged and green).
  2. `utils/clock.js`: injectable clock (`now`, `todayISO`, `setClock`).
  3. All 34 `Math.random` and the `Date.now` / `new Date()` calls in
     `gameUtils`, `mobDisplayUtils`, `soundManager`, `achievementUtils`,
     `SkillCard`, `PhantomEvent` and `App` go through these modules.
     `grep -rn "Math.random\|Date.now()" src` only matches the two modules.
  4. Phantom spawn delay extracted to `utils/phantomUtils.js`
     (`computeSpawnDelay`), a pure function with tests.
- **Decision:** the 28 `setTimeout` calls are not wrapped. They live inside
  React effects and handlers, and Vitest fake timers (`vi.useFakeTimers()`)
  control them without changing production code.

### DEBT-006: Ad hoc persistence

- **Resolution:**
  1. `services/storage.js` is the only module that touches `localStorage`.
     It owns the key names (`STORAGE_KEYS`, unchanged, so existing saves
     keep loading), the legacy `heroSkills_v23` fallback and JSON parsing.
     The backend is injectable (`createStorage(backend)`), with an in-memory
     backend used in tests and when `localStorage` is unavailable.
  2. `utils/saveData.js` holds the pure part: default skills, the
     migration of old saves (the 60-line `if` chain in `loadSkills` became a
     table), theme/stats extraction and profile summaries.
  3. `App.jsx` (29 raw calls) and `PhantomEvent.jsx` (2) now call typed
     helpers (`readProfileSave`, `writeCosmetics`, `resetProfile`...).
  4. Read errors no longer crash or vanish: corrupted JSON falls back to
     defaults and is reported through an `onError` hook (console for now,
     DEBT-018 will route it to the player). Before, a corrupted
     `heroProfileNames_v1` crashed the whole app on start.
- **Checked:** in the browser, a legacy-only save (`heroSkills_v23`) loads
  into profile 1 and gets migrated; a corrupted profile-names entry resets to
  defaults.

### DEBT-004: God component

- **Resolution (first pass):**
  1. `game/battle.js` holds the game rules that were inlined in `App.jsx`
     handlers: damage and instant defeats (`computeHit`), XP split, mob
     defeat, level restore, level-ups, boss badges and difficulty
     (`resolveHit`), death penalty, boss heal, parent privileges, stats
     updates (`recordDefeat`, `incrementStat`), challenge generation,
     carousel window, auras and unlocked badges.
  2. These functions are pure: they return the new state plus `events`
     (`defeated`, `leveledUp`, `levelRestored`, `badgeLevels`), and
     `App.jsx` maps events to sounds, toasts and animations. The 200-line
     `setSkills` updater with 20 `let` variables is gone.
  3. Side effects (`setStats`, sounds, loot box) no longer run inside a
     React state updater, which React may call twice in StrictMode.
  4. Random draws keep their original order, so seeded runs are unchanged.
- **Result:** `App.jsx` 1,492 → 935 lines (with DEBT-003 and DEBT-006). 39 new tests,
  `battle.js` 100% lines covered. Checked in the browser: a full fight
  levels up, re-rolls the mob and records the kill in stats.
- **Residual debt:** speech recognition (DEBT-008, Nicolas) and UI state
  (carousel drag, overlays) are still in `App.jsx`. Next step: move them to
  hooks (`useSpeechRecognition`, `useCarousel`) once DEBT-008 lands.

### DEBT-018: Errors logged and swallowed

- **Resolution:**
  1. `services/logger.js`: scoped logger (`logger.scope('Speech').warn(...)`)
     replacing the 28 `console.*` calls of `App.jsx`. Debug output is only
     printed in development. Every entry is kept in a 200-entry ring buffer
     (`getEntries()`), which the bug report (DEBT-014) will attach.
  2. Errors that matter to the player are logged with a user message and
     shown by `components/ui/ErrorNotice.jsx`: microphone denied or broken,
     speech not supported, fullscreen unavailable, progress not saved,
     corrupted save reset. A notice raised during boot is replayed to the
     first subscriber, so early storage errors are not lost.
  3. `services/storage.js` reports through the logger by default.
  4. `main.jsx` installs global `error` / `unhandledrejection` handlers and
     wraps the app in `ErrorBoundary`: a render crash shows a reload screen
     instead of a blank page.
- **Checked:** in the browser, a corrupted `heroParentStatus_v1` now shows
  "Some saved data was damaged and has been reset." and keeps progress.
- **Metric:** `console.*` calls in `App.jsx`: 28 → 0.

### DEBT-014: Bug report stub

- **Resolution:** the bug button now opens a real form
  (`components/modals/BugReportModal.jsx`). Details in
  `CodeWashGame/docs/BUG_REPORTING.md`.
  1. A report holds the description, steps, optional reply e-mail, the
     logger's last 200 entries (DEBT-018), the save data
     (`storage.exportAll()`), environment details and attached files
     (screenshots, logs, save files; 5 files of 10 MB max).
  2. The contact is configured with `VITE_BUG_REPORT_ENDPOINT` and
     `VITE_BUG_REPORT_EMAIL` (`.env.example`). With an endpoint the report is
     POSTed as `multipart/form-data`; otherwise, or if the server is
     unreachable, the report is downloaded as JSON and an e-mail draft to the
     contact is opened.
  3. Reception is testable: `npm run bug-receiver` starts a local receiver
     that stores each report in `bug-reports/<id>/`, and
     `scripts/bug-report-receiver.test.js` posts a real report to it on every
     test run.
- **Checked:** in the browser, a report sent from the form was received and
  stored by the local receiver, and the form showed the reference.
- **Residual debt:** no in-game screenshot capture (the player attaches image
  files); no production receiver is chosen yet (team decision, see 6.4).

### DEBT-017: Runtime dependency on third-party hosts

- **Resolution:**
  1. Font: `@fontsource/vt323` is imported in `main.jsx`; Vite bundles the
     font files into `dist/`, so the web build and the Electron app use the
     same font offline. Both Google Fonts `@import`s removed
     (`index.css`, `GlobalStyles.jsx`).
  2. Textures: the `transparenttextures.com` images in `SkillCard.jsx` and
     `ProfileCard.jsx` became CSS gradients (`.texture-cubes`,
     `.texture-diamonds` in `index.css`).
  3. `placehold.co`: the `fallbackSrc` prop passed to `SafeImage` in
     `App.jsx` was never read by the component (dead code), removed.
     `SafeImage` already shows a local placeholder on error.
  4. Guard: `src/offline.test.js` fails if a source file loads anything from
     a remote host again.
- **Checked:** in the browser, no request leaves the local origin and
  `document.fonts.check('16px VT323')` is true.

### DEBT-016: 242 MB of assets with no loading strategy

- **Measured (the "to verify" part):** the first screen created 199 `<img>`
  elements, 191 of them inside the three closed drawers, for 15 distinct
  files (about 2 MB). The 191 MB of background music (6 WAV files) is
  **not** downloaded at startup: `BGMManager` only creates the `Audio`
  element when the first battle starts, and the browser streams it. So the
  sound folder bloats the repository and the desktop package, but is not
  what slows the menu down.
- **Resolution:**
  1. `services/assetLoader.js`: `getCriticalAssets()` lists what the first
     screen needs (theme background and logo, skill icons, mobs on the
     cards, three UI sounds); `preloadAll()` loads them in parallel with a
     per-file timeout (8 s) so a missing file never blocks the game.
  2. `components/ui/LoadingScreen.jsx` shows the percentage while they load.
  3. `hooks/useLazyMount.js`: Menu, Settings and Cosmetics drawers are
     mounted on first open. `<img>` elements at startup: 199 → 8.
- **Residual debt (status stays In progress):**
  - The BGM is 191 MB of uncompressed WAV (up to 48 MB per track).
    Converting to OGG/MP3 (about 10× smaller) needs an encoder
    (`ffmpeg -i calm1.wav -c:a libvorbis -q:a 4 calm1.ogg`) and an update of
    `BGM_TRACKS` in `soundManager.js`. Not done here: no encoder available
    in the current setup.
  - Startup time before/after still has to be recorded with Lighthouse
    (section 2.2) as part of the Performance mission.

---

## 4. Risk matrix

Impact (rows) × likelihood (columns). Cells list debt IDs.

| Impact \ Likelihood | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| **5** | | | DEBT-006 | | DEBT-002 |
| **4** | | | | | DEBT-003, DEBT-004, DEBT-007, DEBT-016 |
| **3** | | | DEBT-008 | DEBT-018 | DEBT-009, DEBT-011, DEBT-014 |
| **2** | | DEBT-019 | DEBT-012, DEBT-015, DEBT-017 | | DEBT-010 |
| **1** | | | | | DEBT-020 |

---

## 5. Phased attack plan

Order is driven by one rule: **we do not refactor what we cannot test.**

| Phase | Goal | Items | Owner | Why this order |
|---|---|---|---|---|
| **0. Get running** | Anyone can install, launch and test | DEBT-001 (Done), DEBT-020 | Benoit (001), Nicolas (020) | Nothing else is possible without a reproducible setup |
| **1. Safety net** | Tests, CI and gates before the first refactor is merged | DEBT-002 (In progress), DEBT-003 (In progress) | Benoit (002), Nicolas (003) | The subject requires it. The two items touch different files, so they run in parallel |
| **2. Make it testable** | Inject randomness and time, extract pure logic | DEBT-007, then DEBT-006, then DEBT-004 | Benoit | `App.jsx` has one owner at a time. Storage is the highest-risk data (player progress) |
| **3. Quick wins** | Remove dead code, fix broken assets | DEBT-013 (Done), DEBT-009, DEBT-010, DEBT-012 | Nicolas | Low effort, no `App.jsx` edits, makes the Themes work simpler |
| **4. Split the monoliths** | One module per mini-game, slimmer `App.jsx` | DEBT-005 (Done), DEBT-015, DEBT-008 | Nicolas (after Benoit's DEBT-004 is merged for 008) | Safe once logic is covered by tests. `SkillCard.jsx` is separate from `App.jsx`, so 005 can start in phase 2 |
| **5. Features** | Deliver the 4 chosen missions | See section 6.3 | Split by feature | Each feature closes debt items on its way |
| **6. Handover** | Measure again, update this register, write ADRs, changelog and runbook | all | Both | The register becomes the map of the residual debt |

Re-measure the metrics in section 2 after each phase and record the
before/after numbers in section 7.

---

## 6. Team organisation

### 6.1 Working agreement

- **Branches:** one per debt item, named `debt-007-inject-random`. Never push to `main`.
- **Pull requests:** one PR per debt item. The PR description names the item it closes (`Closes DEBT-007`) and links the GitHub issue.
- **Review:** the other person reviews and approves every PR. Nobody merges their own work without review.
- **CI is the referee:** no merge on red. If a gate has to be lowered or bypassed, that is new debt: add an item here with the reason.
- **Register upkeep:** the PR author updates Status, the assignments table and any metric in the **same PR**, so this file never drifts from the code.
- **Conflict avoidance:** `App.jsx` (about 1,500 lines, touched by DEBT-004, 006, 007, 008, 018) has **one owner at a time**. Say in the team chat before starting work in it, and merge small PRs quickly.
- **Re-scoring:** impact and likelihood changes are agreed by both of us and noted in the change log.
- **Sync:** short check-in at the start of each work session to say what is in progress.

### 6.2 Assignments

| ID | Owner | Reviewer | Issue | PR | Branch | Status |
|---|---|---|---|---|---|---|
| DEBT-001 | Benoit | Nicolas | #2 | | 'DEBT-01_adjustments' | Done |
| DEBT-002 | Benoit | Nicolas | | | `DEBT-02_Safety-Net` | Done |
| DEBT-003 | Nicolas | Benoit | | | | In progress |
| DEBT-004 | Benoit | Nicolas | | | `DEBT-04_Split-App` | Done |
| DEBT-005 | Nicolas | Benoit | | | | Done |
| DEBT-006 | Benoit | Nicolas | | | `DEBT-06_Storage` | Done |
| DEBT-007 | Benoit | Nicolas | | | `DEBT-07_Inject-Random` | Done |
| DEBT-008 | Nicolas | Benoit | | | | In progress |
| DEBT-009 | Nicolas | Benoit | | | | Open |
| DEBT-010 | Nicolas | Benoit | | | | Open |
| DEBT-011 | Nicolas | Benoit | | | | Open |
| DEBT-012 | Nicolas | Benoit | | | | Open |
| DEBT-013 | Nicolas | Benoit | | | | Done |
| DEBT-014 | Benoit | Nicolas | | | `DEBT-14_Bug-Report` | Done |
| DEBT-015 | Nicolas | Benoit | | | | Open |
| DEBT-016 | Benoit | Nicolas | | | `DEBT-16_Asset-Loading` | In progress |
| DEBT-017 | Benoit | Nicolas | | | `DEBT-17_Offline-Assets` | Done |
| DEBT-018 | Benoit | Nicolas | | | `DEBT-18_Silent-Errors` | Done |
| DEBT-019 | Nicolas | Benoit | | | | Open |
| DEBT-020 | Nicolas | Benoit | | | | Open |

Where two items touch the same file, the owner who works on it second waits
for the first PR to merge. In particular, DEBT-007 also edits `SkillCard.jsx`
(5 `Math.random` calls): Benoit does that part, then Nicolas starts DEBT-005.

### 6.3 Feature missions (to be decided together)

We must pick 4 of: Performance, Bug Reporting, Translation, Themes, New Game,
New Game+ (New Game+ requires New Game). This is a **proposal**, not a decision.

| Mission | Proposed owner | Debt items it closes or relies on |
|---|---|---|
| Performance | Benoit | DEBT-016, DEBT-017 |
| Bug Reporting | Benoit | DEBT-014, DEBT-018 |
| Themes | Nicolas | DEBT-009, DEBT-010, DEBT-011, DEBT-012 |
| Translation | Nicolas | DEBT-011 (centralised strings) |

### 6.4 Open questions and decisions

| Date | Question | Decision | Who |
|---|---|---|---|
| | Production bug report endpoint and contact e-mail (DEBT-014) | pending | Benoit, Nicolas |
| | Final choice of the 4 missions | pending | Benoit, Nicolas |
| | Test runner and CI tooling | Vitest, ESLint complexity rule, and jscpd are configured in CI; CI workflow run still pending verification | Benoit, Nicolas |
| | Where the project lives in the repo (root vs subfolder) | pending | Benoit, Nicolas |

---

## 7. Change log of this register

| Date | Change | Author |
|---|---|---|
| 2026-11-20 | First version: codebase map, 20 debt items, baseline file-size measures, risk matrix attack plan, owners and reviewers per item, working agreement, feature proposal, decisions log | Benoit, Nicolas |
| 2026-11-27 | DEBT-001 closed: README, .gitignore, .nvmrc, .npmrc, engines field | Benoit |
| 2026-11-29 | Reviewed current code and updated statuses, assignments, plan, and metrics. DEBT-005 and DEBT-013 are done; DEBT-002, DEBT-003, DEBT-004, DEBT-006, and DEBT-008 are in progress. | Copilot |
| 2026-11-29 | DEBT-002 closed: characterization suite merged (gameUtils, achievementUtils, mobDisplayUtils, soundManager), coverage gate (90/90/90/80) enforced by vitest; gameUtils characterization tests restored after the DEBT-005 merge | Benoit |
| 2026-11-29 | DEBT-007 closed: injectable random source and clock, including the new minigame components; no direct Math.random/Date.now left in game code | Benoit |
| 2026-11-29 | DEBT-006 closed: services/storage.js owns every localStorage key, utils/saveData.js holds save defaults and migration (replaces the helpers extracted into App.jsx by DEBT-003); corrupted saves fall back to defaults | Benoit |
| 2026-11-29 | DEBT-004 closed: battle, progression and stats rules moved to game/battle.js (pure, tested, side effects out of the state updater); replaces the untested helpers extracted into App.jsx | Benoit |
| 2026-11-29 | DEBT-018 closed: services/logger.js replaces console.* (ring buffer for bug reports), ErrorNotice shows player-facing errors, ErrorBoundary and global handlers catch crashes | Benoit |
| 2026-11-29 | DEBT-014 closed: working bug report (form, screenshots/files, logs, save, configurable endpoint + e-mail fallback, local receiver and end-to-end test) | Benoit |
| 2026-11-29 | DEBT-017 closed: VT323 bundled via @fontsource, CSS textures replace transparenttextures.com, dead placehold.co fallback removed, offline guard test | Benoit |
| 2026-11-29 | DEBT-016 partly closed: loading screen with percentage, only first-screen assets preloaded, drawers mounted on first open (img elements at startup 199 -> 8); WAV music size left as residual debt | Benoit |

### Before / after metrics (to complete)

| Metric | Baseline | After phase 1 | After phase 2 | After phase 4 | Final |
|---|---|---|---|---|---|
| Test coverage | 0% | 97.7% lines on the 4 tested utils (0% on components) | | | |
| `App.jsx` lines | 1,492 | 1,492 | 935 (after DEBT-003, 006 and 004) | | |
| `SkillCard.jsx` lines | 778 | | | | |
| Max cyclomatic complexity | TBD | | | | |
| Duplicated lines (%) | TBD | | | | |
| Startup time | TBD | | | | |
