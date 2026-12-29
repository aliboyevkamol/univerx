export type UserRole =
  | 'student'
  | 'teacher'
  | 'university_owner'
  | 'university_admin'
  | 'faculty_admin'
  | 'department_admin'
  | 'read_only_admin'
  | 'platform_admin'
  | 'admin'; // legacy compatibility

export type AccountStatus = 'registered' | 'pending' | 'verified' | 'active' | 'suspended';
export type ThemeMode = 'light' | 'dark' | 'system';

export const ADMIN_ROLES: UserRole[] = [
  'platform_admin',
  'university_owner',
  'university_admin',
  'faculty_admin',
  'department_admin',
  'read_only_admin',
  'admin',
];

export const WRITABLE_ADMIN_ROLES: UserRole[] = [
  'platform_admin',
  'university_owner',
  'university_admin',
  'faculty_admin',
  'department_admin',
  'admin',
];

export const ROLE_LABELS: Record<UserRole, string> = {
  student: 'Talaba',
  teacher: 'O‘qituvchi',
  university_owner: 'Universitet egasi',
  university_admin: 'Universitet administratori',
  faculty_admin: 'Fakultet administratori',
  department_admin: 'Kafedra administratori',
  read_only_admin: 'Faqat ko‘rish administratori',
  platform_admin: 'Platforma administratori',
  admin: 'Administrator',
};

export function hasAdminAccess(role?: UserRole | null): boolean {
  if (!role) return false;
  return ADMIN_ROLES.includes(role);
}

export function isPlatformAdminRole(role?: UserRole | null): boolean {
  return role === 'platform_admin';
}

export function isUniversityAdminRole(role?: UserRole | null): boolean {
  return role === 'university_owner' || role === 'university_admin' || role === 'admin' || role === 'platform_admin';
}

export function isReadOnlyRole(role?: UserRole | null): boolean {
  return role === 'read_only_admin';
}

export function isVerifiedTeacherRole(role?: UserRole | null, verifiedRoles?: UserRole[]): boolean {
  if (role === 'teacher') return true;
  if (Array.isArray(verifiedRoles) && verifiedRoles.includes('teacher')) return true;
  return false;
}

export function canWriteAdmin(role?: UserRole | null): boolean {
  if (!role) return false;
  return WRITABLE_ADMIN_ROLES.includes(role);
}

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

export type StudyDocumentType =
  | 'presentation'
  | 'independent_work'
  | 'notes'
  | 'referat'
  | 'course_work'
  | 'lab_work'
  | 'article'
  | 'essay'
  | 'quiz';

export interface StudyDocumentMeta {
  type: StudyDocumentType;
  label: string;
  shortLabel: string;
  description: string;
  defaultSections: { heading: string; content: string }[];
}

export const STUDY_DOCUMENT_TYPES: StudyDocumentMeta[] = [
  {
    type: 'presentation',
    label: 'Prezentatsiya',
    shortLabel: 'Taqdimot',
    description: 'Slaydlar rejasi, asosiy fikrlar va nutq matni.',
    defaultSections: [
      { heading: '1-slayd: Mavzu va maqsad', content: 'Mavzu nomi, tayyorlovchi talaba va guruh ma’lumotlari.' },
      { heading: '2-slayd: Asosiy g‘oya', content: 'Muammoning dolzarbligi va qisqa kirish.' },
      { heading: '3-slayd: Xulosa', content: 'Asosiy natijalar va tavsiyalar.' },
    ],
  },
  {
    type: 'independent_work',
    label: 'Mustaqil ish',
    shortLabel: 'Mustaqil ish',
    description: 'Reja, nazariy qism, tahlil va xulosa.',
    defaultSections: [
      { heading: 'Kirish', content: 'Mavzuning dolzarbligi va o‘rganish maqsadi.' },
      { heading: 'Asosiy qism', content: 'Nazariy ma’lumotlar, misollar va tahlillar.' },
      { heading: 'Xulosa', content: 'Olingan natijalar va adabiyotlar ro‘yxati.' },
    ],
  },
  {
    type: 'notes',
    label: 'Konspekt',
    shortLabel: 'Konspekt',
    description: 'Ma’ruza qisqa qaydlar, ta’riflar va formulalar.',
    defaultSections: [
      { heading: 'Asosiy tushunchalar', content: 'Muhim atamalar va qisqa ta’riflar.' },
      { heading: 'Dars qisqacha mazmuni', content: 'Ma’ruzada ko‘rib chiqilgan asosiy punktlar.' },
    ],
  },
  {
    type: 'referat',
    label: 'Referat',
    shortLabel: 'Referat',
    description: 'Kirish, boblar, xulosa va manbalar ro‘yxati.',
    defaultSections: [
      { heading: 'Kirish', content: 'Mavzuning qisqacha tavsifi va vazifalar.' },
      { heading: '1-bob: Nazariy asoslar', content: 'Manbalar tahlili va asosiy yondashuvlar.' },
      { heading: 'Xulosa va foydalanilgan adabiyotlar', content: 'Umumiy xulosalar va havolalar.' },
    ],
  },
  {
    type: 'course_work',
    label: 'Kurs ishi',
    shortLabel: 'Kurs ishi',
    description: 'Tarkibiy bo‘limlar, loyiha tavsifi va natijalar.',
    defaultSections: [
      { heading: 'Mundarija va kirish', content: 'Ishning maqsadi, ob’ekti va predmeti.' },
      { heading: '1-bob: Mavzu tahlili', content: 'Mavjud yechimlar va adabiyotlar sharhi.' },
      { heading: '2-bob: Amaliy qism', content: 'Taklif etilayotgan yechim va natijalar.' },
    ],
  },
  {
    type: 'lab_work',
    label: 'Laboratoriya ishi',
    shortLabel: 'Lab ishi',
    description: 'Ish maqsadi, jihozlar, bajarish tartibi va xulosa.',
    defaultSections: [
      { heading: 'Ishning maqsadi', content: 'Ushbu laboratoriya ishida o‘rganiladigan vazifa.' },
      { heading: 'Bajarish tartibi', content: 'Qadam-baqadam amallar va kuzatishlar.' },
      { heading: 'Natija va xulosa', content: 'Amaliy natijalar tahlili.' },
    ],
  },
  {
    type: 'article',
    label: 'Maqola',
    shortLabel: 'Maqola',
    description: 'Annotatsiya, kalit so‘zlar, matn va adabiyotlar.',
    defaultSections: [
      { heading: 'Annotatsiya', content: 'Maqola mazmunining qisqacha bayoni.' },
      { heading: 'Kalit so‘zlar', content: 'Asosiy atamalar (vergul bilan ajratilgan).' },
      { heading: 'Asosiy matn', content: 'Tadqiqot usuli va asosiy natijalar.' },
    ],
  },
  {
    type: 'essay',
    label: 'Esse',
    shortLabel: 'Esse',
    description: 'Shaxsiy fikr, argumentlar va yakuniy xulosa.',
    defaultSections: [
      { heading: 'Kirish fikri', content: 'Asosiy tezis va mavzuga yondashuv.' },
      { heading: 'Dalillar', content: 'Fikrni qo‘llab-quvvatlovchi asosiy argumentlar.' },
      { heading: 'Yakun', content: 'Qisqa va aniq xulosa.' },
    ],
  },
  {
    type: 'quiz',
    label: 'Test va savollar',
    shortLabel: 'Testlar',
    description: 'O‘z-o‘zini sinash uchun savol-javob varaqasi.',
    defaultSections: [
      { heading: '1-savol', content: 'Savol matni\nA) Variant\nB) Variant\nC) Variant\nTo‘g‘ri javob: ' },
      { heading: '2-savol', content: 'Savol matni\nA) Variant\nB) Variant\nC) Variant\nTo‘g‘ri javob: ' },
    ],
  },
];

export interface StudyDocumentSection {
  id: string;
  heading: string;
  content: string;
}

export interface StudyDocumentVersion {
  savedAt: string;
  summary: string;
  wordCount: number;
}

export interface StudyDocument {
  id: string;
  ownerId: string;
  universityId: string;
  subjectId?: string;
  subjectTitle?: string;
  type: StudyDocumentType;
  title: string;
  sections: StudyDocumentSection[];
  tags?: string[];
  status: 'draft' | 'ready';
  wordCount: number;
  versions?: StudyDocumentVersion[];
  createdAt: string;
  updatedAt: string;
}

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

export interface Department {
  id: string;
  universityId: string;
  facultyId: string;
  name: string;
  code: string;
  headName?: string;
}

export interface StudyProgram {
  id: string;
  universityId: string;
  facultyId: string;
  departmentId?: string;
  name: string;
  code: string;
  degreeLevel: 'bachelor' | 'master' | 'doctorate';
  durationYears: number;
}

export interface AcademicYear {
  id: string;
  universityId: string;
  label: string; // e.g., 2026-2027
  isCurrent: boolean;
}

export interface Semester {
  id: string;
  universityId: string;
  academicYearId: string;
  name: string; // e.g., Bahorgi semestr
  number: number; // 1 or 2
  isCurrent: boolean;
}

export interface Group {
  id: string;
  universityId: string;
  facultyId: string;
  programId?: string;
  name: string;
  courseYear: number;
  studentCount?: number;
}

export interface Subgroup {
  id: string;
  universityId: string;
  groupId: string;
  name: string; // e.g., 1-kichik guruh
  studentCount?: number;
}

export interface Subject {
  id: string;
  universityId: string;
  facultyId?: string;
  departmentId?: string;
  code: string;
  title: string;
  description?: string;
  /** Legacy primary teacher field kept for backward compatibility */
  teacherId: string;
  teacherName: string;
  credits?: number;
  groupIds?: string[];
}

export interface TeachingAssignment {
  id: string;
  universityId: string;
  facultyId?: string;
  departmentId?: string;
  programId?: string;
  academicYearId?: string;
  subjectId: string;
  subjectTitle: string;
  teacherId: string;
  teacherName: string;
  assistantTeacherIds?: string[];
  groupId: string;
  groupName: string;
  subgroupId?: string;
  subgroupName?: string;
  semesterId?: string;
  semesterLabel?: string;
  lessonType: ClassType;
  substituteTeacherId?: string;
  status: 'active' | 'archived';
  migrationRunId?: string;
  source?: 'manual' | 'migration' | 'import';
  createdAt?: string;
  updatedAt?: string;
}

export interface StudentGroupMembership {
  id: string;
  universityId: string;
  studentId: string;
  studentName?: string;
  groupId: string;
  subgroupId?: string;
  status: 'active' | 'transferred' | 'archived';
  assignedBy: string;
  assignedAt: string;
}

export interface TeacherInvitation {
  id: string;
  universityId: string;
  facultyId?: string;
  departmentId?: string;
  departmentLabel: string;
  /** Optional approved teacher email binding to prevent stolen-code misuse */
  invitedEmail?: string;
  /** Explicit admin approval flag allowing redemption by any verified account when email is unbound */
  unassignedApproved?: boolean;
  note?: string;
  /** Server-keyed HMAC-SHA256 (or deterministic fallback lookup hash when Functions offline) for O(1) lookup */
  codeLookupHash?: string;
  /** SHA-256 hex digest of `${salt}:${code}`. Plaintext is NEVER stored. */
  codeHash: string;
  salt: string;
  status: 'active' | 'used' | 'revoked' | 'expired';
  expiresAt: string;
  maxAttempts: number;
  attemptCount: number;
  usedByUid?: string;
  usedAt?: string;
  revokedAt?: string;
  createdByUid: string;
  createdByName: string;
  createdAt: string;
}

export interface ImportHistoryRecord {
  id: string;
  universityId: string;
  entityType: 'users' | 'students' | 'teachers' | 'groups' | 'subjects' | 'teachingAssignments' | 'timetable';
  fileName: string;
  status?: 'completed' | 'partial' | 'failed';
  totalRows: number;
  importedRows: number;
  skippedRows: number;
  errorRows: number;
  failedChunks?: number;
  importedByUid: string;
  importedByName: string;
  createdAt: string;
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
  /** Optional explicitly granted secondary roles (e.g. verified dual-role admin + teacher) */
  verifiedRoles?: UserRole[];
  status: AccountStatus;
  universityId: string;
  facultyId?: string;
  departmentId?: string;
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
  assistantTeacherIds?: string[];
  substituteTeacherId?: string;
  groupId: string;
  groupName?: string;
  subgroupId?: string;
  subgroupName?: string;
  semesterId?: string;
  dayOfWeek: number; // 1 = Monday ... 6 = Saturday
  startTime: string;
  endTime: string;
  classroom: string;
  classType: ClassType;
  published?: boolean;
  hasChange?: boolean;
  isOneTimeChange?: boolean;
  effectiveDate?: string;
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
