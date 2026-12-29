import React, { useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { ArrowLeft, Link2, MessageSquare, Plus, Search, Send, Users } from 'lucide-react';
import { db, getFriendlyError } from '../../lib/firebase';
import { useApp } from '../AppContext';
import {
  Conversation,
  formatTimeOnly,
  Message,
  safeUrl,
} from '../../types/univerx';
import { Avatar, EmptyState, inputClass, labelClass, Modal, PageHeader } from '../ui/Primitives';

const KIND_LABELS: Record<'direct' | 'group' | 'subject', string> = {
  direct: 'Shaxsiy',
  group: 'Guruh',
  subject: 'Fan',
};

export function MessagingView() {
  const { profile, conversations, directoryUsers, showToast } = useApp();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [draft, setDraft] = useState('');
  const [attachUrl, setAttachUrl] = useState('');
  const [showAttach, setShowAttach] = useState(false);
  const [sending, setSending] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newKind, setNewKind] = useState<'direct' | 'group' | 'subject'>('direct');
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  const filteredConvs = conversations.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.title.toLowerCase().includes(q) ||
      (c.lastMessage || '').toLowerCase().includes(q) ||
      (c.subtitle || '').toLowerCase().includes(q)
    );
  });

  const activeConv: Conversation | undefined = conversations.find((c) => c.id === selectedId);

  useEffect(() => {
    if (!selectedId && conversations.length > 0 && window.innerWidth >= 1024) {
      setSelectedId(conversations[0].id);
    }
  }, [conversations, selectedId]);

  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      return;
    }
    setLoadingMsgs(true);
    const q = query(
      collection(db, 'conversations', selectedId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(120)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Message, 'id'>) })));
        setLoadingMsgs(false);
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
      },
      (err) => {
        console.warn('Messages listener error:', err);
        setLoadingMsgs(false);
      }
    );
    return () => unsub();
  }, [selectedId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !selectedId || !draft.trim()) return;
    setSending(true);
    const now = new Date().toISOString();
    const cleanUrl = attachUrl.trim() ? safeUrl(attachUrl.trim()) : null;
    if (attachUrl.trim() && !cleanUrl) {
      showToast('Havola https:// yoki http:// bilan boshlanishi kerak.', 'error');
      setSending(false);
      return;
    }

    try {
      const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const msgPayload: Omit<Message, 'id'> = {
        conversationId: selectedId,
        senderId: profile.uid,
        senderName: profile.displayName,
        senderRole: profile.role,
        text: draft.trim().slice(0, 2000),
        createdAt: now,
        ...(cleanUrl ? { attachmentUrl: cleanUrl, attachmentName: 'Biriktirilgan havola' } : {}),
      };
      await setDoc(doc(db, 'conversations', selectedId, 'messages', msgId), msgPayload);
      await updateDoc(doc(db, 'conversations', selectedId), {
        lastMessage: draft.trim().slice(0, 140),
        lastSenderId: profile.uid,
        lastMessageAt: now,
      });
      setDraft('');
      setAttachUrl('');
      setShowAttach(false);
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    } finally {
      setSending(false);
    }
  };

  const handleCreateConv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const targetUser = directoryUsers.find((u) => u.uid === selectedMemberId);
    const title =
      newKind === 'direct' && targetUser
        ? `${targetUser.displayName}`
        : newTitle.trim() || 'Yangi suhbat';
    const memberIds =
      selectedMemberId && selectedMemberId !== profile.uid
        ? [profile.uid, selectedMemberId]
        : [profile.uid];
    const now = new Date().toISOString();
    const convId = `conv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    try {
      await setDoc(doc(db, 'conversations', convId), {
        universityId: profile.universityId,
        kind: newKind,
        title: title.slice(0, 140),
        subtitle: newKind === 'direct' ? 'Shaxsiy xabar' : newKind === 'subject' ? 'Fan muhokamasi' : 'Guruh suhbati',
        memberIds,
        memberNames: {
          [profile.uid]: profile.displayName,
          ...(targetUser ? { [targetUser.uid]: targetUser.displayName } : {}),
        },
        lastMessage: 'Suhbat ochildi',
        lastSenderId: profile.uid,
        lastMessageAt: now,
        createdAt: now,
      });
      setShowNew(false);
      setNewTitle('');
      setSelectedMemberId('');
      setSelectedId(convId);
      showToast('Suhbat yaratildi');
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    }
  };

  const roleLabel = (role: string) =>
    role === 'student' ? 'Talaba' : role === 'teacher' ? 'O‘qituvchi' : 'Admin';

  return (
    <div className="space-y-5 animate-ux-enter">
      <PageHeader
        title="Xabarlar"
        subtitle="O‘qituvchilar bilan shaxsiy yozishmalar, guruh suhbatlari va fan muhokamalari."
        action={
          <button
            type="button"
            onClick={() => setShowNew(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            Yangi suhbat
          </button>
        }
      />

      {conversations.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="Hozircha suhbatlar yo‘q"
          description="O‘qituvchi bilan shaxsiy xabar boshlang yoki fan muhokamasi oching."
          actionLabel="Suhbat boshlash"
          onAction={() => setShowNew(true)}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[540px]">
          {/* Suhbatlar ro'yxati */}
          <div
            className={`lg:col-span-4 rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden flex flex-col ${
              selectedId ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <div className="p-3 border-b border-[#E2E8F0] dark:border-[#334155] space-y-2">
              <div className="flex items-center justify-between px-1 text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">
                <span>Suhbatlar</span>
                <span className="tabular-nums">{filteredConvs.length}</span>
              </div>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Suhbat qidirish..."
                  aria-label="Suhbat qidirish"
                  className="w-full h-9 pl-9 pr-3 rounded-[10px] border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-xs text-[#0F172A] dark:text-white"
                />
              </div>
            </div>

            <div className="divide-y divide-[#E2E8F0] dark:divide-[#334155] overflow-y-auto flex-1">
              {filteredConvs.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Qidiruv bo‘yicha suhbat topilmadi.
                </div>
              ) : (
                filteredConvs.map((conv) => {
                  const isActive = conv.id === selectedId;
                  return (
                    <button
                      key={conv.id}
                      type="button"
                      onClick={() => setSelectedId(conv.id)}
                      className={`w-full text-left p-4 flex items-start gap-3 transition-colors cursor-pointer min-h-[68px] ${
                        isActive
                          ? 'bg-[#EEF2FF] dark:bg-indigo-500/15'
                          : 'hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center bg-[#F1F5F9] dark:bg-slate-800 text-[#4F46E5] dark:text-[#818CF8]">
                        {conv.kind === 'direct' ? (
                          <MessageSquare className="w-4 h-4" />
                        ) : (
                          <Users className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="font-semibold text-sm text-[#0F172A] dark:text-white truncate">
                            {conv.title}
                          </p>
                          <span className="text-[11px] font-mono-num text-[#64748B] dark:text-[#94A3B8] shrink-0 tabular-nums">
                            {formatTimeOnly(conv.lastMessageAt)}
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate mt-0.5">
                          {conv.lastMessage || conv.subtitle || 'Hozircha xabar yo‘q'}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Aktiv suhbat oynasi */}
          <div
            className={`lg:col-span-8 rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden flex flex-col max-h-[640px] ${
              selectedId ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {activeConv ? (
              <>
                <div className="px-4 sm:px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    aria-label="Suhbatlarga qaytish"
                    className="lg:hidden w-10 h-10 rounded-xl flex items-center justify-center hover:bg-[#F1F5F9] dark:hover:bg-slate-800 text-[#475569] dark:text-[#CBD5E1] cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <Avatar name={activeConv.title} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="font-display font-semibold text-sm text-[#0F172A] dark:text-white truncate">
                      {activeConv.title}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                      {activeConv.subtitle || KIND_LABELS[activeConv.kind]} · {activeConv.memberIds.length} a’zo
                    </p>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#F8FAFC]/70 dark:bg-[#0F172A]/60">
                  {loadingMsgs ? (
                    <div className="space-y-3" role="status" aria-busy="true" aria-label="Xabarlar yuklanmoqda">
                      <div className="ux-skeleton h-14 w-2/3 rounded-2xl" />
                      <div className="ux-skeleton h-14 w-1/2 rounded-2xl ml-auto" />
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="text-center py-12 text-sm text-[#64748B] dark:text-[#94A3B8]">
                      Muhokamani boshlash uchun birinchi xabarni yuboring.
                    </div>
                  ) : (
                    messages.map((m) => {
                      const isMe = m.senderId === profile?.uid;
                      const url = safeUrl(m.attachmentUrl);
                      return (
                        <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                          <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mb-1 px-1">
                            {isMe ? 'Siz' : m.senderName} · <span className="font-mono-num tabular-nums">{formatTimeOnly(m.createdAt)}</span>
                          </span>
                          <div
                            className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                              isMe
                                ? 'bg-[#4F46E5] text-white rounded-br-md'
                                : 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#0F172A] dark:text-slate-100 border border-[#E2E8F0] dark:border-[#334155] rounded-bl-md'
                            }`}
                          >
                            <p className="whitespace-pre-wrap break-words">{m.text}</p>
                            {url && (
                              <a
                                href={url}
                                target="_blank"
                                rel="noreferrer"
                                className={`mt-2 inline-flex items-center gap-1.5 text-xs underline ${
                                  isMe ? 'text-indigo-100' : 'text-[#4F46E5] dark:text-[#818CF8]'
                                }`}
                              >
                                <Link2 className="w-3.5 h-3.5" />
                                {m.attachmentName || 'Havolani ochish'}
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={bottomRef} />
                </div>

                <form
                  onSubmit={handleSend}
                  className="p-3 sm:p-4 border-t border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] space-y-2"
                >
                  {showAttach && (
                    <input
                      type="url"
                      value={attachUrl}
                      onChange={(e) => setAttachUrl(e.target.value)}
                      placeholder="https://... (hujjat yoki manba havolasi)"
                      aria-label="Biriktirilgan havola"
                      className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-xs text-[#0F172A] dark:text-white"
                    />
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAttach((s) => !s)}
                      aria-label="Havola biriktirish"
                      aria-pressed={showAttach}
                      className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                        showAttach
                          ? 'bg-[#EEF2FF] dark:bg-indigo-950/60 text-[#4F46E5] dark:text-[#818CF8]'
                          : 'text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-slate-800'
                      }`}
                    >
                      <Link2 className="w-4 h-4" />
                    </button>
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="Xabar yozing..."
                      aria-label="Xabar matni"
                      maxLength={2000}
                      className="flex-1 h-11 px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-sm text-[#0F172A] dark:text-white"
                    />
                    <button
                      type="submit"
                      disabled={sending || !draft.trim()}
                      aria-label="Xabar yuborish"
                      className="w-11 h-11 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-50 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-sm text-[#64748B] dark:text-[#94A3B8] p-8">
                Xabarlarni ko‘rish uchun suhbatni tanlang.
              </div>
            )}
          </div>
        </div>
      )}

      <Modal open={showNew} title="Yangi suhbat" onClose={() => setShowNew(false)}>
        <form onSubmit={handleCreateConv} className="space-y-4">
          <div>
            <label className={labelClass}>Suhbat turi</label>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F1F5F9] dark:bg-slate-800">
              {(['direct', 'group', 'subject'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={newKind === k}
                  onClick={() => setNewKind(k)}
                  className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer min-h-[38px] ${
                    newKind === k
                      ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#0F172A] dark:text-white shadow-sm'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  {KIND_LABELS[k]}
                </button>
              ))}
            </div>
          </div>

          {newKind === 'direct' ? (
            <div>
              <label className={labelClass}>Qabul qiluvchi</label>
              <select
                value={selectedMemberId}
                onChange={(e) => setSelectedMemberId(e.target.value)}
                required={directoryUsers.length > 1}
                className={inputClass}
              >
                <option value="">Foydalanuvchini tanlang...</option>
                {directoryUsers
                  .filter((u) => u.uid !== profile?.uid)
                  .map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.displayName} ({roleLabel(u.role)})
                    </option>
                  ))}
              </select>
            </div>
          ) : (
            <div>
              <label className={labelClass}>Suhbat nomi</label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Masalan: KI-210 · Algoritmlar savol-javob"
                className={inputClass}
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowNew(false)}
              className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] text-sm font-medium text-[#475569] dark:text-[#CBD5E1] cursor-pointer min-h-[44px]"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold cursor-pointer min-h-[44px]"
            >
              Yaratish
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
