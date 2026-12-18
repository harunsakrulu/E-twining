import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BLUEPRINT_LIMITS,
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEFAULT_PROJECT_ID,
  type AlertChannel,
  type AlertSeverity,
  type AlertStatus,
  type ErasmusAction,
  type MemberRole,
  type ParsedPlanTask,
  type Project,
  type ProjectStatus,
  type TaskPriority,
  type TaskStatus,
  type WorkPackage,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';
import { getTodayIso } from './scoring';
import {
  ETWINNING_PROJECT_TITLE,
  ETWINNING_ROADMAP_TASKS,
  ROADMAP_ROSTER_SEEDS,
  ROADMAP_SOURCE_LABEL,
} from '../data/etwinningRoadmap';

function clampStr(val: string | undefined | null, max: number): string {
  return (val || '').trim().slice(0, max);
}

function makeValidDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clampNumber(val: number, min: number, max: number): number {
  if (Number.isNaN(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

export async function checkIsAdminUser(user: User): Promise<boolean> {
  if (user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL && user.emailVerified) {
    return true;
  }
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function syncPrivateProfile(
  uid: string,
  email: string,
  phone = '',
  notificationsEnabled = true
): Promise<void> {
  const path = `users/${uid}/private/profile`;
  try {
    const ref = doc(db, 'users', uid, 'private', 'profile');
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        uid,
        email: clampStr(email, 160),
        phone: clampStr(phone, 32),
        notificationsEnabled,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        email: clampStr(email, 160),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function bootstrapWorkspace(
  user: User,
  isAdminUser: boolean,
  projectId: string = DEFAULT_PROJECT_ID
): Promise<{ projectExists: boolean; memberActive: boolean }> {
  // 1. Save PII-isolated private profile
  if (user.email) {
    await syncPrivateProfile(user.uid, user.email);
  }

  const projectRef = doc(db, 'projects', projectId);
  const memberRef = doc(db, 'projects', projectId, 'members', user.uid);

  // 2. If Admin, ensure root project exists
  if (isAdminUser) {
    try {
      const projSnap = await getDoc(projectRef);
      if (!projSnap.exists()) {
        await setDoc(projectRef, {
          title: 'eTwinning → Erasmus+ Aralık Başvuru Hazırlığı',
          description:
            'Okul eTwinning projesinin Erasmus+ başvurusu için öğretmen iş bölüşümü, zamanlama ve kalite takip çalışma alanı.',
          targetDeadline: '2026-12-31',
          erasmusAction: 'KA122-SCH' as ErasmusAction,
          ownerId: user.uid,
          status: 'hazirlik' as ProjectStatus,
          driveSourceFileId: '',
          driveSourceFileName: '',
          autoAlertEnabled: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `projects/${projectId}`);
    }
  }

  // 3. Ensure user's public non-PII member record exists
  try {
    const memberSnap = await getDoc(memberRef);
    if (!memberSnap.exists()) {
      await setDoc(memberRef, {
        projectId,
        linkedUid: user.uid,
        displayName: clampStr(user.displayName || user.email?.split('@')[0] || 'Öğretmen', BLUEPRINT_LIMITS.MEMBER_NAME_MAX),
        branch: isAdminUser ? 'Proje Koordinatörü' : 'Branş Belirtilmedi',
        school: '',
        role: (isAdminUser ? 'admin' : 'teacher') as MemberRole,
        bonusScore: 0,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { projectExists: true, memberActive: true };
    }
    const memberData = memberSnap.data();
    return { projectExists: true, memberActive: memberData?.active !== false };
  } catch (error) {
    // Non-admin joining before admin has created the project doc
    if (!isAdminUser) {
      return { projectExists: false, memberActive: false };
    }
    handleFirestoreError(error, OperationType.WRITE, `projects/${projectId}/members/${user.uid}`);
  }
}

export async function updateProjectSettings(
  projectId: string,
  updates: Partial<
    Pick<
      Project,
      | 'title'
      | 'description'
      | 'targetDeadline'
      | 'erasmusAction'
      | 'status'
      | 'driveSourceFileId'
      | 'driveSourceFileName'
      | 'autoAlertEnabled'
    >
  >
): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.title !== undefined) payload.title = clampStr(updates.title, BLUEPRINT_LIMITS.PROJECT_TITLE_MAX);
    if (updates.description !== undefined) payload.description = clampStr(updates.description, BLUEPRINT_LIMITS.PROJECT_DESC_MAX);
    if (updates.targetDeadline !== undefined) payload.targetDeadline = updates.targetDeadline;
    if (updates.erasmusAction !== undefined) payload.erasmusAction = updates.erasmusAction;
    if (updates.status !== undefined) payload.status = updates.status;
    if (updates.driveSourceFileId !== undefined) payload.driveSourceFileId = clampStr(updates.driveSourceFileId, BLUEPRINT_LIMITS.DRIVE_STR_MAX);
    if (updates.driveSourceFileName !== undefined) payload.driveSourceFileName = clampStr(updates.driveSourceFileName, BLUEPRINT_LIMITS.DRIVE_STR_MAX);
    if (updates.autoAlertEnabled !== undefined) payload.autoAlertEnabled = updates.autoAlertEnabled;

    await updateDoc(doc(db, 'projects', projectId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =============================================================================
// Members (Teachers & Coordinators)
// =============================================================================

export async function addRosterMember(
  projectId: string,
  input: { displayName: string; branch: string; school: string; role: MemberRole }
): Promise<string> {
  const memberId = makeValidDocId('teacher');
  const path = `projects/${projectId}/members/${memberId}`;
  try {
    await setDoc(doc(db, 'projects', projectId, 'members', memberId), {
      projectId,
      linkedUid: '',
      displayName: clampStr(input.displayName, BLUEPRINT_LIMITS.MEMBER_NAME_MAX),
      branch: clampStr(input.branch, BLUEPRINT_LIMITS.MEMBER_BRANCH_MAX),
      school: clampStr(input.school, BLUEPRINT_LIMITS.MEMBER_SCHOOL_MAX),
      role: input.role,
      bonusScore: 0,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return memberId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMemberAdmin(
  projectId: string,
  memberId: string,
  updates: {
    displayName?: string;
    branch?: string;
    school?: string;
    role?: MemberRole;
    bonusScore?: number;
    active?: boolean;
  },
  grantedByUid?: string
): Promise<void> {
  const path = `projects/${projectId}/members/${memberId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.displayName !== undefined) payload.displayName = clampStr(updates.displayName, BLUEPRINT_LIMITS.MEMBER_NAME_MAX);
    if (updates.branch !== undefined) payload.branch = clampStr(updates.branch, BLUEPRINT_LIMITS.MEMBER_BRANCH_MAX);
    if (updates.school !== undefined) payload.school = clampStr(updates.school, BLUEPRINT_LIMITS.MEMBER_SCHOOL_MAX);
    if (updates.role !== undefined) payload.role = updates.role;
    if (updates.bonusScore !== undefined) payload.bonusScore = clampNumber(updates.bonusScore, -200, 5000);
    if (updates.active !== undefined) payload.active = updates.active;

    await updateDoc(doc(db, 'projects', projectId, 'members', memberId), payload);

    // Sync trusted /admins/{uid} grant when promoting/demoting a signed-in user
    if (updates.role !== undefined && grantedByUid && !memberId.startsWith('teacher_')) {
      const adminDocRef = doc(db, 'admins', memberId);
      if (updates.role === 'admin') {
        const existing = await getDoc(adminDocRef);
        if (!existing.exists()) {
          await setDoc(adminDocRef, {
            uid: memberId,
            grantedBy: grantedByUid,
            createdAt: serverTimestamp(),
          });
        }
      } else {
        await deleteDoc(adminDocRef).catch(() => undefined);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateOwnMemberProfile(
  projectId: string,
  memberId: string,
  updates: { displayName: string; branch: string; school: string }
): Promise<void> {
  const path = `projects/${projectId}/members/${memberId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId, 'members', memberId), {
      displayName: clampStr(updates.displayName, BLUEPRINT_LIMITS.MEMBER_NAME_MAX),
      branch: clampStr(updates.branch, BLUEPRINT_LIMITS.MEMBER_BRANCH_MAX),
      school: clampStr(updates.school, BLUEPRINT_LIMITS.MEMBER_SCHOOL_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMemberAdmin(projectId: string, memberId: string): Promise<void> {
  const path = `projects/${projectId}/members/${memberId}`;
  try {
    await deleteDoc(doc(db, 'projects', projectId, 'members', memberId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =============================================================================
// Tasks
// =============================================================================

export interface CreateTaskInput {
  title: string;
  description: string;
  workPackage: WorkPackage;
  priority: TaskPriority;
  status?: TaskStatus;
  assigneeId: string;
  assigneeName: string;
  startDate: string;
  dueDate: string;
  points: number;
}

export async function createTask(
  projectId: string,
  createdByUid: string,
  input: CreateTaskInput
): Promise<string> {
  const taskId = makeValidDocId('task');
  const path = `projects/${projectId}/tasks/${taskId}`;
  const status: TaskStatus = input.status || 'bekliyor';
  try {
    await setDoc(doc(db, 'projects', projectId, 'tasks', taskId), {
      projectId,
      title: clampStr(input.title, BLUEPRINT_LIMITS.TASK_TITLE_MAX),
      description: clampStr(input.description, BLUEPRINT_LIMITS.TASK_DESC_MAX),
      workPackage: input.workPackage,
      priority: input.priority,
      status,
      assigneeId: input.assigneeId,
      assigneeName: clampStr(input.assigneeName, BLUEPRINT_LIMITS.MEMBER_NAME_MAX),
      startDate: input.startDate,
      dueDate: input.dueDate,
      points: clampNumber(input.points, BLUEPRINT_LIMITS.TASK_POINTS_MIN, BLUEPRINT_LIMITS.TASK_POINTS_MAX),
      progress: status === 'tamamlandi' ? 100 : 0,
      deliverableNote: '',
      completedDate: status === 'tamamlandi' ? getTodayIso() : '',
      calendarEventId: '',
      createdBy: createdByUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return taskId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function importParsedTasksBatch(
  projectId: string,
  createdByUid: string,
  items: ParsedPlanTask[],
  driveMeta?: { fileId: string; fileName: string }
): Promise<number> {
  const selected = items.filter((item) => item.selected && item.title.trim().length >= 2);
  if (selected.length === 0) return 0;

  const path = `projects/${projectId}/tasks`;
  try {
    const batch = writeBatch(db);
    for (const item of selected) {
      const taskId = makeValidDocId('task');
      const ref = doc(db, 'projects', projectId, 'tasks', taskId);
      batch.set(ref, {
        projectId,
        title: clampStr(item.title, BLUEPRINT_LIMITS.TASK_TITLE_MAX),
        description: clampStr(item.description, BLUEPRINT_LIMITS.TASK_DESC_MAX),
        workPackage: item.workPackage,
        priority: item.priority,
        status: 'bekliyor',
        assigneeId: item.assigneeId,
        assigneeName: clampStr(item.assigneeName, BLUEPRINT_LIMITS.MEMBER_NAME_MAX),
        startDate: item.startDate,
        dueDate: item.dueDate,
        points: clampNumber(item.points, BLUEPRINT_LIMITS.TASK_POINTS_MIN, BLUEPRINT_LIMITS.TASK_POINTS_MAX),
        progress: 0,
        deliverableNote: '',
        completedDate: '',
        calendarEventId: '',
        createdBy: createdByUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (driveMeta) {
      batch.update(doc(db, 'projects', projectId), {
        driveSourceFileId: clampStr(driveMeta.fileId, BLUEPRINT_LIMITS.DRIVE_STR_MAX),
        driveSourceFileName: clampStr(driveMeta.fileName, BLUEPRINT_LIMITS.DRIVE_STR_MAX),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return selected.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/** Stable document id for roadmap step i (0-based), so a second import never duplicates a step. */
export function roadmapTaskId(index: number): string {
  return `roadmap_${String(index + 1).padStart(2, '0')}`;
}

/**
 * Adds the eTwinning roadmap (partner school teams + every roadmap step) to the project.
 * Only ADDS what is missing: existing members and tasks are never overwritten or deleted.
 */
export async function importEtwinningRoadmapToProject(
  projectId: string,
  createdByUid: string,
  _existingMemberIds: string[] = []
): Promise<{ tasksAdded: number; schoolsAdded: number }> {
  const path = `projects/${projectId}/tasks`;
  try {
    // Read what is already in Firestore so nothing existing is touched.
    const [memberSnap, taskSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'projects', projectId, 'members'),
          where('projectId', '==', projectId),
          limit(100)
        )
      ),
      getDocs(
        query(
          collection(db, 'projects', projectId, 'tasks'),
          where('projectId', '==', projectId),
          limit(200)
        )
      ),
    ]);
    const existingMemberIds = new Set(memberSnap.docs.map((d) => d.id));
    const existingTaskIds = new Set(taskSnap.docs.map((d) => d.id));
    const existingTitles = new Set(
      taskSnap.docs.map((d) => String(d.data().title || '').trim().toLowerCase())
    );

    const batch = writeBatch(db);
    let schoolsAdded = 0;
    let tasksAdded = 0;

    // 1. Add the 4 partner school teams if missing
    for (const seed of ROADMAP_ROSTER_SEEDS) {
      if (!existingMemberIds.has(seed.id)) {
        const memberRef = doc(db, 'projects', projectId, 'members', seed.id);
        batch.set(memberRef, {
          projectId,
          linkedUid: '',
          displayName: clampStr(seed.displayName, BLUEPRINT_LIMITS.MEMBER_NAME_MAX),
          branch: clampStr(seed.branch, BLUEPRINT_LIMITS.MEMBER_BRANCH_MAX),
          school: clampStr(seed.school, BLUEPRINT_LIMITS.MEMBER_SCHOOL_MAX),
          role: seed.role,
          bonusScore: 0,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        schoolsAdded += 1;
      }
    }

    // 2. Add every roadmap step that is not on the board yet
    for (let i = 0; i < ETWINNING_ROADMAP_TASKS.length; i++) {
      const item = ETWINNING_ROADMAP_TASKS[i];
      const taskId = roadmapTaskId(i);
      if (existingTaskIds.has(taskId)) continue;
      if (existingTitles.has(clampStr(item.title, BLUEPRINT_LIMITS.TASK_TITLE_MAX).toLowerCase())) continue;
      const taskRef = doc(db, 'projects', projectId, 'tasks', taskId);
      batch.set(taskRef, {
        projectId,
        title: clampStr(item.title, BLUEPRINT_LIMITS.TASK_TITLE_MAX),
        description: clampStr(item.description, BLUEPRINT_LIMITS.TASK_DESC_MAX),
        workPackage: item.workPackage,
        priority: item.priority,
        status: item.status || 'bekliyor',
        assigneeId: item.assigneeId,
        assigneeName: clampStr(item.assigneeName, BLUEPRINT_LIMITS.MEMBER_NAME_MAX),
        startDate: item.startDate,
        dueDate: item.dueDate,
        points: clampNumber(item.points, BLUEPRINT_LIMITS.TASK_POINTS_MIN, BLUEPRINT_LIMITS.TASK_POINTS_MAX),
        progress: clampNumber(item.progress ?? 0, 0, 100),
        deliverableNote: clampStr(
          `${item.deliverableNote} · ${ROADMAP_SOURCE_LABEL}`,
          BLUEPRINT_LIMITS.TASK_NOTE_MAX
        ),
        completedDate: '',
        calendarEventId: '',
        createdBy: createdByUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      tasksAdded += 1;
    }

    if (tasksAdded === 0 && schoolsAdded === 0) {
      return { tasksAdded: 0, schoolsAdded: 0 };
    }

    // 3. Update project title & source metadata (only when something new was added)
    batch.update(doc(db, 'projects', projectId), {
      title: clampStr(ETWINNING_PROJECT_TITLE, BLUEPRINT_LIMITS.PROJECT_TITLE_MAX),
      description: clampStr(
        'IC Frattamaggiore 2 Capasso-Mazzini (İtalya), Kızılpınar ÇPAL, Çerkezköy Ortaokulu ve Şehit Dinçer Ersoy İlkokulu ortak eTwinning çalışma programı (57 öğrenci, Grup A–D). Proje 18 Aralık 2026’da onaylandı.',
        BLUEPRINT_LIMITS.PROJECT_DESC_MAX
      ),
      driveSourceFileName: clampStr(
        'eTWINNING PROJESİ ORTAK ÇALIŞMA YOL HARİTASI VE İLERLEME KONTROL LİSTESİ',
        BLUEPRINT_LIMITS.DRIVE_STR_MAX
      ),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return { tasksAdded, schoolsAdded };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateTaskAdmin(
  projectId: string,
  taskId: string,
  updates: Partial<{
    title: string;
    description: string;
    workPackage: WorkPackage;
    priority: TaskPriority;
    status: TaskStatus;
    assigneeId: string;
    assigneeName: string;
    startDate: string;
    dueDate: string;
    points: number;
    progress: number;
    deliverableNote: string;
    completedDate: string;
    calendarEventId: string;
  }>
): Promise<void> {
  const path = `projects/${projectId}/tasks/${taskId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.title !== undefined) payload.title = clampStr(updates.title, BLUEPRINT_LIMITS.TASK_TITLE_MAX);
    if (updates.description !== undefined) payload.description = clampStr(updates.description, BLUEPRINT_LIMITS.TASK_DESC_MAX);
    if (updates.workPackage !== undefined) payload.workPackage = updates.workPackage;
    if (updates.priority !== undefined) payload.priority = updates.priority;
    if (updates.status !== undefined) payload.status = updates.status;
    if (updates.assigneeId !== undefined) payload.assigneeId = updates.assigneeId;
    if (updates.assigneeName !== undefined) payload.assigneeName = clampStr(updates.assigneeName, BLUEPRINT_LIMITS.MEMBER_NAME_MAX);
    if (updates.startDate !== undefined) payload.startDate = updates.startDate;
    if (updates.dueDate !== undefined) payload.dueDate = updates.dueDate;
    if (updates.points !== undefined) payload.points = clampNumber(updates.points, BLUEPRINT_LIMITS.TASK_POINTS_MIN, BLUEPRINT_LIMITS.TASK_POINTS_MAX);
    if (updates.progress !== undefined) payload.progress = clampNumber(updates.progress, 0, 100);
    if (updates.deliverableNote !== undefined) payload.deliverableNote = clampStr(updates.deliverableNote, BLUEPRINT_LIMITS.TASK_NOTE_MAX);
    if (updates.completedDate !== undefined) payload.completedDate = updates.completedDate;
    if (updates.calendarEventId !== undefined) payload.calendarEventId = clampStr(updates.calendarEventId, BLUEPRINT_LIMITS.CALENDAR_ID_MAX);

    await updateDoc(doc(db, 'projects', projectId, 'tasks', taskId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTaskAssignee(
  projectId: string,
  taskId: string,
  updates: {
    status: TaskStatus;
    progress: number;
    deliverableNote: string;
    completedDate: string;
  }
): Promise<void> {
  const path = `projects/${projectId}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId, 'tasks', taskId), {
      status: updates.status,
      progress: clampNumber(updates.progress, 0, 100),
      deliverableNote: clampStr(updates.deliverableNote, BLUEPRINT_LIMITS.TASK_NOTE_MAX),
      completedDate: updates.completedDate,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function linkTaskCalendarEvent(
  projectId: string,
  taskId: string,
  calendarEventId: string
): Promise<void> {
  const path = `projects/${projectId}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId, 'tasks', taskId), {
      calendarEventId: clampStr(calendarEventId, BLUEPRINT_LIMITS.CALENDAR_ID_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTaskAdmin(projectId: string, taskId: string): Promise<void> {
  const path = `projects/${projectId}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'projects', projectId, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =============================================================================
// Automated Overdue & Deadline Alerts
// =============================================================================

export async function createTaskAlert(
  projectId: string,
  createdByUid: string,
  input: {
    taskId: string;
    taskTitle: string;
    targetMemberId: string;
    targetMemberName: string;
    severity: AlertSeverity;
    daysOverdue: number;
    message: string;
    channel: AlertChannel;
  }
): Promise<string> {
  const alertId = makeValidDocId('alert');
  const path = `projects/${projectId}/alerts/${alertId}`;
  try {
    await setDoc(doc(db, 'projects', projectId, 'alerts', alertId), {
      projectId,
      taskId: input.taskId,
      taskTitle: clampStr(input.taskTitle, BLUEPRINT_LIMITS.TASK_TITLE_MAX),
      targetMemberId: input.targetMemberId,
      targetMemberName: clampStr(input.targetMemberName, BLUEPRINT_LIMITS.MEMBER_NAME_MAX),
      severity: input.severity,
      daysOverdue: clampNumber(input.daysOverdue, -30, 365),
      message: clampStr(input.message, BLUEPRINT_LIMITS.ALERT_MSG_MAX),
      status: 'aktif' as AlertStatus,
      channel: input.channel,
      createdBy: createdByUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return alertId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function acknowledgeAlert(projectId: string, alertId: string): Promise<void> {
  const path = `projects/${projectId}/alerts/${alertId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId, 'alerts', alertId), {
      status: 'goruldu',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateAlertStatusAdmin(
  projectId: string,
  alertId: string,
  status: AlertStatus
): Promise<void> {
  const path = `projects/${projectId}/alerts/${alertId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId, 'alerts', alertId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAlertAdmin(projectId: string, alertId: string): Promise<void> {
  const path = `projects/${projectId}/alerts/${alertId}`;
  try {
    await deleteDoc(doc(db, 'projects', projectId, 'alerts', alertId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
