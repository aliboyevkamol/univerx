export type AppLocale = 'uz';

const UZ_MONTHS = [
  'yanvar',
  'fevral',
  'mart',
  'aprel',
  'may',
  'iyun',
  'iyul',
  'avgust',
  'sentabr',
  'oktabr',
  'noyabr',
  'dekabr',
];

/**
 * Formats an ISO date string into natural Uzbek format, e.g. "15-yanvar, 23:59".
 */
export function formatUzDate(iso?: string, includeTime = false): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const day = d.getDate();
  const month = UZ_MONTHS[d.getMonth()] || '';
  if (!includeTime) return `${day}-${month}, ${d.getFullYear()}`;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${day}-${month}, ${hh}:${mm}`;
}

/**
 * Centralized Uzbek localization dictionary for UniverX.
 * Structured so Russian (ru) and English (en) packs can be added without refactoring components.
 */
export const uz = {
  brand: {
    name: 'UniverX',
    tagline: 'Universitet hayoti bir platformada',
    loading: 'Yuklanmoqda...',
  },
  nav: {
    home: 'Asosiy',
    timetable: 'Jadval',
    subjects: 'Fanlar',
    assignments: 'Topshiriqlar',
    messages: 'Xabarlar',
    classes: 'Darslar',
    more: 'Boshqa',
    consultations: 'Konsultatsiyalar',
    announcements: 'Eʼlonlar',
    campus: 'Kampus',
    profile: 'Profil',
    results: 'Natijalar',
    overview: 'Umumiy koʻrinish',
    structure: 'Universitet tuzilmasi',
    users: 'Foydalanuvchilar',
    reports: 'Hisobotlar',
    audit: 'Audit jurnali',
    signOut: 'Chiqish',
  },
  common: {
    back: 'Orqaga',
    skip: 'Oʻtkazib yuborish',
    next: 'Keyingi',
    start: 'Boshlash',
    viewAll: 'Barchasi',
    retry: 'Qayta urinish',
    refresh: 'Yangilash',
    cancel: 'Bekor qilish',
    save: 'Saqlash',
    close: 'Yopish',
    all: 'Barchasi',
    loading: 'Maʼlumotlar yuklanmoqda...',
    darkMode: 'Qorongʻi rejim',
    lightMode: 'Yorugʻ rejim',
    notifications: 'Bildirishnomalar',
    emptyNotifications: 'Hozircha yangi bildirishnomalar yoʻq.',
  },
  greeting: {
    hello: 'Assalomu alaykum,',
    studentDefault: 'Talaba',
    teacherDefault: 'Oʻqituvchi',
  },
  dashboard: {
    todayClasses: 'Bugungi darslar',
    quickSections: 'Tezkor boʻlimlar',
    assignments: 'Topshiriqlar',
    newAssignmentsSuffix: 'ta yangi topshiriq',
    noClassesTitle: 'Bugun darslar rejalashtirilmagan',
    noClassesDesc: 'Mustaqil tayyorgarlik kunidan foydalaning yoki haftalik jadvalni koʻring.',
    openWeekly: 'Haftalik jadval',
    ongoing: 'Hozir',
    upcoming: 'Keyingi',
    completed: 'Tugagan',
    updatedFrom: 'Oʻzgartirildi',
    announcementsTitle: 'Soʻnggi eʼlonlar',
    noAnnouncements: 'Hozircha eʼlonlar yoʻq.',
    deadlinesTitle: 'Yaqin muddatlar',
    allClear: 'Barcha topshiriqlar bajarilgan',
    noDeadlines: 'Hozircha yaqin muddatli topshiriqlar yoʻq.',
    notificationsSub: 'Dars jadvalidagi oʻzgarishlar va muhim eʼlonlar.',
    timetableUpdated: 'Dars jadvali oʻzgardi',
    importantAnnouncement: 'Muhim eʼlon',
    universityInfoToggle: 'Qoʻshimcha maʼlumot',
    faculty: 'Fakultet',
    group: 'Guruh',
    course: 'Kurs',
    academicYear: 'Oʻquv yili',
    semester: 'Semestr',
    city: 'Shahar',
  },
  assignment: {
    screenTitle: 'Topshiriq',
    notSubmitted: 'Topshirilmagan',
    dueDate: 'Topshirish muddati',
    description: 'Vazifa tavsifi',
    noDescription: 'Qoʻshimcha tavsif kiritilmagan.',
    materials: 'Materiallar',
    noMaterials: 'Biriktirilgan materiallar yoʻq.',
    uploadButton: 'Topshiriqni yuklash',
    askQuestion: 'Savol berish',
    teacherFeedback: 'Oʻqituvchi izohi',
    submissionHistory: 'Topshirish holati',
    submitTitle: 'Ishni topshirish',
    commentLabel: 'Izoh yoki tushuntirish',
    commentPlaceholder: 'Bajarilgan ish haqida qisqa izoh yozing...',
    linkLabel: 'Hujjat yoki havola manzili (ixtiyoriy)',
    linkPlaceholder: 'https://drive.google.com/... yoki https://github.com/...',
    pickFiles: 'Fayl biriktirish (PDF, DOCX, rasm, ZIP)',
    filesMetaNote:
      'Fayl formati va hajmi (25 MB gacha) tekshiriladi. Fayllarni bulutga toʻgʻridan-toʻgʻri yuklash uchun S3/Storage sozlamalari kerak — hozircha havola orqali yuborish ham ishlaydi.',
    submitAction: 'Yuborish',
    submitting: 'Yuborilmoqda...',
    submittedSuccess: 'Topshiriq muvaffaqiyatli yuborildi!',
    resubmitAction: 'Qayta topshirish',
    attempt: 'Urinish',
    allTasksTitle: 'Topshiriqlar',
    allTasksSub: 'Otrabotka, mustaqil ish, laboratoriya va barcha vazifalaringiz.',
    noTasksTitle: 'Topshiriqlar topilmadi',
    noTasksDesc: 'Tanlangan filtr boʻyicha hozircha topshiriqlar mavjud emas.',
    filterAll: 'Barchasi',
  },
  auth: {
    badge: 'Mustaqil universitet ekotizimi',
    headline: 'Universitet hayotidagi barcha jarayonlar — bitta platformada.',
    subheadline:
      'Dars jadvali, topshiriqlar, oʻquv materiallari, konsultatsiyalar va muhim eʼlonlarni yagona qulay tizimda boshqaring.',
    welcome: 'Xush kelibsiz',
    signInPrompt: 'Tizimga kirish uchun Google hisobingizdan foydalaning.',
    googleBtn: 'Google orqali kirish',
    signingIn: 'Kirilmoqda...',
    otherMethods: 'Telefon / Email',
    googleTab: 'Google',
    otherInfoTitle: 'Qoʻshimcha kirish usullari',
    otherInfoBody:
      'Telefon raqami (OTP) va elektron pochta/parol orqali kirish uchun Firebase Authentication konsolida tegishli provayderlarni yoqish talab etiladi. Hozircha Google orqali kirish toʻliq ishlaydi.',
    termsNotice: 'Davom etish orqali siz foydalanish shartlari va maxfiylik siyosatiga rozilik bildirasiz.',
    replayOnboarding: 'Tanishtiruvni koʻrish',
    bullet1: 'Kunlik va haftalik dars jadvali, xona oʻzgarishlari bilan',
    bullet2: 'Mustaqil ish, otrabotka va topshiriqlar tarixi bir joyda',
    bullet3: 'Talaba, oʻqituvchi va maʼmuriyat uchun alohida kabinetlar',
  },
  suspended: {
    title: 'Hisob vaqtincha bloklangan',
    desc: 'Sizning universitet hisobingiz vaqtincha toʻxtatilgan. Qayta faollashtirish uchun universitet administratoriga murojaat qiling.',
  },
  shell: {
    portalSuffix: 'kabineti',
    workspaceView: 'Ish maydoni',
    backToMore: 'Boshqa',
    roleStudent: 'Talaba',
    roleTeacher: 'Oʻqituvchi',
    roleAdmin: 'Admin',
  },
} as const;
