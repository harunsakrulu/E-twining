import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Send,
  Trash2,
} from 'lucide-react';
import {
  ALERT_SEVERITY_LABELS,
  ALERT_STATUS_LABELS,
  WORK_PACKAGE_SHORT,
  type Project,
  type ProjectTask,
  type TaskAlert,
} from '../types';
import {
  formatShortDate,
  getDaysPastDue,
  getTaskAlertSeverity,
  getTodayIso,
} from '../lib/scoring';

interface AlertsViewProps {
  project: Project | null;
  tasks: ProjectTask[];
  alerts: TaskAlert[];
  isAdmin: boolean;
  currentUid: string;
  onToggleAutoAlert: (enabled: boolean) => Promise<void>;
  onDispatchAllOverdue: () => Promise<number>;
  onSendManualAlert: (task: ProjectTask) => Promise<void>;
  onAcknowledgeAlert: (alertId: string) => Promise<void>;
  onResolveAlert: (alertId: string) => Promise<void>;
  onDeleteAlert: (alertId: string) => Promise<void>;
}

export function AlertsView({
  project,
  tasks,
  alerts,
  isAdmin,
  currentUid,
  onToggleAutoAlert,
  onDispatchAllOverdue,
  onSendManualAlert,
  onAcknowledgeAlert,
  onResolveAlert,
  onDeleteAlert,
}: AlertsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'aktif' | 'goruldu' | 'cozuldu'>('all');
  const [dispatching, setDispatching] = useState(false);
  const [sendingTaskId, setSendingTaskId] = useState<string | null>(null);
  const [browserNotifState, setBrowserNotifState] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const today = getTodayIso();

  const riskTasks = useMemo(() => {
    return tasks
      .map((task) => {
        const severity = getTaskAlertSeverity(task, today);
        if (!severity) return null;
        return {
          task,
          severity,
          daysPastDue: getDaysPastDue(task.dueDate, today),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.daysPastDue - a.daysPastDue);
  }, [tasks, today]);

  const overdueRiskTasks = riskTasks.filter((r) => r.daysPastDue > 0);

  const filteredAlerts = useMemo(() => {
    return alerts.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      return true;
    });
  }, [alerts, statusFilter]);

  const handleEnableBrowserNotifications = async () => {
    if (typeof Notification === 'undefined') return;
    const permission = await Notification.requestPermission();
    setBrowserNotifState(permission);
    if (permission === 'granted' && overdueRiskTasks.length > 0) {
      new Notification('Twin2Erasmus Gecikme Uyarısı', {
        body: `Şu anda gecikmiş ${overdueRiskTasks.length} proje görevi bulunuyor.`,
      });
    }
  };

  const handleDispatchAll = async () => {
    setDispatching(true);
    setBannerMessage(null);
    try {
      const count = await onDispatchAllOverdue();
      setBannerMessage(
        count > 0
          ? `${count} geciken görev için otomatik uyarı kaydı oluşturuldu.`
          : 'Geciken tüm görevler için zaten aktif uyarı kaydı mevcut.'
      );
      if (
        count > 0 &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        new Notification('Twin2Erasmus Otomatik Uyarı', {
          body: `${count} geciken görev için öğretmen uyarıları gönderildi.`,
        });
      }
    } finally {
      setDispatching(false);
    }
  };

  const handleSendSingle = async (task: ProjectTask) => {
    setSendingTaskId(task.id);
    setBannerMessage(null);
    try {
      await onSendManualAlert(task);
      setBannerMessage(`"${task.title}" görevi için ${task.assigneeName} adına uyarı gönderildi.`);
    } finally {
      setSendingTaskId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Control Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Otomatik Gecikme ve Son Tarih Uyarı Sistemi
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Son teslim tarihi geçen görevler sistem tarafından anlık taranır; koordinatör ve sorumlu öğretmenler için takip edilebilir uyarı kayıtları üretilir.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {browserNotifState !== 'unsupported' && browserNotifState !== 'granted' && (
            <button
              type="button"
              onClick={handleEnableBrowserNotifications}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
            >
              <Bell className="w-3.5 h-3.5" />
              Masaüstü Bildirimlerini Aç
            </button>
          )}

          {isAdmin && (
            <>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none px-3 py-2 border border-slate-200 rounded-lg bg-slate-50">
                <input
                  type="checkbox"
                  checked={project?.autoAlertEnabled ?? true}
                  onChange={(e) => onToggleAutoAlert(e.target.checked)}
                  className="accent-blue-700 rounded"
                />
                Otomatik Uyarı Motoru
              </label>

              <button
                type="button"
                onClick={handleDispatchAll}
                disabled={dispatching || overdueRiskTasks.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
              >
                <BellRing className="w-3.5 h-3.5" />
                {dispatching
                  ? 'Kontrol Ediliyor...'
                  : `Gecikenler İçin Uyarı Oluştur (${overdueRiskTasks.length})`}
              </button>
            </>
          )}
        </div>
      </div>

      {bannerMessage && (
        <div className="text-xs text-blue-900 bg-blue-50 border border-blue-200 rounded-lg px-4 py-3">
          {bannerMessage}
        </div>
      )}

      {/* Live Overdue & Approaching Radar */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Anlık Risk Radarı (Geciken ve Son 3 Gün İçindeki Görevler)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Görev son tarihleri bugünün tarihiyle (<span className="font-mono-tabular">{today}</span>) canlı karşılaştırılır.
            </p>
          </div>
          <span className="font-mono-tabular text-xs font-semibold text-slate-700">
            {riskTasks.length} görev
          </span>
        </div>

        {riskTasks.length === 0 ? (
          <div className="p-8 text-center">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-900">
              Gecikmiş veya acil risk taşıyan görev bulunmuyor
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Tüm açık görevler belirlenen zaman çizelgesine uygun ilerliyor.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {riskTasks.map(({ task, severity, daysPastDue }) => {
              const hasActiveAlert = alerts.some(
                (a) => a.taskId === task.id && a.status === 'aktif'
              );
              const isOverdue = daysPastDue > 0;
              return (
                <div
                  key={task.id}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs">
                      {isOverdue ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                      ) : (
                        <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      )}
                      <span
                        className={`font-semibold ${
                          isOverdue ? 'text-red-700' : 'text-amber-700'
                        }`}
                      >
                        {ALERT_SEVERITY_LABELS[severity]}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="font-mono-tabular text-slate-600">
                        {isOverdue
                          ? `${daysPastDue} gün gecikme`
                          : daysPastDue === 0
                            ? 'Son gün bugün'
                            : `${Math.abs(daysPastDue)} gün kaldı`}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500">
                        Son tarih: {formatShortDate(task.dueDate)}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 mt-1 truncate">
                      {task.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Sorumlu: <span className="text-slate-800 font-medium">{task.assigneeName}</span> ·{' '}
                      {WORK_PACKAGE_SHORT[task.workPackage]} · İlerleme:{' '}
                      <span className="font-mono-tabular">%{task.progress}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {hasActiveAlert && (
                      <span className="text-xs text-slate-500">Aktif uyarı mevcut</span>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleSendSingle(task)}
                        disabled={sendingTaskId === task.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-white border border-blue-200 hover:bg-blue-50 rounded-lg whitespace-nowrap disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {sendingTaskId === task.id ? 'Gönderiliyor...' : 'Hatırlatma Gönder'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Persistent Alert History Log */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Gönderilen Uyarı Kayıtları ({alerts.length})
          </h3>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'aktif', 'goruldu', 'cozuldu'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st === 'all' ? 'Tümü' : ALERT_STATUS_LABELS[st]}
              </button>
            ))}
          </div>
        </div>

        {filteredAlerts.length === 0 ? (
          <p className="p-8 text-center text-xs text-slate-500">
            Seçili filtreye uygun uyarı kaydı bulunmuyor.
          </p>
        ) : (
          <div className="divide-y divide-slate-200">
            {filteredAlerts.map((alert) => {
              const isTargetUser = alert.targetMemberId === currentUid;
              const createdLabel = alert.createdAt?.toDate
                ? alert.createdAt.toDate().toLocaleString('tr-TR', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '';

              return (
                <div
                  key={alert.id}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`font-semibold ${
                          alert.severity === 'kritik_gecikme' || alert.severity === 'gecikmis'
                            ? 'text-red-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {ALERT_SEVERITY_LABELS[alert.severity]}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-700 font-medium">
                        {alert.targetMemberName}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span
                        className={
                          alert.status === 'cozuldu'
                            ? 'text-emerald-700 font-medium'
                            : alert.status === 'goruldu'
                              ? 'text-blue-700 font-medium'
                              : 'text-red-700 font-medium'
                        }
                      >
                        {ALERT_STATUS_LABELS[alert.status]}
                      </span>
                      {createdLabel && (
                        <>
                          <span className="text-slate-400">·</span>
                          <span className="font-mono-tabular text-slate-400">
                            {createdLabel}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-sm font-medium text-slate-900 mt-1">
                      {alert.taskTitle}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">{alert.message}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isTargetUser && alert.status === 'aktif' && (
                      <button
                        type="button"
                        onClick={() => onAcknowledgeAlert(alert.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Okudum
                      </button>
                    )}
                    {isAdmin && alert.status !== 'cozuldu' && (
                      <button
                        type="button"
                        onClick={() => onResolveAlert(alert.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-white border border-emerald-200 hover:bg-emerald-50 rounded-lg whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Çözüldü İşaretle
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => onDeleteAlert(alert.id)}
                        title="Uyarıyı Sil"
                        className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
