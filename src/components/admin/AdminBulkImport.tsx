import React, { useMemo, useState } from 'react';
import { doc, setDoc, writeBatch } from 'firebase/firestore';
import { AlertTriangle, CheckCircle2, FileSpreadsheet, Upload } from 'lucide-react';
import { db, getFriendlyError } from '../../lib/firebase';
import { writeAuditLog } from '../../lib/dataService';
import { parseCsvText, validateImportRows } from '../../lib/security';
import { formatShortDate } from '../../types/univerx';
import { useApp } from '../AppContext';
import { inputClass, labelClass, PageHeader } from '../ui/Primitives';

type ImportEntity = 'groups' | 'subjects';

/**
 * Bulk CSV Import Wizard with preview, duplicate detection, invalid row report,
 * confirmation, and Firestore `importHistory` logging.
 * Honestly notes that XLSX files should be saved as UTF-8 CSV before upload.
 */
export function AdminBulkImport() {
  const { profile, canAdminWrite, faculties, groups, subjects, importHistory, refreshData, showToast } = useApp();

  const [entity, setEntity] = useState<ImportEntity>('groups');
  const [fileName, setFileName] = useState('');
  const [rawCsv, setRawCsv] = useState('');
  const [importing, setImporting] = useState(false);

  const parsed = useMemo(() => parseCsvText(rawCsv), [rawCsv]);

  const validated = useMemo(() => {
    if (parsed.rows.length === 0) return [];
    if (entity === 'groups') {
      const existingKeys = new Set(groups.map((g) => g.name.toLowerCase().trim()));
      return validateImportRows(
        parsed.rows,
        ['name', 'courseYear'],
        (r) => r.name || '',
        existingKeys
      );
    }
    const existingKeys = new Set(subjects.map((s) => s.code.toLowerCase().trim()));
    return validateImportRows(
      parsed.rows,
      ['code', 'title'],
      (r) => r.code || '',
      existingKeys
    );
  }, [parsed.rows, entity, groups, subjects]);

  const validRows = validated.filter((r) => r.status === 'valid');
  const duplicateRows = validated.filter((r) => r.status === 'duplicate');
  const invalidRows = validated.filter((r) => r.status === 'invalid');

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv') && !file.name.toLowerCase().endsWith('.txt')) {
      showToast('Hozircha faqat UTF-8 CSV fayllar qo‘llab-quvvatlanadi. Excel (XLSX) faylni CSV sifatida saqlang.', 'info');
      e.target.value = '';
      return;
    }
    const text = await file.text();
    setFileName(file.name);
    setRawCsv(text);
    e.target.value = '';
  };

  const loadSampleTemplate = () => {
    if (entity === 'groups') {
      setFileName('guruhlar_namuna.csv');
      setRawCsv('name,courseYear,facultyCode\nKI-401,4,KI\nDI-202,2,DI');
    } else {
      setFileName('fanlar_namuna.csv');
      setRawCsv('code,title,credits\nAI301,Sun’iy intellekt asoslari,5\nSEC204,Kiberxavfsizlik asoslari,4');
    }
  };

  const handleConfirmImport = async () => {
    if (!profile || !canAdminWrite || validRows.length === 0) return;
    setImporting(true);
    try {
      const batch = writeBatch(db);
      const now = new Date().toISOString();
      const defaultFacId = faculties[0]?.id || 'default';

      validRows.slice(0, 100).forEach((vr, idx) => {
        if (entity === 'groups') {
          const id = `grp_imp_${Date.now()}_${idx}`;
          const facMatch = faculties.find(
            (f) => f.code.toLowerCase() === (vr.data.facultyCode || '').toLowerCase()
          );
          const yr = Math.min(6, Math.max(1, Number(vr.data.courseYear) || 1));
          batch.set(doc(db, 'groups', id), {
            universityId: profile.universityId,
            facultyId: facMatch?.id || defaultFacId,
            name: vr.data.name.trim().toUpperCase().slice(0, 40),
            courseYear: yr,
            studentCount: 0,
          });
        } else {
          const id = `sub_imp_${Date.now()}_${idx}`;
          batch.set(doc(db, 'subjects', id), {
            universityId: profile.universityId,
            facultyId: defaultFacId,
            code: vr.data.code.trim().toUpperCase().slice(0, 24),
            title: vr.data.title.trim().slice(0, 140),
            description: '',
            teacherId: profile.uid,
            teacherName: profile.displayName,
            credits: Math.min(12, Math.max(1, Number(vr.data.credits) || 4)),
            groupIds: [],
          });
        }
      });

      await batch.commit();

      const histId = `imp_${Date.now()}`;
      await setDoc(doc(db, 'importHistory', histId), {
        universityId: profile.universityId,
        entityType: entity,
        fileName: (fileName || 'qo_lda_kiritilgan.csv').slice(0, 180),
        totalRows: validated.length,
        importedRows: Math.min(validRows.length, 100),
        skippedRows: duplicateRows.length,
        errorRows: invalidRows.length,
        importedByUid: profile.uid,
        importedByName: profile.displayName,
        createdAt: now,
      });

      await writeAuditLog(
        profile,
        'bulk_import.completed',
        entity,
        `Imported ${Math.min(validRows.length, 100)} ${entity} rows (${duplicateRows.length} duplicates, ${invalidRows.length} errors).`,
        histId
      );

      showToast(`${Math.min(validRows.length, 100)} ta yozuv muvaffaqiyatli import qilindi`);
      setRawCsv('');
      setFileName('');
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6 animate-ux-enter">
      <PageHeader
        title="Ommaviy import (CSV)"
        subtitle="Guruh va fanlarni CSV fayl orqali tekshiruv, takrorlarni aniqlash va tarix bilan import qiling."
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
              <option value="subjects">Fanlar (code, title, credits)</option>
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

        <p className="text-xs text-[#64748B] dark:text-slate-400">
          Excel (XLSX) fayllardan foydalanish uchun avval jadvalni «CSV UTF-8» formatida saqlang. Foydalanuvchilarni ommaviy yaratish uchun Firebase Auth Admin vositasi talab qilinadi.
        </p>

        <div>
          <label className={labelClass}>Yoki CSV matnini shu yerga qo‘ying</label>
          <textarea
            rows={5}
            value={rawCsv}
            onChange={(e) => setRawCsv(e.target.value)}
            placeholder={
              entity === 'groups'
                ? 'name,courseYear,facultyCode\nKI-401,4,KI'
                : 'code,title,credits\nAI301,Sun’iy intellekt asoslari,5'
            }
            className="w-full rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] p-3 font-mono-num text-xs text-[#0F172A] dark:text-white"
          />
        </div>

        {validated.length > 0 && (
          <div className="space-y-3 pt-2 border-t border-[#E2E8F0] dark:border-[#334155]">
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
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

            <div className="max-h-56 overflow-y-auto rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] divide-y divide-[#E2E8F0] dark:divide-[#334155] text-xs">
              {validated.slice(0, 40).map((r) => (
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
            </div>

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
                    {h.fileName} · {h.entityType === 'groups' ? 'Guruhlar' : 'Fanlar'}
                  </p>
                  <p className="text-[#64748B] dark:text-slate-400">
                    {h.importedByName} · {formatShortDate(h.createdAt)}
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
