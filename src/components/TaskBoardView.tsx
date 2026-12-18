import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  CalendarPlus,
  CheckCircle2,
  Clock,
  FileText,
  FolderDown,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  WORK_PACKAGE_SHORT,
  type DriveFileItem,
  type Project,
  type ProjectMember,
  type ProjectTask,
  type TaskStatus,
  type WorkPackage,
} from '../types';
import {
  formatShortDate,
  getDaysPastDue,
  getTodayIso,
  isTaskApproaching,
  isTaskOverdue,
} from '../lib/scoring';
import { listDriveFiles, WorkspaceAuthError } from '../lib/workspaceApi';
import { PARTNER_SCHOOLS } from '../data/etwinningRoadmap';

interface TaskBoardViewProps {
  project: Project | null;
  tasks: ProjectTask[];
  members: ProjectMember[];
  accessToken: string | null;
  isAdmin: boolean;
  currentUid: string;
  loading: boolean;
  importingRoadmap: boolean;
  onAuthExpired: () => void;
  onAddTask: () => void;
  onEditTask: (task: ProjectTask) => void;
  onDeleteTask: (task: ProjectTask) => void;
  onQuickStatusChange: (task: ProjectTask, nextStatus: TaskStatus) => Promise<void>;
  onSyncCalendar: (task: ProjectTask) => void;
  onOpenDriveImport: (initialFile?: DriveFileItem) => void;
  onImportOfficialRoadmap: () => Promise<void>;
}

const COLUMNS: TaskStatus[] = ['bekliyor', 'devam_ediyor', 'incelemede', 'tamamlandi'];

export function TaskBoardView({
  project,
  tasks,
  members,
  accessToken,
  isAdmin,
  currentUid,
  loading,
  importingRoadmap,
  onAuthExpired,
  onAddTask,
  onEditTask,
  onDeleteTask,
  onQuickStatusChange,
  onSyncCalendar,
  onOpenDriveImport,
  onImportOfficialRoadmap,
}: TaskBoardViewProps) {
  const [viewMode, setViewMode] = useState<'board' | 'table'>('board');
  const [search, setSearch] = useState('');
  const [filterWorkPackage, setFilterWorkPackage] = useState<string>('all');
  const [filterAssignee, setFilterAssignee] = useState<string>('all');
  const [filterTiming, setFilterTiming] = useState<'all' | 'overdue' | 'mine'>('all');
  const [suggestedDriveFiles, setSuggestedDriveFiles] = useState<DriveFileItem[]>([]);
  const [loadingDriveSuggestions, setLoadingDriveSuggestions] = useState(false);

  useEffect(() => {
    if (!isAdmin || loading || tasks.length > 0 || !accessToken) return;
    let cancelled = false;
    setLoadingDriveSuggestions(true);
    listDriveFiles(accessToken, '')
      .then((allFiles) => {
        if (cancelled) return;
        const prioritized = [...allFiles].sort((a, b) => {
          const score = (name: string) =>
            /(twin|erasmus|çalışma|calisma|program|plan|takvim)/i.test(name) ? 1 : 0;
          return score(b.name) - score(a.name);
        });
        setSuggestedDriveFiles(prioritized.slice(0, 5));
      })
      .catch((err) => {
        if (!cancelled && err instanceof WorkspaceAuthError) {
          onAuthExpired();
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDriveSuggestions(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, loading, tasks.length, accessToken]);

  const today = getTodayIso();

  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.status === 'tamamlandi').length;
    const overdue = tasks.filter((t) => isTaskOverdue(t, today)).length;
    const inReview = tasks.filter((t) => t.status === 'incelemede').length;
    const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;
    const daysToDeadline = project?.targetDeadline
      ? -getDaysPastDue(project.targetDeadline, today)
      : 0;
    return { total, completed, overdue, inReview, completionPct, daysToDeadline };
  }, [tasks, project, today]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR');
    return tasks.filter((t) => {
      if (filterWorkPackage !== 'all' && t.workPackage !== filterWorkPackage) return false;
      if (filterAssignee !== 'all' && t.assigneeId !== filterAssignee) return false;
      if (filterTiming === 'overdue' && !isTaskOverdue(t, today)) return false;
      if (filterTiming === 'mine' && t.assigneeId !== currentUid) return false;
      if (
        q &&
        !t.title.toLocaleLowerCase('tr-TR').includes(q) &&
        !t.assigneeName.toLocaleLowerCase('tr-TR').includes(q) &&
        !t.description.toLocaleLowerCase('tr-TR').includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [tasks, search, filterWorkPackage, filterAssignee, filterTiming, today, currentUid]);

  const canModifyTask = (task: ProjectTask) => {
    if (isAdmin) return true;
    return task.assigneeId === currentUid && task.status !== 'tamamlandi';
  };

  const renderDeadlineMeta = (task: ProjectTask) => {
    if (task.status === 'tamamlandi') {
      return (
        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          Teslim: {formatShortDate(task.completedDate || task.dueDate)}
        </span>
      );
    }
    const pastDue = getDaysPastDue(task.dueDate, today);
    if (pastDue > 0) {
      return (
        <span className="inline-flex items-center gap-1 text-red-700 font-semibold">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          {pastDue} gün gecikti ({formatShortDate(task.dueDate)})
        </span>
      );
    }
    if (isTaskApproaching(task, today)) {
      return (
        <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          {pastDue === 0 ? 'Son gün bugün' : `${Math.abs(pastDue)} gün kaldı`} ({formatShortDate(task.dueDate)})
        </span>
      );
    }
    return (
      <span className="text-slate-600 font-mono-tabular">
        Son: {formatShortDate(task.dueDate)}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Strip — 4-column flat institutional summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Erasmus+ Hazırlık Oranı</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono-tabular text-2xl font-semibold text-slate-900">
              %{stats.completionPct}
            </span>
            <span className="text-xs text-slate-500 font-mono-tabular">
              {stats.completed} / {stats.total} görev
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-700 transition-all duration-300"
              style={{ width: `${stats.completionPct}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Geciken Görevler</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span
              className={`font-mono-tabular text-2xl font-semibold ${
                stats.overdue > 0 ? 'text-red-700' : 'text-emerald-700'
              }`}
            >
              {stats.overdue}
            </span>
            <span className="text-xs text-slate-500">
              {stats.overdue > 0 ? 'Otomatik uyarı aktif' : 'Gecikme yok'}
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">İnceleme Bekleyen</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono-tabular text-2xl font-semibold text-slate-900">
              {stats.inReview}
            </span>
            <span className="text-xs text-slate-500">Koordinatör onayı</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            Başvuru Hedefi ({project?.erasmusAction || 'KA122-SCH'})
          </p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono-tabular text-2xl font-semibold text-slate-900">
              {stats.daysToDeadline >= 0 ? `${stats.daysToDeadline} gün` : 'Süre doldu'}
            </span>
            <span className="text-xs text-slate-500 font-mono-tabular">
              {project?.targetDeadline ? formatShortDate(project.targetDeadline) : '31 Ara'}
            </span>
          </div>
        </div>
      </div>

      {/* Partner Schools & Student Cohorts Strip (57 students across Groups A–D) */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <h2 className="font-display text-xs font-semibold text-slate-900">
            Ortak Okullar ve Öğrenci Grupları (Ulysses &amp; Partenope · İtalya–Türkiye)
          </h2>
          <span className="font-mono-tabular text-xs text-slate-500">
            4 Ortak Okul · 57 Öğrenci · Hazırlık + 6 Aşama
          </span>
        </div>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PARTNER_SCHOOLS.map((school) => (
            <div key={school.id} className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate" title={school.name}>
                {school.name}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {school.groupLabel} · <span className="font-mono-tabular text-slate-700">{school.studentCount} öğrenci</span> · {school.ageRange}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Filter & View Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Görev veya öğretmen ara..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <select
            aria-label="İş paketi filtresi"
            value={filterWorkPackage}
            onChange={(e) => setFilterWorkPackage(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg"
          >
            <option value="all">Tüm İş Paketleri</option>
            {(Object.keys(WORK_PACKAGE_SHORT) as WorkPackage[]).map((wp) => (
              <option key={wp} value={wp}>
                {WORK_PACKAGE_SHORT[wp]}
              </option>
            ))}
          </select>

          <select
            aria-label="Öğretmen filtresi"
            value={filterAssignee}
            onChange={(e) => setFilterAssignee(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg"
          >
            <option value="all">Tüm Öğretmenler</option>
            {members
              .filter((m) => m.active)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.displayName}
                </option>
              ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setFilterTiming('all')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filterTiming === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tümü
            </button>
            <button
              type="button"
              onClick={() => setFilterTiming('overdue')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filterTiming === 'overdue'
                  ? 'bg-white text-red-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Gecikenler ({stats.overdue})
            </button>
            <button
              type="button"
              onClick={() => setFilterTiming('mine')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filterTiming === 'mine'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bana Atananlar
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('board')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'board'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Pano
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'table'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            Tablo
          </button>
        </div>
      </div>

      {/* Empty State with 1-Click Official Roadmap + Live Drive Auto-Detected Files */}
      {tasks.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 lg:p-10 space-y-6">
          <div className="text-center">
            <h2 className="font-display text-base font-semibold text-slate-900">
              eTwinning Ortak Çalışma Yol Haritası Aktarıma Hazır
            </h2>
            <p className="text-sm text-slate-600 max-w-xl mx-auto mt-1.5">
              Paylaştığınız 4 ortak okullu (İtalya–Türkiye, Grup A–D) ve 23 adımlı çalışma programını tek tıkla panoya aktarabilir, Google Drive&apos;dan farklı bir belge okuyabilir veya manuel görev ekleyebilirsiniz.
            </p>
            {isAdmin && (
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onImportOfficialRoadmap}
                  disabled={importingRoadmap}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
                >
                  <BookOpenCheck className="w-4 h-4" />
                  {importingRoadmap
                    ? '23 Adım Aktarılıyor...'
                    : 'eTwinning Yol Haritasını Panoya Aktar (23 Adım)'}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenDriveImport()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  <FolderDown className="w-4 h-4" />
                  Google Drive&apos;dan Dosya Seç
                </button>
                <button
                  type="button"
                  onClick={onAddTask}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  Manuel Görev Ekle
                </button>
              </div>
            )}
          </div>

          {isAdmin && (loadingDriveSuggestions || suggestedDriveFiles.length > 0) && (
            <div className="pt-6 border-t border-slate-200 max-w-2xl mx-auto">
              <h3 className="font-display text-xs font-semibold text-slate-700 mb-3">
                Google Drive Hesabınızda Bulunan Son / İlgili Dosyalar
              </h3>
              {loadingDriveSuggestions ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((row) => (
                    <div key={row} className="h-11 bg-slate-100 rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : (
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                  {suggestedDriveFiles.map((file) => (
                    <div
                      key={file.id}
                      className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm hover:bg-slate-50"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                        <span className="font-medium text-slate-900 truncate">
                          {file.name}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenDriveImport(file)}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md whitespace-nowrap shrink-0"
                      >
                        Programı Oku ve Aktar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ) : viewMode === 'board' ? (
        /* Kanban Board View */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-start">
          {COLUMNS.map((colStatus) => {
            const colTasks = filteredTasks
              .filter((t) => t.status === colStatus)
              .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
            return (
              <div key={colStatus} className="space-y-3">
                <div className="flex items-center justify-between px-1 pb-2 border-b border-slate-200">
                  <h3 className="font-display text-sm font-semibold text-slate-900">
                    {TASK_STATUS_LABELS[colStatus]}
                  </h3>
                  <span className="font-mono-tabular text-xs font-medium text-slate-500">
                    {colTasks.length}
                  </span>
                </div>

                {colTasks.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center border border-dashed border-slate-200 rounded-xl">
                    Bu aşamada görev yok
                  </p>
                ) : (
                  <div className="space-y-3">
                    {colTasks.map((task) => {
                      const overdue = isTaskOverdue(task, today);
                      const editable = canModifyTask(task);
                      return (
                        <article
                          key={task.id}
                          className={`bg-white border rounded-xl p-4 transition-colors ${
                            overdue
                              ? 'border-red-300 hover:border-red-400'
                              : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs text-slate-500">
                              {WORK_PACKAGE_SHORT[task.workPackage] || task.workPackage} · {TASK_PRIORITY_LABELS[task.priority]}
                            </p>
                            <span className="font-mono-tabular text-xs font-semibold text-slate-700 shrink-0">
                              {task.points}p
                            </span>
                          </div>

                          <h4 className="mt-1.5 text-sm font-semibold text-slate-900 leading-snug">
                            {task.title}
                          </h4>

                          {task.description && (
                            <p className="mt-1 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                              {task.description}
                            </p>
                          )}

                          <div className="mt-3 pt-3 border-t border-slate-100 space-y-2 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-slate-700 font-medium truncate">
                                {task.assigneeName}
                              </span>
                              <span className="font-mono-tabular text-slate-500">
                                %{task.progress}
                              </span>
                            </div>

                            <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full ${
                                  overdue
                                    ? 'bg-red-600'
                                    : task.status === 'tamamlandi'
                                      ? 'bg-emerald-600'
                                      : 'bg-blue-700'
                                }`}
                                style={{ width: `${task.progress}%` }}
                              />
                            </div>

                            <div className="pt-1">{renderDeadlineMeta(task)}</div>

                            {task.deliverableNote && (
                              <p className="text-xs text-slate-500 italic truncate">
                                Not: {task.deliverableNote}
                              </p>
                            )}
                          </div>

                          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                            {editable ? (
                              <select
                                aria-label="Durumu değiştir"
                                value={task.status}
                                onChange={(e) =>
                                  onQuickStatusChange(task, e.target.value as TaskStatus)
                                }
                                className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-2 py-1"
                              >
                                {COLUMNS.map((s) => (
                                  <option key={s} value={s}>
                                    {TASK_STATUS_LABELS[s]}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="text-xs text-slate-400">
                                {task.status === 'tamamlandi' ? 'Kilitli' : 'Salt okunur'}
                              </span>
                            )}

                            <div className="flex items-center gap-1">
                              {(isAdmin || task.assigneeId === currentUid) && (
                                <button
                                  type="button"
                                  onClick={() => onSyncCalendar(task)}
                                  title={
                                    task.calendarEventId
                                      ? 'Google Takvim ile eşitlendi'
                                      : "Google Takvim'e ekle"
                                  }
                                  className={`p-1.5 rounded-md transition-colors ${
                                    task.calendarEventId
                                      ? 'text-emerald-700 hover:bg-emerald-50'
                                      : 'text-slate-500 hover:text-blue-700 hover:bg-slate-100'
                                  }`}
                                >
                                  <CalendarPlus className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {editable && (
                                <button
                                  type="button"
                                  onClick={() => onEditTask(task)}
                                  title="Düzenle"
                                  className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteTask(task)}
                                  title="Sil"
                                  className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* High-Density Table View */
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-3 px-4">Görev</th>
                <th className="py-3 px-4">İş Paketi</th>
                <th className="py-3 px-4">Sorumlu</th>
                <th className="py-3 px-4">Zamanlama</th>
                <th className="py-3 px-4">Durum</th>
                <th className="py-3 px-4 text-right">İlerleme</th>
                <th className="py-3 px-4 text-right">Puan</th>
                <th className="py-3 px-4 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredTasks.map((task) => {
                const editable = canModifyTask(task);
                return (
                  <tr key={task.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 max-w-xs">
                      <p className="font-medium text-slate-900 truncate">{task.title}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {TASK_PRIORITY_LABELS[task.priority]} öncelik
                        {task.deliverableNote ? ` · ${task.deliverableNote}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {WORK_PACKAGE_SHORT[task.workPackage] || task.workPackage}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-800 whitespace-nowrap">
                      {task.assigneeName}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      {renderDeadlineMeta(task)}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      {editable ? (
                        <select
                          value={task.status}
                          onChange={(e) =>
                            onQuickStatusChange(task, e.target.value as TaskStatus)
                          }
                          className="text-xs border border-slate-200 rounded-md px-2 py-1 bg-white"
                        >
                          {COLUMNS.map((s) => (
                            <option key={s} value={s}>
                              {TASK_STATUS_LABELS[s]}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-slate-700 font-medium">
                          {TASK_STATUS_LABELS[task.status]}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono-tabular text-right text-slate-700">
                      %{task.progress}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono-tabular text-right font-semibold text-slate-900">
                      {task.points}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {(isAdmin || task.assigneeId === currentUid) && (
                          <button
                            type="button"
                            onClick={() => onSyncCalendar(task)}
                            title="Google Takvim'e Aktar"
                            className={`p-1.5 rounded-md ${
                              task.calendarEventId
                                ? 'text-emerald-700 hover:bg-emerald-50'
                                : 'text-slate-500 hover:text-blue-700 hover:bg-slate-100'
                            }`}
                          >
                            <CalendarPlus className="w-4 h-4" />
                          </button>
                        )}
                        {editable && (
                          <button
                            type="button"
                            onClick={() => onEditTask(task)}
                            title="Düzenle"
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => onDeleteTask(task)}
                            title="Sil"
                            className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
