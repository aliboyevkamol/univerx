import React, { useMemo, useState } from 'react';
import { doc, setDoc, writeBatch } from 'firebase/firestore';
import { AlertTriangle, CheckCircle2, FileSpreadsheet, Info, Upload } from 'lucide-react';
import { db, getFriendlyError } from '../../lib/firebase';
import { writeAuditLog } from '../../lib/dataService';
import { buildTeachingAssignmentKey } from '../../lib/migration';
import { chunkArray, parseCsvText, ValidatedImportRow } from '../../lib/security';
import {
  ClassType,
  formatShortDate,
  isVerifiedTeacherRole,
} from '../../types/univerx';
import { useApp } from '../AppContext';
import { inputClass, labelClass, PageHeader } from '../ui/Primitives';

type ImportEntity = 'groups' | 'subjects' | 'teachingAssignments';

const VALID_LESSON_TYPES: ClassType[] = ["Ma'ruza", 'Amaliy', 'Laboratoriya', 'Seminar'];

function normalizeLessonType(raw: string): ClassType | null {
  const cleaned = raw.trim().replace(/’/g, "'").replace(/‘/g, "'").toLowerCase();
  if (cleaned === "ma'ruza" || cleaned === 'maruza' || cleaned === 'lecture') return "Ma'ruza";
  if (cleaned === 'amaliy' || cleaned === 'practice') return 'Amaliy';
  if (cleaned === 'laboratoriya' || cleaned === 'lab') return 'Laboratoriya';
  if (cleaned === 'seminar') return 'Seminar';
  return VALID_LESSON_TYPES.find((t) => t.toLowerCase() === cleaned) || null;
}

/**
 * Bulk CSV Import Wizard with strict validation:
 * - ZERO silent defaults (missing facultyCode is rejected, NEVER mapped to faculties[0]).
 * - ZERO silent teacher substitution (admin profile.uid is NEVER assigned as teacher).
 * - ZERO silent clamping (invalid courseYear or credits are rejected with exact reason).
 * - Chunked batch commits (`chunkArray`) with honest completed / partial / failed history.
 * - Does not silently truncate valid rows at 100.
 */
export function AdminBulkImport() {
  const {
    profile,
    canAdminWrite,
    faculties,
    departments,
    groups,
    subgroups,
    semesters,
    subjects,
    directoryUsers,
    teachingAssignments,
    importHistory,
    refreshData,
    showToast,
  } = useApp();

  const [entity, setEntity] = useState<ImportEntity>('groups');
  const [fileName, setFileName] = useState('');
  const [rawCsv, setRawCsv] = useState('');
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number; chunk: number; totalChunks: number } | null>(null);

  const parsed = useMemo(() => parseCsvText(rawCsv), [rawCsv]);

  const facultyByCode = useMemo(
    () => new Map(faculties.map((f) => [f.code.trim().toLowerCase(), f])),
    [faculties]
  );
  const departmentByCode = useMemo(
    () => new Map(departments.map((d) => [d.code.trim().toLowerCase(), d])),
    [departments]
  );
  const groupByName = useMemo(
    () => new Map(groups.map((g) => [g.name.trim().toLowerCase(), g])),
    [groups]
  );
  const subjectByCode = useMemo(
    () => new Map(subjects.map((s) => [s.code.trim().toLowerCase(), s])),
    [subjects]
  );
  const semesterByName = useMemo(
    () => new Map(semesters.map((s) => [s.name.trim().toLowerCase(), s])),
    [semesters]
  );
  const verifiedTeachers = useMemo(
    () =>
      directoryUsers.filter(
        (u) => u.status === 'active' && isVerifiedTeacherRole(u.role, u.verifiedRoles)
      ),
    [directoryUsers]
  );

  const validated = useMemo<ValidatedImportRow[]>(() => {
    if (parsed.rows.length === 0) return [];
    const seen = new Set<string>();

    if (entity === 'groups') {
      const existingKeys = new Set(groups.map((g) => g.name.trim().toLowerCase()));
      return parsed.rows.map((row, idx) => {
        const name = (row.name || '').trim();
        const yearRaw = (row.courseYear || '').trim();
        const facCode = (row.facultyCode || '').trim();

        if (!name || !yearRaw || !facCode) {
          return {
            rowIndex: idx + 2,
            data: row,
            status: 'invalid',
            reason: 'Majburiy maydon bo‘sh (name, courseYear, facultyCode)',
          };
        }
        const year = Number(yearRaw);
        if (!Number.isInteger(year) || year < 1 || year > 6) {
          return {
            rowIndex: idx + 2,
            data: row,
            status: 'invalid',
            reason: `Noto‘g‘ri kurs (1–6 butun son bo‘lishi kerak): "${yearRaw}"`,
          };
        }
        if (!facultyByCode.has(facCode.toLowerCase())) {
          return {
            rowIndex: idx + 2,
            data: row,
            status: 'invalid',
            reason: `Fakultet kodi topilmadi: "${facCode}"`,
          };
        }
        const key = name.toLowerCase();
        if (existingKeys.has(key) || seen.has(key)) {
          return {
            rowIndex: idx + 2,
            data: row,
            status: 'duplicate',
            reason: existingKeys.has(key) ? 'Bazadagi mavjud guruh' : 'Fayl ichida takrorlangan',
          };
        }
        seen.add(key);
        return { rowIndex: idx + 2, data: row, status: 'valid' };
      });
    }

    if (entity === 'subjects') {
      const existingKeys = new Set(subjects.map((s) => s.code.trim().toLowerCase()));
      return parsed.rows.map((row, idx) => {
        const code = (row.code || '').trim();
        const title = (row.title || '').trim();
        const creditsRaw = (row.credits || '').trim();
        const facCode = (row.facultyCode || '').trim();
        const deptCode = (row.departmentCode || '').trim();
        const teacherRef = (row.teacherId || '').trim();

        if (!code || !title || !creditsRaw || !facCode) {
          return {
            rowIndex: idx + 2,
            data: row,
            status: 'invalid',
            reason: 'Majburiy maydon bo‘sh (code, title, credits, facultyCode)',
          };
        }
        const credits = Number(creditsRaw);
        if (!Number.isFinite(credits) || credits < 1 || credits > 12) {
          return {
            rowIndex: idx + 2,
            data: row,
            status: 'invalid',
            reason: `Noto‘g‘ri kredit (1–12 oralig‘ida bo‘lishi kerak): "${creditsRaw}"`,
          };
        }
        if (!facultyByCode.has(facCode.toLowerCase())) {
          return {
            rowIndex: idx + 2,
            data: row,
            status: 'invalid',
            reason: `Fakultet kodi topilmadi: "${facCode}"`,
          };
        }
        if (deptCode && !departmentByCode.has(deptCode.toLowerCase())) {
          return {
            rowIndex: idx + 2,
            data: row,
            status: 'invalid',
            reason: `Kafedra kodi topilmadi: "${deptCode}"`,
          };
        }
        if (teacherRef) {
          const foundTeacher = verifiedTeachers.find(
            (t) => t.uid === teacherRef || t.displayName.trim().toLowerCase() === teacherRef.toLowerCase()
          );
          if (!foundTeacher) {
            return {
              rowIndex: idx + 2,
              data: row,
              status: 'invalid',
              reason: `Tasdiqlangan o‘qituvchi topilmadi: "${teacherRef}"`,
            };
          }
        }
        const key = code.toLowerCase();
        if (existingKeys.has(key) || seen.has(key)) {
          return {
            rowIndex: idx + 2,
            data: row,
            status: 'duplicate',
            reason: existingKeys.has(key) ? 'Bazadagi mavjud fan kodi' : 'Fayl ichida takrorlangan',
          };
        }
        seen.add(key);
        return { rowIndex: idx + 2, data: row, status: 'valid' };
      });
    }

    // teachingAssignments
    const existingKeys = new Set(teachingAssignments.map((ta) => buildTeachingAssignmentKey(ta)));
    return parsed.rows.map((row, idx) => {
      const subCode = (row.subjectCode || '').trim();
      const teacherRef = (row.teacherId || '').trim();
      const grpName = (row.groupName || '').trim();
      const sgName = (row.subgroupName || '').trim();
      const semName = (row.semesterName || '').trim();
      const lessonType = normalizeLessonType(row.lessonType || '');

      if (!subCode || !teacherRef || !grpName || !row.lessonType) {
        return {
          rowIndex: idx + 2,
          data: row,
          status: 'invalid',
          reason: 'Majburiy maydon bo‘sh (subjectCode, teacherId, groupName, lessonType)',
        };
      }
      const sub = subjectByCode.get(subCode.toLowerCase());
      if (!sub) {
        return { rowIndex: idx + 2, data: row, status: 'invalid', reason: `Fan kodi topilmadi: "${subCode}"` };
      }
      const teacher = verifiedTeachers.find(
        (t) => t.uid === teacherRef || t.displayName.trim().toLowerCase() === teacherRef.toLowerCase()
      );
      if (!teacher) {
        return {
          rowIndex: idx + 2,
          data: row,
          status: 'invalid',
          reason: `Tasdiqlangan o‘qituvchi topilmadi: "${teacherRef}"`,
        };
      }
      const grp = groupByName.get(grpName.toLowerCase());
      if (!grp) {
        return { rowIndex: idx + 2, data: row, status: 'invalid', reason: `Guruh topilmadi: "${grpName}"` };
      }
      let sgId = '';
      if (sgName) {
        const sg = subgroups.find(
          (x) => x.groupId === grp.id && x.name.trim().toLowerCase() === sgName.toLowerCase()
        );
        if (!sg) {
          return {
            rowIndex: idx + 2,
            data: row,
            status: 'invalid',
            reason: `"${grp.name}" guruhida "${sgName}" kichik guruhi topilmadi`,
          };
        }
        sgId = sg.id;
      }
      let semId = '';
      if (semName) {
        const sem = semesterByName.get(semName.toLowerCase());
        if (!sem) {
          return { rowIndex: idx + 2, data: row, status: 'invalid', reason: `Semestr topilmadi: "${semName}"` };
        }
        semId = sem.id;
      }
      if (!lessonType) {
        return {
          rowIndex: idx + 2,
          data: row,
          status: 'invalid',
          reason: `Noto‘g‘ri mashg‘ulot turi: "${row.lessonType}"`,
        };
      }
      const key = buildTeachingAssignmentKey({
        subjectId: sub.id,
        teacherId: teacher.uid,
        groupId: grp.id,
        subgroupId: sgId,
        semesterId: semId,
        lessonType,
      });
      if (existingKeys.has(key) || seen.has(key)) {
        return {
          rowIndex: idx + 2,
          data: row,
          status: 'duplicate',
          reason: existingKeys.has(key) ? 'Bazadagi mavjud biriktiruv' : 'Fayl ichida takrorlangan',
        };
      }
      seen.add(key);
      return { rowIndex: idx + 2, data: row, status: 'valid' };
    });
  }, [
    parsed.rows,
    entity,
    groups,
    subjects,
    subgroups,
    teachingAssignments,
    facultyByCode,
    departmentByCode,
    groupByName,
    subjectByCode,
    semesterByName,
    verifiedTeachers,
  ]);

  const validRows = validated.filter((r) => r.status === 'valid');
  const duplicateRows = validated.filter((r) => r.status === 'duplicate');
  const invalidRows = validated.filter((r) => r.status === 'invalid');

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv') && !file.name.toLowerCase().endsWith('.txt')) {
      showToast('Faqat UTF-8 CSV fayllar qo‘llab-quvvatlanadi. Excel (XLSX) faylni CSV sifatida saqlang.', 'info');
      e.target.value = '';
      return;
    }
    const text = await file.text();
    setFileName(file.name);
    setRawCsv(text);
    e.target.value = '';
  };

  const loadSampleTemplate = () => {
    const firstFacCode = faculties[0]?.code || 'KI';
    if (entity === 'groups') {
      setFileName('guruhlar_namuna.csv');
      setRawCsv(`name,courseYear,facultyCode\nKI-401,4,${firstFacCode}\nKI-202,2,${firstFacCode}`);
    } else if (entity === 'subjects') {
      setFileName('fanlar_namuna.csv');
      setRawCsv(`code,title,credits,facultyCode,departmentCode,teacherId\nAI301,Algoritmik tizimlar,5,${firstFacCode},,\nSEC204,Axborot xavfsizligi,4,${firstFacCode},,`);
    } else {
      setFileName('biriktiruvlar_namuna.csv');
      setRawCsv(
        `subjectCode,teacherId,groupName,subgroupName,semesterName,lessonType\n${subjects[0]?.code || 'CS101'},${verifiedTeachers[0]?.uid || 'TEACHER_UID'},${groups[0]?.name || 'KI-301'},,,Ma'ruza`
      );
    }
  };

  const handleConfirmImport = async () => {
    if (!profile || !canAdminWrite || validRows.length === 0) return;
    setImporting(true);
    const now = new Date().toISOString();
    const runStamp = Date.now();
    const chunks = chunkArray(validRows, 400);
    let importedCount = 0;
    const failedChunkNumbers: number[] = [];

    try {
      for (let cIdx = 0; cIdx < chunks.length; cIdx += 1) {
        const chunk = chunks[cIdx];
        const batch = writeBatch(db);
        chunk.forEach((vr, idx) => {
          if (entity === 'groups') {
            const fac = facultyByCode.get((vr.data.facultyCode || '').trim().toLowerCase())!;
            const id = `grp_imp_${runStamp}_${cIdx}_${idx}`;
            batch.set(doc(db, 'groups', id), {
              universityId: profile.universityId,
              facultyId: fac.id,
              name: vr.data.name.trim().toUpperCase().slice(0, 40),
              courseYear: Number(vr.data.courseYear),
              studentCount: 0,
            });
          } else if (entity === 'subjects') {
            const fac = facultyByCode.get((vr.data.facultyCode || '').trim().toLowerCase())!;
            const dept = (vr.data.departmentCode || '').trim()
              ? departmentByCode.get(vr.data.departmentCode.trim().toLowerCase())
              : undefined;
            const teacherRef = (vr.data.teacherId || '').trim();
            const teacher = teacherRef
              ? verifiedTeachers.find(
                  (t) =>
                    t.uid === teacherRef ||
                    t.displayName.trim().toLowerCase() === teacherRef.toLowerCase()
                )
              : undefined;
            const id = `sub_imp_${runStamp}_${cIdx}_${idx}`;
            batch.set(doc(db, 'subjects', id), {
              universityId: profile.universityId,
              facultyId: fac.id,
              departmentId: dept?.id || '',
              code: vr.data.code.trim().toUpperCase().slice(0, 24),
              title: vr.data.title.trim().slice(0, 140),
              description: '',
              teacherId: teacher?.uid || '',
              teacherName: teacher?.displayName || '',
              credits: Number(vr.data.credits),
              groupIds: [],
            });
          } else {
            const sub = subjectByCode.get(vr.data.subjectCode.trim().toLowerCase())!;
            const teacherRef = vr.data.teacherId.trim();
            const teacher = verifiedTeachers.find(
              (t) =>
                t.uid === teacherRef ||
                t.displayName.trim().toLowerCase() === teacherRef.toLowerCase()
            )!;
            const grp = groupByName.get(vr.data.groupName.trim().toLowerCase())!;
            const sgName = (vr.data.subgroupName || '').trim();
            const sg = sgName
              ? subgroups.find(
                  (x) => x.groupId === grp.id && x.name.trim().toLowerCase() === sgName.toLowerCase()
                )
              : undefined;
            const semName = (vr.data.semesterName || '').trim();
            const sem = semName ? semesterByName.get(semName.toLowerCase()) : undefined;
            const lessonType = normalizeLessonType(vr.data.lessonType)!;
            const id = `ta_imp_${runStamp}_${cIdx}_${idx}`;
            batch.set(doc(db, 'teachingAssignments', id), {
              universityId: profile.universityId,
              facultyId: sub.facultyId || grp.facultyId || '',
              departmentId: sub.departmentId || '',
              programId: grp.programId || '',
              subjectId: sub.id,
              subjectTitle: sub.title,
              teacherId: teacher.uid,
              teacherName: teacher.displayName,
              assistantTeacherIds: [],
              groupId: grp.id,
              groupName: grp.name,
              subgroupId: sg?.id || '',
              subgroupName: sg?.name || '',
              semesterId: sem?.id || '',
              semesterLabel: sem?.name || '',
              lessonType,
              status: 'active',
              source: 'import',
              createdAt: now,
              updatedAt: now,
            });
          }
        });

        try {
          await batch.commit();
          importedCount += chunk.length;
        } catch (err) {
          console.error(`Import chunk ${cIdx + 1} failed:`, err);
          failedChunkNumbers.push(cIdx + 1);
        }
        setProgress({
          done: importedCount,
          total: validRows.length,
          chunk: cIdx + 1,
          totalChunks: chunks.length,
        });
      }

      const finalStatus =
        failedChunkNumbers.length === 0
          ? 'completed'
          : importedCount > 0
          ? 'partial'
          : 'failed';

      const histId = `imp_${runStamp}`;
      await setDoc(doc(db, 'importHistory', histId), {
        universityId: profile.universityId,
        entityType: entity,
        fileName: (fileName || 'qo_lda_kiritilgan.csv').slice(0, 180),
        totalRows: validated.length,
        importedRows: importedCount,
        skippedRows: duplicateRows.length,
        errorRows: invalidRows.length,
        status: finalStatus,
        failedChunks: failedChunkNumbers.length,
        importedByUid: profile.uid,
        importedByName: profile.displayName,
        createdAt: now,
      });

      await writeAuditLog(
        profile,
        `bulk_import.${finalStatus}`,
        entity,
        `Imported ${importedCount}/${validRows.length} ${entity} rows (${duplicateRows.length} duplicates, ${invalidRows.length} invalid, ${failedChunkNumbers.length} failed chunks).`,
        histId
      );

      if (finalStatus === 'completed') {
        showToast(`${importedCount} ta yozuv to‘liq import qilindi`);
        setRawCsv('');
        setFileName('');
      } else if (finalStatus === 'partial') {
        showToast(
          `Qisman import: ${importedCount}/${validRows.length} ta yozildi (${failedChunkNumbers.length} paket xato bilan tugadi).`,
          'error'
        );
      } else {
        showToast('Import bajarilmadi. Barcha paketlarda xatolik yuz berdi.', 'error');
      }
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    } finally {
      setImporting(false);
      setProgress(null);
    }
  };

  const entityLabel = (e: string) => {
    if (e === 'groups') return 'Guruhlar';
    if (e === 'subjects') return 'Fanlar';
    if (e === 'teachingAssignments') return 'Biriktiruvlar';
    return e;
  };

  return (
    <div className="space-y-6 animate-ux-enter">
      <PageHeader
        title="Ommaviy import (CSV)"
        subtitle="Qat’iy tekshiruv, paketlab yozish (chunking), takrorlarni aniqlash va to‘liq tarix bilan import qiling."
      />

      <div className="rounded-[18px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Import turi</label>
            <select
              value={entity}
              onChange={(e) => {
                setEntity(e.target.value as ImportEntity);
                setRawCsv('');
                setFileName('');
              }}
              className={inputClass}
            >
              <option value="groups">Guruhlar (name, courseYear, facultyCode)</option>
              <option value="subjects">Fanlar (code, title, credits, facultyCode, departmentCode, teacherId)</option>
              <option value="teachingAssignments">
                Biriktiruvlar (subjectCode, teacherId, groupName, subgroupName, semesterName, lessonType)
              </option>
            </select>
          </div>
          <div className="flex items-end gap-2">
            <label className="flex-1 inline-flex items-center justify-center gap-2 h-11 px-4 rounded-[12px] border border-dashed border-[#6366F1] bg-indigo-50/50 dark:bg-indigo-500/10 text-xs font-semibold text-[#6366F1] dark:text-indigo-300 cursor-pointer">
              <Upload className="w-4 h-4" />
              CSV fayl tanlash
              <input type="file" accept=".csv,.txt" onChange={handleFile} className="sr-only" />
            </label>
            <button
              type="button"
              onClick={loadSampleTemplate}
              className="h-11 px-3 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] text-xs font-medium text-[#64748B] dark:text-slate-300 cursor-pointer whitespace-nowrap"
            >
              Namuna
            </button>
          </div>
        </div>

        <div className="rounded-[12px] bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] p-3.5 text-xs text-[#475569] dark:text-slate-300 flex items-start gap-2.5">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#3B82F6]" />
          <div className="space-y-1">
            <p>
              Excel (XLSX) fayllar uchun avval «CSV UTF-8» formatida saqlang. Noma’lum fakultet kodi, noto‘g‘ri kurs/kredit yoki tasdiqlanmagan o‘qituvchi avtomatik rad etiladi — hech qanday taxminiy qiymat qo‘yilmaydi.
            </p>
            <p className="text-[#64748B] dark:text-slate-400">
              Talaba va o‘qituvchi hisoblarini (email/parol bilan) ommaviy yaratish Firebase Auth Admin vositasi talab qiladi, shuning uchun ular brauzer importidan chiqarilgan.
            </p>
          </div>
        </div>

        <div>
          <label className={labelClass}>Yoki CSV matnini shu yerga qo‘ying</label>
          <textarea
            rows={5}
            value={rawCsv}
            onChange={(e) => setRawCsv(e.target.value)}
            placeholder={
              entity === 'groups'
                ? 'name,courseYear,facultyCode\nKI-401,4,KI'
                : entity === 'subjects'
                ? 'code,title,credits,facultyCode,departmentCode,teacherId\nAI301,Algoritmik tizimlar,5,KI,,'
                : "subjectCode,teacherId,groupName,subgroupName,semesterName,lessonType\nCS101,TEACHER_UID,KI-301,,,Ma'ruza"
            }
            className="w-full rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] p-3 font-mono-num text-xs text-[#0F172A] dark:text-white"
          />
        </div>

        {validated.length > 0 && (
          <div className="space-y-3 pt-2 border-t border-[#E2E8F0] dark:border-[#334155]">
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
              <span className="text-[#64748B]">Jami: {validated.length}</span>
              <span className="inline-flex items-center gap-1 text-[#22C55E]">
                <CheckCircle2 className="w-4 h-4" /> Tayyor: {validRows.length}
              </span>
              <span className="inline-flex items-center gap-1 text-[#F59E0B]">
                <AlertTriangle className="w-4 h-4" /> Takror: {duplicateRows.length}
              </span>
              <span className="inline-flex items-center gap-1 text-[#EF4444]">
                <AlertTriangle className="w-4 h-4" /> Xato: {invalidRows.length}
              </span>
            </div>

            <div className="max-h-60 overflow-y-auto rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] divide-y divide-[#E2E8F0] dark:divide-[#334155] text-xs">
              {validated.slice(0, 50).map((r) => (
                <div key={r.rowIndex} className="px-3.5 py-2 flex items-center justify-between gap-3">
                  <span className="truncate text-[#0F172A] dark:text-slate-200">
                    <span className="font-mono-num text-[#64748B] mr-2">#{r.rowIndex}</span>
                    {Object.values(r.data).join(' · ')}
                  </span>
                  <span
                    className={`shrink-0 font-semibold ${
                      r.status === 'valid'
                        ? 'text-[#22C55E]'
                        : r.status === 'duplicate'
                        ? 'text-[#F59E0B]'
                        : 'text-[#EF4444]'
                    }`}
                  >
                    {r.status === 'valid' ? 'Yaroqli' : r.reason}
                  </span>
                </div>
              ))}
              {validated.length > 50 && (
                <div className="px-3.5 py-2 text-[#64748B]">
                  Ko‘rishda dastlabki 50 ta qator ko‘rsatildi. Import paytida barcha {validRows.length} ta yaroqli qator paketlab yoziladi.
                </div>
              )}
            </div>

            {progress && (
              <p className="text-xs font-semibold text-[#6366F1]">
                Paket {progress.chunk}/{progress.totalChunks}: {progress.done}/{progress.total} ta yozildi...
              </p>
            )}

            {canAdminWrite && (
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={importing || validRows.length === 0}
                  onClick={handleConfirmImport}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[12px] bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  {importing ? 'Import qilinmoqda...' : `${validRows.length} ta yozuvni import qilish`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Import History */}
      <div className="rounded-[18px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-[#334155]">
          <h2 className="text-sm font-bold text-[#0F172A] dark:text-white">
            Import tarixi ({importHistory.length})
          </h2>
        </div>
        {importHistory.length === 0 ? (
          <p className="p-5 text-sm text-[#64748B] dark:text-slate-400">
            Hozircha ommaviy import amalga oshirilmagan.
          </p>
        ) : (
          <div className="divide-y divide-[#E2E8F0] dark:divide-[#334155] text-xs">
            {importHistory.map((h) => (
              <div key={h.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#0F172A] dark:text-white">
                    {h.fileName} · {entityLabel(h.entityType)}
                    {h.status && (
                      <span
                        className={`ml-2 font-semibold ${
                          h.status === 'completed'
                            ? 'text-[#22C55E]'
                            : h.status === 'partial'
                            ? 'text-[#F59E0B]'
                            : 'text-[#EF4444]'
                        }`}
                      >
                        {h.status === 'completed'
                          ? 'Bajarildi'
                          : h.status === 'partial'
                          ? 'Qisman'
                          : 'Xato'}
                      </span>
                    )}
                  </p>
                  <p className="text-[#64748B] dark:text-slate-400">
                    {h.importedByName} · {formatShortDate(h.createdAt)}
                    {h.failedChunks ? ` · Xato paketlar: ${h.failedChunks}` : ''}
                  </p>
                </div>
                <span className="font-mono-num text-[#64748B] dark:text-slate-300">
                  +{h.importedRows} / takror {h.skippedRows} / xato {h.errorRows}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
