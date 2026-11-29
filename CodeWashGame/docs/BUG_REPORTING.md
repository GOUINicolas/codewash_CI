# Bug reporting

The bug button of the main menu opens a form where the player describes the
problem, optionally adds screenshots or files (`.png .jpg .gif .webp .json
.txt .log`, up to 5 files of 10 MB) and chooses whether to include error logs
and the game save.

## What a report contains

| Field | Source |
|---|---|
| `description`, `steps`, `replyEmail` | the form |
| `logs` | last 200 entries of the game logger (`services/logger.js`): errors, warnings, info |
| `save` | every game key in `localStorage` (`storage.exportAll()`) |
| `environment` | game version, browser, language, screen and window size, online status |
| `attachments` | name, size and type of each attached file (the files themselves are sent alongside) |

## Configure the contact

Create `CodeWashGame/.env.local` from `.env.example`:

```bash
VITE_BUG_REPORT_ENDPOINT=https://your-server.example/reports
VITE_BUG_REPORT_EMAIL=support@your-team.example
```

Restart `npm run dev` or rebuild (`npm run build`, `npm run electron:build`):
Vite reads these values at build time.

| Endpoint | E-mail | Behaviour |
|---|---|---|
| set | any | POST `multipart/form-data` (`report` JSON field + `attachments` files). If it fails, falls back to e-mail when one is set |
| empty | set | downloads `bug-<id>.json` and opens an e-mail draft to the contact, the player attaches the file |
| empty | empty | the form says reporting is not configured |

The endpoint can be any server that accepts that multipart body, for example a
small API of your own or a form-to-e-mail service.

## Check that reports are received

1. In one terminal, from `CodeWashGame/`:
   ```bash
   npm run bug-receiver
   ```
   It listens on `http://localhost:8787/reports` and stores every report in
   `CodeWashGame/bug-reports/<report id>/` (`report.json` + attachments).
2. Set `VITE_BUG_REPORT_ENDPOINT=http://localhost:8787/reports` in
   `.env.local`, then `npm run dev`.
3. Send a report from the game. The form shows "Your report was received"
   with its reference, and the receiver prints a line such as
   `Received bug-1764410000000: "The boss never dies" ... -> bug-reports/...`.

The automated test `scripts/bug-report-receiver.test.js` does the same thing
on every `npm test`: the real `deliverReport()` posts to the real receiver and
the test checks the files on disk.
