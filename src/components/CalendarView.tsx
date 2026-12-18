import { useEffect, useMemo, useState } from 'react';
import {
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  TASK_STATUS_LABELS,
  WORK_PACKAGE_SHORT,
  type CalendarEventItem,
  type Project,
  type ProjectTask,
} from '../types';
import {
  downloadTasksAsIcs,
  listCalendarEvents,
  WorkspaceAuthError,
} from '../lib/workspaceApi';
import { formatTurkishDate, getTodayIso, isTaskOverdue } from '../lib/scoring';

interface CalendarViewProps {
  project: Project | null;
  tasks: ProjectTask[];
  accessToken: string | null;
  isAdmin: boolean;
  currentUid: string;
  onAuthExpired: () => void;
  onRequestSyncTask: (task: ProjectTask) => void;
  onRequestSyncAllUnsynced: (unsyncedTasks: ProjectTask[]) => void;
  onRequestRemoveCalendarEvent: (task: ProjectTask) => void;
}

const WEEKDAYS_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

export function CalendarView({
  project,
  tasks,
  accessToken,
  isAdmin,
  currentUid,
  onAuthExpired,
  onRequestSyncTask,
  onRequestSyncAllUnsynced,
  onRequestRemoveCalendarEvent,
}: CalendarViewProps) {
  const today = getTodayIso();
  const initialDate = useMemo(() => {
    const [y, m] = (project?.targetDeadline || today).split('-').map(Number);
    return { year: y || 2026, month: (m || 12) - 1 };
  }, [project?.targetDeadline, today]);

  const [viewYear, setViewYear] = useState(initialDate.year);
  const [viewMonth, setViewMonth] = useState(initialDate.month);
  const [selectedDay, setSelectedDay] = useState<string>(today);
  const [googleEvents, setGoogleEvents] = useState<CalendarEventItem[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [calendarError, setCalendarError] = useState<string | null>(null);

  const monthRange = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1);
    const last = new Date(viewYear, viewMonth + 1, 0);
    const toIso = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
    return {
      startIso: toIso(first),
      endIso: toIso(last),
      daysInMonth: last.getDate(),
      // Monday = 0 ... Sunday = 6
      firstWeekday: (first.getDay() + 6) % 7,
      monthTitle: first.toLocaleDateString('tr-TR', {
        month: 'long',
        year: 'numeric',
      }),
    };
  }, [viewYear, viewMonth]);

  const loadGoogleEvents = async () => {
    if (!accessToken) return;
    setLoadingEvents(true);
    setCalendarError(null);
    try {
      const items = await listCalendarEvents(
        accessToken,
        monthRange.startIso,
        monthRange.endIso
      );
      setGoogleEvents(items);
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        onAuthExpired();
        return;
      }
      setCalendarError(
        err instanceof Error ? err.message : 'Google Takvim etkinlikleri alınamadı.'
      );
    } finally {
      setLoadingEvents(false);
    }
  };

  useEffect(() => {
    loadGoogleEvents();
  }, [accessToken, monthRange.startIso, monthRange.endIso]);

  const calendarCells = useMemo(() => {
    const cells: Array<{ iso: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < monthRange.firstWeekday; i++) {
      cells.push({ iso: null, dayNum: null });
    }
    for (let day = 1; day <= monthRange.daysInMonth; day++) {
      const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(
        day
      ).padStart(2, '0')}`;
      cells.push({ iso, dayNum: day });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ iso: null, dayNum: null });
    }
    return cells;
  }, [monthRange, viewYear, viewMonth]);

  const tasksByDate = useMemo(() => {
    const map: Record<string, ProjectTask[]> = {};
    for (const t of tasks) {
      if (!map[t.dueDate]) map[t.dueDate] = [];
      map[t.dueDate].push(t);
    }
    return map;
  }, [tasks]);

  const eventsByDate = useMemo(() => {
    const map: Record<string, CalendarEventItem[]> = {};
    for (const ev of googleEvents) {
      const dateStr = (ev.start.date || ev.start.dateTime || '').slice(0, 10);
      if (!dateStr) continue;
      if (!map[dateStr]) map[dateStr] = [];
      map[dateStr].push(ev);
    }
    return map;
  }, [googleEvents]);

  const unsyncedEligibleTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          !t.calendarEventId &&
          t.status !== 'tamamlandi' &&
          (isAdmin || t.assigneeId === currentUid)
      ),
    [tasks, isAdmin, currentUid]
  );

  const selectedDayTasks = tasksByDate[selectedDay] || [];
  const selectedDayEvents = eventsByDate[selectedDay] || [];

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="Önceki ay"
              className="p-2 hover:bg-slate-50 text-slate-600 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-4 py-1.5 text-sm font-display font-semibold text-slate-900 capitalize min-w-[150px] text-center">
              {monthRange.monthTitle}
            </span>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Sonraki ay"
              className="p-2 hover:bg-slate-50 text-slate-600 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              const [y, m] = today.split('-').map(Number);
              setViewYear(y);
              setViewMonth(m - 1);
              setSelectedDay(today);
            }}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            Bugün
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadGoogleEvents}
            disabled={loadingEvents}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingEvents ? 'animate-spin' : ''}`} />
            Google Takvim Yenile
          </button>

          <button
            type="button"
            onClick={() =>
              downloadTasksAsIcs(
                tasks,
                project?.title || 'eTwinning Erasmus+ Projesi'
              )
            }
            disabled={tasks.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            .ics İndir
          </button>

          {unsyncedEligibleTasks.length > 0 && (
            <button
              type="button"
              onClick={() => onRequestSyncAllUnsynced(unsyncedEligibleTasks)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              {unsyncedEligibleTasks.length} Görevi Google Takvim&apos;e Aktar
            </button>
          )}
        </div>
      </div>

      {calendarError && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          {calendarError}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Monthly Grid */}
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
            {WEEKDAYS_TR.map((dayName) => (
              <div
                key={dayName}
                className="py-2.5 px-2 text-center text-xs font-medium text-slate-500"
              >
                {dayName}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
            {calendarCells.map((cell, idx) => {
              if (!cell.iso) {
                return <div key={idx} className="min-h-[104px] bg-slate-50/60" />;
              }
              const dayTasks = tasksByDate[cell.iso] || [];
              const dayEvents = eventsByDate[cell.iso] || [];
              const isToday = cell.iso === today;
              const isSelected = cell.iso === selectedDay;
              const isTargetDeadline = cell.iso === project?.targetDeadline;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDay(cell.iso!)}
                  className={`min-h-[104px] p-2 text-left flex flex-col justify-between transition-colors ${
                    isSelected
                      ? 'bg-blue-50/70 ring-1 ring-inset ring-blue-600'
                      : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span
                      className={`font-mono-tabular text-xs font-semibold ${
                        isToday
                          ? 'text-blue-700 underline underline-offset-4'
                          : 'text-slate-700'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    {isTargetDeadline && (
                      <span className="text-[10px] font-semibold text-blue-700 truncate">
                        Başvuru
                      </span>
                    )}
                  </div>

                  <div className="mt-1.5 space-y-1 w-full">
                    {dayTasks.slice(0, 2).map((t) => {
                      const overdue = isTaskOverdue(t, today);
                      return (
                        <div
                          key={t.id}
                          className={`text-[11px] leading-tight truncate px-1.5 py-0.5 rounded ${
                            overdue
                              ? 'bg-red-50 text-red-800 font-medium'
                              : t.status === 'tamamlandi'
                                ? 'bg-emerald-50 text-emerald-800'
                                : 'bg-blue-50 text-blue-900'
                          }`}
                        >
                          {t.title}
                        </div>
                      );
                    })}
                    {dayTasks.length > 2 && (
                      <p className="text-[10px] text-slate-500 px-1 font-mono-tabular">
                        +{dayTasks.length - 2} görev daha
                      </p>
                    )}
                    {dayEvents.length > 0 && (
                      <p className="text-[10px] text-slate-500 px-1 truncate">
                        Takvim: {dayEvents.length} etkinlik
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Agenda Drawer */}
        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="pb-3 border-b border-slate-200">
            <p className="text-xs text-slate-500">Seçili Gün Özeti</p>
            <h3 className="font-display text-base font-semibold text-slate-900 mt-0.5">
              {formatTurkishDate(selectedDay)}
            </h3>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-slate-700">
              Proje Görev Teslimleri ({selectedDayTasks.length})
            </h4>
            {selectedDayTasks.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                Bu tarihte teslimi planlanan proje görevi yok.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
                {selectedDayTasks.map((task) => {
                  const overdue = isTaskOverdue(task, today);
                  const canSync = isAdmin || task.assigneeId === currentUid;
                  return (
                    <div key={task.id} className="py-3 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-slate-900 leading-snug">
                          {task.title}
                        </p>
                        <span className="font-mono-tabular text-xs text-slate-500 shrink-0">
                          {task.points}p
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {task.assigneeName} · {WORK_PACKAGE_SHORT[task.workPackage]} ·{' '}
                        <span
                          className={
                            overdue
                              ? 'text-red-700 font-medium'
                              : task.status === 'tamamlandi'
                                ? 'text-emerald-700 font-medium'
                                : 'text-slate-700'
                          }
                        >
                          {overdue ? 'Gecikti' : TASK_STATUS_LABELS[task.status]}
                        </span>
                      </p>

                      {canSync && (
                        <div className="pt-1 flex items-center gap-3">
                          {task.calendarEventId ? (
                            <>
                              <span className="text-xs text-emerald-700 font-medium">
                                Google Takvim&apos;e aktarıldı
                              </span>
                              <button
                                type="button"
                                onClick={() => onRequestRemoveCalendarEvent(task)}
                                className="inline-flex items-center gap-1 text-xs text-red-700 hover:underline"
                              >
                                <Trash2 className="w-3 h-3" />
                                Takvimden Kaldır
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onRequestSyncTask(task)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                            >
                              <CalendarPlus className="w-3.5 h-3.5" />
                              Google Takvim&apos;e Ekle
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-slate-700">
              Google Takvim Etkinlikleriniz ({selectedDayEvents.length})
            </h4>
            {loadingEvents ? (
              <div className="h-16 bg-slate-100 rounded-lg animate-pulse" />
            ) : selectedDayEvents.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                Bu gün için Google Takvim kaydı bulunmuyor.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
                {selectedDayEvents.map((ev) => (
                  <div key={ev.id} className="py-2.5 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-900 truncate">
                        {ev.summary || '(Başlıksız Etkinlik)'}
                      </p>
                      {ev.start.dateTime && (
                        <p className="text-[11px] font-mono-tabular text-slate-500 mt-0.5">
                          {new Date(ev.start.dateTime).toLocaleTimeString('tr-TR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      )}
                    </div>
                    {ev.htmlLink && (
                      <a
                        href={ev.htmlLink}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="Google Takvimde aç"
                        className="text-slate-400 hover:text-blue-700 p-1 shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
