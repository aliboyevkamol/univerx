export type UserRole = 'student' | 'teacher' | 'admin' | 'platform_admin';
export type AccountStatus = 'active' | 'pending' | 'suspended';
export type ThemeMode = 'light' | 'dark' | 'system';

export type AssignmentType =
  | 'Otrabotka'
  | 'Mustaqil ish'
  | 'Referat'
  | 'Kurs ishi'
  | 'Laboratoriya ishi'
  | 'Amaliy ish'
  | 'Test'
  | 'Boshqa';

export type SubmissionStatus =
  | 'assigned'
  | 'in_progress'
  | 'submitted'
  | 'under_review'
  | 'revision_requested'
  | 'accepted'
  | 'rejected'
  | 'closed';

export type ClassType = "Ma'ruza" | 'Amaliy' | 'Laboratoriya' | 'Seminar';
export type MaterialType = 'PDF' | 'DOCX' | 'PPTX' | 'Image' | 'Video' | 'Audio' | 'Link';
export type AnnouncementLevel = 'university' | 'faculty' | 'group' | 'subject' | 'individual';
export type CampusCategory = 'Event' | 'Club' | 'Sports' | 'Scholarship' | 'Internship' | 'Job';

export interface University {
  id: string;
  name: string;
  shortName: string;
  city?: string;
  academicYear: string;
  semester: string;
  createdAt?: string;
}

export interface Faculty {
  id: string;
  universityId: string;
  name: string;
  code: string;
  deanName?: string;
}

export interface Group {
  id: string;
  universityId: string;
  facultyId: string;
  name: string;
  courseYear: number;
  studentCount?: number;
}

export interface Subject {
  id: string;
  universityId: string;
  facultyId?: string;
  code: string;
  title: string;
  description?: string;
  teacherId: string;
  teacherName: string;
  credits?: number;
  groupIds?: string[];
}

export interface Classroom {
  id: string;
  universityId: string;
  building: string;
  room: string;
  capacity?: number;
  type: 'Lecture' | 'Lab' | 'Seminar' | 'Auditorium';
}

export interface UserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  status: AccountStatus;
  universityId: string;
  facultyId?: string;
  groupId?: string;
  groupName?: string;
  department?: string;
  photoURL?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface NotificationPrefs {
  assignments: boolean;
  timetableChanges: boolean;
  messages: boolean;
  announcements: boolean;
  consultations: boolean;
  quietHours: boolean;
}

export interface UserPrivate {
  uid: string;
  email?: string;
  phone?: string;
  theme: ThemeMode;
  notificationPrefs?: NotificationPrefs;
  updatedAt?: string;
}

export interface TimetableEntry {
  id: string;
  universityId: string;
  subjectId: string;
  subjectTitle: string;
  teacherId: string;
  teacherName: string;
  groupId: string;
  groupName?: string;
  dayOfWeek: number; // 1 = Monday ... 6 = Saturday
  startTime: string;
  endTime: string;
  classroom: string;
  classType: ClassType;
  hasChange?: boolean;
  changeNote?: string;
  originalClassroom?: string;
  originalTime?: string;
}

export interface Assignment {
  id: string;
  universityId: string;
  subjectId: string;
  subjectTitle?: string;
  teacherId: string;
  teacherName?: string;
  title: string;
  type: AssignmentType;
  instructions?: string;
  dueDate: string;
  maxScore?: number;
  requireFile?: boolean;
  isTemplate?: boolean;
  targetType: 'group' | 'individual';
  targetGroupIds?: string[];
  targetStudentIds?: string[];
  attachmentUrl?: string;
  attachmentName?: string;
  createdAt?: string;
}

export interface Submission {
  id: string;
  universityId: string;
  assignmentId: string;
  assignmentTitle?: string;
  subjectId?: string;
  subjectTitle?: string;
  studentId: string;
  studentName?: string;
  groupName?: string;
  teacherId: string;
  status: SubmissionStatus;
  explanation?: string;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentMeta?: string;
  attemptCount?: number;
  feedback?: string;
  score?: number;
  maxScore?: number;
  reviewedBy?: string;
  submittedAt?: string;
  reviewedAt?: string;
}

export interface LearningMaterial {
  id: string;
  universityId: string;
  facultyId?: string;
  subjectId: string;
  subjectTitle?: string;
  topic?: string;
  title: string;
  fileType: MaterialType;
  fileSize?: string;
  url: string;
  uploadedBy: string;
  uploaderName?: string;
  createdAt?: string;
}

export interface Conversation {
  id: string;
  universityId: string;
  kind: 'direct' | 'group' | 'subject';
  title: string;
  subtitle?: string;
  memberIds: string[];
  memberNames?: Record<string, string>;
  lastMessage?: string;
  lastSenderId?: string;
  lastMessageAt?: string;
  createdAt?: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderRole?: UserRole;
  text: string;
  attachmentUrl?: string;
  attachmentName?: string;
  createdAt: string;
}

export interface Announcement {
  id: string;
  universityId: string;
  level: AnnouncementLevel;
  targetName?: string;
  title: string;
  body: string;
  authorId: string;
  authorName: string;
  priority?: 'normal' | 'important';
  createdAt?: string;
}

export interface Consultation {
  id: string;
  universityId: string;
  teacherId: string;
  teacherName: string;
  subjectTitle?: string;
  date: string;
  startTime: string;
  durationMin: number;
  location: string;
  status: 'available' | 'booked' | 'cancelled' | 'completed';
  bookedByStudentId?: string;
  bookedByStudentName?: string;
  note?: string;
}

export interface CampusEvent {
  id: string;
  universityId: string;
  category: CampusCategory;
  title: string;
  summary: string;
  dateLabel: string;
  location?: string;
  organizer?: string;
  imageUrl?: string;
  externalUrl?: string;
}

export interface AuditLog {
  id: string;
  universityId: string;
  actorId: string;
  actorName: string;
  action: string;
  targetType: string;
  targetId?: string;
  details?: string;
  createdAt: string;
}

export const DAY_NAMES: Record<number, string> = {
  1: 'Dushanba',
  2: 'Seshanba',
  3: 'Chorshanba',
  4: 'Payshanba',
  5: 'Juma',
  6: 'Shanba',
};

export const DAY_SHORT: Record<number, string> = {
  1: 'Du',
  2: 'Se',
  3: 'Ch',
  4: 'Pa',
  5: 'Ju',
  6: 'Sh',
};

export const ASSIGNMENT_TYPES: AssignmentType[] = [
  'Otrabotka',
  'Mustaqil ish',
  'Referat',
  'Kurs ishi',
  'Laboratoriya ishi',
  'Amaliy ish',
  'Test',
  'Boshqa',
];

export const SUBMISSION_STATUS_META: Record<
  SubmissionStatus,
  { label: string; colorClass: string; textClass: string }
> = {
  assigned: {
    label: 'Berilgan',
    colorClass: 'bg-slate-400',
    textClass: 'text-slate-600 dark:text-slate-400',
  },
  in_progress: {
    label: 'Jarayonda',
    colorClass: 'bg-blue-500',
    textClass: 'text-blue-600 dark:text-blue-400',
  },
  submitted: {
    label: 'Topshirilgan',
    colorClass: 'bg-indigo-500',
    textClass: 'text-indigo-600 dark:text-indigo-400',
  },
  under_review: {
    label: 'Tekshirilmoqda',
    colorClass: 'bg-purple-500',
    textClass: 'text-purple-600 dark:text-purple-400',
  },
  revision_requested: {
    label: 'Qayta ishlash',
    colorClass: 'bg-amber-500',
    textClass: 'text-amber-600 dark:text-amber-400',
  },
  accepted: {
    label: 'Qabul qilindi',
    colorClass: 'bg-emerald-500',
    textClass: 'text-emerald-600 dark:text-emerald-400',
  },
  rejected: {
    label: 'Rad etildi',
    colorClass: 'bg-red-500',
    textClass: 'text-red-600 dark:text-red-400',
  },
  closed: {
    label: 'Yopilgan',
    colorClass: 'bg-slate-500',
    textClass: 'text-slate-500 dark:text-slate-400',
  },
};

export function safeUrl(url?: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

const UZ_SHORT_MONTHS = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];

export function formatShortDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const day = String(d.getDate()).padStart(2, '0');
  return `${day}-${UZ_SHORT_MONTHS[d.getMonth()]}, ${d.getFullYear()}`;
}

export function formatTimeOnly(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}
