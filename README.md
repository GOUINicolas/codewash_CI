# Level Up RPG (CodeWash)

A Minecraft-themed educational RPG built with React, Vite and Electron.

## Dependencies

- [Node.js](https://nodejs.org) 22.12 or newer (includes npm)
- Git
- Chrome, Edge or Chromium (needed for the microphone feature)

Check what you already have:

```bash
node -v
npm -v
git --version
```

### Install Node.js

**Windows** (PowerShell):

```powershell
winget install OpenJS.NodeJS.LTS
```

**macOS** (Homebrew):

```bash
brew install node
```

**Linux** (via [nvm](https://github.com/nvm-sh/nvm)):

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
# close and reopen your terminal, then:
nvm install 22
nvm use 22
```

Close and reopen your terminal afterwards, then check `node -v` again.

### Install Git

| OS | Command |
|---|---|
| Windows | `winget install Git.Git` |
| macOS | `brew install git` |
| Debian / Ubuntu | `sudo apt install git` |

### Install a browser

Download [Chrome](https://www.google.com/chrome/) or
[Chromium](https://www.chromium.org/getting-involved/download-chromium/).
Firefox does not support the speech recognition used by the Reading skill.

## Install

Run from the folder that contains `package.json` (CodeWashGame):

```bash
npm ci
```

## Run

```bash
npm run dev
```

Then open the address shown in the terminal (usually http://localhost:5173).

## Commands

| Command | Description |
|---|---|
| `npm ci` | Install dependencies |
| `npm run dev` | Start the game in the browser |
| `npm run build` | Build the web app into `dist/` |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run ESLint |
| `npm run bug-receiver` | Local server that receives bug reports (see `docs/BUG_REPORTING.md`) |
| `npm test` | Run the test suite once |
| `npm run test:coverage` | Run the tests with a coverage report (`coverage/index.html`) |
| `npm run electron:dev` | Run the desktop version |
| `npm run electron:build` | Build the Windows `.exe` into `release/` |

## Tests

Tests use [Vitest](https://vitest.dev) and live next to the code they cover
(`src/**/*.test.js`). Run them from `CodeWashGame/`:

```bash
npm test
npm run test:coverage
```

The current suite is made of **characterization tests**: they freeze what the
code does today so that refactors can be checked for regressions. If one fails
after a change, behaviour changed: fix the change, or update the test on
purpose and say why in the PR.

Coverage is measured only on files listed in `vitest.config.js`
(`coverage.include`). The run fails if coverage drops below the thresholds set
there. When you add tests for a new file, add the file to that list in the same
PR.

## Documentation

- [`CodeWashGame/docs/BUG_REPORTING.md`](CodeWashGame/docs/BUG_REPORTING.md): bug report feature, configuration and how to check reception.

See [`DEBT.md`](DEBT.md) for the technical debt register.
