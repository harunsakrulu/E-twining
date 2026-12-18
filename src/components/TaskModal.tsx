import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  WORK_PACKAGE_LABELS,
  type ProjectMember,
  type ProjectTask,
  type TaskPriority,
  type TaskStatus,
  type WorkPackage,
} from '../types';
import { addDaysIso, getTodayIso } from '../lib/scoring';

interface TaskModalProps {
  open: boolean;
  task: ProjectTask | null;
  isAdmin: boolean;
  currentUid: string;
  members: ProjectMember[];
  onClose: () => void;
  onSaveAdmin: (data: {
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
  }) => Promise<void>;
  onSaveAssignee: (
    taskId: string,
    data: {
      status: TaskStatus;
      progress: number;
      deliverableNote: string;
      completedDate: string;
    }
  ) => Promise<void>;
}

export function TaskModal({
  open,
  task,
  isAdmin,
  currentUid,
  members,
  onClose,
  onSaveAdmin,
  onSaveAssignee,
}: TaskModalProps) {
  const activeMembers = members.filter((m) => m.active);
  const today = getTodayIso();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [workPackage, setWorkPackage] = useState<WorkPackage>('hazirlik');
  const [priority, setPriority] = useState<TaskPriority>('orta');
  const [status, setStatus] = useState<TaskStatus>('bekliyor');
  const [assigneeId, setAssigneeId] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [dueDate, setDueDate] = useState(addDaysIso(today, 5));
  const [points, setPoints] = useState(40);
  const [progress, setProgress] = useState(0);
  const [deliverableNote, setDeliverableNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (task) {
      setTitle(task.title);
      setDescription(task.description);
      setWorkPackage(task.workPackage);
      setPriority(task.priority);
      setStatus(task.status);
      setAssigneeId(task.assigneeId);
      setStartDate(task.startDate);
      setDueDate(task.dueDate);
      setPoints(task.points);
      setProgress(task.progress);
      setDeliverableNote(task.deliverableNote);
    } else {
      const defaultAssignee = activeMembers[0]?.id || currentUid;
      setTitle('');
      setDescription('');
      setWorkPackage('hazirlik');
      setPriority('orta');
      setStatus('bekliyor');
      setAssigneeId(defaultAssignee);
      setStartDate(today);
      setDueDate(addDaysIso(today, 5));
      setPoints(40);
      setProgress(0);
      setDeliverableNote('');
    }
  }, [open, task, currentUid]);

  if (!open) return null;

  const isLockedForTeacher = !isAdmin && task?.status === 'tamamlandi';

  const handleStatusChange = (nextStatus: TaskStatus) => {
    setStatus(nextStatus);
    if (nextStatus === 'tamamlandi') setProgress(100);
    else if (nextStatus === 'incelemede' && progress < 80) setProgress(85);
    else if (nextStatus === 'devam_ediyor' && progress === 0) setProgress(25);
    else if (nextStatus === 'bekliyor') setProgress(0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isAdmin) {
      if (title.trim().length < 2) {
        setError('Görev başlığı en az 2 karakter olmalıdır.');
        return;
      }
      if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(startDate) || !BLUEPRINT_LIMITS.DATE_PATTERN.test(dueDate)) {
        setError('Geçerli başlangıç ve bitiş tarihi seçin.');
        return;
      }
      if (!assigneeId) {
        setError('Sorumlu öğretmen seçmelisiniz.');
        return;
      }
    }

    setSaving(true);
    try {
      const completedDate =
        status === 'tamamlandi' ? task?.completedDate || getTodayIso() : '';
      if (isAdmin) {
        const chosen = members.find((m) => m.id === assigneeId);
        await onSaveAdmin({
          id: task?.id,
          title: title.trim(),
          description: description.trim(),
          workPackage,
          priority,
          status,
          assigneeId,
          assigneeName: chosen?.displayName || task?.assigneeName || 'Öğretmen',
          startDate,
          dueDate,
          points: Number(points),
          progress: status === 'tamamlandi' ? 100 : Number(progress),
          deliverableNote: deliverableNote.trim(),
          completedDate,
        });
      } else if (task) {
        await onSaveAssignee(task.id, {
          status,
          progress: status === 'tamamlandi' ? 100 : Number(progress),
          deliverableNote: deliverableNote.trim(),
          completedDate,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kaydedilirken bir hata oluştu.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 shadow-lg my-8">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              {task
                ? isAdmin
                  ? 'Görevi Düzenle'
                  : 'Görev Durumunu Güncelle'
                : 'Yeni Görev Ekle'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAdmin
                ? 'Admin yetkisiyle öğretmen ataması, son tarih ve puan değeri belirleyebilirsiniz.'
                : 'Size atanan görevin ilerleme oranını ve çıktı notunu buradan güncelleyebilirsiniz.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-md transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {isAdmin ? (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Görev Başlığı
                </label>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.TASK_TITLE_MAX}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Örn: eTwinning kalite etiketi çıktılarının Erasmus+ ihtiyaç analizine aktarılması"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Erasmus+ İş Paketi
                  </label>
                  <select
                    value={workPackage}
                    onChange={(e) => setWorkPackage(e.target.value as WorkPackage)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  >
                    {(Object.keys(WORK_PACKAGE_LABELS) as WorkPackage[]).map((wp) => (
                      <option key={wp} value={wp}>
                        {WORK_PACKAGE_LABELS[wp]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Sorumlu Öğretmen
                  </label>
                  <select
                    value={assigneeId}
                    onChange={(e) => setAssigneeId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  >
                    {activeMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.displayName} {m.branch ? `(${m.branch})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Başlangıç Tarihi
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Son Teslim Tarihi
                  </label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Görev Puanı (10–200)
                  </label>
                  <input
                    type="number"
                    min={BLUEPRINT_LIMITS.TASK_POINTS_MIN}
                    max={BLUEPRINT_LIMITS.TASK_POINTS_MAX}
                    step={5}
                    value={points}
                    onChange={(e) => setPoints(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Öncelik
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  >
                    {(Object.keys(TASK_PRIORITY_LABELS) as TaskPriority[]).map((p) => (
                      <option key={p} value={p}>
                        {TASK_PRIORITY_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Durum
                  </label>
                  <select
                    value={status}
                    onChange={(e) => handleStatusChange(e.target.value as TaskStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  >
                    {(Object.keys(TASK_STATUS_LABELS) as TaskStatus[]).map((s) => (
                      <option key={s} value={s}>
                        {TASK_STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Görev Açıklaması / Beklenen Çıktı
                </label>
                <textarea
                  rows={3}
                  maxLength={BLUEPRINT_LIMITS.TASK_DESC_MAX}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Görev kapsamı, gerekli belgeler veya Erasmus+ başvuru formundaki ilgili bölüm..."
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </>
          ) : (
            <div className="pb-3 border-b border-slate-200 space-y-1">
              <p className="text-sm font-semibold text-slate-900">{task?.title}</p>
              <p className="text-xs text-slate-500">
                {task ? WORK_PACKAGE_LABELS[task.workPackage] : ''} · Son tarih:{' '}
                <span className="font-mono-tabular text-slate-700">{task?.dueDate}</span> ·{' '}
                <span className="font-mono-tabular text-slate-700">{task?.points} puan</span>
              </p>
              {task?.description && (
                <p className="text-sm text-slate-600 pt-2">{task.description}</p>
              )}
            </div>
          )}

          {task && (
            <>
              {!isAdmin && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Görev Durumu
                  </label>
                  <select
                    disabled={isLockedForTeacher}
                    value={status}
                    onChange={(e) => handleStatusChange(e.target.value as TaskStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                  >
                    {(Object.keys(TASK_STATUS_LABELS) as TaskStatus[]).map((s) => (
                      <option key={s} value={s}>
                        {TASK_STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1.5">
                  <span>İlerleme Oranı</span>
                  <span className="font-mono-tabular text-slate-900">%{progress}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  disabled={isLockedForTeacher}
                  value={progress}
                  onChange={(e) => setProgress(Number(e.target.value))}
                  className="w-full accent-blue-700"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Öğretmen Teslim / İlerleme Notu
                </label>
                <textarea
                  rows={2}
                  disabled={isLockedForTeacher}
                  maxLength={BLUEPRINT_LIMITS.TASK_NOTE_MAX}
                  value={deliverableNote}
                  onChange={(e) => setDeliverableNote(e.target.value)}
                  placeholder="Hazırlanan belge bağlantısı, tamamlanan alt adımlar veya koordinatöre not..."
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </>
          )}

          {isLockedForTeacher && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              Bu görev tamamlandı olarak kilitlenmiştir. Değişiklik gerekiyorsa proje koordinatöründen yeniden açmasını isteyebilirsiniz.
            </p>
          )}

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              İptal
            </button>
            {!isLockedForTeacher && (
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
              >
                {saving ? 'Kaydediliyor...' : task ? 'Değişiklikleri Kaydet' : 'Görevi Ekle'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
