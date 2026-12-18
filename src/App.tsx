import { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  AlertTriangle,
  BarChart3,
  BellRing,
  Calendar,
  FolderDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Settings,
  Trophy,
  Link2,
  X,
} from 'lucide-react';
import {
  DEFAULT_PROJECT_ID,
  type AppSection,
  type DriveFileItem,
  type ErasmusAction,
  type MemberRole,
  type ParsedPlanTask,
  type Project,
  type ProjectMember,
  type ProjectTask,
  type TaskAlert,
  type TaskPriority,
  type TaskStatus,
  type WorkPackage,
} from './types';
import {
  clearAccessToken,
  connectWorkspace,
  db,
  describeAuthError,
  emailSignIn,
  emailSignUp,
  googleSignIn,
  refreshEmailVerification,
  resendVerificationEmail,
  resetPassword,
  handleFirestoreError,
  initAuth,
  logout,
  OperationType,
} from './lib/firebase';
import {
  acknowledgeAlert,
  addRosterMember,
  bootstrapWorkspace,
  checkIsAdminUser,
  createTask,
  createTaskAlert,
  deleteAlertAdmin,
  deleteMemberAdmin,
  deleteTaskAdmin,
  importEtwinningRoadmapToProject,
  importParsedTasksBatch,
  linkTaskCalendarEvent,
  updateAlertStatusAdmin,
  updateMemberAdmin,
  updateOwnMemberProfile,
  updateProjectSettings,
  updateTaskAdmin,
  updateTaskAssignee,
} from './lib/firestoreService';
import {
  createGoogleCalendarEvent,
  deleteGoogleCalendarEvent,
  WorkspaceAuthError,
} from './lib/workspaceApi';
import {
  formatShortDate,
  getDaysPastDue,
  getTaskAlertSeverity,
  getTodayIso,
  isTaskOverdue,
} from './lib/scoring';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignedOutLanding } from './components/SignedOutLanding';
import type { EmailAuthInput } from './components/AuthCard';
import { ConfirmDialog } from './components/ConfirmDialog';
import { TaskBoardView } from './components/TaskBoardView';
import { TaskModal } from './components/TaskModal';
import { DriveImportModal } from './components/DriveImportModal';
import { CalendarView } from './components/CalendarView';
import { AlertsView } from './components/AlertsView';
import { ScoresAndTeamView } from './components/ScoresAndTeamView';
import { ReportsView } from './components/ReportsView';

const SECTION_TITLES: Record<AppSection, string> = {
  pano: 'Görev Panosu',
  takvim: 'Takvim ve Senkronizasyon',
  uyarilar: 'Gecikme Uyarıları',
  skorlar: 'Öğretmen Skorları ve Ekip',
  raporlar: 'Erasmus+ Raporlama',
};

interface PendingConfirm {
  title: string;
  description: string;
  details?: string[];
  confirmLabel: string;
  tone?: 'primary' | 'danger';
  action: () => Promise<void>;
}

function WorkspaceApp() {
  // Auth state strictly gated behind isCheckingAuth and needsAuth
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);

  // Role & bootstrap state
  const [isAdmin, setIsAdmin] = useState(false);
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [waitingForAdminProject, setWaitingForAdminProject] = useState(false);

  // Live Firestore collections
  const [project, setProject] = useState<Project | null>(null);
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [tasks, setTasks] = useState<ProjectTask[]>([]);
  const [alerts, setAlerts] = useState<TaskAlert[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // Navigation & UI overlays
  const [activeSection, setActiveSection] = useState<AppSection>('pano');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<ProjectTask | null>(null);
  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const [initialDriveFile, setInitialDriveFile] = useState<DriveFileItem | null>(null);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [importingRoadmap, setImportingRoadmap] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);

  // Project settings modal draft
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDeadline, setDraftDeadline] = useState('2026-12-31');
  const [draftAction, setDraftAction] = useState<ErasmusAction>('KA122-SCH');
  const [savingSettings, setSavingSettings] = useState(false);

  // Guard ref so automatic overdue alert dispatch runs at most once per session
  const autoScanRanRef = useRef(false);

  const showToast = (text: string, tone: 'info' | 'error' = 'info') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  // Drive/Calendar token missing or expired: keep the user signed in, just ask to reconnect.
  const handleAuthExpired = () => {
    clearAccessToken();
    setAccessToken(null);
    showToast("Google Drive ve Takvim bağlantısı gerekiyor. Üstteki “Drive ve Takvim'i bağla” düğmesini kullanın.", 'error');
  };

  const handleConnectWorkspace = async (): Promise<string | null> => {
    try {
      const token = await connectWorkspace();
      setAccessToken(token);
      showToast('Google Drive ve Takvim bağlandı.');
      return token;
    } catch (err) {
      showToast(describeAuthError(err), 'error');
      return null;
    }
  };

  // 1. Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setEmailVerified(signedInUser.emailVerified);
        setAccessToken(token);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setEmailVerified(false);
        setAccessToken(null);
        setNeedsAuth(true);
        setWorkspaceReady(false);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  // 2. Bootstrap project & membership after verified login
  const uid = user?.uid || '';
  useEffect(() => {
    if (!user || needsAuth || !emailVerified) return;
    let cancelled = false;

    const runBootstrap = async () => {
      setLoadingData(true);
      try {
        const adminFlag = await checkIsAdminUser(user);
        if (cancelled) return;
        setIsAdmin(adminFlag);

        const res = await bootstrapWorkspace(user, adminFlag, DEFAULT_PROJECT_ID);
        if (cancelled) return;
        if (!res.projectExists) {
          setWaitingForAdminProject(true);
          setWorkspaceReady(false);
          setLoadingData(false);
          return;
        }
        setWaitingForAdminProject(false);
        setWorkspaceReady(res.memberActive || adminFlag);
      } catch (err) {
        if (!cancelled) {
          showToast(
            err instanceof Error ? err.message : 'Çalışma alanı başlatılamadı.',
            'error'
          );
          setLoadingData(false);
        }
      }
    };

    runBootstrap();
    return () => {
      cancelled = true;
    };
  }, [user, needsAuth, emailVerified]);

  // 3. Attach real-time Firestore listeners once auth & membership are ready
  useEffect(() => {
    if (!workspaceReady || !uid) return;
    setLoadingData(true);

    const projectPath = `projects/${DEFAULT_PROJECT_ID}`;
    const membersPath = `projects/${DEFAULT_PROJECT_ID}/members`;
    const tasksPath = `projects/${DEFAULT_PROJECT_ID}/tasks`;
    const alertsPath = `projects/${DEFAULT_PROJECT_ID}/alerts`;

    const unsubProject = onSnapshot(
      doc(db, 'projects', DEFAULT_PROJECT_ID),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setProject({
            id: snap.id,
            title: data.title,
            description: data.description,
            targetDeadline: data.targetDeadline,
            erasmusAction: data.erasmusAction,
            ownerId: data.ownerId,
            status: data.status,
            driveSourceFileId: data.driveSourceFileId,
            driveSourceFileName: data.driveSourceFileName,
            autoAlertEnabled: data.autoAlertEnabled,
            createdAt: data.createdAt || null,
            updatedAt: data.updatedAt || null,
          });
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, projectPath)
    );

    const unsubMembers = onSnapshot(
      query(
        collection(db, 'projects', DEFAULT_PROJECT_ID, 'members'),
        where('projectId', '==', DEFAULT_PROJECT_ID),
        limit(100)
      ),
      (snap) => {
        const list: ProjectMember[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            projectId: data.projectId,
            linkedUid: data.linkedUid || '',
            displayName: data.displayName,
            branch: data.branch || '',
            school: data.school || '',
            role: data.role,
            bonusScore: Number(data.bonusScore || 0),
            active: data.active !== false,
            createdAt: data.createdAt || null,
            updatedAt: data.updatedAt || null,
          };
        });
        setMembers(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, membersPath)
    );

    const unsubTasks = onSnapshot(
      query(
        collection(db, 'projects', DEFAULT_PROJECT_ID, 'tasks'),
        where('projectId', '==', DEFAULT_PROJECT_ID),
        limit(200)
      ),
      (snap) => {
        const list: ProjectTask[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            projectId: data.projectId,
            title: data.title,
            description: data.description || '',
            workPackage: data.workPackage,
            priority: data.priority,
            status: data.status,
            assigneeId: data.assigneeId,
            assigneeName: data.assigneeName,
            startDate: data.startDate,
            dueDate: data.dueDate,
            points: Number(data.points || 30),
            progress: Number(data.progress || 0),
            deliverableNote: data.deliverableNote || '',
            completedDate: data.completedDate || '',
            calendarEventId: data.calendarEventId || '',
            createdBy: data.createdBy,
            createdAt: data.createdAt || null,
            updatedAt: data.updatedAt || null,
          };
        });
        setTasks(list);
        setLoadingData(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, tasksPath)
    );

    const unsubAlerts = onSnapshot(
      query(
        collection(db, 'projects', DEFAULT_PROJECT_ID, 'alerts'),
        where('projectId', '==', DEFAULT_PROJECT_ID),
        limit(150)
      ),
      (snap) => {
        const list: TaskAlert[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              projectId: data.projectId,
              taskId: data.taskId,
              taskTitle: data.taskTitle,
              targetMemberId: data.targetMemberId,
              targetMemberName: data.targetMemberName,
              severity: data.severity,
              daysOverdue: Number(data.daysOverdue || 0),
              message: data.message,
              status: data.status,
              channel: data.channel,
              createdBy: data.createdBy,
              createdAt: data.createdAt || null,
              updatedAt: data.updatedAt || null,
            };
          })
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis?.() || 0;
            const tb = b.createdAt?.toMillis?.() || 0;
            return tb - ta;
          });
        setAlerts(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, alertsPath)
    );

    return () => {
      unsubProject();
      unsubMembers();
      unsubTasks();
      unsubAlerts();
    };
  }, [workspaceReady, uid]);

  // 4. Guarded, one-time-per-session automatic overdue alert dispatcher for Admin
  useEffect(() => {
    if (
      !isAdmin ||
      !workspaceReady ||
      loadingData ||
      !project?.autoAlertEnabled ||
      autoScanRanRef.current ||
      tasks.length === 0 ||
      !uid
    ) {
      return;
    }

    const today = getTodayIso();
    const overdueNeedingAlert = tasks.filter((task) => {
      if (!isTaskOverdue(task, today)) return false;
      const alreadyActive = alerts.some(
        (a) => a.taskId === task.id && a.status === 'aktif'
      );
      return !alreadyActive;
    });

    autoScanRanRef.current = true;
    if (overdueNeedingAlert.length === 0) return;

    const timer = window.setTimeout(async () => {
      for (const task of overdueNeedingAlert.slice(0, 10)) {
        const daysPast = getDaysPastDue(task.dueDate, today);
        const severity = getTaskAlertSeverity(task, today) || 'gecikmis';
        await createTaskAlert(DEFAULT_PROJECT_ID, uid, {
          taskId: task.id,
          taskTitle: task.title,
          targetMemberId: task.assigneeId,
          targetMemberName: task.assigneeName,
          severity,
          daysOverdue: daysPast,
          message: `Son teslim tarihi (${formatShortDate(task.dueDate)}) ${daysPast} gün geçti. Lütfen görevi güncelleyin.`,
          channel: 'sistem_otomatik',
        });
      }
      showToast(
        `Otomatik uyarı sistemi ${Math.min(overdueNeedingAlert.length, 10)} gecikmiş görev için uyarı oluşturdu.`
      );
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [isAdmin, workspaceReady, loadingData, project?.autoAlertEnabled, tasks, alerts, uid]);

  const today = getTodayIso();
  const overdueCount = useMemo(
    () => tasks.filter((t) => isTaskOverdue(t, today)).length,
    [tasks, today]
  );
  const activeAlertsCount = useMemo(
    () => alerts.filter((a) => a.status === 'aktif').length,
    [alerts]
  );

  // Handlers
  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setEmailVerified(result.user.emailVerified);
        setNeedsAuth(false);
      }
    } catch (err) {
      setAuthNotice(describeAuthError(err));
    } finally {
      setIsSigningIn(false);
    }
  };

  // E-posta + şifre: giriş, kayıt ve şifre sıfırlama. Başarı mesajı döner, hata authNotice'e yazılır.
  const handleEmailAuth = async ({ mode, name, email, password }: EmailAuthInput): Promise<string | null> => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      if (mode === 'sifre') {
        await resetPassword(email);
        return 'Şifre yenileme bağlantısı e-postana gönderildi. Gelen kutunu (ve spam klasörünü) kontrol et.';
      }
      if (mode === 'kayit') {
        await emailSignUp(name, email, password);
        return null;
      }
      await emailSignIn(email, password);
      return null;
    } catch (err) {
      setAuthNotice(describeAuthError(err));
      return null;
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleCheckVerification = async () => {
    setVerifyBusy(true);
    setVerifyNotice(null);
    try {
      const ok = await refreshEmailVerification();
      if (ok) {
        setEmailVerified(true);
      } else {
        setVerifyNotice('E-posta henüz doğrulanmamış görünüyor. Bağlantıya tıkladıktan sonra tekrar deneyin.');
      }
    } catch (err) {
      setVerifyNotice(describeAuthError(err));
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleResendVerification = async () => {
    setVerifyBusy(true);
    setVerifyNotice(null);
    try {
      await resendVerificationEmail();
      setVerifyNotice('Doğrulama e-postası tekrar gönderildi.');
    } catch (err) {
      setVerifyNotice(describeAuthError(err));
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setNeedsAuth(true);
    setUser(null);
    setAccessToken(null);
    setWorkspaceReady(false);
    autoScanRanRef.current = false;
  };

  const handleSaveTaskAdmin = async (data: {
    id?: string;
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
  }) => {
    if (!uid) return;
    if (data.id) {
      await updateTaskAdmin(DEFAULT_PROJECT_ID, data.id, {
        title: data.title,
        description: data.description,
        workPackage: data.workPackage,
        priority: data.priority,
        status: data.status,
        assigneeId: data.assigneeId,
        assigneeName: data.assigneeName,
        startDate: data.startDate,
        dueDate: data.dueDate,
        points: data.points,
        progress: data.progress,
        deliverableNote: data.deliverableNote,
        completedDate: data.completedDate,
      });
      showToast('Görev güncellendi.');
    } else {
      await createTask(DEFAULT_PROJECT_ID, uid, {
        title: data.title,
        description: data.description,
        workPackage: data.workPackage,
        priority: data.priority,
        status: data.status,
        assigneeId: data.assigneeId,
        assigneeName: data.assigneeName,
        startDate: data.startDate,
        dueDate: data.dueDate,
        points: data.points,
      });
      showToast('Yeni görev eklendi.');
    }
  };

  const handleSaveTaskAssignee = async (
    taskId: string,
    data: {
      status: TaskStatus;
      progress: number;
      deliverableNote: string;
      completedDate: string;
    }
  ) => {
    await updateTaskAssignee(DEFAULT_PROJECT_ID, taskId, data);
    showToast('Görev durumunuz güncellendi.');
  };

  const handleQuickStatusChange = async (task: ProjectTask, nextStatus: TaskStatus) => {
    const nextProgress =
      nextStatus === 'tamamlandi'
        ? 100
        : nextStatus === 'incelemede'
          ? Math.max(85, task.progress)
          : nextStatus === 'devam_ediyor'
            ? Math.max(25, task.progress)
            : 0;
    const completedDate =
      nextStatus === 'tamamlandi' ? task.completedDate || getTodayIso() : '';

    if (isAdmin) {
      await updateTaskAdmin(DEFAULT_PROJECT_ID, task.id, {
        status: nextStatus,
        progress: nextProgress,
        completedDate,
      });
    } else {
      await updateTaskAssignee(DEFAULT_PROJECT_ID, task.id, {
        status: nextStatus,
        progress: nextProgress,
        deliverableNote: task.deliverableNote,
        completedDate,
      });
    }
  };

  const handleRequestDeleteTask = (task: ProjectTask) => {
    setPendingConfirm({
      title: 'Görevi Sil',
      description: `"${task.title}" görevini proje panosundan kalıcı olarak silmek istediğinize emin misiniz?`,
      details: [`Sorumlu: ${task.assigneeName}`, `Son tarih: ${task.dueDate}`],
      confirmLabel: 'Görevi Sil',
      tone: 'danger',
      action: async () => {
        await deleteTaskAdmin(DEFAULT_PROJECT_ID, task.id);
        showToast('Görev silindi.');
      },
    });
  };

  // Google Calendar mutating operations — ALWAYS gated behind explicit ConfirmDialog
  const handleRequestSyncTask = (task: ProjectTask) => {
    if (!accessToken) {
      handleConnectWorkspace();
      return;
    }
    if (task.calendarEventId) {
      showToast('Bu görev zaten Google Takvim ile eşitlenmiş.');
      return;
    }
    setPendingConfirm({
      title: "Google Takvim'e Etkinlik Ekle",
      description:
        'Bu görevin son teslim tarihi Google Takvim birincil takviminize otomatik hatırlatıcılı etkinlik olarak eklenecek. Onaylıyor musunuz?',
      details: [
        `Etkinlik: [Erasmus+] ${task.title}`,
        `Tarih: ${task.dueDate} (Tüm gün)`,
        `Sorumlu: ${task.assigneeName}`,
        'Hatırlatıcı: 2 gün önce e-posta, 1 gün önce bildirim',
      ],
      confirmLabel: "Takvim'e Ekle",
      tone: 'primary',
      action: async () => {
        try {
          const ev = await createGoogleCalendarEvent(
            accessToken,
            task,
            project?.title || 'Twin2Erasmus'
          );
          await linkTaskCalendarEvent(DEFAULT_PROJECT_ID, task.id, ev.id);
          showToast('Görev Google Takvim etkinliklerinize eklendi.');
        } catch (err) {
          if (err instanceof WorkspaceAuthError) {
            handleAuthExpired();
            return;
          }
          throw err;
        }
      },
    });
  };

  const handleRequestSyncAllUnsynced = (unsyncedTasks: ProjectTask[]) => {
    if (!accessToken) {
      handleConnectWorkspace();
      return;
    }
    const batch = unsyncedTasks.slice(0, 15);
    setPendingConfirm({
      title: `${batch.length} Görevi Google Takvim'e Aktar`,
      description: `Seçili ${batch.length} açık görev için birincil Google Takviminizde hatırlatıcılı etkinlikler oluşturulacak. Devam etmek istiyor musunuz?`,
      details: batch.slice(0, 5).map((t) => `${t.dueDate} — ${t.title}`),
      confirmLabel: `${batch.length} Etkinlik Oluştur`,
      tone: 'primary',
      action: async () => {
        let okCount = 0;
        for (const task of batch) {
          try {
            const ev = await createGoogleCalendarEvent(
              accessToken,
              task,
              project?.title || 'Twin2Erasmus'
            );
            await linkTaskCalendarEvent(DEFAULT_PROJECT_ID, task.id, ev.id);
            okCount += 1;
          } catch (err) {
            if (err instanceof WorkspaceAuthError) {
              handleAuthExpired();
              return;
            }
          }
        }
        showToast(`${okCount} görev Google Takvim'e başarıyla aktarıldı.`);
      },
    });
  };

  const handleRequestRemoveCalendarEvent = (task: ProjectTask) => {
    if (!accessToken || !task.calendarEventId) return;
    setPendingConfirm({
      title: 'Google Takvim Etkinliğini Sil',
      description: `"${task.title}" görevine bağlı etkinlik Google Takviminizden kalıcı olarak kaldırılacak. Onaylıyor musunuz?`,
      details: [`Tarih: ${task.dueDate}`],
      confirmLabel: 'Takvimden Kaldır',
      tone: 'danger',
      action: async () => {
        try {
          await deleteGoogleCalendarEvent(accessToken, task.calendarEventId);
          await linkTaskCalendarEvent(DEFAULT_PROJECT_ID, task.id, '');
          showToast('Etkinlik Google Takvim üzerinden kaldırıldı.');
        } catch (err) {
          if (err instanceof WorkspaceAuthError) {
            handleAuthExpired();
            return;
          }
          throw err;
        }
      },
    });
  };

  const handleExecuteConfirm = async () => {
    if (!pendingConfirm) return;
    setConfirmBusy(true);
    try {
      await pendingConfirm.action();
      setPendingConfirm(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'İşlem tamamlanamadı.',
        'error'
      );
      setPendingConfirm(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  const handleImportDriveTasks = async (
    items: ParsedPlanTask[],
    driveMeta?: { fileId: string; fileName: string }
  ) => {
    if (!uid) return;
    const count = await importParsedTasksBatch(
      DEFAULT_PROJECT_ID,
      uid,
      items,
      driveMeta
    );
    showToast(`${count} görev Google Drive çalışma programından panoya aktarıldı.`);
  };

  const handleImportOfficialRoadmap = async () => {
    if (!uid) return;
    setImportingRoadmap(true);
    try {
      const existingMemberIds = members.map((m) => m.id);
      const res = await importEtwinningRoadmapToProject(
        DEFAULT_PROJECT_ID,
        uid,
        existingMemberIds
      );
      showToast(
        res.tasksAdded === 0 && res.schoolsAdded === 0
          ? 'Yol haritasındaki tüm görevler zaten panoda.'
          : `${res.tasksAdded} eTwinning yol haritası görevi ve ${res.schoolsAdded} ortak okul ekibi panoya eklendi.`
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Yol haritası aktarılırken hata oluştu.',
        'error'
      );
    } finally {
      setImportingRoadmap(false);
    }
  };

  // Admin's first visit: if the board is empty, add the eTwinning roadmap automatically (adds only, never deletes)
  const autoRoadmapRanRef = useRef(false);
  useEffect(() => {
    if (!isAdmin || !workspaceReady || loadingData || !uid) return;
    if (tasks.length > 0 || autoRoadmapRanRef.current || importingRoadmap) return;
    autoRoadmapRanRef.current = true;
    handleImportOfficialRoadmap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, workspaceReady, loadingData, uid, tasks.length]);

  const handleDispatchAllOverdue = async (): Promise<number> => {
    if (!uid) return 0;
    const nowIso = getTodayIso();
    const candidates = tasks.filter((t) => {
      if (!isTaskOverdue(t, nowIso)) return false;
      return !alerts.some((a) => a.taskId === t.id && a.status === 'aktif');
    });

    for (const task of candidates) {
      const daysPast = getDaysPastDue(task.dueDate, nowIso);
      const severity = getTaskAlertSeverity(task, nowIso) || 'gecikmis';
      await createTaskAlert(DEFAULT_PROJECT_ID, uid, {
        taskId: task.id,
        taskTitle: task.title,
        targetMemberId: task.assigneeId,
        targetMemberName: task.assigneeName,
        severity,
        daysOverdue: daysPast,
        message: `Son teslim tarihi (${formatShortDate(task.dueDate)}) ${daysPast} gün geçti. Erasmus+ başvurusu öncesi tamamlanması bekleniyor.`,
        channel: 'sistem_otomatik',
      });
    }
    return candidates.length;
  };

  const handleSendManualAlert = async (task: ProjectTask) => {
    if (!uid) return;
    const nowIso = getTodayIso();
    const daysPast = getDaysPastDue(task.dueDate, nowIso);
    const severity = getTaskAlertSeverity(task, nowIso) || 'yaklasan';
    await createTaskAlert(DEFAULT_PROJECT_ID, uid, {
      taskId: task.id,
      taskTitle: task.title,
      targetMemberId: task.assigneeId,
      targetMemberName: task.assigneeName,
      severity,
      daysOverdue: daysPast,
      message:
        daysPast > 0
          ? `Koordinatör hatırlatması: Görev ${daysPast} gündür gecikmede. Lütfen güncel ilerleme notunu girin.`
          : `Koordinatör hatırlatması: Son teslim tarihi (${formatShortDate(task.dueDate)}) yaklaşıyor.`,
      channel: 'koordinator_uyari',
    });
  };

  const handleRequestDeleteMember = (member: ProjectMember) => {
    setPendingConfirm({
      title: 'Öğretmeni Ekipten Çıkar',
      description: `${member.displayName} kaydını proje ekibinden kaldırmak istediğinize emin misiniz?`,
      confirmLabel: 'Ekipten Çıkar',
      tone: 'danger',
      action: async () => {
        await deleteMemberAdmin(DEFAULT_PROJECT_ID, member.id);
        showToast(`${member.displayName} ekipten çıkarıldı.`);
      },
    });
  };

  const openProjectSettings = () => {
    setDraftTitle(project?.title || 'eTwinning → Erasmus+ Aralık Başvuru Hazırlığı');
    setDraftDeadline(project?.targetDeadline || '2026-12-31');
    setDraftAction(project?.erasmusAction || 'KA122-SCH');
    setSettingsModalOpen(true);
  };

  const handleSaveProjectSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await updateProjectSettings(DEFAULT_PROJECT_ID, {
        title: draftTitle,
        targetDeadline: draftDeadline,
        erasmusAction: draftAction,
      });
      setSettingsModalOpen(false);
      showToast('Proje ayarları kaydedildi.');
    } finally {
      setSavingSettings(false);
    }
  };

  // Gate 1: Auth checking
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-7 h-7 border-2 border-blue-700 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-slate-500">Oturum kontrol ediliyor...</p>
        </div>
      </div>
    );
  }

  // Gate 2: Signed-out connect screen (zero fake data)
  if (needsAuth || !user) {
    return (
      <SignedOutLanding
        onSignIn={handleSignIn}
        onEmailAuth={handleEmailAuth}
        isSigningIn={isSigningIn}
        notice={authNotice}
      />
    );
  }

  // Gate 2b: E-posta ile kayıt olan kullanıcı henüz e-postasını doğrulamadı
  if (!emailVerified) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl shadow-sm p-8 text-center space-y-4 animate-fade-in">
          <h1 className="font-display text-xl font-semibold text-slate-900">E-postanı doğrula</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            <span className="font-medium text-slate-900">{user.email}</span> adresine bir doğrulama bağlantısı gönderdik. Bağlantıya tıkladıktan sonra aşağıdaki düğmeye bas. E-posta gelmediyse spam klasörüne de bak.
          </p>
          {verifyNotice && (
            <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
              {verifyNotice}
            </p>
          )}
          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              onClick={handleCheckVerification}
              disabled={verifyBusy}
              className="h-11 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60"
            >
              Doğruladım, devam et
            </button>
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={verifyBusy}
              className="h-11 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Doğrulama e-postasını tekrar gönder
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="text-xs text-slate-500 hover:text-slate-800 pt-1"
            >
              Çıkış yap
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Gate 3: Non-admin arrived before admin created the workspace
  if (waitingForAdminProject) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
          <h1 className="font-display text-lg font-semibold text-slate-900">
            Proje Çalışma Alanı Hazırlanıyor
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Proje koordinatörünüz (Admin) çalışma alanını henüz başlatmadı. Koordinatör giriş yaptığında görev panosu sizin için otomatik açılacaktır.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              Tekrar Kontrol Et
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
            >
              Çıkış Yap
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: Array<{
    id: AppSection;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'pano', label: 'Görev Panosu', icon: LayoutDashboard, count: tasks.length },
    { id: 'takvim', label: 'Takvim', icon: Calendar },
    {
      id: 'uyarilar',
      label: 'Gecikme Uyarıları',
      icon: BellRing,
      count: overdueCount + activeAlertsCount > 0 ? Math.max(overdueCount, activeAlertsCount) : undefined,
    },
    { id: 'skorlar', label: 'Skorlar ve Ekip', icon: Trophy },
    { id: 'raporlar', label: 'Raporlama', icon: BarChart3 },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar (Desktop + Mobile Drawer) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Twin2Erasmus
          </span>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Menüyü kapat"
            className="lg:hidden p-1 text-slate-400 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-4 py-4 border-b border-slate-200">
          <p className="text-xs font-medium text-slate-500">Aktif Proje</p>
          <p className="text-sm font-semibold text-slate-900 mt-0.5 line-clamp-2 leading-snug">
            {project?.title || 'eTwinning → Erasmus+'}
          </p>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span className="font-mono-tabular">
              {project?.erasmusAction || 'KA122-SCH'}
            </span>
            {isAdmin && (
              <button
                type="button"
                onClick={openProjectSettings}
                className="inline-flex items-center gap-1 text-blue-700 hover:underline"
              >
                <Settings className="w-3 h-3" />
                Ayarlar
              </button>
            )}
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveSection(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/20'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span
                    className={`font-mono-tabular text-xs ${
                      active
                        ? 'text-blue-100'
                        : item.id === 'uyarilar' && overdueCount > 0
                          ? 'text-red-700 font-semibold'
                          : 'text-slate-400'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900 truncate">
              {user.displayName || user.email}
            </p>
            <p className="text-xs text-slate-500 truncate">
              {isAdmin ? 'Admin / Proje Koordinatörü' : 'Proje Öğretmeni'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Çıkış Yap
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left + at most 2 concise action buttons on right */}
        <header className="h-16 bg-white/80 backdrop-blur border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-6 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Menüyü aç"
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
                Erasmus+ Hazırlık
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-slate-900 truncate">
                {SECTION_TITLES[activeSection]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {!accessToken && (
              <button
                type="button"
                onClick={() => {
                  handleConnectWorkspace();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg whitespace-nowrap shrink-0"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Drive ve Takvim&apos;i bağla</span>
                <span className="md:hidden">Bağla</span>
              </button>
            )}
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={async () => {
                    if (!accessToken) {
                      const token = await handleConnectWorkspace();
                      if (!token) return;
                    }
                    setInitialDriveFile(null);
                    setDriveModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <FolderDown className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Drive&apos;dan Aktar</span>
                  <span className="sm:hidden">Drive</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingTask(null);
                    setTaskModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Görev Ekle
                </button>
              </>
            )}
          </div>
        </header>

        {/* Live Overdue Alert Banner (when overdue tasks exist and user isn't already on uyarilar) */}
        {overdueCount > 0 && activeSection !== 'uyarilar' && (
          <div className="bg-red-50 border-b border-red-200 px-4 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="flex items-center gap-2 text-xs text-red-800">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span>
                <strong className="font-mono-tabular">{overdueCount}</strong> görev son teslim tarihini geçti. Aralık başvurusu öncesi gecikmeleri inceleyin.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('uyarilar')}
              className="text-xs font-semibold text-red-800 hover:underline whitespace-nowrap"
            >
              Uyarı Merkezini Aç
            </button>
          </div>
        )}

        {/* Toast feedback */}
        {toast && (
          <div className="px-4 lg:px-8 pt-4 no-print">
            <div
              className={`text-xs px-4 py-2.5 rounded-lg border flex items-center justify-between ${
                toast.tone === 'error'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-blue-50 border-blue-200 text-blue-900'
              }`}
            >
              <span>{toast.text}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Bildirimi kapat"
                className="ml-4 opacity-70 hover:opacity-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Active View */}
        <main key={activeSection} className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto animate-fade-in">
          {activeSection === 'pano' && (
            <TaskBoardView
              project={project}
              tasks={tasks}
              members={members}
              accessToken={accessToken}
              isAdmin={isAdmin}
              currentUid={uid}
              loading={loadingData}
              importingRoadmap={importingRoadmap}
              onAuthExpired={handleAuthExpired}
              onAddTask={() => {
                setEditingTask(null);
                setTaskModalOpen(true);
              }}
              onEditTask={(task) => {
                setEditingTask(task);
                setTaskModalOpen(true);
              }}
              onDeleteTask={handleRequestDeleteTask}
              onQuickStatusChange={handleQuickStatusChange}
              onSyncCalendar={handleRequestSyncTask}
              onOpenDriveImport={(file) => {
                setInitialDriveFile(file || null);
                setDriveModalOpen(true);
              }}
              onImportOfficialRoadmap={handleImportOfficialRoadmap}
            />
          )}

          {activeSection === 'takvim' && (
            <CalendarView
              project={project}
              tasks={tasks}
              accessToken={accessToken}
              isAdmin={isAdmin}
              currentUid={uid}
              onAuthExpired={handleAuthExpired}
              onRequestSyncTask={handleRequestSyncTask}
              onRequestSyncAllUnsynced={handleRequestSyncAllUnsynced}
              onRequestRemoveCalendarEvent={handleRequestRemoveCalendarEvent}
            />
          )}

          {activeSection === 'uyarilar' && (
            <AlertsView
              project={project}
              tasks={tasks}
              alerts={alerts}
              isAdmin={isAdmin}
              currentUid={uid}
              onToggleAutoAlert={async (enabled) => {
                await updateProjectSettings(DEFAULT_PROJECT_ID, {
                  autoAlertEnabled: enabled,
                });
                showToast(
                  enabled
                    ? 'Otomatik gecikme uyarı motoru açıldı.'
                    : 'Otomatik gecikme uyarı motoru duraklatıldı.'
                );
              }}
              onDispatchAllOverdue={handleDispatchAllOverdue}
              onSendManualAlert={handleSendManualAlert}
              onAcknowledgeAlert={async (alertId) => {
                await acknowledgeAlert(DEFAULT_PROJECT_ID, alertId);
                showToast('Uyarı okundu olarak işaretlendi.');
              }}
              onResolveAlert={async (alertId) => {
                await updateAlertStatusAdmin(DEFAULT_PROJECT_ID, alertId, 'cozuldu');
                showToast('Uyarı çözüldü olarak kapatıldı.');
              }}
              onDeleteAlert={async (alertId) => {
                await deleteAlertAdmin(DEFAULT_PROJECT_ID, alertId);
                showToast('Uyarı kaydı silindi.');
              }}
            />
          )}

          {activeSection === 'skorlar' && (
            <ScoresAndTeamView
              members={members}
              tasks={tasks}
              isAdmin={isAdmin}
              currentUid={uid}
              onAddRosterMember={async (input) => {
                await addRosterMember(DEFAULT_PROJECT_ID, input);
                showToast(`${input.displayName} proje ekibine eklendi.`);
              }}
              onUpdateMemberAdmin={async (memberId, updates) => {
                await updateMemberAdmin(DEFAULT_PROJECT_ID, memberId, updates, uid);
                showToast('Üye bilgileri güncellendi.');
              }}
              onUpdateOwnProfile={async (updates) => {
                await updateOwnMemberProfile(DEFAULT_PROJECT_ID, uid, updates);
              }}
              onDeleteMember={handleRequestDeleteMember}
            />
          )}

          {activeSection === 'raporlar' && (
            <ReportsView
              project={project}
              members={members}
              tasks={tasks}
              alerts={alerts}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <TaskModal
        open={taskModalOpen}
        task={editingTask}
        isAdmin={isAdmin}
        currentUid={uid}
        members={members}
        onClose={() => setTaskModalOpen(false)}
        onSaveAdmin={handleSaveTaskAdmin}
        onSaveAssignee={handleSaveTaskAssignee}
      />

      <DriveImportModal
        open={driveModalOpen}
        initialFile={initialDriveFile}
        accessToken={accessToken}
        members={members}
        currentUid={uid}
        currentDisplayName={user.displayName || 'Koordinatör'}
        onAuthExpired={handleAuthExpired}
        onClose={() => {
          setDriveModalOpen(false);
          setInitialDriveFile(null);
        }}
        onImportTasks={handleImportDriveTasks}
      />

      <ConfirmDialog
        open={pendingConfirm !== null}
        title={pendingConfirm?.title || ''}
        description={pendingConfirm?.description || ''}
        details={pendingConfirm?.details}
        confirmLabel={pendingConfirm?.confirmLabel || 'Onayla'}
        tone={pendingConfirm?.tone || 'primary'}
        busy={confirmBusy}
        onConfirm={handleExecuteConfirm}
        onCancel={() => setPendingConfirm(null)}
      />

      {/* Project Settings Modal (Admin Only) */}
      {settingsModalOpen && isAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-lg">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Erasmus+ Proje Ayarları
              </h2>
              <button
                type="button"
                onClick={() => setSettingsModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveProjectSettings} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Proje Adı
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Erasmus+ Eylem Türü
                  </label>
                  <select
                    value={draftAction}
                    onChange={(e) => setDraftAction(e.target.value as ErasmusAction)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="KA122-SCH">KA122-SCH (Kısa Dönem)</option>
                    <option value="KA210-SCH">KA210-SCH (Küçük Ölçekli)</option>
                    <option value="KA220-SCH">KA220-SCH (İşbirliği)</option>
                    <option value="KA121-SCH">KA121-SCH (Akredite)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Başvuru Hedef Tarihi
                  </label>
                  <input
                    type="date"
                    required
                    value={draftDeadline}
                    onChange={(e) => setDraftDeadline(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setSettingsModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-50"
                >
                  {savingSettings ? 'Kaydediliyor...' : 'Ayarları Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
