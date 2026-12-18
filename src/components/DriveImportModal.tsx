import { useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  FileText,
  FolderSearch,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import {
  WORK_PACKAGE_SHORT,
  type DriveFileItem,
  type ParsedPlanTask,
  type ProjectMember,
  type WorkPackage,
} from '../types';
import {
  listDriveFiles,
  parseWorkPlanText,
  readDriveFileContent,
  WorkspaceAuthError,
} from '../lib/workspaceApi';

interface DriveImportModalProps {
  open: boolean;
  initialFile?: DriveFileItem | null;
  accessToken: string | null;
  members: ProjectMember[];
  currentUid: string;
  currentDisplayName: string;
  onAuthExpired: () => void;
  onClose: () => void;
  onImportTasks: (
    items: ParsedPlanTask[],
    driveMeta?: { fileId: string; fileName: string }
  ) => Promise<void>;
}

const MIME_LABELS: Record<string, string> = {
  'application/vnd.google-apps.document': 'Google Doküman',
  'application/vnd.google-apps.spreadsheet': 'Google E-Tablo',
  'application/vnd.google-apps.presentation': 'Google Slayt',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word (.docx)',
  'application/pdf': 'PDF',
  'text/csv': 'CSV Tablo',
  'text/plain': 'Metin Dosyası',
};

export function DriveImportModal({
  open,
  initialFile = null,
  accessToken,
  members,
  currentUid,
  currentDisplayName,
  onAuthExpired,
  onClose,
  onImportTasks,
}: DriveImportModalProps) {
  const [mode, setMode] = useState<'drive' | 'paste'>('drive');
  const [searchQuery, setSearchQuery] = useState('');
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [readingFileId, setReadingFileId] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<DriveFileItem | null>(null);
  const [rawText, setRawText] = useState('');
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [parsedTasks, setParsedTasks] = useState<ParsedPlanTask[]>([]);
  const [importing, setImporting] = useState(false);

  const activeMembers = members.filter((m) => m.active);
  const fallbackAssigneeId = activeMembers[0]?.id || currentUid;
  const fallbackAssigneeName = activeMembers[0]?.displayName || currentDisplayName;

  const fetchFiles = async (queryText = searchQuery) => {
    if (!accessToken) {
      setError("Google Drive bağlı değil. Üstteki “Drive ve Takvim'i bağla” düğmesini kullanın.");
      return;
    }
    setLoadingFiles(true);
    setError(null);
    try {
      const list = await listDriveFiles(accessToken, queryText);
      setFiles(list);
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        onAuthExpired();
        return;
      }
      setError(err instanceof Error ? err.message : 'Drive dosyaları listelenemedi.');
    } finally {
      setLoadingFiles(false);
    }
  };

  useEffect(() => {
    if (open && accessToken) {
      setParsedTasks([]);
      setSelectedFile(null);
      setWarning(null);
      setError(null);
      setMode('drive');
      fetchFiles('');
      if (initialFile) {
        void handleSelectDriveFile(initialFile);
      }
    }
  }, [open, accessToken, initialFile?.id]);

  if (!open) return null;

  const handleSelectDriveFile = async (file: DriveFileItem) => {
    if (!accessToken) return;
    setReadingFileId(file.id);
    setSelectedFile(file);
    setError(null);
    setWarning(null);
    try {
      const res = await readDriveFileContent(accessToken, file);
      if (res.warning) {
        setWarning(res.warning);
        setParsedTasks([]);
        setMode('paste');
      } else {
        setRawText(res.text);
        const extracted = parseWorkPlanText(
          res.text,
          res.isCsv,
          activeMembers,
          fallbackAssigneeId,
          fallbackAssigneeName
        );
        if (extracted.length === 0) {
          setWarning(
            'Dosya okundu ancak otomatik görev satırı ayrıştırılamadı. Metni aşağıda düzenleyip tekrar ayrıştırabilirsiniz.'
          );
          setMode('paste');
        }
        setParsedTasks(extracted);
      }
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        onAuthExpired();
        return;
      }
      setError(err instanceof Error ? err.message : 'Dosya içeriği okunamadı.');
    } finally {
      setReadingFileId(null);
    }
  };

  const handleParsePastedText = () => {
    setError(null);
    setWarning(null);
    const isCsvLike = rawText.includes(';') || (rawText.includes(',') && rawText.split('\n').length > 2);
    const extracted = parseWorkPlanText(
      rawText,
      isCsvLike,
      activeMembers,
      fallbackAssigneeId,
      fallbackAssigneeName
    );
    if (extracted.length === 0) {
      setError('Ayrıştırılacak geçerli görev satırı bulunamadı. Her satıra bir görev yazın.');
      return;
    }
    setParsedTasks(extracted);
  };

  const updateParsedItem = (
    tempId: string,
    patch: Partial<ParsedPlanTask>
  ) => {
    setParsedTasks((prev) =>
      prev.map((item) => (item.tempId === tempId ? { ...item, ...patch } : item))
    );
  };

  const selectedCount = parsedTasks.filter((t) => t.selected).length;

  const handleConfirmImport = async () => {
    if (selectedCount === 0) return;
    setImporting(true);
    setError(null);
    try {
      await onImportTasks(
        parsedTasks,
        selectedFile ? { fileId: selectedFile.id, fileName: selectedFile.name } : undefined
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Görevler panoya aktarılamadı.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-5xl w-full p-6 shadow-lg my-6 max-h-[90vh] flex flex-col">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 shrink-0">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Google Drive&apos;dan eTwinning Çalışma Programı Aktar
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Drive&apos;a yüklediğiniz eTwinning çalışma programını seçin; görevler, son tarihler ve iş paketleri otomatik ayrıştırılıp panoya aktarılır.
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

        <div className="flex items-center justify-between gap-4 py-3 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('drive')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'drive'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Google Drive Dosyalarım
            </button>
            <button
              type="button"
              onClick={() => setMode('paste')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'paste'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Metin / Tablo Yapıştır
            </button>
          </div>

          {selectedFile && (
            <div className="flex items-center gap-2 text-xs text-slate-600 truncate">
              <span className="truncate font-medium text-slate-900">
                Seçili: {selectedFile.name}
              </span>
              {selectedFile.webViewLink && (
                <a
                  href={selectedFile.webViewLink}
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-700 hover:underline inline-flex items-center gap-1 shrink-0"
                >
                  Drive&apos;da Aç
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto py-4 space-y-5">
          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
              {error}
            </div>
          )}

          {warning && (
            <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
              {warning}
            </div>
          )}

          {mode === 'drive' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        fetchFiles(searchQuery);
                      }
                    }}
                    placeholder="Drive'da ara (örn: etwinning, çalışma programı, erasmus)..."
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => fetchFiles(searchQuery)}
                  disabled={loadingFiles}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingFiles ? 'animate-spin' : ''}`} />
                  Ara / Yenile
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('etwinning');
                    fetchFiles('etwinning');
                  }}
                  className="px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
                >
                  eTwinning Filtrele
                </button>
              </div>

              {loadingFiles ? (
                <div className="space-y-2 py-4">
                  {[1, 2, 3, 4].map((row) => (
                    <div
                      key={row}
                      className="h-11 bg-slate-100 rounded-lg animate-pulse"
                    />
                  ))}
                </div>
              ) : files.length === 0 ? (
                <div className="border border-slate-200 rounded-lg p-8 text-center">
                  <FolderSearch className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-900">
                    Aramanızla eşleşen Google Drive dosyası bulunamadı
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Arama kelimesini temizleyip tüm son dosyalarınızı listeleyebilir veya çalışma programını &quot;Metin / Tablo Yapıştır&quot; sekmesinden aktarabilirsiniz.
                  </p>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 max-h-60 overflow-y-auto">
                  {files.map((file) => {
                    const isReading = readingFileId === file.id;
                    const isSelected = selectedFile?.id === file.id;
                    const mimeLabel = MIME_LABELS[file.mimeType] || 'Belge';
                    const modDate = file.modifiedTime
                      ? new Date(file.modifiedTime).toLocaleDateString('tr-TR', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })
                      : '';
                    return (
                      <div
                        key={file.id}
                        className={`flex items-center justify-between gap-4 px-4 py-2.5 text-sm transition-colors ${
                          isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate">{file.name}</p>
                            <p className="text-xs text-slate-500">
                              {mimeLabel}
                              {modDate ? ` · Güncelleme: ${modDate}` : ''}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSelectDriveFile(file)}
                          disabled={readingFileId !== null}
                          className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                        >
                          {isReading ? 'Okunuyor...' : 'Programı Oku'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {mode === 'paste' && (
            <div className="space-y-3">
              <label className="block text-xs font-medium text-slate-700">
                Çalışma Programı İçeriği (Her satır bir görev olacak şekilde; tarih ve öğretmen adı içeriyorsa otomatik algılanır)
              </label>
              <textarea
                rows={6}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={`Örnek:\n1. eTwinning ihtiyaç analizi ve mevcut çıktıları derleme - 21.12.2026\n2. Ortak okul OID profillerinin tamamlanması - 23.12.2026\n3. Erasmus+ bütçe ve hareketlilik planının hazırlanması - 27.12.2026`}
                className="w-full px-3.5 py-2.5 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              <button
                type="button"
                onClick={handleParsePastedText}
                className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
              >
                Görevleri Ayrıştır ve Önizle
              </button>
            </div>
          )}

          {parsedTasks.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Ayrıştırılan Görevler ({selectedCount} / {parsedTasks.length} seçili)
                </h3>
                <span className="text-xs text-slate-500">
                  Aktarmadan önce başlık, iş paketi, öğretmen ve tarihleri düzenleyebilirsiniz.
                </span>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-3 w-10">Seç</th>
                      <th className="py-2.5 px-3 min-w-[220px]">Görev Başlığı</th>
                      <th className="py-2.5 px-3 min-w-[140px]">İş Paketi</th>
                      <th className="py-2.5 px-3 min-w-[140px]">Sorumlu</th>
                      <th className="py-2.5 px-3 w-36">Son Tarih</th>
                      <th className="py-2.5 px-3 w-20 text-right">Puan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {parsedTasks.map((item) => (
                      <tr key={item.tempId} className="hover:bg-slate-50">
                        <td className="py-2 px-3">
                          <input
                            type="checkbox"
                            checked={item.selected}
                            onChange={(e) =>
                              updateParsedItem(item.tempId, { selected: e.target.checked })
                            }
                            className="rounded border-slate-300 accent-blue-700"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            value={item.title}
                            onChange={(e) =>
                              updateParsedItem(item.tempId, { title: e.target.value })
                            }
                            className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <select
                            value={item.workPackage}
                            onChange={(e) =>
                              updateParsedItem(item.tempId, {
                                workPackage: e.target.value as WorkPackage,
                              })
                            }
                            className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                          >
                            {(Object.keys(WORK_PACKAGE_SHORT) as WorkPackage[]).map((wp) => (
                              <option key={wp} value={wp}>
                                {WORK_PACKAGE_SHORT[wp]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 px-3">
                          <select
                            value={item.assigneeId}
                            onChange={(e) => {
                              const found = activeMembers.find((m) => m.id === e.target.value);
                              updateParsedItem(item.tempId, {
                                assigneeId: e.target.value,
                                assigneeName: found?.displayName || fallbackAssigneeName,
                              });
                            }}
                            className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                          >
                            {activeMembers.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.displayName}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="date"
                            value={item.dueDate}
                            onChange={(e) =>
                              updateParsedItem(item.tempId, { dueDate: e.target.value })
                            }
                            className="w-full px-2 py-1 text-xs font-mono-tabular border border-slate-200 rounded bg-white"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            min={10}
                            max={200}
                            step={5}
                            value={item.points}
                            onChange={(e) =>
                              updateParsedItem(item.tempId, { points: Number(e.target.value) })
                            }
                            className="w-16 px-2 py-1 text-xs font-mono-tabular text-right border border-slate-200 rounded bg-white"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-4 pt-4 border-t border-slate-200 shrink-0">
          <span className="text-xs text-slate-500">
            İçe aktarılan görevler anlık olarak tüm öğretmenlerin panosunda görünür.
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              Kapat
            </button>
            <button
              type="button"
              onClick={handleConfirmImport}
              disabled={selectedCount === 0 || importing}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              {importing
                ? 'Aktarılıyor...'
                : `${selectedCount} Görevi Panoya Aktar`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
