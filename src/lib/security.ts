import type { TimetableEntry } from '../types/univerx';

/**
 * Generates a cryptographically strong 6-digit verification code.
 * Never uses Math.random().
 */
export function generateSecureSixDigitCode(): string {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('Kriptografik tasodifiy son generatori mavjud emas.');
  }
  const buf = new Uint32Array(1);
  // Rejection sampling to avoid modulo bias
  const range = 900000;
  const maxValid = Math.floor(0xffffffff / range) * range;
  let value = 0;
  do {
    cryptoObj.getRandomValues(buf);
    value = buf[0];
  } while (value >= maxValid);
  return String(100000 + (value % range));
}

/**
 * Generates a random hex salt for hashing teacher verification codes.
 */
export function generateSalt(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Computes SHA-256 hex digest of `${salt}:${code}`.
 * Used so plaintext 6-digit teacher codes are NEVER persisted in Firestore or localStorage.
 */
export async function hashTeacherCode(code: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${salt}:${code.trim()}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Deterministic non-secret lookup hash used ONLY as a fallback when the Cloud Function
 * creator endpoint (`VITE_TEACHER_INVITE_CREATE_ENDPOINT`) is not yet deployed.
 * In production, `createTeacherInvitation` computes a server-keyed HMAC-SHA256 instead.
 */
export async function computeFallbackCodeLookupHash(universityId: string, code: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`univerx-lookup:${universityId.trim()}:${code.trim()}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Splits an array into fixed-size chunks for safe Firestore batch commits.
 */
export function chunkArray<T>(items: T[], size = 400): T[][] {
  const safeSize = Math.max(1, Math.min(size, 450));
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += safeSize) {
    out.push(items.slice(i, i + safeSize));
  }
  return out;
}

/**
 * Converts HH:MM to minutes since midnight. Returns null if invalid.
 */
export function parseTimeToMinutes(time: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export interface TimetableConflict {
  kind: 'room' | 'teacher' | 'group';
  withEntryId: string;
  message: string;
}

/**
 * Detects room, teacher, or group scheduling overlaps on the same day.
 */
export function detectTimetableConflicts(
  candidate: Omit<TimetableEntry, 'id'> & { id?: string },
  existing: TimetableEntry[]
): TimetableConflict[] {
  const cStart = parseTimeToMinutes(candidate.startTime);
  const cEnd = parseTimeToMinutes(candidate.endTime);
  if (cStart === null || cEnd === null || cEnd <= cStart) {
    return [];
  }

  const conflicts: TimetableConflict[] = [];
  const normRoom = candidate.classroom.trim().toLowerCase();
  const cTeachers = new Set<string>(
    [candidate.teacherId, candidate.substituteTeacherId, ...(candidate.assistantTeacherIds || [])].filter(
      (id): id is string => Boolean(id)
    )
  );

  for (const entry of existing) {
    if (candidate.id && entry.id === candidate.id) continue;
    if (entry.dayOfWeek !== candidate.dayOfWeek) continue;

    // Different semesters do not conflict with each other
    if (candidate.semesterId && entry.semesterId && candidate.semesterId !== entry.semesterId) {
      continue;
    }

    const eStart = parseTimeToMinutes(entry.startTime);
    const eEnd = parseTimeToMinutes(entry.endTime);
    if (eStart === null || eEnd === null) continue;

    // Interval overlap check: [cStart, cEnd) intersects [eStart, eEnd)
    const overlaps = cStart < eEnd && eStart < cEnd;
    if (!overlaps) continue;

    if (normRoom && entry.classroom.trim().toLowerCase() === normRoom) {
      conflicts.push({
        kind: 'room',
        withEntryId: entry.id,
        message: `Xona to‘qnashuvi: ${entry.classroom} (${entry.startTime}–${entry.endTime}, ${entry.subjectTitle})`,
      });
    }

    const eTeachers = [entry.teacherId, entry.substituteTeacherId, ...(entry.assistantTeacherIds || [])].filter(
      (id): id is string => Boolean(id)
    );
    const teacherOverlap = eTeachers.some((tId) => cTeachers.has(tId));
    if (teacherOverlap) {
      conflicts.push({
        kind: 'teacher',
        withEntryId: entry.id,
        message: `O‘qituvchi/assistent to‘qnashuvi: ${entry.teacherName} (${entry.startTime}–${entry.endTime}, ${entry.groupName || entry.groupId})`,
      });
    }

    // Group overlap accounts for subgroups: two DIFFERENT subgroups of the same group do NOT conflict
    if (candidate.groupId && entry.groupId === candidate.groupId) {
      const bothSubgrouped = Boolean(candidate.subgroupId) && Boolean(entry.subgroupId);
      const differentSubgroups = bothSubgrouped && candidate.subgroupId !== entry.subgroupId;
      if (!differentSubgroups) {
        conflicts.push({
          kind: 'group',
          withEntryId: entry.id,
          message: `Guruh to‘qnashuvi: ${entry.groupName || entry.groupId}${entry.subgroupName ? ` (${entry.subgroupName})` : ''} (${entry.startTime}–${entry.endTime}, ${entry.subjectTitle})`,
        });
      }
    }
  }
  return conflicts;
}

export interface ParsedCsvResult {
  headers: string[];
  rows: Record<string, string>[];
}

/**
 * Simple RFC-4180 aware CSV line splitter supporting quoted commas.
 */
function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseCsvText(raw: string): ParsedCsvResult {
  const lines = raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) return { headers: [], rows: [] };
  const headers = splitCsvLine(lines[0]).map((h) => h.replace(/^\uFEFF/, '').trim());
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cells = splitCsvLine(lines[i]);
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      record[h] = cells[idx] ?? '';
    });
    rows.push(record);
  }
  return { headers, rows };
}

export interface ValidatedImportRow {
  rowIndex: number;
  data: Record<string, string>;
  status: 'valid' | 'duplicate' | 'invalid';
  reason?: string;
}

export function validateImportRows(
  rows: Record<string, string>[],
  requiredFields: string[],
  uniqueKeyFn: (row: Record<string, string>) => string,
  existingKeys: Set<string>
): ValidatedImportRow[] {
  const seenInBatch = new Set<string>();
  return rows.map((row, idx) => {
    const missing = requiredFields.filter((f) => !(row[f] || '').trim());
    if (missing.length > 0) {
      return {
        rowIndex: idx + 2,
        data: row,
        status: 'invalid',
        reason: `Majburiy maydon bo‘sh: ${missing.join(', ')}`,
      };
    }
    const key = uniqueKeyFn(row).toLowerCase().trim();
    if (!key) {
      return {
        rowIndex: idx + 2,
        data: row,
        status: 'invalid',
        reason: 'Yagona identifikator aniqlanmadi',
      };
    }
    if (existingKeys.has(key) || seenInBatch.has(key)) {
      return {
        rowIndex: idx + 2,
        data: row,
        status: 'duplicate',
        reason: existingKeys.has(key) ? 'Bazadagi mavjud yozuv' : 'Fayl ichida takrorlangan',
      };
    }
    seenInBatch.add(key);
    return {
      rowIndex: idx + 2,
      data: row,
      status: 'valid',
    };
  });
}

/**
 * Counts words across study document sections without HTML parsing.
 */
export function countStudyWords(sections: { heading: string; content: string }[]): number {
  const combined = sections.map((s) => `${s.heading} ${s.content}`).join(' ').trim();
  if (!combined) return 0;
  return combined.split(/\s+/).filter(Boolean).length;
}
