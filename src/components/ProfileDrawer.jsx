import { useEffect, useRef, useState } from 'react';

function Meter({ label, value, max }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}
      className="h-2 overflow-hidden rounded-full bg-slate-800">
      <div className="h-full rounded-full bg-[#6366F1]" style={{ width: `${(value / max) * 100}%` }} />
    </div>
  );
}

export default function ProfileDrawer({ employee, onClose }) {
  const ref = useRef(null);
  const [copyLabel, setCopyLabel] = useState('Copy');
  const {
    name, role, department, status, email, qualification, experienceYears,
    skills = [], problemSolvingScore: score, problemSolvingNote, activeTasks = [], current_load,
  } = employee;

  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
  }, []);

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(email);
      setCopyLabel('Copied');
    } catch {
      setCopyLabel('Select and copy manually');
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="profile-title"
      className="my-0 ml-auto mr-0 h-dvh max-h-none w-[min(26rem,100vw)] border-l border-slate-800 bg-slate-900 p-0 text-slate-100 backdrop:bg-black/60"
    >
      <div className="min-h-full space-y-5 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="profile-title" className="text-xl font-semibold">{name}</h2>
            <p className="text-sm text-slate-300">{role}</p>
            <p className="text-xs text-slate-400">{department}, {status}, {current_load}% load</p>
          </div>
          <button type="button" onClick={onClose} className="cursor-pointer text-sm text-slate-400 hover:text-white">Close</button>
        </div>

        <dl className="space-y-3 text-sm">
          <div>
            <dt className="text-slate-400">Email</dt>
            <dd className="flex flex-wrap items-center gap-2">
              <span className="break-all">{email ?? 'Not provided'}</span>
              {email && (
                <button type="button" onClick={copyEmail} className="cursor-pointer text-indigo-300 hover:underline">{copyLabel}</button>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-slate-400">Qualification</dt>
            <dd>{qualification || 'Not provided'}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Experience</dt>
            <dd>{experienceYears != null ? `${experienceYears} years` : 'Not provided'}</dd>
          </div>
        </dl>

        <section>
          <h3 className="mb-2 font-medium">Skills</h3>
          <ul className="flex flex-wrap gap-2">
            {skills.map((skill) => (
              <li key={skill} className="rounded-full border border-slate-700 bg-slate-800/60 px-2.5 py-0.5 text-xs text-slate-300">{skill}</li>
            ))}
          </ul>
        </section>

        <section>
          <h3 className="mb-2 font-medium">Problem solving: {score != null ? `${score}/10` : 'not rated'}</h3>
          {score != null && <Meter label="Problem-solving score" value={score} max={10} />}
          {problemSolvingNote && <p className="mt-2 text-sm text-slate-400">{problemSolvingNote}</p>}
        </section>

        <section>
          <h3 className="mb-2 font-medium">Active tasks</h3>
          {!activeTasks.length && <p className="text-sm text-slate-400">No active tasks yet.</p>}
          <ul className="space-y-3">
            {activeTasks.map((task) => (
              <li key={task.title}>
                <div className="mb-1 flex justify-between gap-3 text-sm">
                  <span>{task.title}</span>
                  <span className="tabular-nums text-slate-400">{task.completionPercent}%</span>
                </div>
                <Meter label={task.title} value={task.completionPercent} max={100} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </dialog>
  );
}