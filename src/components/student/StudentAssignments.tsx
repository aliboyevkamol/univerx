import React, { useRef, useState } from 'react';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ClipboardCheck,
  ClipboardList,
  Download,
  ExternalLink,
  FileText,
  FileUp,
  MessageSquare,
  Paperclip,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { db, getFriendlyError } from '../../lib/firebase';
import { formatUzDate, uz } from '../../lib/i18n';
import { useApp } from '../AppContext';
import {
  Assignment,
  ASSIGNMENT_TYPES,
  safeUrl,
  Submission,
  SUBMISSION_STATUS_META,
} from '../../types/univerx';
import {
  EmptyState,
  PageHeader,
  StatusLabel,
} from '../ui/Primitives';

const ALLOWED_EXTENSIONS = ['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.png', '.jpg', '.jpeg', '.zip', '.txt'];
const MAX_FILE_BYTES = 25 * 1024 * 1024;

interface QueuedFile {
  id: string;
  name: string;
  meta: string;
  progress: number;
}

function getFileBadge(name?: string) {
  const lower = (name || '').toLowerCase();
  if (lower.endsWith('.pdf')) return { label: 'PDF', bg: 'bg-[#FEE2E2]', text: 'text-[#EF4444]' };
  if (lower.endsWith('.doc') || lower.endsWith('.docx')) return { label: 'DOC', bg: 'bg-[#DBEAFE]', text: 'text-[#2563EB]' };
  if (lower.endsWith('.ppt') || lower.endsWith('.pptx')) return { label: 'PPT', bg: 'bg-[#FFEDD5]', text: 'text-[#EA580C]' };
  if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return { label: 'IMG', bg: 'bg-[#F3E8FF]', text: 'text-[#9333EA]' };
  return { label: 'FILE', bg: 'bg-[#EEF2FF]', text: 'text-[#6366F1]' };
}

export function StudentAssignments({
  onOpenMessages,
}: {
  onOpenMessages?: () => void;
}) {
  const { profile, assignments, submissions, refreshData, showToast } = useApp();
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [selectedAsg, setSelectedAsg] = useState<Assignment | null>(null);
  const [showComposer, setShowComposer] = useState(false);
  const composerRef = useRef<HTMLFormElement | null>(null);

  const [explanation, setExplanation] = useState('');
  const [attachUrl, setAttachUrl] = useState('');
  const [queuedFiles, setQueuedFiles] = useState<QueuedFile[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitConfirmed, setSubmitConfirmed] = useState(false);

  const visibleAssignments = assignments
    .filter((a) => !a.isTemplate)
    .filter((a) => typeFilter === 'All' || a.type === typeFilter);

  const subByAsg = new Map<string, Submission>();
  submissions.forEach((s) => subByAsg.set(s.assignmentId, s));

  const openDetail = (asg: Assignment) => {
    const existing = subByAsg.get(asg.id);
    setSelectedAsg(asg);
    setExplanation(existing?.explanation || '');
    setAttachUrl(existing?.attachmentUrl || '');
    setQueuedFiles(
      existing?.attachmentName
        ? [{ id: 'existing', name: existing.attachmentName, meta: existing.attachmentMeta || 'Tasdiqlangan fayl', progress: 100 }]
        : []
    );
    setFileError(null);
    setSubmitConfirmed(false);
    setShowComposer(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenComposer = () => {
    setShowComposer(true);
    window.setTimeout(() => {
      composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const valid: QueuedFile[] = [];
    for (const file of files) {
      const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
      if (!ALLOWED_EXTENSIONS.includes(ext)) {
        setFileError(`"${file.name}" formati qoʻllab-quvvatlanmaydi. Ruxsat etilgan: PDF, DOCX, PPTX, PNG, JPG, ZIP, TXT.`);
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        setFileError(`"${file.name}" hajmi 25 MB limitdan oshib ketdi.`);
        continue;
      }
      const kb = Math.max(1, Math.round(file.size / 1024));
      valid.push({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: file.name.slice(0, 160),
        meta: `${kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`}`,
        progress: 100,
      });
    }
    setQueuedFiles((prev) => [...prev.filter((f) => f.id !== 'existing'), ...valid].slice(0, 5));
    e.target.value = '';
  };

  const removeQueuedFile = (id: string) => {
    setQueuedFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !selectedAsg) return;
    const cleanUrl = attachUrl.trim() ? safeUrl(attachUrl.trim()) : null;
    if (attachUrl.trim() && !cleanUrl) {
      showToast('Havola https:// yoki http:// bilan boshlanishi kerak.', 'error');
      return;
    }
    if (!explanation.trim() && !cleanUrl && queuedFiles.length === 0) {
      showToast('Izoh yozing, havola qoʻshing yoki fayl biriktiring.', 'error');
      return;
    }

    setSubmitting(true);
    const existing = subByAsg.get(selectedAsg.id);
    const now = new Date().toISOString();
    const combinedNames = queuedFiles.map((f) => f.name).join(', ').slice(0, 180);
    const combinedMeta = queuedFiles.map((f) => f.meta).join(' | ').slice(0, 160);

    try {
      if (existing) {
        await updateDoc(doc(db, 'submissions', existing.id), {
          status: 'submitted',
          explanation: explanation.trim().slice(0, 3000),
          attachmentUrl: cleanUrl || '',
          attachmentName: combinedNames,
          attachmentMeta: combinedMeta,
          attemptCount: (existing.attemptCount || 1) + 1,
          submittedAt: now,
        });
      } else {
        const id = `sub_${selectedAsg.id}_${profile.uid}`.slice(0, 120);
        await setDoc(doc(db, 'submissions', id), {
          universityId: profile.universityId,
          assignmentId: selectedAsg.id,
          assignmentTitle: selectedAsg.title,
          subjectId: selectedAsg.subjectId,
          subjectTitle: selectedAsg.subjectTitle || '',
          studentId: profile.uid,
          studentName: profile.displayName,
          groupName: profile.groupName || '',
          teacherId: selectedAsg.teacherId,
          status: 'submitted',
          explanation: explanation.trim().slice(0, 3000),
          attachmentUrl: cleanUrl || '',
          attachmentName: combinedNames,
          attachmentMeta: combinedMeta,
          attemptCount: 1,
          maxScore: selectedAsg.maxScore || 100,
          submittedAt: now,
        });
      }
      setSubmitConfirmed(true);
      setShowComposer(false);
      showToast(uz.assignment.submittedSuccess);
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Dedicated Screen 4 — "Topshiriq" Assignment Detail Screen matching Phone 4
  if (selectedAsg) {
    const existing = subByAsg.get(selectedAsg.id);
    const locked = existing && !['assigned', 'in_progress', 'revision_requested'].includes(existing.status);
    const extUrl = safeUrl(selectedAsg.attachmentUrl);
    const statusKey = existing?.status || 'assigned';
    const statusBadgeText = existing ? SUBMISSION_STATUS_META[statusKey].label : uz.assignment.notSubmitted;
    const statusBadgeClass =
      statusKey === 'accepted'
        ? 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-500/20 dark:text-emerald-300'
        : statusKey === 'revision_requested' || statusKey === 'rejected'
        ? 'bg-[#FEE2E2] text-[#B91C1C] dark:bg-red-500/20 dark:text-red-300'
        : statusKey === 'submitted' || statusKey === 'under_review'
        ? 'bg-[#EEF2FF] text-[#4F46E5] dark:bg-indigo-500/20 dark:text-indigo-300'
        : 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-500/20 dark:text-emerald-300';

    const materialsList: { id: string; name: string; meta: string; url: string }[] = [];
    if (extUrl) {
      materialsList.push({
        id: 'ref-url',
        name: selectedAsg.attachmentName || 'Topshiriq_materiallari',
        meta: 'Oʻqituvchi biriktirgan havola',
        url: extUrl,
      });
    }

    return (
      <div className="space-y-5 animate-ux-enter max-w-2xl mx-auto">
        {/* Centered Top Header matching Phone 4: <  Topshiriq */}
        <div className="relative flex items-center justify-center min-h-[44px]">
          <button
            type="button"
            onClick={() => setSelectedAsg(null)}
            aria-label={uz.common.back}
            className="absolute left-0 w-10 h-10 rounded-2xl flex items-center justify-center text-[#0F172A] dark:text-white hover:bg-[#E2E8F0]/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
            {uz.assignment.screenTitle}
          </h1>
        </div>

        {/* Main Rounded Card Sheet matching Phone 4 */}
        <div className="rounded-[24px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] shadow-[0_14px_38px_-16px_rgba(79,70,229,0.16)] p-5 sm:p-6 space-y-5">
          {/* Hero Row: Gradient Icon Square + Title/Subject + Status Pill */}
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#6366F1] via-[#7C3AED] to-[#A855F7] text-white flex items-center justify-center shrink-0 shadow-[0_10px_22px_-8px_rgba(99,102,241,0.6)]">
              <ClipboardCheck className="w-7 h-7" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0F172A] dark:text-white leading-snug">
                {selectedAsg.title}
              </h2>
              <p className="text-sm text-[#64748B] dark:text-slate-400 truncate mt-0.5">
                {selectedAsg.subjectTitle || selectedAsg.type}
              </p>
            </div>
            <span className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap ${statusBadgeClass}`}>
              {statusBadgeText}
            </span>
          </div>

          <hr className="border-[#E2E8F0] dark:border-[#334155]" />

          {/* Due Date Row */}
          <div className="flex items-start gap-3">
            <Calendar className="w-5 h-5 text-[#475569] dark:text-[#94A3B8] mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                {uz.assignment.dueDate}
              </p>
              <p className="font-display text-sm sm:text-base font-bold text-[#0F172A] dark:text-white mt-0.5">
                {formatUzDate(selectedAsg.dueDate, true)}
              </p>
            </div>
          </div>

          <hr className="border-[#E2E8F0] dark:border-[#334155]" />

          {/* Description Row */}
          <div className="flex items-start gap-3">
            <FileText className="w-5 h-5 text-[#475569] dark:text-slate-400 mt-0.5 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-[#64748B] dark:text-slate-400">
                {uz.assignment.description}
              </p>
              <p className="text-sm text-[#0F172A] dark:text-slate-200 leading-relaxed mt-1 whitespace-pre-line">
                {selectedAsg.instructions || uz.assignment.noDescription}
              </p>
            </div>
          </div>

          {/* Materials List matching Phone 4 PDF/DOC cards */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A] dark:text-white">
              <Paperclip className="w-4 h-4 text-[#475569] dark:text-slate-400" />
              <span>
                {uz.assignment.materials} ({materialsList.length})
              </span>
            </div>

            {materialsList.length === 0 ? (
              <div className="rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/40 border border-[#E2E8F0]/80 dark:border-slate-800 px-4 py-3 text-xs text-[#64748B] dark:text-slate-400">
                {uz.assignment.noMaterials}
              </div>
            ) : (
              <div className="space-y-2">
                {materialsList.map((mat) => {
                  const badge = getFileBadge(mat.name);
                  return (
                    <a
                      key={mat.id}
                      href={mat.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/50 border border-[#E2E8F0]/80 dark:border-slate-700/80 px-3.5 py-3 hover:border-[#6366F1]/50 transition-colors"
                    >
                      <div className={`w-10 h-10 rounded-xl ${badge.bg} ${badge.text} font-extrabold text-[11px] flex items-center justify-center shrink-0`}>
                        {badge.label}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#0F172A] dark:text-white truncate">
                          {mat.name}
                        </p>
                        <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                          {mat.meta}
                        </p>
                      </div>
                      <Download className="w-4 h-4 text-[#475569] dark:text-slate-300 shrink-0" />
                    </a>
                  );
                })}
              </div>
            )}
          </div>

          {/* Teacher Feedback (when available) */}
          {existing?.feedback && (
            <div className="rounded-2xl bg-[#EEF2FF]/70 dark:bg-indigo-500/10 border border-[#C7D2FE] dark:border-indigo-500/30 p-4 space-y-1">
              <p className="text-xs font-bold text-[#4F46E5] dark:text-indigo-300">
                {uz.assignment.teacherFeedback}
              </p>
              <p className="text-sm text-[#0F172A] dark:text-slate-200 leading-relaxed">
                {existing.feedback}
              </p>
            </div>
          )}

          {/* Confirmed Submission Banner */}
          {submitConfirmed && (
            <div className="rounded-2xl bg-[#DCFCE7] dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 p-3.5 flex items-center gap-2.5 text-sm font-semibold text-[#15803D] dark:text-emerald-300">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>{uz.assignment.submittedSuccess}</span>
            </div>
          )}

          {/* Existing Submission History Summary */}
          {existing && (
            <div className="rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/40 border border-[#E2E8F0]/80 dark:border-slate-800 p-3.5 flex items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-semibold text-[#0F172A] dark:text-white">
                  {uz.assignment.attempt} #{existing.attemptCount || 1}
                </p>
                <p className="text-[#64748B] dark:text-slate-400 mt-0.5">
                  {existing.submittedAt ? formatUzDate(existing.submittedAt, true) : '—'}
                </p>
              </div>
              {typeof existing.score === 'number' && (
                <span className="font-display text-sm font-bold text-[#6366F1] dark:text-indigo-300">
                  {existing.score} / {existing.maxScore || selectedAsg.maxScore || 100}
                </span>
              )}
            </div>
          )}

          {/* Primary Action Buttons matching Phone 4 */}
          <div className="space-y-2.5 pt-2">
            {!locked && (
              <button
                type="button"
                onClick={handleOpenComposer}
                className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-2xl bg-gradient-to-r from-[#5B4FE9] via-[#7C3AED] to-[#A855F7] text-white text-[15px] font-semibold shadow-[0_14px_28px_-10px_rgba(124,58,237,0.55)] hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer min-h-[54px]"
              >
                <Upload className="w-5 h-5" />
                <span>{existing ? uz.assignment.resubmitAction : uz.assignment.uploadButton}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (onOpenMessages) onOpenMessages();
                else showToast('Xabarlar boʻlimini oching.');
              }}
              className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-[#F1F5F9] dark:bg-slate-800/80 hover:bg-[#E2E8F0] dark:hover:bg-slate-700/80 text-[#0F172A] dark:text-white text-[15px] font-semibold transition-colors cursor-pointer min-h-[50px]"
            >
              <MessageSquare className="w-5 h-5 text-[#475569] dark:text-slate-300" />
              <span>{uz.assignment.askQuestion}</span>
            </button>
          </div>
        </div>

        {/* Inline Submission Composer */}
        {showComposer && !locked && (
          <form
            ref={composerRef}
            onSubmit={handleSubmit}
            className="rounded-[24px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-5 sm:p-6 space-y-4 shadow-[0_12px_32px_-16px_rgba(79,70,229,0.18)] animate-ux-enter"
          >
            <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-white">
              {uz.assignment.submitTitle}
            </h3>

            <div>
              <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300 mb-1.5">
                {uz.assignment.commentLabel}
              </label>
              <textarea
                rows={3}
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                placeholder={uz.assignment.commentPlaceholder}
                className="w-full rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-900/60 px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#475569] dark:text-slate-300 mb-1.5">
                {uz.assignment.linkLabel}
              </label>
              <div className="relative">
                <input
                  type="url"
                  value={attachUrl}
                  onChange={(e) => setAttachUrl(e.target.value)}
                  placeholder={uz.assignment.linkPlaceholder}
                  className="w-full rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-900/60 pl-3.5 pr-9 py-2.5 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
                />
                <ExternalLink className="w-4 h-4 text-[#94A3B8] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-2">
              <label className="flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#CBD5E1] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-900/40 px-4 py-4 text-sm font-medium text-[#475569] dark:text-slate-300 hover:border-[#6366F1] cursor-pointer transition-colors">
                <FileUp className="w-5 h-5 text-[#6366F1]" />
                <span>{uz.assignment.pickFiles}</span>
                <input
                  type="file"
                  multiple
                  accept={ALLOWED_EXTENSIONS.join(',')}
                  onChange={handleFilesSelected}
                  className="sr-only"
                />
              </label>

              {fileError && <p className="text-xs font-medium text-[#EF4444]">{fileError}</p>}

              {queuedFiles.length > 0 && (
                <div className="space-y-2">
                  {queuedFiles.map((f) => {
                    const badge = getFileBadge(f.name);
                    return (
                      <div key={f.id} className="flex items-center gap-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/50 border border-[#E2E8F0] dark:border-slate-700 px-3 py-2.5">
                        <div className={`w-8 h-8 rounded-lg ${badge.bg} ${badge.text} text-[10px] font-bold flex items-center justify-center shrink-0`}>
                          {badge.label}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[#0F172A] dark:text-white truncate">{f.name}</p>
                          <p className="text-[11px] text-[#64748B] dark:text-slate-400">{f.meta}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeQueuedFile(f.id)}
                          aria-label="Faylni olib tashlash"
                          className="text-[#94A3B8] hover:text-[#EF4444] cursor-pointer p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <p className="text-[11px] text-[#64748B] dark:text-slate-400 leading-relaxed">
                {uz.assignment.filesMetaNote}
              </p>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setShowComposer(false)}
                className="px-4 py-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-sm font-medium text-[#64748B] dark:text-slate-300 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
              >
                {uz.common.cancel}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#5B4FE9] via-[#7C3AED] to-[#A855F7] text-white text-sm font-semibold shadow-md hover:opacity-95 disabled:opacity-60 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? uz.assignment.submitting : uz.assignment.submitAction}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    );
  }

  // Assignments List Screen (Uzbek)
  return (
    <div className="space-y-5 animate-ux-enter">
      <PageHeader
        title={uz.assignment.allTasksTitle}
        subtitle={uz.assignment.allTasksSub}
      />

      {/* Horizontal Filter Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {['All', ...ASSIGNMENT_TYPES].map((t) => {
          const active = typeFilter === t;
          return (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer min-h-[38px] ${
                active
                  ? 'bg-[#4F46E5] text-white shadow-sm'
                  : 'bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] text-[#475569] dark:text-[#CBD5E1] hover:border-[#4F46E5]/50'
              }`}
            >
              {t === 'All' ? uz.assignment.filterAll : t}
            </button>
          );
        })}
      </div>

      {visibleAssignments.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={uz.assignment.noTasksTitle}
          description={uz.assignment.noTasksDesc}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleAssignments.map((asg) => {
            const sub = subByAsg.get(asg.id);
            return (
              <button
                key={asg.id}
                type="button"
                onClick={() => openDetail(asg)}
                className="text-left rounded-[20px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 sm:p-5 flex items-start gap-3.5 shadow-[0_8px_24px_-14px_rgba(15,23,42,0.1)] hover:border-[#4F46E5]/50 transition-all cursor-pointer"
              >
                <div className="w-12 h-12 rounded-2xl bg-[#EEF2FF] dark:bg-indigo-500/15 text-[#6366F1] dark:text-indigo-300 flex items-center justify-center shrink-0">
                  <ClipboardCheck className="w-6 h-6" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-[11px] font-semibold text-[#6366F1] dark:text-indigo-400">
                    {asg.type}
                    {asg.subjectTitle ? ` · ${asg.subjectTitle}` : ''}
                  </p>
                  <h3 className="font-display text-[15px] font-bold text-[#0F172A] dark:text-white leading-snug truncate">
                    {asg.title}
                  </h3>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-xs text-[#64748B] dark:text-slate-400 font-mono-num">
                      {formatUzDate(asg.dueDate, true)}
                    </span>
                    <StatusLabel status={sub?.status || 'assigned'} />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
