import React, { useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { CalendarClock, CheckCircle2, Clock, MapPin, Plus, XCircle } from 'lucide-react';
import { db, getFriendlyError } from '../../lib/firebase';
import { bookConsultationSlot, cancelConsultationBooking } from '../../lib/dataService';
import { useApp } from '../AppContext';
import { Consultation } from '../../types/univerx';
import {
  ConfirmationDialog,
  EmptyState,
  inputClass,
  labelClass,
  Modal,
  PageHeader,
  textareaClass,
} from '../ui/Primitives';

export function ConsultationsView() {
  const { profile, workspaceRole, consultations, subjects, refreshData, showToast } = useApp();
  const isTeacherOrAdmin = workspaceRole === 'teacher' || workspaceRole === 'admin';
  const [bookingSlot, setBookingSlot] = useState<Consultation | null>(null);
  const [cancelSlotId, setCancelSlotId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const [subjectTitle, setSubjectTitle] = useState('');
  const [date, setDate] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('14:00');
  const [durationMin, setDurationMin] = useState(30);
  const [location, setLocation] = useState('A-bino, 310');

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !bookingSlot) return;
    setBusyId(bookingSlot.id);
    try {
      await bookConsultationSlot(bookingSlot.id, profile, note);
      showToast('Konsultatsiya vaqti tasdiqlandi');
      setBookingSlot(null);
      setNote('');
      await refreshData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : getFriendlyError(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const confirmCancel = async () => {
    if (!cancelSlotId) return;
    setBusyId(cancelSlotId);
    try {
      await cancelConsultationBooking(cancelSlotId);
      showToast('Band qilish bekor qilindi');
      setCancelSlotId(null);
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const id = `cons_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      await setDoc(doc(db, 'consultations', id), {
        universityId: profile.universityId,
        teacherId: profile.uid,
        teacherName: profile.displayName,
        subjectTitle: subjectTitle.trim() || subjects[0]?.title || 'Umumiy konsultatsiya',
        date,
        startTime,
        durationMin: Number(durationMin),
        location: location.trim(),
        status: 'available',
      });
      showToast('Konsultatsiya vaqti qo‘shildi');
      setShowCreate(false);
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    }
  };

  return (
    <div className="space-y-6 animate-ux-enter">
      <PageHeader
        title="Konsultatsiyalar"
        subtitle={
          isTeacherOrAdmin
            ? 'Bo‘sh konsultatsiya vaqtlarini belgilang va talabalar yozuvlarini boshqaring.'
            : 'O‘qituvchilar qabul vaqtlarini band qiling. Bir vaqtga ikki marta yozilish avtomatik oldi olinadi.'
        }
        action={
          isTeacherOrAdmin ? (
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold cursor-pointer whitespace-nowrap min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              Vaqt qo‘shish
            </button>
          ) : undefined
        }
      />

      {consultations.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="Hozircha konsultatsiya vaqtlari yo‘q"
          description={
            isTeacherOrAdmin
              ? 'Talabalar yozilishi uchun ochiq qabul vaqtini qo‘shing.'
              : 'O‘qituvchilar hali ochiq konsultatsiya vaqtlarini e’lon qilishmagan.'
          }
          actionLabel={isTeacherOrAdmin ? 'Birinchi vaqtni qo‘shish' : undefined}
          onAction={isTeacherOrAdmin ? () => setShowCreate(true) : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {consultations.map((slot) => {
            const isMine = slot.bookedByStudentId === profile?.uid;
            const statusLabel =
              slot.status === 'available'
                ? 'Bo‘sh'
                : slot.status === 'booked'
                ? 'Band'
                : slot.status === 'cancelled'
                ? 'Bekor qilingan'
                : 'Yakunlangan';
            return (
              <div
                key={slot.id}
                className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono-num font-medium text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                      {slot.date} · {slot.startTime}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        slot.status === 'available'
                          ? 'text-[#16A34A] dark:text-[#4ADE80]'
                          : slot.status === 'booked'
                          ? 'text-[#2563EB] dark:text-[#60A5FA]'
                          : 'text-[#64748B] dark:text-[#94A3B8]'
                      }`}
                    >
                      {slot.status === 'available' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      {statusLabel}
                    </span>
                  </div>

                  <h3 className="font-display font-semibold text-base text-[#0F172A] dark:text-white leading-snug">
                    {slot.subjectTitle || 'Umumiy konsultatsiya'}
                  </h3>

                  <div className="space-y-1 text-xs text-[#475569] dark:text-[#CBD5E1]">
                    <p>{slot.teacherName}</p>
                    <p className="inline-flex items-center gap-1.5 mr-3">
                      <Clock className="w-3.5 h-3.5 text-[#64748B] dark:text-[#94A3B8]" />
                      {slot.durationMin} daq.
                    </p>
                    <p className="inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#64748B] dark:text-[#94A3B8]" />
                      {slot.location}
                    </p>
                  </div>

                  {slot.status === 'booked' && (isTeacherOrAdmin || isMine) && (
                    <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#334155] text-xs text-[#64748B] dark:text-[#94A3B8]">
                      <span className="font-semibold text-[#0F172A] dark:text-slate-200">
                        {slot.bookedByStudentName || 'Talaba'}
                      </span>
                      {slot.note ? ` · ${slot.note}` : ''}
                    </div>
                  )}
                </div>

                <div>
                  {slot.status === 'available' && !isTeacherOrAdmin && (
                    <button
                      type="button"
                      disabled={busyId === slot.id}
                      onClick={() => setBookingSlot(slot)}
                      className="w-full h-11 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Vaqt band qilish
                    </button>
                  )}
                  {slot.status === 'booked' && (isMine || isTeacherOrAdmin) && (
                    <button
                      type="button"
                      disabled={busyId === slot.id}
                      onClick={() => setCancelSlotId(slot.id)}
                      className="w-full h-11 rounded-xl border border-[#E2E8F0] dark:border-[#334155] text-xs font-semibold text-[#DC2626] dark:text-[#F87171] hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                    >
                      Bandni bekor qilish
                    </button>
                  )}
                  {slot.status === 'available' && isTeacherOrAdmin && (
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Talaba yozilishi kutilmoqda
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={!!bookingSlot}
        title="Konsultatsiyani tasdiqlash"
        subtitle={bookingSlot ? `${bookingSlot.date} · ${bookingSlot.startTime} · ${bookingSlot.teacherName}` : undefined}
        onClose={() => setBookingSlot(null)}
      >
        <form onSubmit={handleBook} className="space-y-4">
          <div>
            <label className={labelClass}>Mavzu yoki savol (ixtiyoriy)</label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={300}
              placeholder="Muhokama qilmoqchi bo‘lgan savolingizni qisqacha yozing..."
              className={textareaClass}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBookingSlot(null)}
              className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] text-sm font-medium text-[#475569] dark:text-[#CBD5E1] cursor-pointer min-h-[44px]"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={busyId !== null}
              className="px-5 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold cursor-pointer min-h-[44px]"
            >
              Tasdiqlash
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={showCreate} title="Konsultatsiya vaqti qo‘shish" onClose={() => setShowCreate(false)}>
        <form onSubmit={handleCreateSlot} className="space-y-4">
          <div>
            <label className={labelClass}>Fan</label>
            <select
              value={subjectTitle}
              onChange={(e) => setSubjectTitle(e.target.value)}
              className={inputClass}
            >
              <option value="">Umumiy qabul soati</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.title}>{s.title}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Sana</label>
              <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Boshlanish vaqti</label>
              <input type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Davomiyligi (daq.)</label>
              <input
                type="number"
                min={10}
                max={120}
                required
                value={durationMin}
                onChange={(e) => setDurationMin(Number(e.target.value))}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Xona / joy</label>
              <input type="text" required value={location} onChange={(e) => setLocation(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] text-sm font-medium text-[#475569] dark:text-[#CBD5E1] cursor-pointer min-h-[44px]"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold cursor-pointer min-h-[44px]"
            >
              E’lon qilish
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(cancelSlotId)}
        title="Bandni bekor qilish"
        description="Haqiqatan ham ushbu konsultatsiya yozuvini bekor qilmoqchimisiz? Vaqt yana boshqa talabalar uchun bo‘sh bo‘ladi."
        confirmLabel="Ha, bekor qilish"
        cancelLabel="Qolish"
        destructive
        busy={Boolean(cancelSlotId && busyId === cancelSlotId)}
        onConfirm={confirmCancel}
        onCancel={() => setCancelSlotId(null)}
      />
    </div>
  );
}
