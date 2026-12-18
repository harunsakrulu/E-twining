import {
  WORK_PACKAGE_SHORT,
  type AlertSeverity,
  type ProjectMember,
  type ProjectTask,
  type TeacherScoreRow,
  type WorkPackage,
} from '../types';

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Returns (refDate - dueDate) in whole days.
 * Positive => overdue by N days.
 * 0 => due today.
 * Negative => N days remaining.
 */
export function getDaysPastDue(dueDate: string, refDate: string = getTodayIso()): number {
  const [dy, dm, dd] = dueDate.split('-').map(Number);
  const [ry, rm, rd] = refDate.split('-').map(Number);
  const dueMs = Date.UTC(dy, (dm || 1) - 1, dd || 1);
  const refMs = Date.UTC(ry, (rm || 1) - 1, rd || 1);
  return Math.round((refMs - dueMs) / (1000 * 60 * 60 * 24));
}

export function isTaskOverdue(task: ProjectTask, today: string = getTodayIso()): boolean {
  if (task.status === 'tamamlandi') return false;
  return getDaysPastDue(task.dueDate, today) > 0;
}

export function isTaskApproaching(task: ProjectTask, today: string = getTodayIso()): boolean {
  if (task.status === 'tamamlandi') return false;
  const diff = getDaysPastDue(task.dueDate, today);
  return diff <= 0 && diff >= -3;
}

export function getTaskAlertSeverity(
  task: ProjectTask,
  today: string = getTodayIso()
): AlertSeverity | null {
  if (task.status === 'tamamlandi') return null;
  const pastDue = getDaysPastDue(task.dueDate, today);
  if (pastDue >= 4) return 'kritik_gecikme';
  if (pastDue >= 1) return 'gecikmis';
  if (pastDue >= -3) return 'yaklasan';
  return null;
}

export function formatTurkishDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '—';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '—';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'short',
  });
}

/**
 * Scoring breakdown for a single task:
 * - Completed >= 2 days early: 100% points + 20% early bonus
 * - Completed on time (0..1 day early or on due date): 100% points
 * - Completed late: 60% points
 * - Open and overdue: -10 penalty points
 */
export function evaluateTaskScore(
  task: ProjectTask,
  today: string = getTodayIso()
): { earned: number; earlyBonus: number; penalty: number; completedOnTime: boolean } {
  if (task.status === 'tamamlandi') {
    const completionRef = task.completedDate || today;
    const pastDueAtCompletion = getDaysPastDue(task.dueDate, completionRef);
    if (pastDueAtCompletion <= -2) {
      const earlyBonus = Math.round(task.points * 0.2);
      return { earned: task.points, earlyBonus, penalty: 0, completedOnTime: true };
    }
    if (pastDueAtCompletion <= 0) {
      return { earned: task.points, earlyBonus: 0, penalty: 0, completedOnTime: true };
    }
    return {
      earned: Math.round(task.points * 0.6),
      earlyBonus: 0,
      penalty: 0,
      completedOnTime: false,
    };
  }

  const pastDue = getDaysPastDue(task.dueDate, today);
  if (pastDue > 0) {
    return { earned: 0, earlyBonus: 0, penalty: 10, completedOnTime: false };
  }
  return { earned: 0, earlyBonus: 0, penalty: 0, completedOnTime: false };
}

export function computeTeacherScores(
  members: ProjectMember[],
  tasks: ProjectTask[],
  today: string = getTodayIso()
): TeacherScoreRow[] {
  const rows: TeacherScoreRow[] = members
    .filter((m) => m.active)
    .map((member) => {
      const memberTasks = tasks.filter(
        (t) => t.assigneeId === member.id || (member.linkedUid && t.assigneeId === member.linkedUid)
      );

      let taskPointsEarned = 0;
      let earlyBonusPoints = 0;
      let overduePenaltyPoints = 0;
      let completedCount = 0;
      let onTimeCount = 0;
      let lateCompletedCount = 0;
      let activeOverdueCount = 0;
      let inProgressCount = 0;

      for (const task of memberTasks) {
        const res = evaluateTaskScore(task, today);
        taskPointsEarned += res.earned;
        earlyBonusPoints += res.earlyBonus;
        overduePenaltyPoints += res.penalty;

        if (task.status === 'tamamlandi') {
          completedCount += 1;
          if (res.completedOnTime) onTimeCount += 1;
          else lateCompletedCount += 1;
        } else {
          if (isTaskOverdue(task, today)) activeOverdueCount += 1;
          if (task.status === 'devam_ediyor' || task.status === 'incelemede') {
            inProgressCount += 1;
          }
        }
      }

      const rawTotal =
        taskPointsEarned + earlyBonusPoints + member.bonusScore - overduePenaltyPoints;
      const totalScore = Math.max(0, Math.round(rawTotal));
      const onTimeRate =
        completedCount > 0 ? Math.round((onTimeCount / completedCount) * 100) : 0;

      return {
        member,
        totalScore,
        taskPointsEarned,
        earlyBonusPoints,
        overduePenaltyPoints,
        bonusScore: member.bonusScore,
        assignedCount: memberTasks.length,
        completedCount,
        onTimeCount,
        lateCompletedCount,
        activeOverdueCount,
        inProgressCount,
        onTimeRate,
        rank: 0,
      };
    });

  rows.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.completedCount !== a.completedCount) return b.completedCount - a.completedCount;
    return a.member.displayName.localeCompare(b.member.displayName, 'tr');
  });

  return rows.map((row, idx) => ({ ...row, rank: idx + 1 }));
}

export interface WorkPackageSummary {
  key: WorkPackage;
  label: string;
  total: number;
  completed: number;
  overdue: number;
  completionRate: number;
}

export function computeWorkPackageSummaries(
  tasks: ProjectTask[],
  today: string = getTodayIso()
): WorkPackageSummary[] {
  const keys = Object.keys(WORK_PACKAGE_SHORT) as WorkPackage[];
  return keys.map((key) => {
    const group = tasks.filter((t) => t.workPackage === key);
    const completed = group.filter((t) => t.status === 'tamamlandi').length;
    const overdue = group.filter((t) => isTaskOverdue(t, today)).length;
    const completionRate = group.length > 0 ? Math.round((completed / group.length) * 100) : 0;
    return {
      key,
      label: WORK_PACKAGE_SHORT[key],
      total: group.length,
      completed,
      overdue,
      completionRate,
    };
  });
}
