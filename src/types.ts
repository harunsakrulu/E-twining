import type { Timestamp } from 'firebase/firestore';

export type ErasmusAction = 'KA122-SCH' | 'KA210-SCH' | 'KA220-SCH' | 'KA121-SCH';
export type ProjectStatus = 'hazirlik' | 'inceleme' | 'basvuru_hazir' | 'tamamlandi';
export type MemberRole = 'admin' | 'teacher';

export type WorkPackage =
  | 'hazirlik'
  | 'asama_1'
  | 'asama_2'
  | 'asama_3'
  | 'asama_4'
  | 'asama_5'
  | 'asama_6'
  | 'erasmus_basvuru';

export type TaskPriority = 'dusuk' | 'orta' | 'yuksek' | 'kritik';
export type TaskStatus = 'bekliyor' | 'devam_ediyor' | 'incelemede' | 'tamamlandi';
export type AlertSeverity = 'yaklasan' | 'gecikmis' | 'kritik_gecikme';
export type AlertStatus = 'aktif' | 'goruldu' | 'cozuldu';
export type AlertChannel = 'sistem_otomatik' | 'koordinator_uyari';

export type AppSection = 'pano' | 'takvim' | 'uyarilar' | 'skorlar' | 'raporlar';

/**
 * Validation constants synchronized verbatim with firebase-blueprint.json
 */
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  PROJECT_TITLE_MAX: 140,
  PROJECT_DESC_MAX: 600,
  MEMBER_NAME_MAX: 80,
  MEMBER_BRANCH_MAX: 60,
  MEMBER_SCHOOL_MAX: 100,
  TASK_TITLE_MAX: 140,
  TASK_DESC_MAX: 1000,
  TASK_NOTE_MAX: 600,
  TASK_POINTS_MIN: 10,
  TASK_POINTS_MAX: 200,
  ALERT_MSG_MAX: 400,
  DRIVE_STR_MAX: 180,
  CALENDAR_ID_MAX: 160,
} as const;

export const DEFAULT_PROJECT_ID = 'erasmus-2026';
export const BOOTSTRAPPED_ADMIN_EMAIL = 'harunsakrulu@gmail.com';

export const WORK_PACKAGE_LABELS: Record<WorkPackage, string> = {
  hazirlik: 'Hazırlık ve Kurulum (20 Ocak Öncesi)',
  asama_1: '1. Aşama: Tanışma ve Mitolojinin Coğrafyası (20 Ocak)',
  asama_2: '2. Aşama: Truva, Ulysses ve Tahta At (20 Şubat)',
  asama_3: "3. Aşama: Napoli'ye Doğru – Siren Partenope (20 Mart)",
  asama_4: '4. Aşama: Çok Dilli Yarışmalar ve Dijital Animasyon (20 Nisan)',
  asama_5: '5. Aşama: Çevrimiçi Kapanış ve Bayrak Devri (20 Mayıs)',
  asama_6: '6. Aşama: Yüz Yüze Kapanış – Türkiye Hareketliliği (Haziran)',
  erasmus_basvuru: 'Erasmus+ Aralık Başvuru Hazırlığı',
};

export const WORK_PACKAGE_SHORT: Record<WorkPackage, string> = {
  hazirlik: 'Hazırlık',
  asama_1: '1. Aşama (Oca)',
  asama_2: '2. Aşama (Şub)',
  asama_3: '3. Aşama (Mar)',
  asama_4: '4. Aşama (Nis)',
  asama_5: '5. Aşama (May)',
  asama_6: '6. Aşama (Haz)',
  erasmus_basvuru: 'Erasmus+ Başvuru',
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  bekliyor: 'Bekliyor',
  devam_ediyor: 'Devam Ediyor',
  incelemede: 'İncelemede',
  tamamlandi: 'Tamamlandı',
};

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  dusuk: 'Düşük',
  orta: 'Orta',
  yuksek: 'Yüksek',
  kritik: 'Kritik',
};

export const ALERT_SEVERITY_LABELS: Record<AlertSeverity, string> = {
  yaklasan: 'Yaklaşan Son Tarih',
  gecikmis: 'Gecikmiş Görev',
  kritik_gecikme: 'Kritik Gecikme',
};

export const ALERT_STATUS_LABELS: Record<AlertStatus, string> = {
  aktif: 'Aktif Uyarı',
  goruldu: 'Öğretmen Gördü',
  cozuldu: 'Çözüldü',
};

export interface Project {
  id: string;
  title: string;
  description: string;
  targetDeadline: string;
  erasmusAction: ErasmusAction;
  ownerId: string;
  status: ProjectStatus;
  driveSourceFileId?: string;
  driveSourceFileName?: string;
  autoAlertEnabled: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ProjectMember {
  id: string;
  projectId: string;
  linkedUid: string;
  displayName: string;
  branch: string;
  school: string;
  role: MemberRole;
  bonusScore: number;
  active: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ProjectTask {
  id: string;
  projectId: string;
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
  createdBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface TaskAlert {
  id: string;
  projectId: string;
  taskId: string;
  taskTitle: string;
  targetMemberId: string;
  targetMemberName: string;
  severity: AlertSeverity;
  daysOverdue: number;
  message: string;
  status: AlertStatus;
  channel: AlertChannel;
  createdBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface TeacherScoreRow {
  member: ProjectMember;
  totalScore: number;
  taskPointsEarned: number;
  earlyBonusPoints: number;
  overduePenaltyPoints: number;
  bonusScore: number;
  assignedCount: number;
  completedCount: number;
  onTimeCount: number;
  lateCompletedCount: number;
  activeOverdueCount: number;
  inProgressCount: number;
  onTimeRate: number;
  rank: number;
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
  size?: string;
}

export interface CalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  start: { date?: string; dateTime?: string };
  end: { date?: string; dateTime?: string };
  htmlLink?: string;
}

export interface ParsedPlanTask {
  tempId: string;
  selected: boolean;
  title: string;
  description: string;
  workPackage: WorkPackage;
  priority: TaskPriority;
  assigneeId: string;
  assigneeName: string;
  startDate: string;
  dueDate: string;
  points: number;
}
