import { useEffect, useRef, useState } from 'react';
import {
  Check, CheckCircle2, Copy, FileText, Link2, Loader2, Mic, Paperclip, ShieldCheck, Sparkles, Square, X,
} from 'lucide-react';
import { appendAuditLog, evaluateHandoverBrief, generateVoiceTranscript } from '../services/api';

const TONES = {
  red: 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]',
  amber: 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]',
  emerald: 'border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]',
  indigo: 'border-[#6366F1]/40 bg-[#6366F1]/10 text-indigo-300',
};
const COMPLEXITY_TONE = { Critical: 'red', High: 'amber', Medium: 'indigo', Low: 'emerald' };
const RISK_TONE = { Low: 'emerald', Medium: 'amber', High: 'red' };
const PRIMARY = 'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#6366F1] px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 disabled:cursor-not-allowed disabled:opacity-50';
const SECONDARY = 'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-indigo-300 disabled:cursor-not-allowed disabled:opacity-50';

const VOICE_LANGUAGES = [
  { value: 'en-IN', label: 'English (en-IN)', recognition: 'en-IN' },
  { value: 'hi-IN', label: 'Hindi (hi-IN)', recognition: 'hi-IN' },
  { value: 'hinglish', label: 'Hinglish (hinglish)', recognition: 'en-IN' },
];
const PERMISSION_TIMEOUT_MS = 20000;
const NO_SPEECH_TIMEOUT_MS = 8000;

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    : 'No deadline';

const shortHash = (hash = '') => `${hash.slice(0, 10)}…${hash.slice(-8)}`;

function buildBrief(employee, allTasks, voice) {
  const byId = new Map(allTasks.map((t) => [t.id, t]));
  const open = allTasks
    .filter((t) => t.assignee_id === employee.id && t.status !== 'Done')
    .sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'));
  const count = (test) => open.filter(test).length;

  return {
    tenant_id: employee.tenant_id,
    employee: { id: employee.id, name: employee.name, role: employee.role },
    risk: {
      open: open.length,
      critical: count((t) => t.complexity === 'Critical'),
      high: count((t) => t.complexity === 'High'),
      blocked: count((t) => t.status === 'Blocked'),
    },
    pending: open,
    decisions: open.filter((t) => t.decision_notes),
    blockers: open
      .filter((t) => t.status === 'Blocked' || t.depends_on)
      .map((task) => ({ task, dependency: byId.get(task.depends_on), dependencyId: task.depends_on })),
    attachments: open.filter((t) => t.attachment_name),
    voice,
  };
}

const riskSentence = ({ name }, { open, critical, high, blocked }) =>
  `${name} has ${open} open ${open === 1 ? 'task' : 'tasks'} at risk: ${critical} Critical, ${high} High and ${blocked} Blocked.`;

const pendingLine = (t) => `${t.title} (${t.project_name}): ${t.status}, ${t.complexity}, due ${formatDate(t.deadline)}`;

const blockerLine = ({ task, dependency, dependencyId }) => {
  const state = task.status === 'Blocked' ? 'Blocked' : task.status;
  if (!dependencyId) return `${task.title}: ${state}, no linked dependency`;
  const on = dependency ? `${dependencyId} ${dependency.title} (${dependency.status})` : `${dependencyId} (not found)`;
  return `${task.title}: ${state}, depends on ${on}`;
};

function briefToText(brief, evaluation, log) {
  const section = (title, lines) => [title, ...(lines.length ? lines.map((l) => `- ${l}`) : ['- None']), ''];
  return [
    `Handover brief: ${brief.employee.name}, ${brief.employee.role}`,
    `Tenant: ${brief.tenant_id}`,
    '',
    ...section('Executive risk summary', [riskSentence(brief.employee, brief.risk)]),
    ...section('Pending tasks and deadlines', brief.pending.map(pendingLine)),
    ...section('Key decision history', brief.decisions.map((t) => `${t.title}: ${t.decision_notes}`)),
    ...section('Blockers and dependencies', brief.blockers.map(blockerLine)),
    ...section('Context files', brief.attachments.map((t) => `${t.attachment_name} (${t.title})`)),
    ...section('Voice note', brief.voice ? [brief.voice.transcript] : []),
    evaluation
      ? `Future AGI check: ${evaluation.confidence_score}% confidence, ${evaluation.hallucination_risk} hallucination risk`
      : 'Future AGI check: not completed',
    log ? `Audit hash: ${log.current_hash}` : 'Audit hash: not recorded',
  ].join('\n');
}

function Badge({ tone, children }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONES[tone]}`}>
      {children}
    </span>
  );
}

function Waveform({ label }) {
  return (
    <div role="status" className="flex items-center gap-3 text-sm text-slate-300">
      <span className="flex h-8 items-center gap-1" aria-hidden="true">
        {[40, 70, 100, 55, 85, 45, 95, 65, 35].map((height, i) => (
          <span
            key={i}
            className="w-1 rounded-full bg-[#6366F1] motion-safe:animate-pulse"
            style={{ height: `${height}%`, animationDelay: `${i * 120}ms`, animationDuration: '900ms' }}
          />
        ))}
      </span>
      {label}
    </div>
  );
}

function Section({ title, items, render, empty }) {
  return (
    <div>
      <h4 className="mb-1.5 text-sm font-semibold text-slate-200">{title}</h4>
      {items.length ? (
        <ul className="divide-y divide-slate-800 text-sm text-slate-300">
          {items.map((item, i) => <li key={i} className="py-2">{render(item)}</li>)}
        </ul>
      ) : (
        <p className="text-sm text-slate-400">{empty}</p>
      )}
    </div>
  );
}

function ModalContent({ employee, tasks, latestHash, onClose, onAuditCreated }) {
  const dialogRef = useRef(null);
  const [recording, setRecording] = useState(false);
  const [voice, setVoice] = useState(null);
  const [brief, setBrief] = useState(null);
  const [evaluation, setEvaluation] = useState(null);
  const [log, setLog] = useState(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [copied, setCopied] = useState(false);
  const [language, setLanguage] = useState('en-IN');
  const [listening, setListening] = useState(false);
  const [liveText, setLiveText] = useState('');
  const [usedFallback, setUsedFallback] = useState(false);
  const sessionRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      sessionRef.current?.cancel();
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function useSimulatedVoice(selectedLang) {
    if (!mountedRef.current) return;
    try {
      const sample = await generateVoiceTranscript(employee, tasks, selectedLang);
      setVoice(sample);
      setUsedFallback(true);
    } catch (error) {
      setErrors({ voice: error.message });
    } finally {
      setRecording(false);
    }
  }

  /** Returns false when live recognition cannot be started at all. */
  function startLiveRecognition(selectedLang) {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return false;

    let text = '';
    let startedAt = Date.now();
    let timer;
    let done = false;
    let recognition;

    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      setListening(false);
      setLiveText('');
      if (!text) {
        useSimulatedVoice(selectedLang);
        return;
      }
      setVoice({
        provider: 'Browser speech recognition',
        language: selectedLang,
        duration_seconds: Math.max(1, Math.round((Date.now() - startedAt) / 1000)),
        transcript: text,
      });
      setRecording(false);
    };

    const giveUpAfter = (ms) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        finish();
        recognition.abort();
      }, ms);
    };

    try {
      recognition = new Recognition();
      recognition.lang = VOICE_LANGUAGES.find((l) => l.value === selectedLang).recognition;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.onaudiostart = () => {
        startedAt = Date.now();
        if (!done && !text) giveUpAfter(NO_SPEECH_TIMEOUT_MS);
      };
      recognition.onresult = (event) => {
        if (done) return;
        text = Array.from(event.results, (result) => result[0].transcript.trim()).join(' ').trim();
        if (text) clearTimeout(timer);
        setLiveText(text);
      };
      recognition.onerror = finish;
      recognition.onend = finish;
      recognition.start();
    } catch {
      return false;
    }

    giveUpAfter(PERMISSION_TIMEOUT_MS);
    setListening(true);
    sessionRef.current = {
      stop: () => {
        setListening(false);
        recognition.stop();
        // Some browsers are slow to fire onend, or never do.
        giveUpAfter(3000);
      },
      cancel: () => {
        done = true;
        clearTimeout(timer);
        recognition.abort();
      },
    };
    return true;
  }

  async function record() {
    setRecording(true);
    setErrors({});
    setVoice(null);
    setBrief(null);
    setEvaluation(null);
    setLog(null);
    setUsedFallback(false);
    if (!startLiveRecognition(language)) await useSimulatedVoice(language);
  }

  async function verify(data) {
    try {
      setEvaluation(await evaluateHandoverBrief(data));
      setErrors((e) => ({ ...e, evaluation: undefined }));
    } catch (error) {
      setErrors((e) => ({ ...e, evaluation: error.message }));
    }
  }

  async function audit(data) {
    try {
      const summary = `Handover brief for ${data.employee.name}: ${data.risk.open} open, ${data.risk.critical} critical, ${data.risk.high} high, ${data.risk.blocked} blocked`;
      const newLog = await appendAuditLog(latestHash, 'HANDOVER_BRIEF_GENERATED', summary, employee.tenant_id);
      setLog(newLog);
      setErrors((e) => ({ ...e, audit: undefined }));
      onAuditCreated?.(newLog);
    } catch (error) {
      setErrors((e) => ({ ...e, audit: error.message }));
    }
  }

  async function generate() {
    setBusy(true);
    setErrors({});
    const data = buildBrief(employee, tasks, voice);
    setBrief(data);
    await Promise.all([verify(data), audit(data)]);
    setBusy(false);
  }

  async function retryAudit() {
    setBusy(true);
    await audit(brief);
    setBusy(false);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(briefToText(brief, evaluation, log));
      setCopied(true);
      setErrors((e) => ({ ...e, copy: undefined }));
    } catch {
      setErrors((e) => ({ ...e, copy: 'Copy failed. Allow clipboard access and use HTTPS or localhost.' }));
    }
  }

  const loadTone = employee.current_load >= 80 ? 'red' : employee.current_load >= 65 ? 'amber' : 'emerald';
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="handover-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
      className="m-auto max-h-[92vh] w-[min(48rem,calc(100%-1.5rem))] overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 p-0 text-slate-100 backdrop:bg-slate-950/80"
    >
      <div className="flex max-h-[92vh] flex-col">
        <header className="flex items-start justify-between gap-4 border-b border-slate-800 p-5">
          <div>
            <h2 id="handover-title" className="text-xl font-semibold">{employee.name}</h2>
            <p className="text-sm text-slate-400">{employee.role}, {employee.department}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge tone={loadTone}>{employee.current_load}% load</Badge>
              <Badge tone="indigo">
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                {employee.tenant_id} • RLS Isolated
              </Badge>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close handover" className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white">
            <X className="size-5" aria-hidden="true" />
          </button>
        </header>

        <div className="space-y-6 overflow-y-auto p-5">
          <section className="space-y-3">
            <h3 className="font-semibold">Gnani.ai Voice-to-Ledger</h3>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={record} disabled={recording || busy} className={SECONDARY}>
                <Mic className="size-4 text-indigo-300" aria-hidden="true" />
                Record Voice Note
              </button>
              <select
                value={language}
                onChange={(event) => setLanguage(event.target.value)}
                disabled={recording || busy}
                aria-label="Voice note language"
                className="cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 focus-visible:outline-2 focus-visible:outline-indigo-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {VOICE_LANGUAGES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
              </select>
              {listening && (
                <button type="button" onClick={() => sessionRef.current?.stop()} className={SECONDARY}>
                  <Square className="size-4 text-[#EF4444]" aria-hidden="true" />
                  Stop Recording
                </button>
              )}
            </div>
            {recording && <Waveform label={listening ? 'Listening' : 'Processing'} />}
            {liveText && <p className="text-sm text-slate-300">{liveText}</p>}
            {errors.voice && <p role="alert" className="text-sm text-[#EF4444]">{errors.voice}</p>}
            {voice && (
              <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
                <p className="mb-2 text-xs text-slate-400">
                  {voice.provider}, {voice.language}, {voice.duration_seconds}s
                </p>
                <p className="text-sm leading-relaxed text-slate-200">{voice.transcript}</p>
                {usedFallback && (
                  <p className="mt-2 text-xs text-slate-400">
                    Live mic was not available, so this is a simulated note built from task records.
                  </p>
                )}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <button type="button" onClick={generate} disabled={busy || recording || Boolean(brief)} className={PRIMARY}>
              <Sparkles className="size-4" aria-hidden="true" />
              Generate Smart Handover Brief
            </button>

            {brief && (
              <div className="space-y-5">
                <div className={`rounded-lg border p-3 ${TONES[brief.risk.critical || brief.risk.blocked ? 'red' : brief.risk.high ? 'amber' : 'emerald']}`}>
                  <h4 className="text-sm font-semibold">Executive risk summary</h4>
                  <p className="mt-1 text-sm text-slate-200">{riskSentence(brief.employee, brief.risk)}</p>
                </div>
                <Section
                  title="Pending tasks and deadlines"
                  items={brief.pending}
                  empty="No open tasks."
                  render={(t) => (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-medium text-slate-100">{t.title}</p>
                        <p className="text-xs text-slate-400">
                          {t.project_name}, {t.status}, due {formatDate(t.deadline)}
                          {t.deadline && t.deadline < today && <span className="text-[#EF4444]"> (overdue)</span>}
                        </p>
                      </div>
                      <Badge tone={COMPLEXITY_TONE[t.complexity] ?? 'indigo'}>{t.complexity}</Badge>
                    </div>
                  )}
                />
                <Section
                  title="Key decision history"
                  items={brief.decisions}
                  empty="No decision notes recorded."
                  render={(t) => <><strong className="text-slate-100">{t.title}:</strong> {t.decision_notes}</>}
                />
                <Section title="Blockers and dependencies" items={brief.blockers} empty="No blockers or dependencies." render={blockerLine} />
                <Section
                  title="Attached context files"
                  items={brief.attachments}
                  empty="No files attached."
                  render={(t) => (
                    <span className="flex items-center gap-2">
                      <Paperclip className="size-4 shrink-0 text-indigo-300" aria-hidden="true" />
                      <span className="break-all">{t.attachment_name}</span>
                    </span>
                  )}
                />
              </div>
            )}
          </section>

          {brief && (
            <section aria-live="polite" className="rounded-lg border border-slate-800 p-4">
              <h3 className="flex items-center gap-2 font-semibold">
                <FileText className="size-4 text-indigo-300" aria-hidden="true" />
                Future AGI verification
              </h3>
              {evaluation ? (
                <>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <span className="text-3xl font-semibold tabular-nums">{evaluation.confidence_score}%</span>
                    <span className="text-sm text-slate-400">confidence (simulated)</span>
                    <Badge tone={RISK_TONE[evaluation.hallucination_risk] ?? 'amber'}>
                      {evaluation.hallucination_risk} hallucination risk
                    </Badge>
                  </div>
                  <ul className="mt-3 space-y-1.5 text-sm text-slate-300">
                    {evaluation.verified_flags.map((flag) => (
                      <li key={flag} className="flex items-center gap-2">
                        <CheckCircle2 className="size-4 text-[#10B981]" aria-hidden="true" />
                        {flag}
                      </li>
                    ))}
                  </ul>
                </>
              ) : errors.evaluation ? (
                <p role="alert" className="mt-2 text-sm text-[#EF4444]">Verification failed: {errors.evaluation}</p>
              ) : (
                <div className="mt-2"><Waveform label="Verifying brief" /></div>
              )}
            </section>
          )}
        </div>

        <footer className="space-y-3 border-t border-slate-800 p-5">
          {log && (
            <p className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <Link2 className="size-4 text-[#10B981]" aria-hidden="true" />
              <span title={log.prev_hash}>Previous <code className="text-slate-300">{shortHash(log.prev_hash)}</code></span>
              <span aria-hidden="true">→</span>
              <span title={log.current_hash}>Current SHA-256 <code className="text-[#10B981]">{shortHash(log.current_hash)}</code></span>
            </p>
          )}
          {brief && !log && !errors.audit && (
            <p role="status" className="flex items-center gap-2 text-xs text-slate-400">
              <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />
              Recording audit entry
            </p>
          )}
          {errors.audit && (
            <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-[#EF4444]">
              Audit entry not recorded: {errors.audit}
              <button type="button" onClick={retryAudit} disabled={busy} className={SECONDARY}>Retry audit entry</button>
            </div>
          )}
          {errors.copy && <p role="alert" className="text-sm text-[#EF4444]">{errors.copy}</p>}
          <div className="flex justify-end gap-3">
            <button type="button" onClick={copy} disabled={!brief || busy} className={PRIMARY}>
              {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
              {copied ? 'Copied!' : 'Copy Brief'}
            </button>
            <button type="button" onClick={onClose} className={SECONDARY}>Close</button>
          </div>
        </footer>
      </div>
    </dialog>
  );
}

export default function HandoverModal({ tasks = [], ...props }) {
  if (!props.employee) return null;
  // Keyed so that switching employees never carries over another person's brief.
  return <ModalContent key={props.employee.id} tasks={tasks} {...props} />;
}