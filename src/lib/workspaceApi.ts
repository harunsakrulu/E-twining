import {
  WORK_PACKAGE_LABELS,
  type CalendarEventItem,
  type DriveFileItem,
  type ParsedPlanTask,
  type ProjectMember,
  type ProjectTask,
  type TaskPriority,
  type WorkPackage,
} from '../types';
import { addDaysIso, getTodayIso } from './scoring';

export class WorkspaceAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WorkspaceAuthError';
  }
}

async function handleGoogleResponse(res: Response): Promise<Response> {
  if (res.status === 401) {
    throw new WorkspaceAuthError('Google oturumunuzun süresi doldu. Lütfen yeniden giriş yapın.');
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Google API hatası (${res.status}): ${errText.slice(0, 220)}`);
  }
  return res;
}

// =============================================================================
// Google Drive v3 API
// =============================================================================

export async function listDriveFiles(
  accessToken: string,
  searchQuery = ''
): Promise<DriveFileItem[]> {
  const trimmed = searchQuery.trim().replace(/'/g, "\\'");
  const qParts = [
    'trashed = false',
    "mimeType != 'application/vnd.google-apps.folder'",
  ];
  if (trimmed) {
    qParts.push(`name contains '${trimmed}'`);
  }

  const params = new URLSearchParams({
    q: qParts.join(' and '),
    fields: 'files(id,name,mimeType,modifiedTime,webViewLink,size)',
    orderBy: 'modifiedTime desc',
    pageSize: '30',
  });

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  await handleGoogleResponse(res);
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return data.files || [];
}

/**
 * Extracts plain text from a DOCX ArrayBuffer in-browser using native DecompressionStream
 */
async function extractDocxText(buffer: ArrayBuffer): Promise<string> {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder('utf-8');

  // Locate ZIP End of Central Directory signature 0x06054b50
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('DOCX arşivi okunamadı.');
  }

  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const totalEntries = view.getUint16(eocdOffset + 10, true);
  let cursor = cdOffset;

  for (let entry = 0; entry < totalEntries; entry++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) break;
    const compressionMethod = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);
    const fileName = decoder.decode(bytes.slice(cursor + 46, cursor + 46 + nameLen));
    cursor += 46 + nameLen + extraLen + commentLen;

    if (fileName === 'word/document.xml') {
      const localNameLen = view.getUint16(localHeaderOffset + 26, true);
      const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const compressedData = bytes.slice(dataStart, dataStart + compressedSize);

      let xmlBytes: Uint8Array;
      if (compressionMethod === 0) {
        xmlBytes = compressedData;
      } else if (compressionMethod === 8 && typeof DecompressionStream !== 'undefined') {
        const stream = new Blob([compressedData])
          .stream()
          .pipeThrough(new DecompressionStream('deflate-raw'));
        const decompressedBuf = await new Response(stream).arrayBuffer();
        xmlBytes = new Uint8Array(decompressedBuf);
      } else {
        throw new Error('Bu DOCX sıkıştırma biçimi tarayıcıda desteklenmiyor.');
      }

      const xmlText = decoder.decode(xmlBytes);
      return xmlText
        .replace(/<\/w:p>/g, '\n')
        .replace(/<\/w:tr>/g, '\n')
        .replace(/<\/w:tc>/g, ' | ')
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/\n{2,}/g, '\n')
        .trim();
    }
  }

  throw new Error('DOCX içinde word/document.xml bulunamadı.');
}

export async function readDriveFileContent(
  accessToken: string,
  file: DriveFileItem
): Promise<{ text: string; isCsv: boolean; warning?: string }> {
  const mime = file.mimeType;

  // Google Docs -> export plain text
  if (mime === 'application/vnd.google-apps.document') {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text/plain`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    await handleGoogleResponse(res);
    return { text: await res.text(), isCsv: false };
  }

  // Google Sheets -> export CSV
  if (mime === 'application/vnd.google-apps.spreadsheet') {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text/csv`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    await handleGoogleResponse(res);
    return { text: await res.text(), isCsv: true };
  }

  // Google Slides -> export plain text
  if (mime === 'application/vnd.google-apps.presentation') {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text/plain`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    await handleGoogleResponse(res);
    return { text: await res.text(), isCsv: false };
  }

  // Plain text / CSV / Markdown
  if (
    mime.startsWith('text/') ||
    mime === 'application/csv' ||
    file.name.toLowerCase().endsWith('.csv') ||
    file.name.toLowerCase().endsWith('.txt')
  ) {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    await handleGoogleResponse(res);
    const text = await res.text();
    const isCsv = mime.includes('csv') || file.name.toLowerCase().endsWith('.csv');
    return { text, isCsv };
  }

  // Word DOCX
  if (
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    file.name.toLowerCase().endsWith('.docx')
  ) {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    await handleGoogleResponse(res);
    const buffer = await res.arrayBuffer();
    const text = await extractDocxText(buffer);
    return { text, isCsv: false };
  }

  // Fallback for PDF / XLSX or other binary files
  return {
    text: '',
    isCsv: false,
    warning:
      'Bu dosya biçimi (PDF/XLSX) doğrudan metin olarak dışa aktarılamıyor. Dosyayı Google Dokümanlar veya E-Tablolar ile açıp kaydedebilir ya da içeriğini kopyalayıp aşağıdaki "Metin Yapıştır" alanına aktarabilirsiniz.',
  };
}

// =============================================================================
// Smart Turkish eTwinning -> Erasmus+ Work Plan Parser
// =============================================================================

const TURKISH_MONTHS: Record<string, string> = {
  ocak: '01',
  şubat: '02',
  subat: '02',
  mart: '03',
  nisan: '04',
  mayıs: '05',
  mayis: '05',
  haziran: '06',
  temmuz: '07',
  ağustos: '08',
  agustos: '08',
  eylül: '09',
  eylul: '09',
  ekim: '10',
  kasım: '11',
  kasim: '11',
  aralık: '12',
  aralik: '12',
};

function detectDateFromText(line: string, fallbackDate: string): string {
  // YYYY-MM-DD
  const isoMatch = line.match(/\b(202\d)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/);
  if (isoMatch) return isoMatch[0];

  // DD.MM.YYYY or DD/MM/YYYY
  const trNumeric = line.match(/\b(0?[1-9]|[12]\d|3[01])[./](0?[1-9]|1[0-2])[./](202\d)\b/);
  if (trNumeric) {
    const d = trNumeric[1].padStart(2, '0');
    const m = trNumeric[2].padStart(2, '0');
    return `${trNumeric[3]}-${m}-${d}`;
  }

  // "18 Aralık" / "25 Aralık 2026"
  const lower = line.toLocaleLowerCase('tr-TR');
  const monthNames = Object.keys(TURKISH_MONTHS).join('|');
  const trWord = lower.match(new RegExp(`\\b(0?[1-9]|[12]\\d|3[01])\\s+(${monthNames})(?:\\s+(202\\d))?\\b`));
  if (trWord) {
    const d = trWord[1].padStart(2, '0');
    const m = TURKISH_MONTHS[trWord[2]] || '12';
    const y = trWord[3] || String(new Date().getFullYear());
    return `${y}-${m}-${d}`;
  }

  return fallbackDate;
}

function classifyWorkPackage(text: string): WorkPackage {
  const lower = text.toLocaleLowerCase('tr-TR');
  if (/(6\.\s*aşama|haziran|hareketlilik|ziyaret|sertifika|çanakkale.*gezi|kalite etiketi)/.test(lower)) {
    return 'asama_6';
  }
  if (/(5\.\s*aşama|mayıs|kapanış|gezgin çantası|bayrak devri|final anket|e-kitap)/.test(lower)) {
    return 'asama_5';
  }
  if (/(4\.\s*aşama|nisan|kahoot|wordwall|yarışma|tombala|hafıza oyunu|animasyon)/.test(lower)) {
    return 'asama_4';
  }
  if (/(3\.\s*aşama|mart|partenope|siren|napoli|çizgi roman|çizim atölye)/.test(lower)) {
    return 'asama_3';
  }
  if (/(2\.\s*aşama|şubat|truva|tahta at|soft ispanyolca|sesli sözlük|storyboard|maket)/.test(lower)) {
    return 'asama_2';
  }
  if (/(1\.\s*aşama|20 ocak|tanışma|kartpostal|my maps|padlet|ulysses rota|e-güvenlik)/.test(lower)) {
    return 'asama_1';
  }
  if (/(erasmus|başvuru form|bütçe|hibe|ka122|ka210|ulusal ajans)/.test(lower)) {
    return 'erasmus_basvuru';
  }
  return 'hazirlik';
}

function detectPriority(text: string): TaskPriority {
  const lower = text.toLocaleLowerCase('tr-TR');
  if (/(kritik|acil|son gün|teslim|başvuru form|ulusal ajans|zorunlu)/.test(lower)) return 'kritik';
  if (/(önemli|onemli|bütçe|ortak|onay|öncelik)/.test(lower)) return 'yuksek';
  if (/(taslak|araştırma|not|logo)/.test(lower)) return 'dusuk';
  return 'orta';
}

function splitCsvRow(row: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < row.length; i++) {
    const ch = row[i];
    if (ch === '"') {
      if (inQuotes && row[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if ((ch === ',' || ch === ';') && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseWorkPlanText(
  rawText: string,
  isCsv: boolean,
  members: ProjectMember[],
  fallbackAssigneeId: string,
  fallbackAssigneeName: string
): ParsedPlanTask[] {
  const today = getTodayIso();
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 4);

  const results: ParsedPlanTask[] = [];

  const matchMember = (text: string): { id: string; name: string } => {
    const lower = text.toLocaleLowerCase('tr-TR');
    for (const m of members) {
      if (!m.active) continue;
      const fullName = m.displayName.toLocaleLowerCase('tr-TR');
      const firstName = fullName.split(' ')[0];
      if (lower.includes(fullName) || (firstName.length >= 3 && lower.includes(firstName))) {
        return { id: m.id, name: m.displayName };
      }
    }
    return { id: fallbackAssigneeId, name: fallbackAssigneeName };
  };

  if (isCsv && lines.length > 0) {
    const startIdx = /görev|gorev|faaliyet|etkinlik|task|başlık|baslik|tarih|ay/i.test(lines[0])
      ? 1
      : 0;
    for (let i = startIdx; i < lines.length && results.length < 40; i++) {
      const cells = splitCsvRow(lines[i]).filter(Boolean);
      if (cells.length === 0) continue;
      const joined = cells.join(' — ');
      const title = (cells[0].length >= 4 ? cells[0] : cells.slice(0, 2).join(' - ')).slice(0, 140);
      if (title.length < 3) continue;
      const description = cells.slice(1).join(' | ').slice(0, 800);
      const defaultDue = addDaysIso(today, Math.min(13, results.length * 2 + 2));
      const dueDate = detectDateFromText(joined, defaultDue);
      const assignee = matchMember(joined);
      const workPackage = classifyWorkPackage(joined);
      const priority = detectPriority(joined);

      results.push({
        tempId: `plan_${i}_${Date.now()}`,
        selected: true,
        title,
        description,
        workPackage,
        priority,
        assigneeId: assignee.id,
        assigneeName: assignee.name,
        startDate: today,
        dueDate,
        points: priority === 'kritik' ? 60 : priority === 'yuksek' ? 45 : 30,
      });
    }
    return results;
  }

  for (let i = 0; i < lines.length && results.length < 40; i++) {
    let line = lines[i]
      .replace(/^[\d]+[.)\-:\s]+/, '')
      .replace(/^[-•*▪◦]\s*/, '')
      .trim();

    if (line.length < 5) continue;
    // Skip generic table headers
    if (/^(sıra|no|tarih|görev|faaliyet|sorumlu|öğretmen|durum)(\s*\|\s*(sıra|no|tarih|görev|faaliyet|sorumlu|öğretmen|durum))+$/i.test(line)) {
      continue;
    }

    const parts = line.split(/\s*\|\s*|\s+-\s+|\t+/).map((p) => p.trim()).filter(Boolean);
    const title = (parts[0] || line).slice(0, 140);
    const description = parts.length > 1 ? parts.slice(1).join(' · ').slice(0, 800) : '';
    const defaultDue = addDaysIso(today, Math.min(13, results.length * 2 + 2));
    const dueDate = detectDateFromText(line, defaultDue);
    const assignee = matchMember(line);
    const workPackage = classifyWorkPackage(line);
    const priority = detectPriority(line);

    results.push({
      tempId: `plan_${i}_${Date.now()}`,
      selected: true,
      title,
      description,
      workPackage,
      priority,
      assigneeId: assignee.id,
      assigneeName: assignee.name,
      startDate: today,
      dueDate,
      points: priority === 'kritik' ? 60 : priority === 'yuksek' ? 45 : 30,
    });
  }

  return results;
}

// =============================================================================
// Google Calendar v3 API
// =============================================================================

export async function listCalendarEvents(
  accessToken: string,
  timeMinIso: string,
  timeMaxIso: string
): Promise<CalendarEventItem[]> {
  const params = new URLSearchParams({
    timeMin: `${timeMinIso}T00:00:00Z`,
    timeMax: `${timeMaxIso}T23:59:59Z`,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '100',
  });

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  await handleGoogleResponse(res);
  const data = (await res.json()) as { items?: CalendarEventItem[] };
  return data.items || [];
}

export async function createGoogleCalendarEvent(
  accessToken: string,
  task: ProjectTask,
  projectTitle: string
): Promise<CalendarEventItem> {
  const endDate = addDaysIso(task.dueDate, 1);
  const body = {
    summary: `[Erasmus+] ${task.title}`,
    description: [
      `Proje: ${projectTitle}`,
      `İş Paketi: ${WORK_PACKAGE_LABELS[task.workPackage]}`,
      `Sorumlu Öğretmen: ${task.assigneeName}`,
      `Puan: ${task.points}`,
      task.description ? `\nAçıklama:\n${task.description}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
    start: { date: task.dueDate },
    end: { date: endDate },
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'popup', minutes: 1440 },
        { method: 'email', minutes: 2880 },
      ],
    },
  };

  const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  await handleGoogleResponse(res);
  return (await res.json()) as CalendarEventItem;
}

export async function deleteGoogleCalendarEvent(
  accessToken: string,
  eventId: string
): Promise<void> {
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (res.status === 404 || res.status === 410) return;
  await handleGoogleResponse(res);
}

// =============================================================================
// Standard .ics Calendar File Export
// =============================================================================

export function downloadTasksAsIcs(tasks: ProjectTask[], projectTitle: string): void {
  const escapeIcs = (str: string) =>
    str.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Twin2Erasmus//Proje Takvimi//TR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcs(projectTitle)}`,
  ];

  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  for (const task of tasks) {
    const dtStart = task.dueDate.replace(/-/g, '');
    const dtEnd = addDaysIso(task.dueDate, 1).replace(/-/g, '');
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:twin2erasmus-${task.id}@erasmus.local`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART;VALUE=DATE:${dtStart}`);
    lines.push(`DTEND;VALUE=DATE:${dtEnd}`);
    lines.push(`SUMMARY:${escapeIcs(`[Erasmus+] ${task.title}`)}`);
    lines.push(
      `DESCRIPTION:${escapeIcs(
        `Sorumlu: ${task.assigneeName} | İş Paketi: ${WORK_PACKAGE_LABELS[task.workPackage]} | ${task.description}`
      )}`
    );
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'erasmus-proje-takvimi.ics';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
