# Security Specification — Twin2Erasmus Firestore Rules

## 1. Data Invariants
1. **Master Gate**: Every subcollection under `/projects/{projectId}` (`members`, `tasks`, `alerts`) requires parent membership verified via `isProjectMember(projectId)` (an active member document at `/projects/{projectId}/members/{request.auth.uid}` or `isAdmin()`). Revoking `active` on a member immediately revokes access to all sub-resources.
2. **Verified Identity**: All authenticated read/write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Admin Supremacy & Non-Escalation**: Only bootstrapped admin (`harunsakrulu@gmail.com` with verified email) or users listed in `/admins/{uid}` have `isAdmin()`. Teachers cannot self-assign `role: "admin"`, modify `bonusScore`, or write to `/admins`.
4. **PII Isolation**: User email and phone numbers are strictly isolated in `/users/{userId}/private/profile`, readable/writable ONLY by `request.auth.uid == userId` or `isAdmin()`. Public `/projects/{projectId}/members/{memberId}` contains zero PII.
5. **Terminal State Locking**: Once a task reaches `status == "tamamlandi"`, non-admin assignees cannot modify its status, progress, or deliverable notes. Only an Admin can reopen or edit completed tasks.
6. **Temporal & Structural Integrity**: All `createdAt`/`updatedAt` fields must equal `request.time`. Immutable fields (`projectId`, `createdBy`, `createdAt`, `ownerId`) cannot change on update. Every string has an explicit `.size()` bound and IDs match `^[a-zA-Z0-9_\-]+$`.
7. **Secure List Queries**: Every `allow list` rule enforces explicit `resource.data` predicates (`resource.data.projectId == projectId`).

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: Auth token claims `email: "harunsakrulu@gmail.com"` with `email_verified: false` attempting `create` on `/projects/erasmus-2026/tasks/t1`.
2. **Self-Assigned Admin Role**: Teacher creating `/projects/erasmus-2026/members/{uid}` with `{"role": "admin", "bonusScore": 500}`.
3. **Shadow / Ghost Field Injection**: Admin or teacher writing `{"isVerified": true, ...validTask}` to `/projects/erasmus-2026/tasks/t2`.
4. **PII Cross-User Read**: Authenticated teacher B attempting `get` on `/users/teacherA/private/profile`.
5. **Orphaned Task Creation**: Admin attempting `create` on `/projects/nonexistent-project/tasks/t3`.
6. **Task Creation by Non-Admin Teacher**: Teacher attempting `create` on `/projects/erasmus-2026/tasks/t4`.
7. **Cross-Assignee Task Tampering**: Teacher B attempting `update` on Teacher A's task (`existing().assigneeId == "teacherA"`).
8. **Terminal State Violation**: Assigned Teacher attempting to alter `status` or `progress` on a task where `existing().status == "tamamlandi"`.
9. **Score / Points Tampering by Teacher**: Assigned Teacher attempting `update` on their own task to change `points` from `50` to `200`.
10. **ID Poisoning Attack**: Writing to `/projects/erasmus-2026/tasks/invalid$id!with/spaces` or a 200-char ID.
11. **Backdated Server Timestamp**: Creating a task with client-forged `createdAt` instead of `request.time`.
12. **Revoked Member Sub-resource Read**: Member whose `/projects/erasmus-2026/members/{uid}` has `active: false` attempting `list` on `/projects/erasmus-2026/tasks`.
