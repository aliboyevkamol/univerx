import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { UserProfile } from '../types/univerx';

export const DEFAULT_UNIVERSITY_ID = 'uni-tuit-main';

const CAMPUS_EVENT_IMAGE = '/src/assets/images/campus_innovation_event_1798456386518.jpg';
const CAMPUS_LIBRARY_IMAGE = '/src/assets/images/campus_library_hall_1798456388080.jpg';

export async function isSeeded(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'meta', 'seed_status'));
    return snap.exists() && snap.data()?.seeded === true;
  } catch {
    return false;
  }
}

export async function writeAuditLog(
  actor: UserProfile,
  action: string,
  targetType: string,
  details: string,
  targetId?: string
): Promise<void> {
  try {
    const id = `log_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    await setDoc(doc(db, 'auditLogs', id), {
      universityId: actor.universityId || DEFAULT_UNIVERSITY_ID,
      actorId: actor.uid,
      actorName: actor.displayName,
      action,
      targetType,
      targetId: targetId || '',
      details,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'auditLogs');
  }
}

/**
 * Atomic consultation booking preventing double-booking race conditions.
 */
export async function bookConsultationSlot(
  slotId: string,
  student: UserProfile,
  note: string
): Promise<void> {
  const ref = doc(db, 'consultations', slotId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('Consultation slot no longer exists.');
      const data = snap.data();
      if (data.status !== 'available') {
        throw new Error('This time slot has already been booked by another student.');
      }
      tx.update(ref, {
        status: 'booked',
        bookedByStudentId: student.uid,
        bookedByStudentName: student.displayName,
        note: note.trim().slice(0, 300),
      });
    });
  } catch (err) {
    if (err instanceof Error && err.message.includes('already been booked')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `consultations/${slotId}`);
  }
}

export async function cancelConsultationBooking(slotId: string): Promise<void> {
  const ref = doc(db, 'consultations', slotId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      tx.update(ref, {
        status: 'available',
        bookedByStudentId: '',
        bookedByStudentName: '',
        note: '',
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `consultations/${slotId}`);
  }
}

/**
 * One-time admin-only initializer seeding a coherent multi-faculty university structure.
 * Uses a persisted sentinel document (`meta/seed_status`) so it never runs twice.
 */
export async function seedInitialUniversityData(admin: UserProfile): Promise<{ alreadySeeded: boolean }> {
  const already = await isSeeded();
  if (already) return { alreadySeeded: true };

  const now = new Date().toISOString();
  const uniId = DEFAULT_UNIVERSITY_ID;
  const teacherId = admin.uid;
  const teacherName = admin.displayName || 'Prof. Kamol Aliboyev';

  const batch = writeBatch(db);

  // 1. University
  batch.set(doc(db, 'universities', uniId), {
    name: 'Toshkent Axborot Texnologiyalari Universiteti',
    shortName: 'UniverX Campus',
    city: 'Toshkent',
    academicYear: '2026-2027',
    semester: 'Bahorgi semestr',
    createdAt: now,
  });

  // 2. Faculties
  batch.set(doc(db, 'faculties', 'fac-ki'), {
    universityId: uniId,
    name: 'Kompyuter injiniringi',
    code: 'KI',
    deanName: 'Prof. S. Karimov',
  });
  batch.set(doc(db, 'faculties', 'fac-di'), {
    universityId: uniId,
    name: 'Dasturiy injiniring',
    code: 'DI',
    deanName: 'Dots. N. Rashidova',
  });

  // 3. Groups
  batch.set(doc(db, 'groups', 'grp-ki-210'), {
    universityId: uniId,
    facultyId: 'fac-ki',
    name: 'KI-210',
    courseYear: 2,
    studentCount: 28,
  });
  batch.set(doc(db, 'groups', 'grp-di-305'), {
    universityId: uniId,
    facultyId: 'fac-di',
    name: 'DI-305',
    courseYear: 3,
    studentCount: 24,
  });

  // 4. Classrooms
  const rooms = [
    { id: 'room-a204', building: 'A-bino', room: '204', capacity: 90, type: 'Lecture' },
    { id: 'room-b112', building: 'B-bino', room: '112', capacity: 32, type: 'Lab' },
    { id: 'room-c305', building: 'C-bino', room: '305', capacity: 40, type: 'Seminar' },
  ];
  rooms.forEach((r) => {
    batch.set(doc(db, 'classrooms', r.id), { universityId: uniId, ...r });
  });

  // 5. Subjects
  const subjects = [
    {
      id: 'sub-alg',
      facultyId: 'fac-ki',
      code: 'CS201',
      title: 'Algoritmlar va maʼlumotlar tuzilmasi',
      description: 'Asosiy maʼlumotlar tuzilmalari, graflar nazariyasi, dinamik dasturlash va murakkablik tahlili.',
      credits: 6,
      groupIds: ['grp-ki-210', 'grp-di-305'],
    },
    {
      id: 'sub-db',
      facultyId: 'fac-di',
      code: 'SE304',
      title: 'Maʼlumotlar bazasi tizimlari',
      description: 'Relyatsion modellashtirish, normalizatsiya, SQL soʻrovlar optimizatsiyasi va tranzaksiyalar.',
      credits: 5,
      groupIds: ['grp-ki-210', 'grp-di-305'],
    },
    {
      id: 'sub-net',
      facultyId: 'fac-ki',
      code: 'NT215',
      title: 'Kompyuter tarmoqlari',
      description: 'TCP/IP protokollari, marshrutizatsiya, xavfsizlik asoslari va tarmoq arxitekturasi.',
      credits: 4,
      groupIds: ['grp-ki-210'],
    },
  ];
  subjects.forEach((s) => {
    batch.set(doc(db, 'subjects', s.id), {
      universityId: uniId,
      teacherId,
      teacherName,
      ...s,
    });
  });

  // 6. Timetable entries (including one entry with an explicit tracked change!)
  const todayDay = new Date().getDay();
  const currentDay = todayDay >= 1 && todayDay <= 6 ? todayDay : 1;
  const timetable = [
    {
      id: 'tt-1',
      subjectId: 'sub-alg',
      subjectTitle: 'Algoritmlar va maʼlumotlar tuzilmasi',
      groupId: 'grp-ki-210',
      groupName: 'KI-210',
      dayOfWeek: currentDay,
      startTime: '08:30',
      endTime: '09:50',
      classroom: 'A-bino, 204',
      classType: "Ma'ruza",
      hasChange: false,
    },
    {
      id: 'tt-2',
      subjectId: 'sub-db',
      subjectTitle: 'Maʼlumotlar bazasi tizimlari',
      groupId: 'grp-ki-210',
      groupName: 'KI-210',
      dayOfWeek: currentDay,
      startTime: '10:00',
      endTime: '11:20',
      classroom: 'B-bino, 112',
      classType: 'Laboratoriya',
      hasChange: true,
      originalClassroom: 'C-bino, 305',
      originalTime: '10:00 – 11:20',
      changeNote: 'Laboratoriya jihozlari tufayli xona oʻzgartirildi',
    },
    {
      id: 'tt-3',
      subjectId: 'sub-net',
      subjectTitle: 'Kompyuter tarmoqlari',
      groupId: 'grp-ki-210',
      groupName: 'KI-210',
      dayOfWeek: ((currentDay % 6) + 1),
      startTime: '11:30',
      endTime: '12:50',
      classroom: 'C-bino, 305',
      classType: 'Amaliy',
      hasChange: false,
    },
    {
      id: 'tt-4',
      subjectId: 'sub-alg',
      subjectTitle: 'Algoritmlar va maʼlumotlar tuzilmasi',
      groupId: 'grp-di-305',
      groupName: 'DI-305',
      dayOfWeek: ((currentDay % 6) + 2) > 6 ? 2 : ((currentDay % 6) + 2),
      startTime: '13:30',
      endTime: '14:50',
      classroom: 'A-bino, 204',
      classType: 'Seminar',
      hasChange: false,
    },
  ];
  timetable.forEach((entry) => {
    batch.set(doc(db, 'timetableEntries', entry.id), {
      universityId: uniId,
      teacherId,
      teacherName,
      ...entry,
    });
  });

  // 7. Assignments (diverse Uzbek university assignment types + reusable template)
  const inDays = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  const assignments = [
    {
      id: 'asg-1',
      subjectId: 'sub-alg',
      subjectTitle: 'Algoritmlar va maʼlumotlar tuzilmasi',
      title: 'Graf qidiruv algoritmlari (BFS / DFS)',
      type: 'Laboratoriya ishi',
      instructions: 'Berilgan yoʻnalishsiz grafda eng qisqa yoʻlni BFS va DFS yordamida amalga oshiring. Manba kod havolasini yoki hisobotni yuklang.',
      dueDate: inDays(3),
      maxScore: 100,
      requireFile: true,
      isTemplate: false,
      targetType: 'group',
      targetGroupIds: ['grp-ki-210'],
      createdAt: now,
    },
    {
      id: 'asg-2',
      subjectId: 'sub-db',
      subjectTitle: 'Maʼlumotlar bazasi tizimlari',
      title: '3NF normalizatsiya va ER-diagramma',
      type: 'Mustaqil ish',
      instructions: 'Universitet kutubxona tizimi uchun ER-diagramma tuzing va jadvallarni 3-normal shaklga keltiring.',
      dueDate: inDays(6),
      maxScore: 100,
      requireFile: true,
      isTemplate: true,
      targetType: 'group',
      targetGroupIds: ['grp-ki-210', 'grp-di-305'],
      createdAt: now,
    },
    {
      id: 'asg-3',
      subjectId: 'sub-net',
      subjectTitle: 'Kompyuter tarmoqlari',
      title: 'Qoldirilgan 4-amaliy mashgʻulot (Subnetting)',
      type: 'Otrabotka',
      instructions: 'IPv4 subnetting boʻyicha 5 ta masalani yeching va hisob-kitoblarni PDF yoki matn koʻrinishida taqdim eting.',
      dueDate: inDays(2),
      maxScore: 10,
      requireFile: false,
      isTemplate: false,
      targetType: 'group',
      targetGroupIds: ['grp-ki-210'],
      createdAt: now,
    },
  ];
  assignments.forEach((a) => {
    batch.set(doc(db, 'assignments', a.id), {
      universityId: uniId,
      teacherId,
      teacherName,
      ...a,
    });
  });

  // 8. Learning materials
  const materials = [
    {
      id: 'mat-1',
      facultyId: 'fac-ki',
      subjectId: 'sub-alg',
      subjectTitle: 'Algoritmlar va maʼlumotlar tuzilmasi',
      topic: 'Graflar nazariyasi',
      title: '6-maʼruza: Eng qisqa yoʻl va Dijkstra algoritmi',
      fileType: 'PDF',
      fileSize: '2.4 MB',
      url: 'https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/',
      uploadedBy: teacherId,
      uploaderName: teacherName,
      createdAt: now,
    },
    {
      id: 'mat-2',
      facultyId: 'fac-di',
      subjectId: 'sub-db',
      subjectTitle: 'Maʼlumotlar bazasi tizimlari',
      topic: 'Normalizatsiya',
      title: 'SQL indekslash va tranzaksiya izolyatsiyasi qoʻllanmasi',
      fileType: 'PPTX',
      fileSize: '4.1 MB',
      url: 'https://www.postgresql.org/docs/current/',
      uploadedBy: teacherId,
      uploaderName: teacherName,
      createdAt: now,
    },
    {
      id: 'mat-3',
      facultyId: 'fac-ki',
      subjectId: 'sub-net',
      subjectTitle: 'Kompyuter tarmoqlari',
      topic: 'TCP/IP',
      title: 'OSI va TCP/IP modellarining amaliy taqqoslanishi',
      fileType: 'DOCX',
      fileSize: '1.1 MB',
      url: 'https://datatracker.ietf.org/doc/html/rfc793',
      uploadedBy: teacherId,
      uploaderName: teacherName,
      createdAt: now,
    },
  ];
  materials.forEach((m) => {
    batch.set(doc(db, 'learningMaterials', m.id), { universityId: uniId, ...m });
  });

  // 9. Announcements
  const announcements = [
    {
      id: 'ann-1',
      level: 'university',
      targetName: 'Barcha fakultetlar',
      title: 'Bahorgi semestr oraliq nazorat jadvali eʼlon qilindi',
      body: '2026–2027 oʻquv yili bahorgi semestri uchun oraliq nazoratlar 12-apreldan boshlanadi. Har bir fan boʻyicha topshiriqlarni muddatidan oldin yuklashingizni soʻraymiz.',
      authorId: teacherId,
      authorName: teacherName,
      priority: 'important',
      createdAt: now,
    },
    {
      id: 'ann-2',
      level: 'group',
      targetName: 'KI-210',
      title: 'B-bino 112-xonada laboratoriya mashgʻuloti',
      body: 'Bugungi Maʼlumotlar bazasi laboratoriya darsi jihozlangan B-bino 112-xonaga koʻchirildi. Oʻzingiz bilan talabalik guvohnomangizni oling.',
      authorId: teacherId,
      authorName: teacherName,
      priority: 'normal',
      createdAt: now,
    },
  ];
  announcements.forEach((an) => {
    batch.set(doc(db, 'announcements', an.id), { universityId: uniId, ...an });
  });

  // 10. Consultations
  const slots = [
    {
      id: 'cons-1',
      subjectTitle: 'Algoritmlar va maʼlumotlar tuzilmasi',
      date: inDays(1),
      startTime: '14:00',
      durationMin: 30,
      location: 'A-bino, 310 (Kafedra)',
      status: 'available',
    },
    {
      id: 'cons-2',
      subjectTitle: 'Maʼlumotlar bazasi tizimlari',
      date: inDays(2),
      startTime: '15:00',
      durationMin: 20,
      location: 'B-bino, 112',
      status: 'available',
    },
  ];
  slots.forEach((sl) => {
    batch.set(doc(db, 'consultations', sl.id), {
      universityId: uniId,
      teacherId,
      teacherName,
      ...sl,
    });
  });

  // 11. Campus events (using our generated local images)
  batch.set(doc(db, 'campusEvents', 'evt-1'), {
    universityId: uniId,
    category: 'Event',
    title: 'UniverX Muhandislik va Dasturlash Koʻrgazmasi',
    summary: 'Talabalar va professorlar tomonidan yaratilgan amaliy loyihalar, robototexnika va tarmoq yechimlari taqdimoti.',
    dateLabel: '18 May · 10:00',
    location: 'Bosh atrium',
    organizer: 'KI va DI fakultetlari',
    imageUrl: CAMPUS_EVENT_IMAGE,
  });
  batch.set(doc(db, 'campusEvents', 'evt-2'), {
    universityId: uniId,
    category: 'Scholarship',
    title: 'Akademik stipendiyalar va xalqaro almashinuv dasturi',
    summary: 'Yuqori akademik koʻrsatkichlarga ega 2–3-kurs talabalari uchun kuzgi semestr stipendiyalari qabuli boshlandi.',
    dateLabel: 'Ariza muddati: 30 May',
    location: 'Akademik ofis · 108-xona',
    organizer: 'Xalqaro aloqalar boʻlimi',
    imageUrl: CAMPUS_LIBRARY_IMAGE,
  });
  batch.set(doc(db, 'campusEvents', 'evt-3'), {
    universityId: uniId,
    category: 'Internship',
    title: 'Yozgi Backend va Mobile amaliyot dasturi',
    summary: 'Hamkor texnologiya kompaniyalarida 8 haftalik haq toʻlanadigan amaliyot oʻtash imkoniyati.',
    dateLabel: 'Iyun – Avgust',
    location: 'Toshkent · Gibrid',
    organizer: 'Karyera markazi',
  });

  // 12. Initial Subject Conversation
  const convId = 'conv-sub-alg';
  batch.set(doc(db, 'conversations', convId), {
    universityId: uniId,
    kind: 'subject',
    title: 'Algoritmlar · KI-210',
    subtitle: 'Fan muhokamasi',
    memberIds: [teacherId],
    memberNames: { [teacherId]: teacherName },
    lastMessage: 'Assalomu alaykum! 6-maʼruza materiallari Fanlar boʻlimiga joylandi.',
    lastSenderId: teacherId,
    lastMessageAt: now,
    createdAt: now,
  });
  batch.set(doc(db, 'conversations', convId, 'messages', 'msg-welcome-1'), {
    conversationId: convId,
    senderId: teacherId,
    senderName: teacherName,
    senderRole: admin.role,
    text: 'Assalomu alaykum! 6-maʼruza materiallari Fanlar boʻlimiga joylandi. Savollaringiz boʻlsa shu yerda yozishingiz mumkin.',
    createdAt: now,
  });

  // 13. Audit log entry & sentinel
  batch.set(doc(db, 'auditLogs', `log_seed_${Date.now()}`), {
    universityId: uniId,
    actorId: admin.uid,
    actorName: admin.displayName,
    action: 'university.seed_initialized',
    targetType: 'university',
    targetId: uniId,
    details: 'Initialized sample university structure, timetable, assignments, materials, and events.',
    createdAt: now,
  });
  batch.set(doc(db, 'meta', 'seed_status'), {
    seeded: true,
    seededAt: serverTimestamp(),
    seededBy: admin.uid,
  });

  try {
    await batch.commit();
    return { alreadySeeded: false };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'batch_seed');
  }
}
