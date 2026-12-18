import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Printer } from 'lucide-react';
import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  WORK_PACKAGE_LABELS,
  type Project,
  type ProjectMember,
  type ProjectTask,
  type TaskAlert,
} from '../types';
import {
  computeTeacherScores,
  computeWorkPackageSummaries,
  formatTurkishDate,
  getTodayIso,
  isTaskOverdue,
} from '../lib/scoring';

interface ReportsViewProps {
  project: Project | null;
  members: ProjectMember[];
  tasks: ProjectTask[];
  alerts: TaskAlert[];
}

export function ReportsView({
  project,
  members,
  tasks,
  alerts,
}: ReportsViewProps) {
  const today = getTodayIso();

  const summary = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.status === 'tamamlandi').length;
    const overdue = tasks.filter((t) => isTaskOverdue(t, today)).length;
    const inProgress = tasks.filter(
      (t) => t.status === 'devam_ediyor' || t.status === 'incelemede'
    ).length;
    const pending = tasks.filter((t) => t.status === 'bekliyor').length;
    const avgProgress =
      total > 0
        ? Math.round(tasks.reduce((acc, t) => acc + t.progress, 0) / total)
        : 0;
    const activeAlerts = alerts.filter((a) => a.status === 'aktif').length;
    return { total, completed, overdue, inProgress, pending, avgProgress, activeAlerts };
  }, [tasks, alerts, today]);

  const workPackages = useMemo(
    () => computeWorkPackageSummaries(tasks, today),
    [tasks, today]
  );

  const teacherScores = useMemo(
    () => computeTeacherScores(members, tasks, today),
    [members, tasks, today]
  );

  const teacherChartData = useMemo(
    () =>
      teacherScores.slice(0, 10).map((row) => ({
        name: row.member.displayName.split(' ')[0],
        fullName: row.member.displayName,
        skor: row.totalScore,
        tamamlanan: row.completedCount,
      })),
    [teacherScores]
  );

  const handleExportCsv = () => {
    const headers = [
      'Görev Başlığı',
      'İş Paketi',
      'Sorumlu Öğretmen',
      'Öncelik',
      'Durum',
      'Başlangıç',
      'Son Tarih',
      'Tamamlanma Tarihi',
      'İlerleme (%)',
      'Puan',
      'Gecikme Durumu',
      'Teslim Notu',
    ];

    const escapeCell = (v: string | number) => {
      const s = String(v ?? '');
      if (/[";,\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
      return s;
    };

    const rows = tasks.map((t) => [
      t.title,
      WORK_PACKAGE_LABELS[t.workPackage] || t.workPackage,
      t.assigneeName,
      TASK_PRIORITY_LABELS[t.priority],
      TASK_STATUS_LABELS[t.status],
      t.startDate,
      t.dueDate,
      t.completedDate || '-',
      t.progress,
      t.points,
      isTaskOverdue(t, today) ? 'Gecikmiş' : 'Normal',
      t.deliverableNote || '',
    ]);

    const csv =
      '\uFEFF' +
      [headers, ...rows].map((row) => row.map(escapeCell).join(';')).join('\r\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `erasmus-hazirlik-raporu-${today}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Report Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Rapor Tarihi: <span className="font-mono-tabular">{formatTurkishDate(today)}</span> ·{' '}
            {project?.erasmusAction || 'KA122-SCH'} · Hedef Başvuru:{' '}
            <span className="font-mono-tabular">
              {project?.targetDeadline ? formatTurkishDate(project.targetDeadline) : '31 Ara 2026'}
            </span>
          </p>
          <h2 className="font-display text-xl font-bold text-slate-900 mt-1">
            {project?.title || 'eTwinning → Erasmus+ Hazırlık Durum Raporu'}
          </h2>
          {project?.driveSourceFileName && (
            <p className="text-xs text-slate-500 mt-1">
              Kaynak Google Drive Programı: <span className="font-medium text-slate-700">{project.driveSourceFileName}</span>
            </p>
          )}
        </div>

        <div className="flex items-center gap-2.5 no-print">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={tasks.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Excel / CSV İndir
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Raporu Yazdır / PDF
          </button>
        </div>
      </div>

      {/* Executive Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Toplam Görev</p>
          <p className="font-mono-tabular text-2xl font-semibold text-slate-900 mt-1">
            {summary.total}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Tamamlanan</p>
          <p className="font-mono-tabular text-2xl font-semibold text-emerald-700 mt-1">
            {summary.completed}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Süren / İncelemede</p>
          <p className="font-mono-tabular text-2xl font-semibold text-blue-700 mt-1">
            {summary.inProgress}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Geciken Görev</p>
          <p className="font-mono-tabular text-2xl font-semibold text-red-700 mt-1">
            {summary.overdue}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Ortalama İlerleme</p>
          <p className="font-mono-tabular text-2xl font-semibold text-slate-900 mt-1">
            %{summary.avgProgress}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-sm font-semibold text-slate-900 mb-1">
            İş Paketlerine Göre Tamamlanma (%)
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Erasmus+ başvuru bölümlerinin hazırlık düzeyleri
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={workPackages}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickFormatter={(v) => `%${v}`}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={120}
                  tick={{ fontSize: 11, fill: '#334155' }}
                />
                <Tooltip
                  formatter={(value) => [`%${value}`, 'Tamamlanma']}
                  contentStyle={{
                    borderRadius: '8px',
                    borderColor: '#cbd5e1',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="completionRate" fill="#1d4ed8" radius={[0, 4, 4, 0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-sm font-semibold text-slate-900 mb-1">
            Öğretmen Performans Skorları
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Zamanında teslim ve erken tamamlama puanları dahil net skor dağılımı
          </p>
          {teacherChartData.length === 0 ? (
            <p className="text-xs text-slate-500 py-16 text-center">
              Grafik için henüz öğretmen kaydı yok.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={teacherChartData}
                  margin={{ top: 4, right: 16, left: 0, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#334155' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    formatter={(value) => [`${value} puan`, 'Toplam Skor']}
                    contentStyle={{
                      borderRadius: '8px',
                      borderColor: '#cbd5e1',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="skor" fill="#0f172a" radius={[4, 4, 0, 0]} barSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Work Package Detailed Breakdown Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            İş Paketi Bazlı Detaylı Hazırlık Özeti
          </h3>
        </div>
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
              <th className="py-3 px-4">Erasmus+ İş Paketi</th>
              <th className="py-3 px-4 text-right">Toplam Görev</th>
              <th className="py-3 px-4 text-right">Tamamlanan</th>
              <th className="py-3 px-4 text-right">Geciken</th>
              <th className="py-3 px-4 text-right">Hazırlık Oranı</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm">
            {workPackages.map((wp) => (
              <tr key={wp.key}>
                <td className="py-3 px-4 font-medium text-slate-900">
                  {WORK_PACKAGE_LABELS[wp.key]}
                </td>
                <td className="py-3 px-4 text-right font-mono-tabular text-xs text-slate-700">
                  {wp.total}
                </td>
                <td className="py-3 px-4 text-right font-mono-tabular text-xs text-emerald-700 font-medium">
                  {wp.completed}
                </td>
                <td className="py-3 px-4 text-right font-mono-tabular text-xs">
                  <span className={wp.overdue > 0 ? 'text-red-700 font-semibold' : 'text-slate-400'}>
                    {wp.overdue}
                  </span>
                </td>
                <td className="py-3 px-4 text-right font-mono-tabular text-xs font-semibold text-slate-900">
                  %{wp.completionRate}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
