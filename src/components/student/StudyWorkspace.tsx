import React, { useMemo, useState } from 'react';
import { deleteDoc, doc, setDoc, updateDoc } from 'firebase/firestore';
import {
  ArrowLeft,
  Bold,
  BookOpen,
  Clock,
  Download,
  FileText,
  FlaskConical,
  Heading2,
  HelpCircle,
  History,
  Italic,
  List,
  ListOrdered,
  Newspaper,
  NotebookPen,
  PenTool,
  Plus,
  Presentation,
  Printer,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { db, getFriendlyError } from '../../lib/firebase';
import { AI_STUDY_ACTIONS, aiDocumentService } from '../../lib/aiService';
import { countStudyWords } from '../../lib/security';
import {
  formatShortDate,
  formatTimeOnly,
  STUDY_DOCUMENT_TYPES,
  StudyDocument,
  StudyDocumentSection,
  StudyDocumentType,
} from '../../types/univerx';
import { useApp } from '../AppContext';
import { ConfirmationDialog, EmptyState, Modal, PageHeader } from '../ui/Primitives';

const DOC_ICONS: Record<StudyDocumentType, React.ComponentType<{ className?: string }>> = {
  presentation: Presentation,
  independent_work: FileText,
  notes: NotebookPen,
  referat: BookOpen,
  course_work: BookOpen,
  lab_work: FlaskConical,
  article: Newspaper,
  essay: PenTool,
  quiz: HelpCircle,
};

const DOC_COLORS: Record<StudyDocumentType, string> = {
  presentation: 'bg-indigo-50 text-[#6366F1] dark:bg-indigo-500/20 dark:text-indigo-300',
  independent_work: 'bg-purple-50 text-[#A855F7] dark:bg-purple-500/20 dark:text-purple-300',
  notes: 'bg-blue-50 text-[#3B82F6] dark:bg-blue-500/20 dark:text-blue-300',
  referat: 'bg-emerald-50 text-[#22C55E] dark:bg-emerald-500/20 dark:text-emerald-300',
  course_work: 'bg-indigo-50 text-[#6366F1] dark:bg-indigo-500/20 dark:text-indigo-300',
  lab_work: 'bg-amber-50 text-[#F59E0B] dark:bg-amber-500/20 dark:text-amber-300',
  article: 'bg-blue-50 text-[#3B82F6] dark:bg-blue-500/20 dark:text-blue-300',
  essay: 'bg-purple-50 text-[#A855F7] dark:bg-purple-500/20 dark:text-purple-300',
  quiz: 'bg-emerald-50 text-[#22C55E] dark:bg-emerald-500/20 dark:text-emerald-300',
};

function makeSectionId() {
  return `sec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Student "O‘qish" Study Workspace.
 * - Full ordinary document editor backed by Firestore `studyDocuments` (owner-scoped).
 * - 9 academic document categories + templates.
 * - Version history snapshots, safe export (.md / .txt / print-to-PDF), delete confirmation.
 * - Visible AI buttons strictly disabled with "Tez orada" badge behind `aiDocumentService`.
 */
export function StudyWorkspace() {
  const { profile, subjects, studyDocuments, refreshData, showToast } = useApp();

  const [view, setView] = useState<'hub' | 'editor' | 'export' | 'history'>('hub');
  const [categoryFilter, setCategoryFilter] = useState<'all' | StudyDocumentType>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [newType, setNewType] = useState<StudyDocumentType>('independent_work');
  const [newTitle, setNewTitle] = useState('');
  const [newSubjectId, setNewSubjectId] = useState('');

  const [activeDoc, setActiveDoc] = useState<StudyDocument | null>(null);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<StudyDocument | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredDocs = useMemo(() => {
    const base =
      categoryFilter === 'all'
        ? studyDocuments
        : studyDocuments.filter((d) => d.type === categoryFilter);
    return [...base].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  }, [studyDocuments, categoryFilter]);

  const openCreateForType = (type: StudyDocumentType) => {
    setNewType(type);
    const meta = STUDY_DOCUMENT_TYPES.find((m) => m.type === type);
    setNewTitle('');
    setNewSubjectId(subjects[0]?.id || '');
    setCreateOpen(true);
    if (meta && !newTitle) {
      // leave empty so user enters custom title
    }
  };

  const handleCreateDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const meta = STUDY_DOCUMENT_TYPES.find((m) => m.type === newType) || STUDY_DOCUMENT_TYPES[0];
    const cleanTitle = (newTitle.trim() || meta.label).slice(0, 200);
    const sub = subjects.find((s) => s.id === newSubjectId);
    const now = new Date().toISOString();
    const sections: StudyDocumentSection[] = meta.defaultSections.map((s) => ({
      id: makeSectionId(),
      heading: s.heading,
      content: s.content,
    }));
    const wordCount = countStudyWords(sections);
    const id = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const docRecord: StudyDocument = {
      id,
      ownerId: profile.uid,
      universityId: profile.universityId,
      subjectId: sub?.id || '',
      subjectTitle: sub?.title || '',
      type: newType,
      title: cleanTitle,
      sections,
      status: 'draft',
      wordCount,
      versions: [{ savedAt: now, summary: 'Boshlang‘ich shablon yaratildi', wordCount }],
      createdAt: now,
      updatedAt: now,
    };

    try {
      const { id: _ignore, ...payload } = docRecord;
      await setDoc(doc(db, 'studyDocuments', id), payload);
      await refreshData();
      setActiveDoc(docRecord);
      setActiveSectionId(sections[0]?.id || null);
      setDirty(false);
      setCreateOpen(false);
      setView('editor');
      showToast('Yangi hujjat yaratildi');
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    }
  };

  const openEditor = (d: StudyDocument) => {
    setActiveDoc({ ...d, sections: d.sections.map((s) => ({ ...s })) });
    setActiveSectionId(d.sections[0]?.id || null);
    setDirty(false);
    setView('editor');
  };

  const handleSaveDoc = async () => {
    if (!activeDoc || !profile) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const wordCount = countStudyWords(activeDoc.sections);
      const nextVersions = [
        { savedAt: now, summary: `Saqlandi (${activeDoc.sections.length} bo‘lim)`, wordCount },
        ...(activeDoc.versions || []),
      ].slice(0, 20);

      const updated: Omit<StudyDocument, 'id'> = {
        ownerId: activeDoc.ownerId,
        universityId: activeDoc.universityId,
        subjectId: activeDoc.subjectId || '',
        subjectTitle: activeDoc.subjectTitle || '',
        type: activeDoc.type,
        title: activeDoc.title.trim().slice(0, 200) || 'Nomsiz hujjat',
        sections: activeDoc.sections,
        status: activeDoc.status,
        wordCount,
        versions: nextVersions,
        createdAt: activeDoc.createdAt,
        updatedAt: now,
      };
      await updateDoc(doc(db, 'studyDocuments', activeDoc.id), updated);
      setActiveDoc({ id: activeDoc.id, ...updated });
      setDirty(false);
      showToast('Hujjat saqlandi');
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDoc = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, 'studyDocuments', deleteTarget.id));
      if (activeDoc?.id === deleteTarget.id) {
        setActiveDoc(null);
        setView('hub');
      }
      setDeleteTarget(null);
      showToast('Hujjat o‘chirildi', 'info');
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const insertFormat = (token: 'bold' | 'italic' | 'heading' | 'bullet' | 'number') => {
    if (!activeDoc) return;
    const targetId = activeSectionId || activeDoc.sections[0]?.id;
    if (!targetId) return;
    const snippetMap = {
      bold: ' **qalin matn**',
      italic: ' *kursiv matn*',
      heading: '\n### Kichik sarlavha\n',
      bullet: '\n- Yangi band',
      number: '\n1. Yangi qadam',
    };
    setActiveDoc({
      ...activeDoc,
      sections: activeDoc.sections.map((s) =>
        s.id === targetId ? { ...s, content: `${s.content}${snippetMap[token]}` } : s
      ),
    });
    setDirty(true);
  };

  const addSection = () => {
    if (!activeDoc) return;
    const nextSec: StudyDocumentSection = {
      id: makeSectionId(),
      heading: `${activeDoc.sections.length + 1}-bo‘lim`,
      content: '',
    };
    setActiveDoc({ ...activeDoc, sections: [...activeDoc.sections, nextSec] });
    setActiveSectionId(nextSec.id);
    setDirty(true);
  };

  const removeSection = (sid: string) => {
    if (!activeDoc || activeDoc.sections.length <= 1) return;
    setActiveDoc({
      ...activeDoc,
      sections: activeDoc.sections.filter((s) => s.id !== sid),
    });
    setDirty(true);
  };

  const exportDocument = (format: 'md' | 'txt') => {
    if (!activeDoc) return;
    const lines: string[] = [];
    if (format === 'md') {
      lines.push(`# ${activeDoc.title}`);
      if (activeDoc.subjectTitle) lines.push(`*Fan: ${activeDoc.subjectTitle}*`);
      lines.push('');
      activeDoc.sections.forEach((s) => {
        lines.push(`## ${s.heading}`);
        lines.push(s.content);
        lines.push('');
      });
    } else {
      lines.push(activeDoc.title.toUpperCase());
      if (activeDoc.subjectTitle) lines.push(`Fan: ${activeDoc.subjectTitle}`);
      lines.push('='.repeat(32));
      lines.push('');
      activeDoc.sections.forEach((s) => {
        lines.push(s.heading);
        lines.push('-'.repeat(Math.min(32, s.heading.length)));
        lines.push(s.content);
        lines.push('');
      });
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = activeDoc.title.replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 60) || 'hujjat';
    a.download = `${safeName}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`.${format.toUpperCase()} fayli yuklab olindi`);
  };

  // --- EDITOR SUBVIEW ---
  if (view === 'editor' && activeDoc) {
    const meta = STUDY_DOCUMENT_TYPES.find((m) => m.type === activeDoc.type);
    const wordCount = countStudyWords(activeDoc.sections);
    return (
      <div className="space-y-4 animate-ux-enter max-w-4xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setView('hub')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            O‘qish
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setView('history')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] text-xs font-semibold text-[#0F172A] dark:text-white cursor-pointer"
            >
              <History className="w-3.5 h-3.5" />
              Tarix
            </button>
            <button
              type="button"
              onClick={() => setView('export')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] text-xs font-semibold text-[#0F172A] dark:text-white cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Eksport
            </button>
            <button
              type="button"
              onClick={handleSaveDoc}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saqlanmoqda...' : dirty ? 'Saqlash*' : 'Saqlangan'}
            </button>
          </div>
        </div>

        {/* Document Header & Settings */}
        <div className="rounded-[18px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] dark:text-slate-400">
            <span className="font-semibold text-[#6366F1] dark:text-indigo-300">
              {meta?.label || activeDoc.type}
            </span>
            <div className="flex items-center gap-3">
              <span className="font-mono-num">{wordCount} so‘z</span>
              <select
                value={activeDoc.status}
                onChange={(e) => {
                  setActiveDoc({ ...activeDoc, status: e.target.value as 'draft' | 'ready' });
                  setDirty(true);
                }}
                className="px-2.5 py-1 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-xs font-semibold text-[#0F172A] dark:text-white"
              >
                <option value="draft">Qoralama</option>
                <option value="ready">Tayyor</option>
              </select>
            </div>
          </div>

          <input
            type="text"
            value={activeDoc.title}
            onChange={(e) => {
              setActiveDoc({ ...activeDoc, title: e.target.value });
              setDirty(true);
            }}
            placeholder="Hujjat sarlavhasi..."
            className="w-full text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-white bg-transparent border-b border-transparent focus:border-[#6366F1] focus:outline-none pb-1"
          />

          {/* Ordinary Formatting Toolbar */}
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#E2E8F0] dark:border-[#334155]">
            {[
              { id: 'heading' as const, icon: Heading2, label: 'Sarlavha' },
              { id: 'bold' as const, icon: Bold, label: 'Qalin' },
              { id: 'italic' as const, icon: Italic, label: 'Kursiv' },
              { id: 'bullet' as const, icon: List, label: 'Ro‘yxat' },
              { id: 'number' as const, icon: ListOrdered, label: 'Raqamli' },
            ].map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.id}
                  type="button"
                  title={tool.label}
                  onClick={() => insertFormat(tool.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F1F5F9] dark:bg-slate-800 hover:bg-[#E2E8F0] dark:hover:bg-slate-700 text-xs font-medium text-[#0F172A] dark:text-slate-200 cursor-pointer"
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{tool.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={addSection}
              className="ml-auto inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-500/20 text-[#6366F1] dark:text-indigo-300 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Bo‘lim qo‘shish
            </button>
          </div>
        </div>

        {/* Disabled AI Assistant Panel — strictly "Tez orada" */}
        <div className="rounded-[16px] bg-[#F1F5F9] dark:bg-[#1E293B]/70 border border-[#E2E8F0] dark:border-[#334155] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] dark:text-slate-300">
              <Sparkles className="w-4 h-4 text-[#A855F7]" />
              AI yordamchi amallari
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-purple-100 dark:bg-purple-500/20 text-[#A855F7] dark:text-purple-300 text-[11px] font-semibold">
              {aiDocumentService.statusLabel}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {AI_STUDY_ACTIONS.map((action) => (
              <button
                key={action.id}
                type="button"
                disabled
                title={`${action.label} — Tez orada`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF]/70 dark:bg-[#0F172A]/60 text-xs font-medium text-[#64748B] dark:text-slate-400 opacity-70 cursor-not-allowed"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#A855F7]" />
                {action.label}
                <span className="text-[10px] font-semibold text-[#A855F7]">· Tez orada</span>
              </button>
            ))}
          </div>
        </div>

        {/* Editable Sections */}
        <div className="space-y-3.5">
          {activeDoc.sections.map((sec, idx) => (
            <div
              key={sec.id}
              onClick={() => setActiveSectionId(sec.id)}
              className={`rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border p-4 space-y-2.5 transition-colors ${
                activeSectionId === sec.id
                  ? 'border-[#6366F1]'
                  : 'border-[#E2E8F0] dark:border-[#334155]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={sec.heading}
                  onChange={(e) => {
                    setActiveDoc({
                      ...activeDoc,
                      sections: activeDoc.sections.map((s) =>
                        s.id === sec.id ? { ...s, heading: e.target.value } : s
                      ),
                    });
                    setDirty(true);
                  }}
                  placeholder={`${idx + 1}-bo‘lim sarlavhasi`}
                  className="flex-1 text-sm font-bold text-[#0F172A] dark:text-white bg-transparent focus:outline-none"
                />
                {activeDoc.sections.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeSection(sec.id);
                    }}
                    aria-label="Bo‘limni o‘chirish"
                    className="p-1.5 text-[#94A3B8] hover:text-[#EF4444] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <textarea
                rows={4}
                value={sec.content}
                onChange={(e) => {
                  setActiveDoc({
                    ...activeDoc,
                    sections: activeDoc.sections.map((s) =>
                      s.id === sec.id ? { ...s, content: e.target.value } : s
                    ),
                  });
                  setDirty(true);
                }}
                placeholder="Matnni shu yerga kiriting..."
                className="w-full rounded-[12px] bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] p-3 text-sm text-[#0F172A] dark:text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
              />
            </div>
          ))}
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={() => setDeleteTarget(activeDoc)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EF4444] hover:underline cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Hujjatni o‘chirish
          </button>
        </div>

        <ConfirmationDialog
          open={Boolean(deleteTarget)}
          title="Hujjatni o‘chirish"
          description={`“${deleteTarget?.title || ''}” hujjatini butunlay o‘chirmoqchimisiz?`}
          confirmLabel="O‘chirish"
          destructive
          busy={deleting}
          onConfirm={handleDeleteDoc}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    );
  }

  // --- EXPORT SUBVIEW ---
  if (view === 'export' && activeDoc) {
    return (
      <div className="space-y-5 animate-ux-enter max-w-2xl mx-auto">
        <button
          type="button"
          onClick={() => setView('editor')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Muharrirga qaytish
        </button>

        <div className="rounded-[18px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-6 space-y-4">
          <h2 className="text-xl font-bold text-[#0F172A] dark:text-white">
            Hujjatni eksport qilish
          </h2>
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            “{activeDoc.title}” hujjatini quyidagi formatlarda yuklab olishingiz yoki chop etishingiz mumkin.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={() => exportDocument('md')}
              className="p-4 rounded-[14px] border border-[#E2E8F0] dark:border-[#334155] hover:border-[#6366F1] text-left space-y-1 cursor-pointer"
            >
              <Download className="w-5 h-5 text-[#6366F1]" />
              <p className="text-sm font-semibold text-[#0F172A] dark:text-white">Markdown (.md)</p>
              <p className="text-xs text-[#64748B] dark:text-slate-400">Sarlavha va formatlash bilan.</p>
            </button>

            <button
              type="button"
              onClick={() => exportDocument('txt')}
              className="p-4 rounded-[14px] border border-[#E2E8F0] dark:border-[#334155] hover:border-[#6366F1] text-left space-y-1 cursor-pointer"
            >
              <FileText className="w-5 h-5 text-[#3B82F6]" />
              <p className="text-sm font-semibold text-[#0F172A] dark:text-white">Oddiy matn (.txt)</p>
              <p className="text-xs text-[#64748B] dark:text-slate-400">Har qanday qurilmada ochiladi.</p>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="p-4 rounded-[14px] border border-[#E2E8F0] dark:border-[#334155] hover:border-[#6366F1] text-left space-y-1 cursor-pointer"
            >
              <Printer className="w-5 h-5 text-[#22C55E]" />
              <p className="text-sm font-semibold text-[#0F172A] dark:text-white">Chop etish / PDF</p>
              <p className="text-xs text-[#64748B] dark:text-slate-400">Brauzer orqali PDF saqlash.</p>
            </button>

            <div className="p-4 rounded-[14px] border border-dashed border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-left space-y-1 opacity-75">
              <Presentation className="w-5 h-5 text-[#A855F7]" />
              <p className="text-sm font-semibold text-[#0F172A] dark:text-white">DOCX / PPTX</p>
              <p className="text-xs font-semibold text-[#A855F7]">Tez orada</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- HISTORY SUBVIEW ---
  if (view === 'history' && activeDoc) {
    return (
      <div className="space-y-5 animate-ux-enter max-w-2xl mx-auto">
        <button
          type="button"
          onClick={() => setView('editor')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Muharrirga qaytish
        </button>

        <div className="rounded-[18px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-6 space-y-4">
          <h2 className="text-xl font-bold text-[#0F172A] dark:text-white">
            Hujjat tarixi
          </h2>
          {(!activeDoc.versions || activeDoc.versions.length === 0) ? (
            <p className="text-sm text-[#64748B] dark:text-slate-400">Hozircha saqlangan versiyalar yo‘q.</p>
          ) : (
            <div className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
              {activeDoc.versions.map((v, i) => (
                <div key={`${v.savedAt}_${i}`} className="py-3 flex items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-[#6366F1]" />
                    <div>
                      <p className="font-medium text-[#0F172A] dark:text-white">{v.summary}</p>
                      <p className="text-xs text-[#64748B] dark:text-slate-400">
                        {formatShortDate(v.savedAt)} · {formatTimeOnly(v.savedAt)}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono-num text-xs text-[#64748B] dark:text-slate-400">
                    {v.wordCount} so‘z
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- MAIN HUB ---
  return (
    <div className="space-y-6 animate-ux-enter">
      <PageHeader
        title="O‘qish"
        subtitle="Prezentatsiya, mustaqil ish, konspekt, referat va boshqa o‘quv hujjatlaringizni yarating va tartiblang."
        action={
          <button
            type="button"
            onClick={() => openCreateForType('independent_work')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] bg-[#6366F1] hover:bg-[#4F46E5] text-white text-sm font-semibold cursor-pointer whitespace-nowrap min-h-[42px]"
          >
            <Plus className="w-4 h-4" />
            Yangi hujjat
          </button>
        }
      />

      {/* Disabled AI Banner (Strictly "Tez orada") */}
      <section className="rounded-[18px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#A855F7]" />
            <h2 className="text-sm font-bold text-[#0F172A] dark:text-white">
              AI yordamida hujjat tayyorlash
            </h2>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-purple-100 dark:bg-purple-500/20 text-[#A855F7] dark:text-purple-300 text-[11px] font-semibold">
            Tez orada
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {AI_STUDY_ACTIONS.map((action) => (
            <button
              key={action.id}
              type="button"
              disabled
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-xs font-medium text-[#64748B] dark:text-slate-400 opacity-75 cursor-not-allowed"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#A855F7]" />
              {action.label}
              <span className="text-[10px] font-semibold text-[#A855F7]">· Tez orada</span>
            </button>
          ))}
        </div>
      </section>

      {/* 9 Study Document Categories / Templates */}
      <section className="space-y-3">
        <h2 className="text-[17px] font-semibold text-[#0F172A] dark:text-white">
          Hujjat turlari va shablonlar
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-3">
          {STUDY_DOCUMENT_TYPES.map((item) => {
            const Icon = DOC_ICONS[item.type];
            return (
              <button
                key={item.type}
                type="button"
                onClick={() => openCreateForType(item.type)}
                className="text-left rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 space-y-2 hover:border-[#6366F1]/60 transition-colors cursor-pointer"
              >
                <div className={`w-10 h-10 rounded-[12px] flex items-center justify-center ${DOC_COLORS[item.type]}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <p className="text-sm font-semibold text-[#0F172A] dark:text-white truncate">
                  {item.label}
                </p>
                <p className="text-xs text-[#64748B] dark:text-slate-400 line-clamp-2 leading-snug">
                  {item.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* My Documents */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[17px] font-semibold text-[#0F172A] dark:text-white">
            Mening hujjatlarim ({filteredDocs.length})
          </h2>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | StudyDocumentType)}
            className="h-9 px-3 rounded-[10px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] text-xs font-medium text-[#0F172A] dark:text-white"
          >
            <option value="all">Barcha turlar</option>
            {STUDY_DOCUMENT_TYPES.map((m) => (
              <option key={m.type} value={m.type}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        {filteredDocs.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="Hozircha saqlangan hujjatlar yo‘q"
            description="Yuqoridagi shablonlardan birini tanlab birinchi konspekt, referat yoki mustaqil ishingizni yarating."
            actionLabel="Yangi hujjat yaratish"
            onAction={() => openCreateForType('independent_work')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredDocs.map((d) => {
              const Icon = DOC_ICONS[d.type];
              const meta = STUDY_DOCUMENT_TYPES.find((m) => m.type === d.type);
              return (
                <div
                  key={d.id}
                  className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 flex items-start gap-3.5 hover:border-[#6366F1]/50 transition-colors"
                >
                  <div className={`w-11 h-11 rounded-[12px] flex items-center justify-center shrink-0 ${DOC_COLORS[d.type]}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => openEditor(d)}
                      className="text-left w-full cursor-pointer"
                    >
                      <p className="text-[11px] font-semibold text-[#6366F1] dark:text-indigo-300">
                        {meta?.label || d.type}
                        {d.subjectTitle ? ` · ${d.subjectTitle}` : ''}
                      </p>
                      <h3 className="text-sm font-bold text-[#0F172A] dark:text-white truncate">
                        {d.title}
                      </h3>
                      <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                        {d.wordCount} so‘z · {formatShortDate(d.updatedAt)} ·{' '}
                        {d.status === 'ready' ? 'Tayyor' : 'Qoralama'}
                      </p>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(d)}
                    aria-label="Hujjatni o‘chirish"
                    className="p-1.5 text-[#94A3B8] hover:text-[#EF4444] cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Create Modal */}
      <Modal
        open={createOpen}
        title="Yangi o‘quv hujjati yaratish"
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={handleCreateDoc} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1.5">
              Hujjat turi
            </label>
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as StudyDocumentType)}
              className="w-full h-11 px-3 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] text-sm"
            >
              {STUDY_DOCUMENT_TYPES.map((m) => (
                <option key={m.type} value={m.type}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1.5">
              Sarlavha
            </label>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="masalan: Algoritmlar bo‘yicha 1-mustaqil ish"
              className="w-full h-11 px-3.5 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] text-sm"
            />
          </div>

          {subjects.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1.5">
                Fan (ixtiyoriy)
              </label>
              <select
                value={newSubjectId}
                onChange={(e) => setNewSubjectId(e.target.value)}
                className="w-full h-11 px-3 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] text-sm"
              >
                <option value="">Fanga biriktirilmagan</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2.5 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] text-sm cursor-pointer"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-[12px] bg-[#6366F1] hover:bg-[#4F46E5] text-white text-sm font-semibold cursor-pointer"
            >
              Yaratish va ochish
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Hujjatni o‘chirish"
        description={`“${deleteTarget?.title || ''}” hujjatini o‘chirishni tasdiqlaysizmi?`}
        confirmLabel="O‘chirish"
        destructive
        busy={deleting}
        onConfirm={handleDeleteDoc}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
