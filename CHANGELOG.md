# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

### Added

- Split the six skill minigames into dedicated components under `CodeWashGame/src/components/skills/minigames/`:
  - Memory
  - Patterns
  - Reading
  - Writing
  - Math
  - Cleaning
- Added `SkillMinigame.jsx` as the dispatcher for rendering the active skill minigame.
- Added Vitest coverage for encounter progression, difficulty and XP calculations, and skill mob selection in `CodeWashGame/src/utils/gameUtils.test.js`

### Changed

- Refactored `SkillCard.jsx` to delegate battle minigame state and rendering to the dedicated minigame components.
- Moved minigame-specific state and logic out of `SkillCard.jsx`, reducing it to shared card presentation and battle-shell behavior.
- Updated minigame state handling to clear the reported React Hooks lint errors while preserving challenge resets, battle initialization, and wrong-answer feedback.
- Removed an unused login-tracking ref from `App.jsx`.
- In `App.jsx`, extracted skill initialization and migration, hit/XP progression, defeated-mob updates, level and badge handling, carousel styling, overlay rendering, and profile skill-level aggregation.
- In `gameUtils.js`, separated encounter mob selection and standard math problem generation into smaller helpers.
- In `SkillCard.jsx`, extracted visual calculations and card, battle, and difficulty-adjuster components.
- In `CosmeticsDrawer.jsx`, extracted shared border-effect card rendering, tooltips, and the color picker.
- In `MenuDrawer.jsx`, extracted achievement display, badge, progress, tooltip, and tile components.
- In `ProfileCard.jsx`, extracted parent-status and profile-identity rendering.
- In `ReadingGame.jsx`, extracted response checks, prompt rendering, and controls; in `WritingGame.jsx`, extracted image-challenge and answer-tile rendering.
- In `MobWithAura.jsx`, extracted size and animation-class helpers.
- Consolidated Math and Writing answer handling and hidden-input rendering into `useTypedAnswer.js` and `AnswerInput.jsx`.
- Rendered dynamic icons with `React.createElement` in the cosmetics and menu drawers to satisfy `no-unused-vars`.
- Removed the unused duplicate `MenuDrawer_old.jsx` file and trailing whitespace in `App.jsx` and `MobWithAura.jsx`.
- Updated the Windows executable workflow to run only after successful main-branch CI and pinned its Node version to the project's minimum; DEBT-003 remains in progress pending workflow-run verification.
- Updated `DEBT.md` with current item statuses, the reported coverage results, and remaining validation work.

### Validation

- `npx vitest run --coverage`: 1 test file passed; 7 tests passed.
