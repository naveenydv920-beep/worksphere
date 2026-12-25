import { useEffect, useState } from 'react'
import { clearEmployees, getEmployees, getTenantData, restoreAuditLogs } from './services/api'
import RiskDashboard from './components/RiskDashboard'
import HandoverModal from './components/HandoverModal'
import { LOAD_WEIGHTS, TransferModal } from './components/TransferTools'

const TENANT_ID = 'acme-corp-01'
const STORAGE_KEY = 'worksphere_acme_corp_01_v1'

function readStoredData() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY))
    const valid =
      stored?.employees?.length > 0 &&
      [stored.employees, stored.tasks, stored.auditLogs].every(
        list => Array.isArray(list) && list.every(item => item?.tenant_id === TENANT_ID)
      )
    return valid ? stored : null
  } catch {
    return null
  }
}

// The snapshot wins for existing people (it holds reassigned loads). The employee store
// fills in missing fields and adds anyone the snapshot has never seen.
function mergeEmployees(snapshot, saved) {
  const byId = new Map(saved.map(e => [e.id, e]))
  snapshot.forEach(e => byId.set(e.id, { ...byId.get(e.id), ...e }))
  return [...byId.values()]
}

function reassignTask(data, taskId, newAssigneeId) {
  const task = data.tasks.find(t => t.id === taskId)
  if (!task || task.assignee_id === newAssigneeId) return data
  const weight = LOAD_WEIGHTS[task.complexity] ?? 7

  return {
    ...data,
    tasks: data.tasks.map(t => (t.id === taskId ? { ...t, assignee_id: newAssigneeId } : t)),
    employees: data.employees.map(e => {
      if (e.id === task.assignee_id) {
        // Floor of 10%, without raising anyone who is already below it.
        return { ...e, current_load: Math.max(Math.min(e.current_load, 10), e.current_load - weight) }
      }
      if (e.id === newAssigneeId) {
        return { ...e, current_load: Math.min(100, e.current_load + weight) }
      }
      return e
    })
  }
}

export default function App() {
  const [data, setData] = useState({ employees: [], tasks: [], auditLogs: [] })
  const [selectedEmployee, setSelectedEmployee] = useState(null)

  const [transferId, setTransferId] = useState(null)

  useEffect(() => {
    const stored = readStoredData()
    if (stored) {
      restoreAuditLogs(TENANT_ID, stored.auditLogs)
      getEmployees(TENANT_ID).then(saved =>
        setData({ ...stored, employees: mergeEmployees(stored.employees, saved) })
      )
    } else {
      getTenantData(TENANT_ID).then(setData)
    }
  }, [])

  useEffect(() => {
    if (!data.employees.length) return // nothing loaded yet
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch (error) {
      console.warn('Could not save WorkSphere data', error)
    }
  }, [data])

  // Always read the latest record, so an open modal reflects reassignments.
  const currentEmployee =
    selectedEmployee && data.employees.find(e => e.id === selectedEmployee.id)

  const handleAuditCreated = (newLog) => {
    setData(prev => ({ ...prev, auditLogs: [...prev.auditLogs, newLog] }))
  }

  const handleEmployeeAdded = (employee) => {
    setData(prev => ({ ...prev, employees: [...prev.employees, employee] }))
  }

  const handleReassign = (taskId, newAssigneeId) => {
    setData(prev => reassignTask(prev, taskId, newAssigneeId))
  }

  const transfer = (source, ids, to) => ids.reduce((next, id) => reassignTask(next, id, to), source)

  const handleTransfer = (ids, to, log) => {
    setData(prev => ({ ...transfer(prev, ids, to), auditLogs: [...prev.auditLogs, log] }))
  }

  const handleReset = () => {
    try {
      localStorage.removeItem(STORAGE_KEY)
      clearEmployees(TENANT_ID)
    } catch (error) {
      console.warn('Could not clear WorkSphere data', error)
    }
    // A reload also clears the mock API's in-memory audit entries.
    window.location.reload()
  }

  return (
    <div className="min-h-screen bg-[#0F172A] text-slate-100">
      <RiskDashboard
        employees={data.employees}
        tasks={data.tasks}
        auditLogs={data.auditLogs}
        onSelectEmployee={setSelectedEmployee}
        onEmployeeAdded={handleEmployeeAdded}
        onTransfer={employee => setTransferId(employee.id)}
      />

      <div className="px-4 pb-6 sm:px-8">
        <section
          aria-labelledby="reassign-heading"
          className="mx-auto max-w-7xl rounded-xl border border-slate-800 bg-slate-900/80"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 p-4">
            <h2 id="reassign-heading" className="text-lg font-semibold">Live task reassignment</h2>
            <button
              type="button"
              onClick={handleReset}
              className="cursor-pointer rounded-lg border border-slate-800 px-3 py-1.5 text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-200 focus-visible:outline-2 focus-visible:outline-indigo-300"
            >
              Reset Demo Data
            </button>
          </div>
          <ul className="divide-y divide-slate-800">
            {data.tasks.map(task => (
              <li key={task.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="text-sm font-medium">{task.title}</p>
                  <p className="text-xs text-slate-400">
                    {task.project_name}, {task.complexity}, {task.status}
                  </p>
                </div>
                <select
                  value={task.assignee_id}
                  onChange={event => handleReassign(task.id, event.target.value)}
                  aria-label={`Assignee for ${task.title}`}
                  className="w-full cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 focus-visible:outline-2 focus-visible:outline-[#6366F1] sm:w-64"
                >
                  {data.employees.map(e => (
                    <option key={e.id} value={e.id}>{e.name} ({e.current_load}%)</option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {transferId && (
        <TransferModal
          fromId={transferId}
          data={data}
          latestHash={data.auditLogs[data.auditLogs.length - 1]?.current_hash || '0'.repeat(64)}
          preview={(ids, to) => transfer(data, ids, to)}
          onConfirm={handleTransfer}
          onClose={() => setTransferId(null)}
        />
      )}

      {currentEmployee && (
        <HandoverModal
          employee={currentEmployee}
          tasks={data.tasks}
          latestHash={data.auditLogs[data.auditLogs.length - 1]?.current_hash || '0'.repeat(64)}
          onClose={() => setSelectedEmployee(null)}
          onAuditCreated={handleAuditCreated}
        />
      )}
    </div>
  )
}