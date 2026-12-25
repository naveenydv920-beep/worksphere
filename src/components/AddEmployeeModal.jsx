import { useEffect, useRef, useState } from 'react';
import { addEmployee } from '../services/api.js';

const FIELDS = [
  ['name', 'Name'],
  ['role', 'Role'],
  ['email', 'Email', { type: 'email' }],
  ['qualification', 'Qualification'],
  ['experienceYears', 'Experience (years)', { type: 'number', min: 0, max: 60, step: 0.5 }],
  ['skills', 'Skills (comma separated)'],
  ['problemSolvingScore', 'Problem-solving score (1–10)', { type: 'number', min: 1, max: 10 }],
  ['current_load', 'Initial workload %', { type: 'number', min: 0, max: 100 }],
];

export default function AddEmployeeModal({ tenantId, onClose, onAdded }) {
  const ref = useRef(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setSaving(true);
    try {
      onAdded(await addEmployee(tenantId, {
        ...data,
        name: data.name.trim(),
        role: data.role.trim(),
        experienceYears: Number(data.experienceYears),
        problemSolvingScore: Number(data.problemSolvingScore),
        current_load: Number(data.current_load),
        skills: data.skills.split(',').map((s) => s.trim()).filter(Boolean),
      }));
      onClose();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="add-employee-title"
      className="m-auto w-[min(32rem,92vw)] rounded-xl border border-slate-800 bg-slate-900 p-5 text-slate-100 backdrop:bg-black/60"
    >
      <h2 id="add-employee-title" className="mb-4 text-lg font-semibold">Add employee</h2>
      <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
        {FIELDS.map(([name, label, props]) => (
          <label key={name} className="text-sm text-slate-300">
            {label}
            <input
              name={name}
              required
              {...props}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-slate-100"
            />
          </label>
        ))}
        {error && <p role="alert" className="text-sm text-[#EF4444] sm:col-span-2">{error}</p>}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <button type="button" onClick={onClose} className="cursor-pointer rounded-lg border border-slate-700 px-3 py-2 text-sm">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="cursor-pointer rounded-lg bg-[#6366F1] px-3 py-2 text-sm font-medium text-white disabled:opacity-60">
            Add employee
          </button>
        </div>
      </form>
    </dialog>
  );
}