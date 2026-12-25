import { employees, tasks, auditLogs } from '../data/mockData.js';

/**
 * Mock adapter layer. Client-side tenant filtering is for the demo only:
 * real isolation must be enforced by the backend using the tenant_id claim in a verified JWT.
 */

const GENESIS_HASH = '0'.repeat(64);

// In-memory store: appended audit logs reset on page reload.
const auditStore = [...auditLogs];

const delay = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms));

function requireText(value, field) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`${field} is required`);
  }
}

const headHash = (tenantId) =>
  auditStore.findLast((entry) => entry.tenant_id === tenantId)?.current_hash ?? GENESIS_HASH;

// Web Crypto requires a secure context (HTTPS or localhost).
async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Hashes every audit field in a fixed order, so changing any of them breaks the chain. */
export function computeAuditHash(entry) {
  const { id, tenant_id, actor_id, action, payload_summary, prev_hash, created_at } = entry;
  return sha256Hex(
    JSON.stringify([id, tenant_id, actor_id, action, payload_summary, prev_hash, created_at]),
  );
}

/** Re-seeds the mock chain head from persisted logs after a page reload. */
export function restoreAuditLogs(tenantId, logs) {
  requireText(tenantId, 'tenantId');
  const others = auditStore.filter((entry) => entry.tenant_id !== tenantId);
  const restored = structuredClone(logs.filter((entry) => entry.tenant_id === tenantId));
  auditStore.splice(0, auditStore.length, ...others, ...restored);
}

export async function getTenantData(tenantId) {
  requireText(tenantId, 'tenantId');
  // TODO: Plug Serverpod API here (GET tenant data with JWT auth).
  await delay();
  const scoped = (records) =>
    structuredClone(records.filter((record) => record.tenant_id === tenantId));

  return {
    employees: scoped(employees),
    tasks: scoped(tasks),
    auditLogs: scoped(auditStore),
  };
}

const VOICE_TEMPLATES = {
  'en-IN': {
    intro: (name) => `This is ${name} with my handover update.`,
    none: 'I have no open tasks right now.',
    task: (t) => `"${t.title}" is ${t.status.toLowerCase()}. ${t.decision_notes ?? ''}`,
  },
  'hi-IN': {
    intro: (name) => `मैं ${name}, अपना हैंडओवर अपडेट दे रहा हूँ।`,
    none: 'अभी मेरा कोई काम बाकी नहीं है।',
    task: (t) => `"${t.title}" का स्टेटस ${t.status} है। नोट: ${t.decision_notes ?? 'कोई नोट नहीं।'}`,
  },
  hinglish: {
    intro: (name) => `Main ${name}, apna handover update de raha hoon.`,
    none: 'Abhi mera koi task pending nahi hai.',
    task: (t) => `"${t.title}" ka status ${t.status} hai. Note: ${t.decision_notes ?? 'koi note nahi.'}`,
  },
};

export async function generateVoiceTranscript(employee, tasks = [], selectedLang = 'en-IN') {
  requireText(employee?.name, 'employee.name');
  // TODO: Plug Gnani.ai API here (proxy audio through the backend; keep keys server-side).
  await delay(900);

  const template = VOICE_TEMPLATES[selectedLang] ?? VOICE_TEMPLATES['en-IN'];
  const open = tasks
    .filter((t) =>
      t.tenant_id === employee.tenant_id && t.assignee_id === employee.id && t.status !== 'Done')
    .sort((a, b) => Number(b.status === 'Blocked') - Number(a.status === 'Blocked'));
  const transcript = [
    template.intro(employee.name),
    ...(open.length ? open.map(template.task) : [template.none]),
  ].join(' ');

  return {
    provider: 'Gnani.ai (simulated)',
    language: selectedLang,
    duration_seconds: Math.max(5, Math.round(transcript.split(/\s+/).length / 2.5)),
    transcript,
  };
}

export async function evaluateHandoverBrief(briefData) {
  if (!briefData) throw new Error('briefData is required');
  // TODO: Plug Future AGI API here (groundedness evaluation via the backend).
  // Simulated result: briefData is not actually analyzed yet.
  await delay(700);
  return {
    confidence_score: 94,
    hallucination_risk: 'Low',
    verified_flags: [
      'Blockers match task records',
      'Deadlines match task records',
      'Dependencies are consistent',
      'Referenced attachments are listed',
    ],
  };
}

export async function appendAuditLog(prevHash, action, summary, tenantId, actorId = 'system') {
  requireText(prevHash, 'prevHash');
  requireText(action, 'action');
  requireText(summary, 'summary');
  requireText(tenantId, 'tenantId');

  // TODO: Plug Serverpod API here (the server must own the chain head and compute the hash).
  const entry = {
    id: `log-${crypto.randomUUID()}`,
    tenant_id: tenantId,
    actor_id: actorId,
    action,
    payload_summary: summary,
    prev_hash: prevHash,
    created_at: new Date().toISOString(),
  };
  entry.current_hash = await computeAuditHash(entry);

  // Checked after hashing, so two concurrent appends cannot fork the chain.
  if (prevHash !== headHash(tenantId)) {
    throw new Error('Stale prevHash: reload the audit log and retry');
  }
  auditStore.push(entry);
  return { ...entry };
}