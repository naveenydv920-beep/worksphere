export const TENANT_ID = 'acme-corp-01';

// Demo profile details, merged into each employee by id.
const PROFILES = {
  'emp-001': {
    email: 'virat@acme-corp.demo', qualification: 'B.Tech, Computer Science', experienceYears: 9,
    problemSolvingScore: 9, problemSolvingNote: 'Traces payment failures to root cause quickly.',
    activeTasks: [{ title: 'Migrate payment gateway to v3 API', completionPercent: 60 }, { title: 'Fix settlement reconciliation mismatch', completionPercent: 35 }, { title: 'Rotate production JWT signing keys', completionPercent: 0 }, { title: 'Enforce tenant_id row-level isolation', completionPercent: 55 }, { title: 'Optimize invoice generation queries', completionPercent: 0 }],
  },
  'emp-002': {
    email: 'naveen@acme-corp.demo', qualification: 'B.E., Information Technology', experienceYears: 4,
    problemSolvingScore: 7, problemSolvingNote: 'Methodical debugger who documents each fix.',
    activeTasks: [{ title: 'Cache tenant lookups in Redis', completionPercent: 40 }],
  },
  'emp-003': {
    email: 'isha@acme-corp.demo', qualification: 'B.Tech, Electronics and Communication', experienceYears: 6,
    problemSolvingScore: 8, problemSolvingNote: 'Stays calm and structured during incidents.',
    activeTasks: [{ title: 'Automate database failover drill', completionPercent: 70 }],
  },
  'emp-004': {
    email: 'vivek@acme-corp.demo', qualification: 'B.Tech, Computer Science', experienceYears: 7,
    problemSolvingScore: 8, problemSolvingNote: 'Breaks vague UI problems into small components.',
    activeTasks: [{ title: 'Build handover risk dashboard', completionPercent: 65 }],
  },
  'emp-005': {
    email: 'abhishek@acme-corp.demo', qualification: 'BCA', experienceYears: 3,
    problemSolvingScore: 7, problemSolvingNote: 'Good at reproducing edge-case bugs.',
    activeTasks: [{ title: 'Write payment regression test suite', completionPercent: 0 }],
  },
  'emp-006': {
    email: 'sakshi@acme-corp.demo', qualification: 'MBA, Product Management', experienceYears: 8,
    problemSolvingScore: 8, problemSolvingNote: 'Resolves scope conflicts with clear trade-offs.',
    activeTasks: [{ title: 'Draft Q2 billing roadmap', completionPercent: 30 }],
  },
  'emp-007': {
    email: 'nikita@acme-corp.demo', qualification: 'M.Tech, Cyber Security', experienceYears: 5,
    problemSolvingScore: 9, problemSolvingNote: 'Spots threat paths early in design reviews.',
    activeTasks: [{ title: 'Review API access audit findings', completionPercent: 0 }],
  },
  'emp-008': {
    email: 'sambhavi@acme-corp.demo', qualification: 'M.Sc., Data Science', experienceYears: 3,
    problemSolvingScore: 7, problemSolvingNote: 'Validates data carefully before drawing conclusions.',
    activeTasks: [{ title: 'Clean up nightly ETL pipeline', completionPercent: 50 }],
  },
};

const employee = (id, name, role, department, current_load, skills, status = 'Active') => ({
  id, tenant_id: TENANT_ID, name, role, department, current_load, skills, status,
  ...PROFILES[id],
});

export const employees = [
  employee('emp-001', 'Virat Kohli', 'Senior Backend Engineer', 'Engineering', 92,
    ['Dart', 'Serverpod', 'PostgreSQL', 'Payment Integrations', 'AWS'], 'Exiting'),
  employee('emp-002', 'Naveen', 'Backend Engineer', 'Engineering', 58,
    ['Dart', 'PostgreSQL', 'REST APIs', 'Redis']),
  employee('emp-003', 'Isha', 'DevOps Engineer', 'Platform', 71,
    ['AWS', 'Docker', 'Terraform', 'CI/CD']),
  employee('emp-004', 'Vivek', 'Frontend Lead', 'Engineering', 64,
    ['React', 'Vite', 'Tailwind CSS', 'Recharts']),
  employee('emp-005', 'Abhishek', 'QA Engineer', 'Quality', 47,
    ['Test Automation', 'Playwright', 'API Testing']),
  employee('emp-006', 'Sakshi', 'Product Manager', 'Product', 69,
    ['Roadmapping', 'Stakeholder Management', 'Analytics']),
  employee('emp-007', 'Nikita Rajput', 'Security Engineer', 'Security', 55,
    ['IAM', 'JWT', 'Compliance', 'Threat Modeling']),
  employee('emp-008', 'Sambhavi Yadav', 'Data Engineer', 'Data', 38,
    ['Python', 'SQL', 'ETL', 'PostgreSQL'], 'On Leave'),
];

const task = (id, title, project_name, assignee_id, status, complexity, deadline,
  decision_notes, depends_on = null, attachment_name = null) => ({
  id, tenant_id: TENANT_ID, title, project_name, assignee_id, status, complexity, deadline,
  decision_notes, depends_on, attachment_name,
});

export const tasks = [
  task('task-101', 'Migrate payment gateway to v3 API', 'Billing Revamp', 'emp-001',
    'In Progress', 'Critical', '2027-01-08',
    'Keep v2 and v3 running in parallel for two weeks. Idempotency keys must be reused on retries to avoid double charges.',
    null, 'payment-v3-migration-plan.pdf'),
  task('task-102', 'Fix settlement reconciliation mismatch', 'Billing Revamp', 'emp-001',
    'Blocked', 'Critical', '2026-12-30',
    'Blocked on the bank sandbox credentials. Mismatch traced to timezone handling: ledger stores UTC, bank files use IST.',
    'task-101', 'reconciliation-diff-dec.xlsx'),
  task('task-103', 'Rotate production JWT signing keys', 'Platform Security', 'emp-001',
    'Pending', 'High', '2027-01-05',
    'Accept old and new keys during a 24-hour overlap. Coordinate the rollout with Mohammed.',
    null, 'jwt-rotation-runbook.md'),
  task('task-104', 'Enforce tenant_id row-level isolation', 'Core API', 'emp-001',
    'In Progress', 'Critical', '2027-01-15',
    'Chose database row-level security over application-only filtering. Reporting queries still need review.',
    null, 'tenant-isolation-design.pdf'),
  task('task-105', 'Optimize invoice generation queries', 'Billing Revamp', 'emp-001',
    'Pending', 'High', '2027-01-20',
    'Add a composite index on (tenant_id, billing_period) before considering caching.',
    'task-102', 'slow-query-report.csv'),
  task('task-106', 'Automate database failover drill', 'Reliability', 'emp-003',
    'In Progress', 'High', '2027-01-12',
    'Run in staging first. Target recovery time is under five minutes.',
    null, 'failover-checklist.md'),
  task('task-107', 'Build handover risk dashboard', 'WorkSphere UI', 'emp-004',
    'In Progress', 'Medium', '2027-01-18',
    'Use Recharts. Red marks high risk, amber medium, emerald safe.',
    null, 'dashboard-wireframes.fig'),
  task('task-108', 'Write payment regression test suite', 'Billing Revamp', 'emp-005',
    'Pending', 'Medium', '2027-01-14',
    'Cover retries, partial refunds and duplicate webhooks.',
    'task-101', 'regression-test-cases.xlsx'),
  task('task-109', 'Finalize Q1 billing release scope', 'Billing Revamp', 'emp-006',
    'Done', 'Low', '2026-12-18',
    'Multi-currency support deferred to Q2.',
    null, 'q1-release-scope.docx'),
  task('task-110', 'Review API access audit findings', 'Platform Security', 'emp-007',
    'Pending', 'Medium', '2027-01-22',
    'Remove unused service accounts after the key rotation is complete.',
    'task-103', 'access-audit-findings.pdf'),
];

const log = (id, actor_id, action, payload_summary, prev_hash, current_hash, created_at) => ({
  id, tenant_id: TENANT_ID, actor_id, action, payload_summary, prev_hash, current_hash, created_at,
});

export const auditLogs = [
  log('log-001', 'emp-006', 'EMPLOYEE_STATUS_CHANGED', 'Rahul Sharma marked as Exiting',
    '0000000000000000000000000000000000000000000000000000000000000000', 'f793f5bb3e158aeb8debe1ec692293a580116afb71567b49e9ec9a93f9c4e272', '2026-12-21T04:30:00.000Z'),
  log('log-002', 'emp-006', 'RISK_FLAG_RAISED', 'Single point of failure: Rahul Sharma, load 92, 5 critical/high tasks',
    'f793f5bb3e158aeb8debe1ec692293a580116afb71567b49e9ec9a93f9c4e272', 'ee220b2802314748db8336b27ceaf84075980751775340786cc365000d6c140e', '2026-12-21T04:35:00.000Z'),
  log('log-003', 'emp-001', 'TASK_BLOCKED', 'task-102 blocked pending bank sandbox credentials',
    'ee220b2802314748db8336b27ceaf84075980751775340786cc365000d6c140e', '7b9c6aad159ffb3a9de24cb4d842c05f5aa15543d141330620f3b9a238c7c2de', '2026-12-22T11:10:00.000Z'),
];