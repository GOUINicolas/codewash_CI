/**
 * Bug report configuration (DEBT-014).
 *
 * Set these in `CodeWashGame/.env.local` (see `.env.example`), then rebuild:
 *   VITE_BUG_REPORT_ENDPOINT  URL that receives the report as multipart/form-data
 *                             (your own server, a form service, or
 *                             `npm run bug-receiver` for local testing)
 *   VITE_BUG_REPORT_EMAIL     contact shown to the player and used for the
 *                             e-mail fallback when no endpoint is set
 */
const env = (() => {
    try {
        return import.meta.env || {};
    } catch /* v8 ignore next */ {
        return {};
    }
})();

export const getBugReportConfig = (source = env) => ({
    endpoint: (source.VITE_BUG_REPORT_ENDPOINT || '').trim(),
    contactEmail: (source.VITE_BUG_REPORT_EMAIL || '').trim(),
    appVersion: source.VITE_APP_VERSION || 'dev',
});
