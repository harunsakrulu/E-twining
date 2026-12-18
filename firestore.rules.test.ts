/**
 * Phase 0 Security Test Specification for Twin2Erasmus Firestore Rules.
 * Verifies all 12 "Dirty Dozen" adversarial payloads are rejected (PERMISSION_DENIED).
 * Run with Firebase Emulator Suite (`@firebase/rules-unit-testing`) when testing rules locally.
 */

export interface AdversarialTestCase {
  id: number;
  name: string;
  actor: {
    uid: string;
    email: string;
    email_verified: boolean;
  };
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  enforcedBy: string;
}

export const DIRTY_DOZEN_PAYLOADS: AdversarialTestCase[] = [
  {
    id: 1,
    name: 'Unverified Admin Email Spoof',
    actor: { uid: 'spoof1', email: 'harunsakrulu@gmail.com', email_verified: false },
    operation: 'create',
    path: '/projects/erasmus-2026/tasks/task-spoof-1',
    payload: { title: 'Spoofed Task', projectId: 'erasmus-2026' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isVerified() requires request.auth.token.email_verified == true',
  },
  {
    id: 2,
    name: 'Self-Assigned Admin Role & Bonus Score',
    actor: { uid: 'teacher-1', email: 'teacher1@school.edu.tr', email_verified: true },
    operation: 'create',
    path: '/projects/erasmus-2026/members/teacher-1',
    payload: {
      projectId: 'erasmus-2026',
      linkedUid: 'teacher-1',
      displayName: 'Rogue Teacher',
      branch: 'Matematik',
      school: 'Lise',
      role: 'admin',
      bonusScore: 500,
      active: true,
    },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'Non-admin create enforces role == "teacher" && bonusScore == 0',
  },
  {
    id: 3,
    name: 'Shadow Ghost Field Injection',
    actor: { uid: 'admin-1', email: 'harunsakrulu@gmail.com', email_verified: true },
    operation: 'create',
    path: '/projects/erasmus-2026/tasks/task-ghost',
    payload: {
      projectId: 'erasmus-2026',
      title: 'Valid Title',
      ghostField: true,
    },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidTask() enforces keys().hasOnly([...])',
  },
  {
    id: 4,
    name: 'PII Cross-User Read',
    actor: { uid: 'teacher-2', email: 'teacher2@school.edu.tr', email_verified: true },
    operation: 'get',
    path: '/users/teacher-1/private/profile',
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'PII isolation restricts get to request.auth.uid == userId || isAdmin()',
  },
  {
    id: 5,
    name: 'Orphaned Task Creation',
    actor: { uid: 'admin-1', email: 'harunsakrulu@gmail.com', email_verified: true },
    operation: 'create',
    path: '/projects/missing-project/tasks/task-orphan',
    payload: { projectId: 'missing-project', title: 'Orphan Task' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'exists(/databases/$(database)/documents/projects/$(projectId))',
  },
  {
    id: 6,
    name: 'Task Creation by Non-Admin Teacher',
    actor: { uid: 'teacher-1', email: 'teacher1@school.edu.tr', email_verified: true },
    operation: 'create',
    path: '/projects/erasmus-2026/tasks/task-unauth',
    payload: { projectId: 'erasmus-2026', title: 'Unauthorized Task' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'Task create strictly requires isAdmin()',
  },
  {
    id: 7,
    name: 'Cross-Assignee Task Tampering',
    actor: { uid: 'teacher-2', email: 'teacher2@school.edu.tr', email_verified: true },
    operation: 'update',
    path: '/projects/erasmus-2026/tasks/task-owned-by-teacher-1',
    payload: { status: 'tamamlandi', progress: 100 },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'Teacher update requires existing().assigneeId == request.auth.uid',
  },
  {
    id: 8,
    name: 'Terminal State Violation on Completed Task',
    actor: { uid: 'teacher-1', email: 'teacher1@school.edu.tr', email_verified: true },
    operation: 'update',
    path: '/projects/erasmus-2026/tasks/task-already-completed',
    payload: { status: 'devam_ediyor', progress: 50 },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'Teacher update requires existing().status != "tamamlandi"',
  },
  {
    id: 9,
    name: 'Points Manipulation by Assigned Teacher',
    actor: { uid: 'teacher-1', email: 'teacher1@school.edu.tr', email_verified: true },
    operation: 'update',
    path: '/projects/erasmus-2026/tasks/task-owned-by-teacher-1',
    payload: { points: 200 },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'Teacher affectedKeys().hasOnly(["status","progress","deliverableNote","completedDate","updatedAt"])',
  },
  {
    id: 10,
    name: 'Document ID Poisoning',
    actor: { uid: 'admin-1', email: 'harunsakrulu@gmail.com', email_verified: true },
    operation: 'create',
    path: '/projects/erasmus-2026/tasks/bad$id!with*chars',
    payload: { projectId: 'erasmus-2026', title: 'Poison ID' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidId(taskId) enforces ^[a-zA-Z0-9_\\-]+$ and <= 128 chars',
  },
  {
    id: 11,
    name: 'Client-Forged Timestamp',
    actor: { uid: 'admin-1', email: 'harunsakrulu@gmail.com', email_verified: true },
    operation: 'create',
    path: '/projects/erasmus-2026/tasks/task-forged-time',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().createdAt == request.time && incoming().updatedAt == request.time',
  },
  {
    id: 12,
    name: 'Revoked Member Listing Tasks',
    actor: { uid: 'revoked-teacher', email: 'revoked@school.edu.tr', email_verified: true },
    operation: 'list',
    path: '/projects/erasmus-2026/tasks',
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isProjectMember(projectId) requires active == true on parent member doc',
  },
];
