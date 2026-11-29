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

### Changed

- Refactored `SkillCard.jsx` to delegate battle minigame state and rendering to the dedicated minigame components.
- Moved minigame-specific state and logic out of `SkillCard.jsx`, reducing it to shared card presentation and battle-shell behavior.
- Updated minigame state handling to clear the reported React Hooks lint errors while preserving challenge resets, battle initialization, and wrong-answer feedback.
- Removed an unused login-tracking ref from `App.jsx`.
