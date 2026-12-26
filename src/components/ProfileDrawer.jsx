import { useEffect, useRef, useState } from 'react';

function Meter({ label, value, max }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}
      className="h-2 overflow-hidden rounded-full bg-slate-800">
      <div className="h-full rounded-full bg-[#6366F1]" style={{ width: `${(value / max) * 100}%` }} />
    </div>
  );
}

const idOf = (e) => e.id ?? e.email ?? e.name;

const navClass = 'cursor-pointer rounded-lg border border-[#232836] px-3 py-1.5 text-sm text-slate-300 hover:border-[#6366F1] hover:text-white aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:border-[#232836] aria-disabled:hover:text-slate-300';

// `employees` is the list as currently shown; without it (or `onSelect`) the footer is hidden.
export default function ProfileDrawer({ employee, employees = [], onSelect, onClose }) {
  const ref = useRef(null);
  const pressedBackdrop = useRef(false);
  const [copy, setCopy] = useState({ email: null, label: 'Copy' });
  const {
    name, role, department, status, email, qualification, experienceYears,
    skills = [], problemSolvingScore: score, problemSolvingNote, activeTasks = [], current_load,
  } = employee;

  const index = employees.findIndex((e) => idOf(e) === idOf(employee));
  const showNav = Boolean(onSelect) && index !== -1;
  const atStart = index <= 0;
  const atEnd = index === employees.length - 1;
  // Tied to the email, so "Copied" never carries over to the next person.
  const copyLabel = copy.email === email ? copy.label : 'Copy';

  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
  }, []);

  // Closing through the dialog lets the browser return focus to the trigger.
  const close = () => ref.current.close();

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(email);
      setCopy({ email, label: 'Copied' });
    } catch {
      setCopy({ email, label: 'Select and copy manually' });
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onMouseDown={(e) => { pressedBackdrop.current = e.target === ref.current; }}
      onClick={(e) => pressedBackdrop.current && e.target === ref.current && close()}
      aria-labelledby="profile-title"
      className="m-auto w-[min(32rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-[#232836] bg-[#13161F] p-0 text-slate-100 backdrop:bg-black/60 backdrop:backdrop-blur-sm"
    >
      <div className="flex max-h-[85dvh] flex-col">
        <div className="flex items-start justify-between gap-3 border-b border-[#232836] p-5">
          <div>
            <h2 id="profile-title" className="text-xl font-semibold">{name}</h2>
            <p className="text-sm text-slate-300">{role}</p>
            <p className="text-xs text-slate-400">{department}, {status}, {current_load}% load</p>
          </div>
          <button type="button" onClick={close} aria-label="Close"
            className="-mr-1 -mt-1 cursor-pointer rounded-lg px-2 text-2xl leading-8 text-slate-400 hover:bg-white/5 hover:text-white">×</button>
        </div>

        {/* key resets the scroll position when moving between people */}
        <div key={idOf(employee)} className="min-h-0 space-y-5 overflow-y-auto p-5">
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-slate-400">Email</dt>
              <dd className="flex flex-wrap items-center gap-2">
                <span className="break-all">{email ?? 'Not provided'}</span>
                {email && (
                  <button type="button" onClick={copyEmail} className="cursor-pointer text-[#818CF8] hover:text-[#A5B4FC]">{copyLabel}</button>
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
                <li key={skill} className="rounded-full border border-slate-700 bg-elevated px-2.5 py-0.5 text-xs text-slate-300">{skill}</li>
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

        {showNav && (
          <div className="flex items-center justify-between gap-3 border-t border-[#232836] px-5 py-3">
            {/* aria-disabled, not disabled, so keyboard focus is not lost at either end */}
            <button type="button" aria-disabled={atStart} className={navClass}
              onClick={() => !atStart && onSelect(employees[index - 1])}>← Previous</button>
            <span className="text-xs tabular-nums text-slate-400">{index + 1} / {employees.length}</span>
            <button type="button" aria-disabled={atEnd} className={navClass}
              onClick={() => !atEnd && onSelect(employees[index + 1])}>Next →</button>
          </div>
        )}
      </div>
    </dialog>
  );
}