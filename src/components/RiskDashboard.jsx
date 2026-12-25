import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, ArrowRight, ArrowRightLeft, Ban, Flag, LayoutDashboard, Link2, Link2Off, ListChecks, Loader2,
  RefreshCw, ScrollText, ShieldCheck, Users, Waypoints,
} from 'lucide-react';
import {
  Bar, BarChart, CartesianGrid, PolarAngleAxis, RadialBar, RadialBarChart,
  ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { computeAuditHash } from '../services/api.js';
import AddEmployeeModal from './AddEmployeeModal.jsx';
import ProfileDrawer from './ProfileDrawer.jsx';
import { BusFactorCard, ExitSimulator } from './TransferTools.jsx';

const RED = '#EF4444';
const AMBER = '#F59E0B';
const EMERALD = '#10B981';
const GENESIS_HASH = '0'.repeat(64);
const CARD = 'rounded-xl border border-slate-800 bg-slate-900/80 backdrop-blur';

const TONES = {
  red: 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]',
  amber: 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]',
  emerald: 'border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]',
  indigo: 'border-[#6366F1]/40 bg-[#6366F1]/10 text-indigo-300',
  slate: 'border-slate-700 bg-slate-800/60 text-slate-300',
};

const RISK_TONE = { High: 'red', Medium: 'amber', Low: 'emerald' };
const COMPLEXITY_TONE = { Critical: 'red', High: 'amber', Medium: 'indigo', Low: 'slate' };
const STATUS_TONE = { Blocked: 'red', 'In Progress': 'indigo', Pending: 'amber', Done: 'emerald' };

const TABS = [
  { id: 'overview', label: 'Overview', subtitle: 'Health & risks.', icon: LayoutDashboard },
  { id: 'team', label: 'Team', subtitle: 'Load & backups.', icon: Users },
  { id: 'tasks', label: 'Tasks', subtitle: 'Work & blockers.', icon: ListChecks },
  { id: 'transfer', label: 'Transfer', subtitle: 'Exits & handovers.', icon: ArrowRightLeft },
  { id: 'audit', label: 'Audit', subtitle: 'Logs & settings.', icon: ScrollText },
];

const TASK_FILTERS = [
  { id: 'all', label: 'All', match: () => true },
  { id: 'severe', label: 'Critical & High', match: (t) => ['Critical', 'High'].includes(t.complexity) },
  { id: 'blocked', label: 'Blocked', match: (t) => t.status === 'Blocked' },
  { id: 'pending', label: 'Pending', match: (t) => t.status === 'Pending' },
];

// Shown separately (or internal) in the audit log; every other text field is read for display.
const LOG_META = ['id', 'tenant_id', 'prev_hash', 'current_hash', 'created_at', 'timestamp'];
const TYPE_KEYS = ['action', 'action_type', 'event', 'event_type', 'type'];
const EVENT_CODE = /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$/;

// First match wins. Display only: the stored log is never changed, so the hashes still verify.
const EVENT_STYLES = [
  { match: /BLOCK/, tone: 'red', icon: Ban },
  { match: /RISK|FLAG/, tone: 'amber', icon: Flag },
  { match: /TRANSFER|HANDOVER|REASSIGN/, tone: 'emerald', icon: ArrowRightLeft },
  { match: /STATUS/, tone: 'indigo', icon: RefreshCw },
];
const EVENT_TITLES = { RISK_FLAGGED: 'Risk Flag Raised', STATUS_CHANGE: 'Status Changed' };

const titleCase = (code) => code.toLowerCase().split(/[_\s]+/).filter(Boolean)
  .map((word) => word[0].toUpperCase() + word.slice(1)).join(' ');

const loadColor = (load) => (load >= 80 ? RED : load >= 65 ? AMBER : EMERALD);

function profileEmployee(employee, tasks) {
  const active = tasks.filter((t) => t.assignee_id === employee.id && t.status !== 'Done');
  const severe = active.filter((t) => ['Critical', 'High'].includes(t.complexity)).length;
  const load = employee.current_load;
  const risk = load >= 80 || severe >= 3 ? 'High' : load >= 65 || severe >= 1 ? 'Medium' : 'Low';
  return { employee, activeCount: active.length, severe, risk };
}

/** Walks the chain from genesis, so it works whatever order the logs arrive in. */
function useAuditChain(logs) {
  const [chain, setChain] = useState({ state: 'checking', head: null });

  useEffect(() => {
    let cancelled = false;
    setChain({ state: 'checking', head: null });

    (async () => {
      if (!logs.length) return { state: 'empty', head: null };
      const byPrev = new Map(logs.map((log) => [log.prev_hash, log]));
      let head = GENESIS_HASH;
      for (let i = 0; i < logs.length; i += 1) {
        const log = byPrev.get(head);
        if (!log || (await computeAuditHash(log)) !== log.current_hash) {
          return { state: 'broken', head: null };
        }
        head = log.current_hash;
      }
      return { state: 'verified', head };
    })()
      .catch(() => ({ state: 'unavailable', head: null }))
      .then((result) => !cancelled && setChain(result));

    return () => {
      cancelled = true;
    };
  }, [logs]);

  return chain;
}

function Badge({ tone, children }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONES[tone]}`}>
      {children}
    </span>
  );
}

function SimulateButton({ employee, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect?.(employee)}
      aria-label={`Simulate Exit / Handover for ${employee.name}`}
      className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#6366F1]/40 px-3 py-1.5 text-xs font-medium text-indigo-300 transition-colors hover:bg-[#6366F1]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
    >
      <ArrowRightLeft className="size-3.5" aria-hidden="true" />
      Simulate Exit
    </button>
  );
}

function TransferButton({ employee, activeCount, onTransfer }) {
  if (!activeCount) return null;
  const tone = employee.current_load >= 80
    ? 'border-[#6366F1] bg-[#6366F1] text-white hover:bg-indigo-400'
    : 'border-transparent text-slate-400 hover:bg-slate-800 hover:text-slate-200';
  return (
    <button type="button" onClick={() => onTransfer?.(employee)} aria-label={`Transfer work from ${employee.name}`}
      className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-indigo-300 ${tone}`}>
      Transfer Work
    </button>
  );
}

function ChainPill({ chain }) {
  const views = {
    verified: ['emerald', Link2, `Audit Chain Verified · ${chain.head?.slice(0, 8)}…${chain.head?.slice(-6)}`],
    checking: ['slate', Loader2, 'Verifying audit chain'],
    broken: ['red', Link2Off, 'Audit chain broken'],
    empty: ['slate', Link2, 'No audit entries yet'],
    unavailable: ['amber', Link2Off, 'Audit check needs HTTPS or localhost'],
  };
  const [tone, Icon, label] = views[chain.state];
  return (
    <span title={chain.head ?? undefined} role="status">
      <Badge tone={tone}>
        <Icon className={`size-3.5 ${chain.state === 'checking' ? 'motion-safe:animate-spin' : ''}`} aria-hidden="true" />
        {label}
      </Badge>
    </span>
  );
}

function SectionHeader({ tab, children }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">{tab.label}</h2>
        <p className="text-sm text-slate-400">{tab.subtitle}</p>
      </div>
      {children}
    </div>
  );
}

/** Turns a raw log into a title, readable sentences and a date, swapping IDs for names. */
function describeLog(log, labels) {
  const fields = Object.entries(log).filter(([key, value]) => !LOG_META.includes(key) && typeof value === 'string' && value);
  const typeField = fields.find(([key]) => TYPE_KEYS.includes(key)) ?? fields.find(([, value]) => EVENT_CODE.test(value));
  const code = typeField?.[1].toUpperCase().replace(/\s+/g, '_') ?? '';
  const readable = (text) => text.replace(/[A-Za-z0-9]+(?:[-_][A-Za-z0-9]+)*/g, (word) => labels.get(word) ?? word);
  const lines = fields
    .filter((field) => field !== typeField)
    .map(([key, value]) => (labels.has(value)
      ? `${titleCase(key.replace(/_?id$/i, '') || 'record')}: ${labels.get(value)}`
      : readable(value)));
  const at = new Date(log.created_at ?? log.timestamp ?? NaN);

  return {
    title: EVENT_TITLES[code] ?? (code ? titleCase(code) : 'Activity Recorded'),
    style: EVENT_STYLES.find(({ match }) => match.test(code)) ?? { tone: 'slate', icon: ScrollText },
    lines,
    at: Number.isNaN(at.getTime()) ? null : at,
  };
}

function AuditEntry({ log, labels }) {
  const [showHash, setShowHash] = useState(false);
  const { title, style: { tone, icon: Icon }, lines, at } = describeLog(log, labels);
  const panelId = `hash-${log.current_hash}`;

  return (
    <li className="relative pl-12">
      <span className="absolute left-0 top-4 z-10 grid size-9 place-items-center rounded-full bg-[#0F172A]" aria-hidden="true">
        <span className={`grid size-9 place-items-center rounded-full border ${TONES[tone]}`}>
          <Icon className="size-4" />
        </span>
      </span>
      <article className={`${CARD} space-y-2 p-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-semibold">{title}</h4>
          {at && (
            <time dateTime={at.toISOString()} className="text-xs text-slate-400">
              {at.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })}
            </time>
          )}
        </div>
        {lines.map((text, i) => <p key={i} className="break-words text-sm text-slate-300">{text}</p>)}
        <button
          type="button"
          onClick={() => setShowHash((shown) => !shown)}
          aria-expanded={showHash}
          aria-controls={panelId}
          className="cursor-pointer text-xs text-slate-500 underline-offset-2 hover:text-slate-300 hover:underline focus-visible:outline-2 focus-visible:outline-indigo-300"
        >
          {showHash ? 'Hide' : 'Show'} verification hash
        </button>
        <div id={panelId} hidden={!showHash} className="space-y-1 rounded-lg bg-slate-950/60 p-3">
          <p className="break-all font-mono text-xs text-slate-400">Hash {log.current_hash}</p>
          <p className="break-all font-mono text-xs text-slate-400">Previous {log.prev_hash}</p>
        </div>
      </article>
    </li>
  );
}

function AuditLog({ logs, labels }) {
  return (
    <section aria-labelledby="audit-log-heading" className="space-y-3">
      <h3 id="audit-log-heading" className="text-lg font-semibold">Audit Chain and handover history</h3>
      {!logs.length && <p className="text-sm text-slate-400">No audit entries yet.</p>}
      <ol className="relative space-y-3 before:absolute before:inset-y-4 before:left-[1.1rem] before:w-px before:bg-slate-800">
        {[...logs].reverse().map((log) => <AuditEntry key={log.current_hash} log={log} labels={labels} />)}
      </ol>
    </section>
  );
}

function BottomNav({ active, onChange }) {
  return (
    <nav aria-label="Workspace" className="fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex justify-center px-3">
      <ul className="flex w-full max-w-md gap-1 rounded-2xl border border-slate-700/60 bg-slate-900/70 p-1.5 shadow-2xl shadow-black/50 backdrop-blur-md">
        {TABS.map(({ id, label, icon: Icon }) => (
          <li key={id} className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onChange(id)}
              aria-current={active === id ? 'page' : undefined}
              className={`flex w-full cursor-pointer flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-indigo-300 ${active === id ? 'bg-[#6366F1] text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'}`}
            >
              <Icon className="size-5" aria-hidden="true" />
              {label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function NameButton({ employee, onOpen }) {
  return (
    <button type="button" onClick={() => onOpen(employee)} className="cursor-pointer text-left hover:underline">
      {employee.name}
    </button>
  );
}

export default function RiskDashboard({ employees = [], tasks = [], auditLogs = [], onSelectEmployee, onEmployeeAdded, onTransfer, reassignConsole, onReset }) {
  const [adding, setAdding] = useState(false);
  const [profile, setProfile] = useState(null);
  const [tab, setTab] = useState('overview');
  const [taskFilter, setTaskFilter] = useState('all');
  const [fromPick, setFromPick] = useState('');
  const [toPick, setToPick] = useState('');
  const chain = useAuditChain(auditLogs);
  const tenantId = employees[0]?.tenant_id ?? 'acme-corp-01';

  const profiles = useMemo(
    () => employees
      .map((e) => profileEmployee(e, tasks))
      .sort((a, b) => b.employee.current_load - a.employee.current_load),
    [employees, tasks],
  );
  const names = useMemo(() => new Map(employees.map((e) => [e.id, e.name])), [employees]);
  const titles = useMemo(() => new Map(tasks.map((t) => [t.id, t.title])), [tasks]);
  const labels = useMemo(() => new Map([...names, ...titles]), [names, titles]);

  const highRisk = profiles.filter((p) => p.risk === 'High');
  const under80 = employees.filter((e) => e.current_load < 80).length;
  const score = employees.length ? Math.round((under80 / employees.length) * 100) : 0;
  const scoreColor = score >= 80 ? EMERALD : score >= 60 ? AMBER : RED;
  const workload = profiles.map(({ employee }) => ({
    id: employee.id,
    name: employee.name,
    load: employee.current_load,
    fill: loadColor(employee.current_load),
  }));

  const [overviewTab, teamTab, tasksTab, transferTab, auditTab] = TABS;
  const shownTasks = tasks.filter(TASK_FILTERS.find((f) => f.id === taskFilter).match);
  const sources = employees.filter((e) => tasks.some((t) => t.assignee_id === e.id && t.status !== 'Done'));
  // Drop a pick that no longer applies, e.g. once all of that person's work has moved.
  const fromId = sources.some((e) => e.id === fromPick) ? fromPick : '';
  const toId = toPick !== fromId && employees.some((e) => e.id === toPick) ? toPick : '';
  const select = 'w-full cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 focus-visible:outline-2 focus-visible:outline-[#6366F1]';

  const changeTab = (id) => {
    setTab(id);
    window.scrollTo(0, 0);
  };

  const openTasks = tasks.filter((t) => t.status !== 'Done');
  const blocked = openTasks.filter((t) => t.status === 'Blocked').length;
  const severeOpen = openTasks.filter((t) => ['Critical', 'High'].includes(t.complexity)).length;
  const overloaded = employees.length - under80;
  const showTasks = (filter) => {
    setTaskFilter(filter);
    changeTab('tasks');
  };
  const snapshot = [
    { label: 'Open Tasks', value: openTasks.length, color: 'text-slate-100' },
    { label: 'Blocked Tasks', value: blocked, color: blocked ? 'text-[#EF4444]' : 'text-[#10B981]' },
    { label: 'Critical/High Tasks', value: severeOpen, color: severeOpen ? 'text-[#F59E0B]' : 'text-[#10B981]' },
  ];
  const attention = [
    blocked && { text: `${blocked} blocked ${blocked === 1 ? 'task' : 'tasks'}`, action: 'View blockers', go: () => showTasks('blocked') },
    severeOpen && { text: `${severeOpen} open Critical/High ${severeOpen === 1 ? 'task' : 'tasks'}`, action: 'Review tasks', go: () => showTasks('severe') },
    overloaded && { text: `${overloaded} ${overloaded === 1 ? 'person' : 'people'} at 80% load or more`, action: 'Rebalance work', go: () => changeTab('transfer') },
  ].filter(Boolean);

  return (
    <div className="min-h-screen bg-[#0F172A] px-4 pt-6 pb-24 text-slate-100 sm:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-[#6366F1]">
            <Waypoints className="size-6 text-white" aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">WorkSphere</h1>
        </header>

        {/* Overview mounts only when shown so the charts always measure a visible box.
            The other tabs stay mounted, keeping the simulator pick and task filter. */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <SectionHeader tab={overviewTab} />

            <section aria-label="Quick snapshot" className="grid grid-cols-3 gap-3 sm:gap-4">
              {snapshot.map(({ label, value, color }) => (
                <div key={label} className={`${CARD} p-3 sm:p-4`}>
                  <h3 className="text-xs font-medium text-slate-400 sm:text-sm">{label}</h3>
                  <p className={`mt-1 text-2xl font-semibold tabular-nums sm:text-3xl ${color}`}>{value}</p>
                </div>
              ))}
            </section>

            {attention.length > 0 && (
              <section aria-labelledby="attention-heading" className={`${CARD} flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between`}>
                <h3 id="attention-heading" className="flex items-center gap-2 text-sm font-semibold">
                  <AlertTriangle className="size-4 text-[#F59E0B]" aria-hidden="true" />
                  Needs Attention
                </h3>
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  {attention.map(({ text, action, go }) => (
                    <button
                      key={action}
                      type="button"
                      onClick={go}
                      className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-700 px-3 py-2 text-left text-sm text-slate-300 transition-colors hover:border-[#6366F1] hover:bg-[#6366F1]/10 focus-visible:outline-2 focus-visible:outline-indigo-300"
                    >
                      <span>{text}</span>
                      <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-indigo-300">
                        {action}
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

          <section aria-label="Key metrics" className="grid gap-4 lg:grid-cols-4">
            <div className={`${CARD} p-5`}>
              <h2 className="text-sm font-medium text-slate-300">Work Continuity Score</h2>
              <div className="relative h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <RadialBarChart data={[{ score, fill: scoreColor }]} innerRadius="72%" outerRadius="100%" startAngle={90} endAngle={-270}>
                    <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                    <RadialBar dataKey="score" cornerRadius={8} background={{ fill: '#1E293B' }} />
                  </RadialBarChart>
                </ResponsiveContainer>
                <p className="absolute inset-0 grid place-items-center text-3xl font-semibold tabular-nums">
                  {employees.length ? `${score}%` : '–'}
                </p>
              </div>
              <p className="text-center text-xs text-slate-400">{under80} of {employees.length} people below 80% load</p>
            </div>

            <div className={`${CARD} min-w-0 p-5 lg:col-span-2`}>
              <h2 className="mb-3 text-sm font-medium text-slate-300">Team Workload Distribution</h2>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={workload} margin={{ left: -20, right: 8 }}>
                    <CartesianGrid stroke="#1E293B" vertical={false} />
                    <XAxis dataKey="id" tickFormatter={(id) => names.get(id)?.split(' ')[0]} stroke="#94A3B8" fontSize={12} tickLine={false} />
                    <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                    <Tooltip
                      cursor={{ fill: '#1E293B' }}
                      contentStyle={{ background: '#0F172A', border: '1px solid #334155', borderRadius: 8 }}
                      labelStyle={{ color: '#F1F5F9' }}
                      itemStyle={{ color: '#CBD5E1' }}
                      labelFormatter={(id) => names.get(id)}
                      formatter={(value) => [`${value}%`, 'Load']}
                    />
                    <ReferenceLine y={80} stroke={RED} strokeDasharray="4 4" />
                    <Bar dataKey="load" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className={`${CARD} flex flex-col justify-between gap-3 p-5`}>
              <h2 className="flex items-center gap-2 text-sm font-medium text-slate-300">
                <Users className="size-4" aria-hidden="true" />
                High-Risk Employees
              </h2>
              <p className={`text-6xl font-semibold tabular-nums ${highRisk.length ? 'text-[#EF4444]' : 'text-[#10B981]'}`}>
                {highRisk.length}
              </p>
              <p className="text-xs text-slate-400">Load of 80% or more, or 3+ open Critical/High tasks</p>
            </div>
          </section>

            <section aria-label="Risk alerts" className="space-y-3">
              <h3 className="text-lg font-semibold">Risk alerts</h3>
              <div className={`grid items-start gap-4 ${highRisk.length ? 'lg:grid-cols-2' : ''}`}>
                <BusFactorCard employees={employees} tasks={tasks} />
              {highRisk.length > 0 && (
                <section aria-label="High-risk alerts" className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-5">
                  <h2 className="flex items-center gap-3 font-medium">
                    <span className="relative flex size-2.5" aria-hidden="true">
                      <span className="absolute size-full rounded-full bg-[#EF4444] opacity-60 motion-safe:animate-ping" />
                      <span className="relative size-2.5 rounded-full bg-[#EF4444]" />
                    </span>
                    Work depends too heavily on these people
                  </h2>
                  <ul className="mt-3 divide-y divide-[#EF4444]/20">
                    {highRisk.map(({ employee, activeCount, severe }) => (
                      <li key={employee.id} className="flex flex-wrap items-center justify-between gap-3 py-3 last:pb-0">
                        <p className="flex items-center gap-2 text-sm">
                          <AlertTriangle className="size-4 text-[#EF4444]" aria-hidden="true" />
                          <span>
                            <strong><NameButton employee={employee} onOpen={setProfile} /></strong>: {employee.current_load}% load, {severe} open Critical/High {severe === 1 ? 'task' : 'tasks'}
                          </span>
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <TransferButton employee={employee} activeCount={activeCount} onTransfer={onTransfer} />
                          <SimulateButton employee={employee} onSelect={onSelectEmployee} />
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              </div>
            </section>
          </div>
        )}

        <div hidden={tab !== 'team'} className="space-y-6">
          <SectionHeader tab={teamTab}>
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="cursor-pointer rounded-lg bg-[#6366F1] px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-400"
            >
              + Add Employee
            </button>
          </SectionHeader>

          <section aria-labelledby="team-heading">
            <h3 id="team-heading" className="sr-only">Employee risk</h3>
            {!profiles.length && <p className="text-sm text-slate-400">No employees for this tenant yet.</p>}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {profiles.map(({ employee, activeCount, risk }) => (
                <article
                  key={employee.id}
                  onClick={(e) => !e.target.closest('button') && setProfile(employee)}
                  className={`${CARD} flex cursor-pointer flex-col gap-4 p-4`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold"><NameButton employee={employee} onOpen={setProfile} /></h3>
                      <p className="text-sm text-slate-300">{employee.role}</p>
                      <p className="text-xs text-slate-400">{employee.department}, {employee.status}</p>
                    </div>
                    <Badge tone={RISK_TONE[risk]}>{risk} risk</Badge>
                  </div>
                  <div className="mt-auto">
                    <div className="mb-1 flex justify-between text-xs text-slate-400">
                      <span>Load {employee.current_load}%</span>
                      <span>{activeCount} active {activeCount === 1 ? 'task' : 'tasks'}</span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={`${employee.name} load`}
                      aria-valuenow={employee.current_load}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="h-2 overflow-hidden rounded-full bg-slate-800"
                    >
                      <div className="h-full rounded-full" style={{ width: `${employee.current_load}%`, background: loadColor(employee.current_load) }} />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
                    <SimulateButton employee={employee} onSelect={onSelectEmployee} />
                    <TransferButton employee={employee} activeCount={activeCount} onTransfer={onTransfer} />
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>

        <div hidden={tab !== 'tasks'} className="space-y-6">
          <SectionHeader tab={tasksTab} />

          <section aria-labelledby="ledger-heading" className={`${CARD} overflow-hidden`}>
            <div className="flex flex-wrap items-center justify-between gap-3 p-4">
              <h3 id="ledger-heading" className="text-lg font-semibold">Task and dependency ledger</h3>
              <div role="group" aria-label="Filter tasks" className="flex flex-wrap gap-1.5">
                {TASK_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setTaskFilter(f.id)}
                    aria-pressed={taskFilter === f.id}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium focus-visible:outline-2 focus-visible:outline-indigo-300 ${taskFilter === f.id ? TONES.indigo : 'border-slate-700 text-slate-400 hover:bg-slate-800'}`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[56rem] text-left text-sm">
                <thead className="border-y border-slate-800 text-slate-400">
                  <tr>
                    {['Title', 'Project', 'Assignee', 'Complexity', 'Deadline', 'Status', 'Depends on'].map((h) => (
                      <th key={h} scope="col" className="px-4 py-2.5 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {shownTasks.map((task) => (
                    <tr key={task.id} className="hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-medium">{task.title}</td>
                      <td className="px-4 py-3 text-slate-300">{task.project_name}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-300">{names.has(task.assignee_id)
                          ? <NameButton employee={employees.find((e) => e.id === task.assignee_id)} onOpen={setProfile} />
                          : 'Unassigned'}</td>
                      <td className="px-4 py-3"><Badge tone={COMPLEXITY_TONE[task.complexity] ?? 'slate'}>{task.complexity}</Badge></td>
                      <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-300">
                        {task.deadline
                          ? new Date(task.deadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
                          : '–'}
                      </td>
                      <td className="px-4 py-3"><Badge tone={STATUS_TONE[task.status] ?? 'slate'}>{task.status}</Badge></td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-400" title={titles.get(task.depends_on)}>
                        {task.depends_on ?? '–'}
                      </td>
                    </tr>
                  ))}
                  {!shownTasks.length && (
                    <tr><td colSpan={7} className="px-4 py-6 text-center text-slate-400">{tasks.length ? 'No tasks match this filter.' : 'No tasks for this tenant yet.'}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div hidden={tab !== 'transfer'} className="space-y-6">
          <SectionHeader tab={transferTab} />
          {reassignConsole}
          <section aria-labelledby="quick-transfer-heading" className={`${CARD} space-y-3 p-5`}>
            <div>
              <h3 id="quick-transfer-heading" className="text-lg font-semibold">Transfer Work</h3>
              <p className="text-xs text-slate-400">Pick tasks, confirm, and export the handover PDF in the next step.</p>
            </div>
            <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <label className="block text-sm text-slate-300">From
                <select value={fromId} onChange={(e) => setFromPick(e.target.value)} className={`${select} mt-1`}>
                  <option value="">Select a person</option>
                  {sources.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.current_load}%)</option>)}
                </select>
              </label>
              <label className="block text-sm text-slate-300">To
                <select value={toId} onChange={(e) => setToPick(e.target.value)} className={`${select} mt-1`}>
                  <option value="">Select a teammate</option>
                  {employees.filter((e) => e.id !== fromId).map((e) => <option key={e.id} value={e.id}>{e.name} ({e.current_load}%)</option>)}
                </select>
              </label>
              <button
                type="button"
                disabled={!fromId || !toId}
                onClick={() => onTransfer?.({ id: fromId }, toId)}
                className="cursor-pointer rounded-lg bg-[#6366F1] px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400 focus-visible:outline-2 focus-visible:outline-indigo-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Transfer Work
              </button>
            </div>
          </section>
          <ExitSimulator employees={employees} tasks={tasks} score={score} />
        </div>

        <div hidden={tab !== 'audit'} className="space-y-6">
          <SectionHeader tab={auditTab} />
          <section aria-label="Workspace" className={`${CARD} flex flex-wrap items-center justify-between gap-3 p-5`}>
            <div className="flex flex-wrap gap-2">
              <Badge tone="indigo">
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                Tenant: {tenantId} • RLS Protected
              </Badge>
              <ChainPill chain={chain} />
            </div>
            <button
              type="button"
              onClick={onReset}
              className="cursor-pointer rounded-lg border border-slate-800 px-3 py-1.5 text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-200 focus-visible:outline-2 focus-visible:outline-indigo-300"
            >
              Reset Demo Data
            </button>
          </section>
          <AuditLog logs={auditLogs} labels={labels} />
        </div>
      </div>
      <BottomNav active={tab} onChange={changeTab} />
      {adding && (
        <AddEmployeeModal
          tenantId={tenantId}
          onClose={() => setAdding(false)}
          onAdded={onEmployeeAdded}
        />
      )}
      {profile && <ProfileDrawer employee={profile} onClose={() => setProfile(null)} />}
    </div>
  );
}