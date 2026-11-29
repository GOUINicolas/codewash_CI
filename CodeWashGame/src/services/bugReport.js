/**
 * Bug report: build, validate and deliver (DEBT-014).
 *
 * A report bundles what the player wrote, the recent log entries (DEBT-018),
 * the save data (DEBT-006), environment details and the files the player
 * attached (screenshots, logs, save files).
 *
 * Delivery:
 *   1. If an endpoint is configured, the report is POSTed as
 *      multipart/form-data: field `report` (JSON) + one `attachments` field
 *      per file. A 2xx response means the report was received.
 *   2. Otherwise (or if the player is offline), the report is downloaded as a
 *      JSON file and an e-mail draft to the configured contact is opened, so
 *      the player only has to attach the downloaded file.
 *
 * Everything that touches the browser (fetch, download, mailto) is injected,
 * so the logic is tested in Node.
 */
import { now } from '../utils/clock';

export const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB per file
export const MAX_FILES = 5;
export const ALLOWED_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.json', '.txt', '.log'];
export const REPORT_SCHEMA_VERSION = 1;

const extensionOf = (name) => {
    const dot = name.lastIndexOf('.');
    return dot === -1 ? '' : name.slice(dot).toLowerCase();
};

/**
 * Check the form. Returns a list of problems in plain words (empty if OK).
 * @param {{ description: string, files?: File[], replyEmail?: string }} form
 */
export const validateReport = ({ description, files = [], replyEmail = '' }) => {
    const errors = [];
    if (!description || description.trim().length < 10) {
        errors.push('Please describe the problem (at least 10 characters).');
    }
    if (replyEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(replyEmail)) {
        errors.push('The e-mail address does not look valid.');
    }
    if (files.length > MAX_FILES) errors.push(`You can attach up to ${MAX_FILES} files.`);
    files.forEach((file) => {
        if (!ALLOWED_EXTENSIONS.includes(extensionOf(file.name))) {
            errors.push(`"${file.name}" is not a supported file type.`);
        } else if (file.size > MAX_FILE_BYTES) {
            errors.push(`"${file.name}" is larger than 10 MB.`);
        }
    });
    return errors;
};

/**
 * Assemble the report object (JSON-serialisable).
 * @param {object} input
 * @param {object} input.form - { description, steps, replyEmail, includeLogs, includeSave }
 * @param {Array} input.logs - logger.getEntries()
 * @param {object} input.save - storage.exportAll()
 * @param {object} input.environment - { userAgent, language, screen, url, appVersion }
 * @param {Array<{name: string, size: number, type: string}>} input.files
 */
export const buildReport = ({ form, logs = [], save = {}, environment = {}, files = [] }) => ({
    schemaVersion: REPORT_SCHEMA_VERSION,
    id: `bug-${now()}`,
    createdAt: new Date(now()).toISOString(),
    description: form.description.trim(),
    steps: (form.steps || '').trim(),
    replyEmail: (form.replyEmail || '').trim(),
    environment,
    logs: form.includeLogs === false ? [] : logs,
    save: form.includeSave === false ? {} : save,
    attachments: files.map(({ name, size, type }) => ({ name, size, type })),
});

/** Multipart body: `report` (JSON) + one `attachments` entry per file. */
export const toFormData = (report, files = [], FormDataImpl = FormData) => {
    const data = new FormDataImpl();
    data.append('report', JSON.stringify(report));
    files.forEach((file) => data.append('attachments', file, file.name));
    return data;
};

/** Short plain-text summary, used as e-mail body. */
export const summarizeReport = (report) => [
    `Bug report ${report.id} (${report.createdAt})`,
    '',
    'What happened:',
    report.description,
    '',
    'Steps to reproduce:',
    report.steps || '(not given)',
    '',
    `Game version: ${report.environment.appVersion || 'unknown'}`,
    `Browser: ${report.environment.userAgent || 'unknown'}`,
    `Log entries: ${report.logs.length}, attachments: ${report.attachments.length}`,
    '',
    `Please attach the file ${report.id}.json that was just downloaded, and any screenshots.`,
].join('\n');

/** mailto: link to the contact with the summary pre-filled. */
export const buildMailto = (contactEmail, report) => {
    const subject = encodeURIComponent(`[Level Up RPG] Bug report ${report.id}`);
    const body = encodeURIComponent(summarizeReport(report));
    return `mailto:${encodeURIComponent(contactEmail)}?subject=${subject}&body=${body}`;
};

/**
 * Deliver a report.
 * @returns {Promise<{ status: 'sent' | 'fallback', receiptId?: string, reason?: string }>}
 *   'sent' when the endpoint acknowledged it, 'fallback' when the file was
 *   downloaded and the mail draft opened instead.
 * @throws when there is neither an endpoint nor a contact to fall back to.
 */
export const deliverReport = async ({ report, files = [], config, fetchImpl, download, openUrl, FormDataImpl }) => {
    let reason = 'No report server is configured.';
    if (config.endpoint) {
        try {
            const response = await fetchImpl(config.endpoint, {
                method: 'POST',
                body: toFormData(report, files, FormDataImpl),
                headers: { Accept: 'application/json' },
            });
            if (response.ok) {
                let receiptId = report.id;
                try {
                    const body = await response.json();
                    if (body && body.id) receiptId = body.id;
                } catch {
                    // The receiver may answer without JSON: the report id is the receipt.
                }
                return { status: 'sent', receiptId };
            }
            reason = `The report server answered ${response.status}.`;
        } catch (e) {
            reason = `The report server could not be reached (${e.message}).`;
        }
    }
    if (!config.contactEmail) {
        throw new Error(`${reason} No contact e-mail is configured either.`);
    }
    download(`${report.id}.json`, JSON.stringify(report, null, 2));
    openUrl(buildMailto(config.contactEmail, report));
    return { status: 'fallback', reason };
};

/** Environment details gathered from the browser. */
export const collectEnvironment = (win, appVersion) => ({
    appVersion,
    userAgent: win.navigator?.userAgent,
    language: win.navigator?.language,
    screen: win.screen ? `${win.screen.width}x${win.screen.height}` : undefined,
    viewport: `${win.innerWidth}x${win.innerHeight}`,
    url: win.location?.href,
    online: win.navigator?.onLine,
});

/** Browser download helper. */
export const downloadText = (filename, text, doc = document) => {
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = doc.createElement('a');
    a.href = url;
    a.download = filename;
    doc.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
};
