import React, { useState } from 'react';
import { Bug, Paperclip, X } from 'lucide-react';
import { getBugReportConfig } from '../../config/bugReport';
import { buildReport, collectEnvironment, deliverReport, downloadText, MAX_FILES, validateReport, ALLOWED_EXTENSIONS } from '../../services/bugReport';
import { logger } from '../../services/logger';
import { storage } from '../../services/storage';

const log = logger.scope('BugReport');

const EMPTY_FORM = { description: '', steps: '', replyEmail: '', includeLogs: true, includeSave: true };

const inputClass = 'w-full rounded-lg border-2 border-stone-600 bg-black/60 p-2 text-xl text-white focus:border-yellow-400 focus:outline-none';
const closeButtonClass = 'rounded-lg border-2 border-yellow-400 px-6 py-2 text-yellow-300 hover:bg-yellow-400/10';

const SentView = ({ receiptId, onClose }) => (
    <div className="space-y-4 text-center text-xl text-stone-200">
        <p className="text-2xl text-green-400">Thanks! Your report was received.</p>
        <p>Reference: <span className="font-bold text-yellow-300">{receiptId}</span></p>
        <button type="button" onClick={onClose} className={closeButtonClass}>Close</button>
    </div>
);

const FallbackView = ({ status, contactEmail, onClose }) => (
    <div className="space-y-4 text-xl text-stone-200">
        <p className="text-2xl text-yellow-300">Almost done!</p>
        <p>{status.reason} We downloaded <b>{status.id}.json</b> and opened an e-mail to <b>{contactEmail}</b>.</p>
        <p>Attach the downloaded file (and your screenshots) to the e-mail, then send it.</p>
        <button type="button" onClick={onClose} className={closeButtonClass}>Close</button>
    </div>
);

const AttachmentPicker = ({ files, onAddFiles, onRemoveFile }) => (
    <div>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border-2 border-stone-600 px-3 py-1 text-xl hover:border-yellow-400">
            <Paperclip size={18} /> Add screenshots or files
            <input type="file" multiple accept={ALLOWED_EXTENSIONS.join(',')} onChange={onAddFiles} className="hidden" />
        </label>
        <span className="ml-2 text-stone-500">max {MAX_FILES}, 10 MB each</span>
        {files.length > 0 && (
            <ul className="mt-2 space-y-1 text-lg">
                {files.map((f, i) => (
                    <li key={`${f.name}-${i}`} className="flex items-center justify-between">
                        <span className="truncate">{f.name}</span>
                        <button type="button" aria-label={`Remove ${f.name}`} onClick={() => onRemoveFile(i)} className="text-stone-400 hover:text-red-400"><X size={16} /></button>
                    </li>
                ))}
            </ul>
        )}
    </div>
);

const ProblemList = ({ errors, status }) => (
    <>
        {errors.length > 0 && (
            <ul role="alert" className="list-disc pl-5 text-lg text-red-300">{errors.map((m) => <li key={m}>{m}</li>)}</ul>
        )}
        {status.state === 'error' && <p role="alert" className="text-lg text-red-300">{status.reason}</p>}
    </>
);

const BugReportForm = ({ status, config, form, files, errors, isConfigured, onChange, onAddFiles, onRemoveFile, onSubmit }) => (
    <form onSubmit={onSubmit} className="space-y-3 text-stone-300">
        {!isConfigured && (
            <p role="alert" className="rounded-lg border-2 border-red-500 p-2 text-lg text-red-300">
                Bug reporting is not set up yet. Ask an adult to configure it (see docs/BUG_REPORTING.md).
            </p>
        )}
        {config.contactEmail && <p className="text-lg text-stone-400">Reports go to <b>{config.contactEmail}</b>.</p>}

        <label className="block text-xl">What went wrong? *
            <textarea required rows={3} value={form.description} onChange={onChange('description')} className={inputClass} placeholder="The boss healed forever..." />
        </label>
        <label className="block text-xl">How can we make it happen again?
            <textarea rows={2} value={form.steps} onChange={onChange('steps')} className={inputClass} placeholder="1. Open Math  2. Answer wrong..." />
        </label>
        <label className="block text-xl">Your e-mail (optional, to get an answer)
            <input type="email" value={form.replyEmail} onChange={onChange('replyEmail')} className={inputClass} />
        </label>

        <AttachmentPicker files={files} onAddFiles={onAddFiles} onRemoveFile={onRemoveFile} />

        <label className="flex items-center gap-2 text-lg"><input type="checkbox" checked={form.includeLogs} onChange={onChange('includeLogs')} /> Include error logs</label>
        <label className="flex items-center gap-2 text-lg"><input type="checkbox" checked={form.includeSave} onChange={onChange('includeSave')} /> Include game save</label>

        <ProblemList errors={errors} status={status} />

        <button type="submit" disabled={status.state === 'sending' || !isConfigured} className="w-full rounded-lg border-4 border-yellow-400 bg-yellow-400/10 py-2 text-2xl font-bold uppercase text-yellow-300 disabled:opacity-50">
            {status.state === 'sending' ? 'Sending...' : 'Send report'}
        </button>
    </form>
);

const BugReportBody = ({ status, config, onClose, ...formProps }) => {
    if (status.state === 'sent') return <SentView receiptId={status.receiptId} onClose={onClose} />;
    if (status.state === 'fallback') return <FallbackView status={status} contactEmail={config.contactEmail} onClose={onClose} />;
    return <BugReportForm status={status} config={config} {...formProps} />;
};

/**
 * Bug report form (DEBT-014). Opened from the bug button of the main menu.
 * Sends the report to the configured endpoint, or downloads it and opens an
 * e-mail to the configured contact. See docs/BUG_REPORTING.md.
 */
const BugReportModal = ({ isOpen, onClose, config = getBugReportConfig() }) => {
    const [form, setForm] = useState(EMPTY_FORM);
    const [files, setFiles] = useState([]);
    const [errors, setErrors] = useState([]);
    const [status, setStatus] = useState({ state: 'idle' });

    if (!isOpen) return null;

    const isConfigured = Boolean(config.endpoint || config.contactEmail);
    const update = (field) => (e) => {
        const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
        setForm((f) => ({ ...f, [field]: value }));
    };

    const close = () => {
        setForm(EMPTY_FORM);
        setFiles([]);
        setErrors([]);
        setStatus({ state: 'idle' });
        onClose();
    };

    const addFiles = (e) => {
        setFiles((current) => [...current, ...Array.from(e.target.files || [])]);
        e.target.value = '';
    };

    const submit = async (e) => {
        e.preventDefault();
        const problems = validateReport({ ...form, files });
        setErrors(problems);
        if (problems.length > 0) return;

        setStatus({ state: 'sending' });
        const report = buildReport({
            form,
            logs: logger.getEntries(),
            save: storage.exportAll(),
            environment: collectEnvironment(window, config.appVersion),
            files,
        });
        try {
            const result = await deliverReport({
                report,
                files,
                config,
                fetchImpl: (...args) => window.fetch(...args),
                download: downloadText,
                openUrl: (url) => { window.location.href = url; },
            });
            log.info(`Report ${report.id} delivered (${result.status})`);
            setStatus({ state: result.status, receiptId: result.receiptId, reason: result.reason, id: report.id });
        } catch (err) {
            log.error('Report could not be delivered', err);
            setStatus({ state: 'error', reason: err.message });
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={close}></div>
            <div role="dialog" aria-modal="true" aria-labelledby="bug-report-title" className="relative mx-4 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border-4 border-stone-600 bg-stone-900 p-6 shadow-2xl">
                <button type="button" aria-label="Close" onClick={close} className="absolute right-4 top-4 text-stone-400 hover:text-white"><X size={24} /></button>
                <div className="mb-4 flex items-center gap-3">
                    <Bug className="text-red-400" size={32} />
                    <h2 id="bug-report-title" className="text-3xl font-bold uppercase tracking-wider text-slate-300">Report a bug</h2>
                </div>

                <BugReportBody
                    status={status}
                    config={config}
                    form={form}
                    files={files}
                    errors={errors}
                    isConfigured={isConfigured}
                    onChange={update}
                    onAddFiles={addFiles}
                    onRemoveFile={(i) => setFiles((list) => list.filter((_, j) => j !== i))}
                    onSubmit={submit}
                    onClose={close}
                />
            </div>
        </div>
    );
};

export default BugReportModal;
