import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BookMarked,
  BookOpen,
  Calendar,
  CalendarClock,
  ClipboardList,
  Clock,
  Compass,
  GraduationCap,
  Home,
  LogOut,
  MessageSquare,
  Moon,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Sun,
  User,
} from 'lucide-react';
import { AppProvider, useApp } from './components/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ThemeProvider, useTheme } from './lib/theme';
import { SplashScreen } from './components/SplashScreen';
import { OnboardingScreen, ONBOARDING_STORAGE_KEY } from './components/OnboardingScreen';
import { AuthScreen } from './components/AuthScreen';
import { BrandLogo } from './components/BrandMark';
import { uz } from './lib/i18n';
import {
  ADMIN_SIDEBAR_ITEMS,
  FloatingBottomNav,
  getAdminNavItems,
  getStudentNavItems,
  getTeacherNavItems,
} from './components/FloatingBottomNav';
import { Avatar, Toast } from './components/ui/Primitives';

// Student views
import { StudentDashboard } from './components/student/StudentDashboard';
import { StudentTimetable } from './components/student/StudentTimetable';
import { StudentSubjects } from './components/student/StudentSubjects';
import { StudentAssignments } from './components/student/StudentAssignments';
import { StudyWorkspace } from './components/student/StudyWorkspace';
import { StudentLibrary } from './components/student/StudentLibrary';
import { StudentMoreHub } from './components/student/StudentMoreHub';

// Teacher views
import { TeacherDashboard } from './components/teacher/TeacherDashboard';
import { TeacherClasses } from './components/teacher/TeacherClasses';
import { TeacherAssignments } from './components/teacher/TeacherAssignments';
import { TeacherMoreHub } from './components/teacher/TeacherMoreHub';
import { TeacherVerifyCodeView } from './components/TeacherVerifyCodeView';

// Shared views
import { MessagingView } from './components/shared/MessagingView';
import { ConsultationsView } from './components/shared/ConsultationsView';
import { AnnouncementsView } from './components/shared/AnnouncementsView';
import { CampusView } from './components/shared/CampusView';
import { ProfileSettingsView } from './components/shared/ProfileSettingsView';
import { GlobalSearchView } from './components/shared/GlobalSearchView';
import { NotificationsView } from './components/shared/NotificationsView';

// Admin views
import { AdminOverview } from './components/admin/AdminOverview';
import { AdminStructure } from './components/admin/AdminStructure';
import { AdminTeachingAssignments } from './components/admin/AdminTeachingAssignments';
import { AdminBulkImport } from './components/admin/AdminBulkImport';
import { AdminUsers } from './components/admin/AdminUsers';
import { AdminTimetable } from './components/admin/AdminTimetable';
import { AdminTeacherCodes } from './components/admin/AdminTeacherCodes';
import { AdminAuditLogsView, AdminReportsView } from './components/admin/AdminReportsAndAudit';

function UniverXShell() {
  const {
    authReady,
    firebaseUser,
    profile,
    university,
    isActualAdmin,
    workspaceRole,
    setWorkspaceRole,
    assignments,
    submissions,
    announcements,
    dataLoading,
    refreshData,
    handleSignOut,
    toast,
    clearToast,
  } = useApp();
  const { resolved, setTheme } = useTheme();

  const [splashDone, setSplashDone] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    try {
      return !window.localStorage.getItem(ONBOARDING_STORAGE_KEY);
    } catch {
      return false;
    }
  });
  const [studentTab, setStudentTab] = useState('home');
  const [studentSub, setStudentSub] = useState<string | null>(null);
  const [teacherTab, setTeacherTab] = useState('home');
  const [teacherSub, setTeacherSub] = useState<string | null>(null);
  const [adminTab, setAdminTab] = useState('overview');

  // Minimum brief splash duration for polished launch (never hangs indefinitely)
  useEffect(() => {
    const t = window.setTimeout(() => setSplashDone(true), 700);
    return () => window.clearTimeout(t);
  }, []);

  if (!authReady || !splashDone) {
    return <SplashScreen />;
  }

  if (!firebaseUser || !profile) {
    if (showOnboarding) {
      return <OnboardingScreen onFinish={() => setShowOnboarding(false)} />;
    }
    return <AuthScreen onReplayOnboarding={() => setShowOnboarding(true)} />;
  }

  if (profile.status === 'suspended' && !isActualAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#0F172A] p-6">
        <div className="max-w-md w-full rounded-[20px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-[14px] bg-red-50 dark:bg-red-950/50 text-[#EF4444] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
            {uz.suspended.title}
          </h1>
          <p className="text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
            {uz.suspended.desc}
          </p>
          <button
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] text-sm font-semibold cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            {uz.nav.signOut}
          </button>
        </div>
      </div>
    );
  }

  // Stitch 16._tasdiqlash_kutilmoqda: Account awaiting admin approval
  if ((profile.status === 'pending' || profile.status === 'registered') && !isActualAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#0F172A] p-6">
        <div className="max-w-md w-full rounded-[22px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-8 text-center space-y-5 shadow-[0_14px_38px_-14px_rgba(15,23,42,0.12)]">
          <div className="w-14 h-14 rounded-2xl bg-[#FEF3C7] dark:bg-amber-500/20 text-[#B45309] dark:text-amber-300 flex items-center justify-center mx-auto">
            <Clock className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
              Tasdiqlash kutilmoqda
            </h1>
            <p className="text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
              Hisobingiz muvaffaqiyatli yaratildi. Universitet ma’muriyati profilingiz va rolingizni tasdiqlagandan so‘ng barcha bo‘limlardan foydalanishingiz mumkin.
            </p>
          </div>
          <div className="rounded-[12px] bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] px-4 py-3 text-xs text-[#64748B] dark:text-slate-400">
            Foydalanuvchi: <span className="font-semibold text-[#0F172A] dark:text-white">{profile.displayName}</span>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => refreshData()}
              disabled={dataLoading}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[12px] bg-[#6366F1] hover:bg-[#4F46E5] text-white text-sm font-semibold cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${dataLoading ? 'animate-spin' : ''}`} />
              Holatni yangilash
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] text-[#0F172A] dark:text-white text-sm font-semibold cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              {uz.nav.signOut}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Real badge counts (never fabricated)
  const pendingReviewCount = submissions.filter(
    (s) => s.status === 'submitted' || s.status === 'under_review'
  ).length;
  const studentUnsubmittedCount = Math.max(
    0,
    assignments.filter((a) => !a.isTemplate).length -
      submissions.filter((s) => s.status === 'submitted' || s.status === 'accepted').length
  );

  const studentNav = getStudentNavItems({
    assignments: studentUnsubmittedCount,
    announcements: announcements.filter((a) => a.priority === 'important').length,
  });
  const teacherNav = getTeacherNavItems({ reviews: pendingReviewCount });
  const adminNav = getAdminNavItems();

  const handleStudentNavigate = (target: string) => {
    if (target.startsWith('more:')) {
      setStudentTab('more');
      setStudentSub(target.replace('more:', ''));
    } else {
      setStudentTab(target);
      setStudentSub(null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTeacherNavigate = (target: string) => {
    if (target.startsWith('more:')) {
      setTeacherTab('more');
      setTeacherSub(target.replace('more:', ''));
    } else {
      setTeacherTab(target);
      setTeacherSub(null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderDesktopNav = () => {
    const btnClass = (active: boolean) =>
      `w-full flex items-center gap-3 px-3.5 py-2.5 rounded-[12px] text-[14px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
        active
          ? 'bg-[#6366F1] text-white font-semibold shadow-sm'
          : 'text-[#475569] dark:text-slate-300 hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] hover:text-[#0F172A] dark:hover:text-white'
      }`;

    if (workspaceRole === 'admin') {
      return ADMIN_SIDEBAR_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <button key={item.id} onClick={() => setAdminTab(item.id)} className={btnClass(adminTab === item.id)}>
            <Icon className="w-[18px] h-[18px] shrink-0" />
            <span className="truncate">{item.label}</span>
          </button>
        );
      });
    }

    if (workspaceRole === 'teacher') {
      const links: { id: string; sub?: string; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
        { id: 'home', label: 'Asosiy', icon: Home },
        { id: 'classes', label: 'Darslar', icon: GraduationCap },
        { id: 'assignments', label: 'Topshiriqlar', icon: ClipboardList, badge: pendingReviewCount },
        { id: 'messages', label: 'Xabarlar', icon: MessageSquare },
        { id: 'more', sub: 'search', label: 'Qidiruv', icon: Search },
        { id: 'more', sub: 'notifications', label: 'Bildirishnomalar', icon: Bell },
        { id: 'more', sub: 'consultations', label: 'Konsultatsiyalar', icon: CalendarClock },
        { id: 'more', sub: 'announcements', label: 'Eʼlonlar', icon: Bell },
        { id: 'more', sub: 'campus', label: 'Kampus', icon: Compass },
        { id: 'more', sub: 'profile', label: 'Profil', icon: User },
      ];
      return links.map((l) => {
        const Icon = l.icon;
        const active = l.sub ? teacherTab === 'more' && teacherSub === l.sub : teacherTab === l.id;
        return (
          <button
            key={`${l.id}-${l.sub || ''}`}
            onClick={() => {
              setTeacherTab(l.id);
              setTeacherSub(l.sub || null);
            }}
            className={btnClass(active)}
          >
            <Icon className="w-[18px] h-[18px] shrink-0" />
            <span className="truncate flex-1 text-left">{l.label}</span>
            {l.badge && l.badge > 0 ? (
              <span className="font-mono-num text-[11px] font-bold text-[#6366F1] dark:text-indigo-300">
                {l.badge}
              </span>
            ) : null}
          </button>
        );
      });
    }

    const links: { id: string; sub?: string; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
      { id: 'home', label: 'Asosiy', icon: Home },
      { id: 'timetable', label: 'Jadval', icon: Calendar },
      { id: 'subjects', label: 'Fanlar', icon: BookOpen },
      { id: 'study', label: 'O‘qish', icon: GraduationCap },
      { id: 'more', sub: 'assignments', label: 'Topshiriqlar', icon: ClipboardList, badge: studentUnsubmittedCount },
      { id: 'more', sub: 'library', label: 'Kutubxona', icon: BookMarked },
      { id: 'more', sub: 'search', label: 'Qidiruv', icon: Search },
      { id: 'more', sub: 'notifications', label: 'Bildirishnomalar', icon: Bell },
      { id: 'more', sub: 'messages', label: 'Xabarlar', icon: MessageSquare },
      { id: 'more', sub: 'announcements', label: 'Eʼlonlar', icon: Bell },
      { id: 'more', sub: 'consultations', label: 'Konsultatsiyalar', icon: CalendarClock },
      { id: 'more', sub: 'campus', label: 'Kampus', icon: Compass },
      { id: 'more', sub: 'profile', label: 'Profil', icon: User },
    ];
    return links.map((l) => {
      const Icon = l.icon;
      const active = l.sub ? studentTab === 'more' && studentSub === l.sub : studentTab === l.id;
      return (
        <button
          key={`${l.id}-${l.sub || ''}`}
          onClick={() => {
            setStudentTab(l.id);
            setStudentSub(l.sub || null);
          }}
          className={btnClass(active)}
        >
          <Icon className="w-[18px] h-[18px] shrink-0" />
          <span className="truncate flex-1 text-left">{l.label}</span>
          {l.badge && l.badge > 0 ? (
            <span className="font-mono-num text-[11px] font-bold text-[#6366F1] dark:text-indigo-300">
              {l.badge}
            </span>
          ) : null}
        </button>
      );
    });
  };

  const renderMainContent = () => {
    if (workspaceRole === 'admin') {
      switch (adminTab) {
        case 'structure':
          return <AdminStructure />;
        case 'teaching':
          return <AdminTeachingAssignments />;
        case 'import':
          return <AdminBulkImport />;
        case 'users':
          return <AdminUsers />;
        case 'timetable':
          return <AdminTimetable />;
        case 'announcements':
          return <AnnouncementsView />;
        case 'teachercodes':
          return <AdminTeacherCodes />;
        case 'notifications':
          return <NotificationsView onNavigate={setAdminTab} />;
        case 'reports':
          return <AdminReportsView />;
        case 'audit':
          return <AdminAuditLogsView />;
        case 'profile':
          return <ProfileSettingsView />;
        default:
          return <AdminOverview onNavigate={setAdminTab} />;
      }
    }

    if (workspaceRole === 'teacher') {
      if (teacherTab === 'more' && teacherSub) {
        return (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setTeacherSub(null)}
              className="lg:hidden inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Boshqa
            </button>
            {teacherSub === 'search' && (
              <GlobalSearchView
                onBack={() => setTeacherSub(null)}
                onNavigate={(target) => {
                  const mapped = target === 'timetable' || target === 'subjects' ? 'classes' : target;
                  handleTeacherNavigate(mapped);
                }}
              />
            )}
            {teacherSub === 'notifications' && (
              <NotificationsView
                onNavigate={(target) => {
                  const mapped = target === 'timetable' || target === 'subjects' ? 'classes' : target;
                  handleTeacherNavigate(mapped);
                }}
              />
            )}
            {teacherSub === 'library' && <StudentLibrary />}
            {teacherSub === 'consultations' && <ConsultationsView />}
            {teacherSub === 'announcements' && <AnnouncementsView />}
            {teacherSub === 'campus' && <CampusView />}
            {teacherSub === 'profile' && <ProfileSettingsView />}
          </div>
        );
      }
      switch (teacherTab) {
        case 'classes':
          return <TeacherClasses />;
        case 'assignments':
          return <TeacherAssignments />;
        case 'messages':
          return <MessagingView />;
        case 'more':
          return <TeacherMoreHub onOpen={(s) => setTeacherSub(s)} />;
        default:
          return <TeacherDashboard onNavigate={handleTeacherNavigate} />;
      }
    }

    // Student portal
    if (studentTab === 'more' && studentSub) {
      return (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => setStudentSub(null)}
            className="lg:hidden inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Boshqa
          </button>
          {studentSub === 'search' && (
            <GlobalSearchView onBack={() => setStudentSub(null)} onNavigate={handleStudentNavigate} />
          )}
          {studentSub === 'notifications' && <NotificationsView onNavigate={handleStudentNavigate} />}
          {studentSub === 'assignments' && (
            <StudentAssignments onOpenMessages={() => handleStudentNavigate('more:messages')} />
          )}
          {studentSub === 'study' && <StudyWorkspace />}
          {studentSub === 'verify_teacher' && <TeacherVerifyCodeView onClose={() => setStudentSub(null)} />}
          {studentSub === 'library' && <StudentLibrary />}
          {studentSub === 'messages' && <MessagingView />}
          {studentSub === 'announcements' && <AnnouncementsView />}
          {studentSub === 'consultations' && <ConsultationsView />}
          {studentSub === 'campus' && <CampusView />}
          {studentSub === 'profile' && <ProfileSettingsView />}
        </div>
      );
    }

    switch (studentTab) {
      case 'timetable':
        return <StudentTimetable />;
      case 'subjects':
        return <StudentSubjects />;
      case 'study':
        return <StudyWorkspace />;
      case 'assignments':
        return <StudentAssignments onOpenMessages={() => handleStudentNavigate('more:messages')} />;
      case 'more':
        return <StudentMoreHub onOpen={(s) => setStudentSub(s)} />;
      default:
        return <StudentDashboard onNavigate={handleStudentNavigate} />;
    }
  };

  const activeBottomNav =
    workspaceRole === 'admin'
      ? { items: adminNav, activeId: adminTab, onSelect: setAdminTab }
      : workspaceRole === 'teacher'
      ? {
          items: teacherNav,
          activeId: teacherTab,
          onSelect: (id: string) => {
            setTeacherTab(id);
            setTeacherSub(null);
          },
        }
      : {
          items: studentNav,
          activeId: studentTab,
          onSelect: (id: string) => {
            setStudentTab(id);
            setStudentSub(null);
          },
        };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] flex">
      {/* Desktop Sidebar matching Stitch a01 */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 border-r border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#E2E8F0] dark:border-[#334155]">
          <BrandLogo size="sm" />
        </div>

        <nav aria-label="Asosiy menyu" className="flex-1 overflow-y-auto p-3 space-y-1">{renderDesktopNav()}</nav>

        {/* Admin quick workspace switcher */}
        {isActualAdmin && (
          <div className="px-3 pb-3 pt-2 border-t border-[#E2E8F0] dark:border-[#334155]">
            <p className="px-2 pb-1.5 text-[11px] font-medium text-[#64748B] dark:text-slate-400 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-[#A855F7]" />
              {uz.shell.workspaceView}
            </p>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-[10px] bg-[#F1F5F9] dark:bg-[#1E293B]">
              {(['admin', 'teacher', 'student'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setWorkspaceRole(r)}
                  className={`py-1.5 rounded-[8px] text-[10px] font-semibold transition-colors cursor-pointer truncate ${
                    workspaceRole === r
                      ? 'bg-[#FFFFFF] dark:bg-[#0F172A] text-[#0F172A] dark:text-white shadow-sm'
                      : 'text-[#64748B] dark:text-slate-400'
                  }`}
                >
                  {r === 'admin' ? uz.shell.roleAdmin : r === 'teacher' ? uz.shell.roleTeacher : uz.shell.roleStudent}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="p-3 border-t border-[#E2E8F0] dark:border-[#334155] flex items-center gap-3">
          <Avatar name={profile.displayName} photoURL={profile.photoURL} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#0F172A] dark:text-white truncate">
              {profile.displayName}
            </p>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
              {workspaceRole === 'admin' ? uz.shell.roleAdmin : workspaceRole === 'teacher' ? uz.shell.roleTeacher : uz.shell.roleStudent}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            aria-label={uz.nav.signOut}
            className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[#64748B] hover:text-[#EF4444] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact sticky top bar */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 px-4 sm:px-6 lg:px-8 bg-[#FFFFFF]/90 dark:bg-[#0F172A]/90 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="lg:hidden">
              <BrandLogo size="sm" />
            </div>
            <div className="hidden lg:block text-sm text-[#64748B] dark:text-slate-400 truncate">
              <span className="font-medium text-[#0F172A] dark:text-white">
                {university?.shortName || 'UniverX Campus'}
              </span>
              <span className="mx-2 text-slate-300 dark:text-slate-700">/</span>
              <span>
                {workspaceRole === 'admin'
                  ? uz.shell.roleAdmin
                  : workspaceRole === 'teacher'
                  ? uz.shell.roleTeacher
                  : uz.shell.roleStudent}{' '}
                {uz.shell.portalSuffix}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (workspaceRole === 'admin') {
                  setAdminTab('notifications');
                } else if (workspaceRole === 'teacher') {
                  setTeacherTab('more');
                  setTeacherSub('notifications');
                } else {
                  setStudentTab('more');
                  setStudentSub('notifications');
                }
              }}
              aria-label="Bildirishnomalar"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-white hover:bg-[#E2E8F0]/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => refreshData()}
              disabled={dataLoading}
              aria-label={uz.common.refresh}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-white hover:bg-[#E2E8F0]/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${dataLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setTheme(resolved === 'dark' ? 'light' : 'dark')}
              aria-label={resolved === 'dark' ? uz.common.lightMode : uz.common.darkMode}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-white hover:bg-[#E2E8F0]/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {resolved === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                if (workspaceRole === 'admin') {
                  setAdminTab('profile');
                } else if (workspaceRole === 'teacher') {
                  setTeacherTab('more');
                  setTeacherSub('profile');
                } else {
                  setStudentTab('more');
                  setStudentSub('profile');
                }
              }}
              aria-label={uz.nav.profile}
              className="lg:hidden cursor-pointer"
            >
              <Avatar name={profile.displayName} photoURL={profile.photoURL} size="sm" />
            </button>
          </div>
        </header>

        {/* Scrollable viewport with bottom clearance for floating mobile dock */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-32 lg:pb-10">
          {renderMainContent()}
        </main>
      </div>

      {/* Signature Floating Bottom Navigation Dock (mobile/tablet) */}
      <FloatingBottomNav
        items={activeBottomNav.items}
        activeId={activeBottomNav.activeId}
        onSelect={activeBottomNav.onSelect}
      />

      <Toast message={toast?.message || null} tone={toast?.tone} onClose={clearToast} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AppProvider>
          <UniverXShell />
        </AppProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
