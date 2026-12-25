import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { appendAuditLog } from '../services/api';

export const LOAD_WEIGHTS = { Critical: 18, High: 12, Medium: 7, Low: 7 };
const ESTIMATE = { Done: 100, 'In Progress': 50, Blocked: 25, Pending: 0 };
const CARD = 'rounded-xl border border-slate-800 bg-slate-900/80 backdrop-blur';
const FIELD = 'w-full cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 focus-visible:outline-2 focus-visible:outline-[#6366F1]';
const BUTTON = 'cursor-pointer rounded-lg px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-indigo-300 disabled:cursor-not-allowed disabled:opacity-50';
const PRINT_CSS = `#transfer-print{display:none}
@media print{@page{margin:16mm}html,body{background:#fff!important}body>*:not(#transfer-print){display:none!important}
#transfer-print{display:block;color:#000;font:12px/1.5 sans-serif}#transfer-print h1{font-size:20px;font-weight:700}
#transfer-print h2{font-size:14px;font-weight:700;margin-top:16px}#transfer-print li{break-inside:avoid}}`;

const isOpen = (t) => t.status !== 'Done';
const completion = (t) => {
  const value = t.completion_percent ?? t.completion ?? t.progress;
  return value != null ? `${value}%` : `~${ESTIMATE[t.status] ?? 0}% (estimated)`;
};
const line = (t) => `${t.title} (${t.project_name}): ${t.status}, ${completion(t)} complete`;
const person = (e) => `${e.name} (${e.email ?? 'no email on record'})`;

export function TransferModal({ fromId, initialToId = '', data, latestHash, preview, onConfirm, onClose }) {
  const [toId, setToId] = useState(initialToId);
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const from = data.employees.find((e) => e.id === fromId);
  const to = data.employees.find((e) => e.id === toId);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  if (!from) return null;
  const open = data.tasks.filter((t) => t.assignee_id === fromId && isOpen(t));
  const chosen = open.filter((t) => picked.includes(t.id));
  const after = to && preview(picked, toId).employees;
  const loadAfter = (id) => after.find((e) => e.id === id).current_load;
  // Frozen at confirmation; a draft until then.
  const record = done ?? (to && chosen.length
    ? { from, to, moved: chosen, pending: open.filter((t) => !picked.includes(t.id)) }
    : null);

  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      const summary = `Transferred ${chosen.map((t) => `${t.id} (${completion(t)})`).join(', ')} from ${from.name} to ${to.name}`;
      const log = await appendAuditLog(latestHash, 'WORK_TRANSFERRED', summary, from.tenant_id);
      setDone({ ...record, log });
      onConfirm(picked, toId, log);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="transfer-title" className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-xl border border-slate-800 bg-slate-900 p-5 text-slate-100">
        <h2 id="transfer-title" className="text-lg font-semibold">Transfer work from {from.name}</h2>
        {done ? (
          <div role="status" className="space-y-2 text-sm">
            <p className="text-[#10B981]">Transferred {done.moved.length} {done.moved.length === 1 ? 'task' : 'tasks'} to {done.to.name}.</p>
            <p className="break-all text-xs text-slate-400">Audit hash: {done.log.current_hash}</p>
          </div>
        ) : (
          <>
            <label className="block text-sm text-slate-300">Transfer to
              <select autoFocus value={toId} onChange={(e) => setToId(e.target.value)} disabled={busy} className={`${FIELD} mt-1`}>
                <option value="">Select a teammate</option>
                {data.employees.filter((e) => e.id !== fromId).map((e) => <option key={e.id} value={e.id}>{e.name} ({e.current_load}%)</option>)}
              </select>
            </label>
            <fieldset disabled={busy} className="space-y-2">
              <legend className="mb-2 text-sm text-slate-300">Active tasks</legend>
              {!open.length && <p className="text-sm text-slate-400">No active tasks to transfer.</p>}
              {open.map((t) => (
                <label key={t.id} className="flex cursor-pointer gap-3 rounded-lg border border-slate-800 p-3 text-sm">
                  <input type="checkbox" className="accent-[#6366F1]" checked={picked.includes(t.id)}
                    onChange={() => setPicked((p) => (p.includes(t.id) ? p.filter((id) => id !== t.id) : [...p, t.id]))} />
                  <span>{t.title}<span className="block text-xs text-slate-400">{t.complexity}, {t.status}, {completion(t)} complete</span></span>
                </label>
              ))}
            </fieldset>
            {after && (
              <p className="text-sm text-slate-300">
                {from.name}: {from.current_load}% to {loadAfter(fromId)}%. {to.name}: {to.current_load}% to {loadAfter(toId)}%.
                {loadAfter(toId) >= 80 && <span className="block text-[#F59E0B]">{to.name} will be at high load.</span>}
              </p>
            )}
          </>
        )}
        {error && <p role="alert" className="text-sm text-[#EF4444]">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className={`${BUTTON} border border-slate-700 text-slate-300`}>{done ? 'Close' : 'Cancel'}</button>
          <button type="button" onClick={() => window.print()} disabled={!record || busy} className={`${BUTTON} border border-[#6366F1]/40 text-indigo-300`}>Export Detail PDF</button>
          {!done && <button type="button" onClick={confirm} disabled={!record || busy} className={`${BUTTON} bg-[#6366F1] text-white`}>{busy ? 'Transferring' : 'Confirm transfer'}</button>}
        </div>
      </div>
      {record && createPortal(
        <div id="transfer-print">
          <style>{PRINT_CSS}</style>
          <h1>Work handover{record.log ? '' : ' (draft, not yet confirmed)'}</h1>
          <p>From: {person(record.from)}<br />To: {person(record.to)}<br />
            Timestamp: {new Date(record.log?.created_at ?? Date.now()).toLocaleString('en-GB', { timeZoneName: 'short' })}</p>
          <h2>Transferred tasks</h2>
          <ul>{record.moved.map((t) => <li key={t.id}>{line(t)}{t.decision_notes ? `. Note: ${t.decision_notes}` : ''}</li>)}</ul>
          <h2>Pending items still with {record.from.name}</h2>
          <ul>{record.pending.length ? record.pending.map((t) => <li key={t.id}>{line(t)}</li>) : <li>None</li>}</ul>
          <h2>Audit Chain hash</h2>
          <p style={{ wordBreak: 'break-all' }}>{record.log?.current_hash ?? 'Assigned on confirmation'}</p>
        </div>,
        document.body,
      )}
    </div>
  );
}

const skillList = (value) => (Array.isArray(value) ? value : String(value ?? '').split(','))
  .map((s) => String(s?.name ?? s ?? '').trim()).filter(Boolean);
const problemSolving = (e) => Number(e.problem_solving_score ?? e.problem_solving ?? 0) || 0;

/** Ranks Active teammates by spare capacity (50%), skill/role match (30%) and problem solving (20%). */
function suggestBackup(task, employees) {
  const owner = employees.find((e) => e.id === task.assignee_id);
  const weight = LOAD_WEIGHTS[task.complexity] ?? 7;
  // Accepts problem-solving scores out of 5, 10 or 100.
  const top = Math.max(...employees.map(problemSolving));
  const scale = top <= 5 ? 20 : top <= 10 ? 10 : 1;
  const words = (text) => ` ${String(text).toLowerCase().replace(/[^a-z0-9+#]+/g, ' ').trim()} `;
  const title = words(task.title);
  const wanted = skillList(task.required_skills ?? task.skills).concat(skillList(owner.skills)).map(words);

  const ranked = employees
    .filter((e) => e.id !== owner.id && /^active$/i.test(e.status ?? ''))
    .map((e) => {
      const shared = skillList(e.skills).filter((s) => wanted.includes(words(s)) || title.includes(words(s)));
      const [match, reason] = shared.length ? [100, `shares ${shared.slice(0, 2).join(', ')}`]
        : e.role && e.role === owner.role ? [80, `same ${e.role} role`]
          : e.department && e.department === owner.department ? [40, `same ${e.department} department`]
            : [0, 'no direct skill/role match'];
      const projected = e.current_load + weight;
      const solving = problemSolving(e);
      return { e, reason, projected, solving, fit: (100 - e.current_load) * 0.5 + match * 0.3 + solving * scale * 0.2 };
    })
    .sort((a, b) => b.fit - a.fit || a.e.current_load - b.e.current_load);

  // Anyone who stays under 80% with this task comes before anyone who would not.
  return ranked.find((c) => c.projected < 80) ?? ranked[0];
}

function BackupSuggestion({ task, employees }) {
  const best = suggestBackup(task, employees);
  if (!best) return <span className="mt-1 block text-xs text-slate-400">No Active teammate available as backup.</span>;
  return (
    <span className="mt-1 block text-xs text-indigo-300">
      Suggested backup: {best.e.name} ({best.e.current_load}% load, {best.reason}{best.solving ? `, problem solving ${best.solving}` : ''})
      {best.projected < 80 ? ' — keeps workloads balanced.' : ` — would reach about ${Math.min(100, best.projected)}%, so review first.`}
    </span>
  );
}

/** Open Critical/High tasks where nobody else has worked in the same project and no backup is named. */
export function BusFactorCard({ employees, tasks }) {
  const solo = tasks.filter((t) => isOpen(t) && ['Critical', 'High'].includes(t.complexity)
    && employees.some((e) => e.id === t.assignee_id) && !t.backup_id
    && !tasks.some((o) => o.project_name === t.project_name && o.assignee_id !== t.assignee_id
      && employees.some((e) => e.id === o.assignee_id)));
  return (
    <section aria-label="Bus factor" className={`${CARD} p-5`}>
      <h2 className="text-sm font-medium text-slate-300">Bus factor: no backup</h2>
      {!solo.length && <p className="mt-3 text-sm text-[#10B981]">No single-person Critical or High work found.</p>}
      <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto">
        {solo.map((t) => (
          <li key={t.id} className="rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-2 text-sm">
            {t.title}
            <span className="block text-xs text-slate-300">{t.project_name}: only {employees.find((e) => e.id === t.assignee_id).name}</span>
            <BackupSuggestion task={t} employees={employees} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Read-only projection: the absent person's open tasks go one by one to the least-loaded teammate. */
export function ExitSimulator({ employees, tasks, score }) {
  const [id, setId] = useState('');
  const away = employees.find((e) => e.id === id);
  let result = null;
  if (away) {
    const team = employees.filter((e) => e.id !== id).map((e) => ({ ...e }));
    const open = tasks.filter((t) => t.assignee_id === id && isOpen(t));
    if (team.length) {
      open.forEach((t) => {
        const cover = team.reduce((a, b) => (b.current_load < a.current_load ? b : a));
        cover.current_load = Math.min(100, cover.current_load + (LOAD_WEIGHTS[t.complexity] ?? 7));
      });
    }
    const next = Math.round((team.filter((e) => e.current_load < 80).length / employees.length) * 100);
    const due = open.filter((t) => t.deadline && new Date(t.deadline) <= Date.now() + 5 * 864e5).length;
    result = { next, delta: next - score, open: open.length, due };
  }
  return (
    <section aria-label="What-if exit simulator" className={`${CARD} space-y-3 p-5`}>
      <h2 className="text-sm font-medium text-slate-300">What if someone takes 5 days off?</h2>
      <select value={away ? id : ''} onChange={(e) => setId(e.target.value)} aria-label="Simulate leave for" className={FIELD}>
        <option value="">No one (current data)</option>
        {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
      </select>
      <div role="status">
        {result ? (
          <>
            <p className="text-3xl font-semibold tabular-nums">{score}% to {result.next}%
              <span className={`ml-2 text-sm ${result.delta < 0 ? 'text-[#EF4444]' : 'text-slate-400'}`}>{result.delta > 0 ? '+' : ''}{result.delta} points</span>
            </p>
            <p className="mt-1 text-xs text-slate-400">{result.open} open tasks need cover, {result.due} overdue or due within 5 days. Assumes the least-loaded teammate picks up each one. Nothing is saved.</p>
          </>
        ) : <p className="text-xs text-slate-400">Pick a person to project the Work Continuity Score.</p>}
      </div>
    </section>
  );
}