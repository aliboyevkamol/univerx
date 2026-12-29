import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  getFriendlyError,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../lib/firebase';
import { DEFAULT_UNIVERSITY_ID, isSeeded } from '../lib/dataService';
import {
  AcademicYear,
  Announcement,
  Assignment,
  AuditLog,
  CampusEvent,
  canWriteAdmin,
  Classroom,
  Consultation,
  Conversation,
  Department,
  Faculty,
  Group,
  hasAdminAccess,
  ImportHistoryRecord,
  LearningMaterial,
  NotificationPrefs,
  Semester,
  StudyDocument,
  StudyProgram,
  Subgroup,
  Subject,
  Submission,
  TeachingAssignment,
  TimetableEntry,
  University,
  UserPrivate,
  UserProfile,
  UserRole,
} from '../types/univerx';

export interface AppContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  privateData: UserPrivate | null;
  isActualAdmin: boolean;
  canAdminWrite: boolean;
  workspaceRole: 'student' | 'teacher' | 'admin';
  setWorkspaceRole: (role: 'student' | 'teacher' | 'admin') => void;
  university: University | null;
  universities: University[];
  faculties: Faculty[];
  departments: Department[];
  studyPrograms: StudyProgram[];
  academicYears: AcademicYear[];
  semesters: Semester[];
  groups: Group[];
  subgroups: Subgroup[];
  subjects: Subject[];
  teachingAssignments: TeachingAssignment[];
  classrooms: Classroom[];
  timetable: TimetableEntry[];
  assignments: Assignment[];
  submissions: Submission[];
  materials: LearningMaterial[];
  studyDocuments: StudyDocument[];
  announcements: Announcement[];
  consultations: Consultation[];
  campusEvents: CampusEvent[];
  conversations: Conversation[];
  directoryUsers: UserProfile[];
  auditLogs: AuditLog[];
  importHistory: ImportHistoryRecord[];
  dataLoading: boolean;
  dataError: string | null;
  seeded: boolean;
  refreshData: () => Promise<void>;
  updateOwnProfile: (patch: Partial<Pick<UserProfile, 'displayName' | 'photoURL'>>) => Promise<void>;
  updatePrivatePrefs: (patch: Partial<Pick<UserPrivate, 'phone' | 'theme' | 'notificationPrefs'>>) => Promise<void>;
  handleSignOut: () => Promise<void>;
  showToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
  toast: { message: string; tone: 'success' | 'error' | 'info' } | null;
  clearToast: () => void;
}

const DEFAULT_PREFS: NotificationPrefs = {
  assignments: true,
  timetableChanges: true,
  messages: true,
  announcements: true,
  consultations: true,
  quietHours: false,
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateData, setPrivateData] = useState<UserPrivate | null>(null);
  const [workspaceRole, setWorkspaceRoleState] = useState<'student' | 'teacher' | 'admin'>('student');

  const [universities, setUniversities] = useState<University[]>([]);
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [studyPrograms, setStudyPrograms] = useState<StudyProgram[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [subgroups, setSubgroups] = useState<Subgroup[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teachingAssignments, setTeachingAssignments] = useState<TeachingAssignment[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [materials, setMaterials] = useState<LearningMaterial[]>([]);
  const [studyDocuments, setStudyDocuments] = useState<StudyDocument[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [campusEvents, setCampusEvents] = useState<CampusEvent[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [directoryUsers, setDirectoryUsers] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [importHistory, setImportHistory] = useState<ImportHistoryRecord[]>([]);

  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [seeded, setSeeded] = useState(true);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' | 'info' } | null>(null);

  const showToast = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const [bootstrapLocked, setBootstrapLocked] = useState(true);
  const [hasPlatformClaim, setHasPlatformClaim] = useState(false);

  const isBootstrapCandidate = Boolean(
    !bootstrapLocked &&
      firebaseUser?.emailVerified &&
      (firebaseUser.email || '').trim().toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()
  );

  const isActualAdmin: boolean = Boolean(
    hasPlatformClaim || (profile && hasAdminAccess(profile.role)) || isBootstrapCandidate
  );

  const canAdminWrite: boolean = Boolean(
    hasPlatformClaim || (profile && canWriteAdmin(profile.role)) || isBootstrapCandidate
  );

  const setWorkspaceRole = useCallback(
    (role: 'student' | 'teacher' | 'admin') => {
      const hasTeacherAuthority = Boolean(
        profile && (profile.role === 'teacher' || (profile.verifiedRoles || []).includes('teacher'))
      );
      if (role === 'admin' && isActualAdmin) {
        setWorkspaceRoleState('admin');
      } else if (role === 'teacher' && (isActualAdmin || hasTeacherAuthority)) {
        setWorkspaceRoleState('teacher');
      } else {
        setWorkspaceRoleState('student');
      }
    },
    [isActualAdmin, profile]
  );

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setPrivateData(null);
        setConversations([]);
        setStudyDocuments([]);
        setAuthReady(true);
        return;
      }

      try {
        const [userSnap, lockSnap, tokenResult] = await Promise.all([
          getDoc(doc(db, 'users', user.uid)),
          getDoc(doc(db, 'meta', 'bootstrap_lock')).catch(() => null),
          user.getIdTokenResult().catch(() => null),
        ]);

        const locked = Boolean(lockSnap && lockSnap.exists() && lockSnap.data()?.locked === true);
        const claimPlatformAdmin = Boolean(tokenResult?.claims?.platformAdmin === true);
        setBootstrapLocked(locked);
        setHasPlatformClaim(claimPlatformAdmin);

        const normalizedEmail = (user.email || '').trim().toLowerCase();
        const isOneTimeBootstrap = Boolean(
          !locked &&
            user.emailVerified &&
            normalizedEmail === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()
        );
        const now = new Date().toISOString();
        const rawName = (user.displayName || (user.email ? user.email.split('@')[0] : '')).trim();
        const safeName = (rawName.length >= 2 ? rawName : 'UniverX foydalanuvchi').slice(0, 120);
        const safePhoto = (user.photoURL || '').slice(0, 500);
        const safeEmail = (user.email || '').slice(0, 160);
        const userRef = doc(db, 'users', user.uid);

        let loadedProfile: UserProfile;
        if (userSnap.exists()) {
          loadedProfile = userSnap.data() as UserProfile;
          if (
            (claimPlatformAdmin || isOneTimeBootstrap) &&
            loadedProfile.role !== 'platform_admin' &&
            loadedProfile.role !== 'admin'
          ) {
            loadedProfile = { ...loadedProfile, role: 'platform_admin', status: 'active', updatedAt: now };
            await updateDoc(userRef, { role: 'platform_admin', status: 'active', updatedAt: now });
          }
        } else {
          // Strict secure registration lifecycle: new accounts start as 'pending' unless one-time bootstrap
          const initialRole: UserRole = isOneTimeBootstrap || claimPlatformAdmin ? 'platform_admin' : 'student';
          const initialStatus = isOneTimeBootstrap || claimPlatformAdmin ? 'active' : 'pending';
          loadedProfile = {
            uid: user.uid,
            displayName: safeName,
            role: initialRole,
            status: initialStatus,
            universityId: DEFAULT_UNIVERSITY_ID,
            photoURL: safePhoto,
            createdAt: now,
            updatedAt: now,
          };
          await setDoc(userRef, loadedProfile);
          if (isOneTimeBootstrap && !locked) {
            // Best-effort lock engagement after first platform_admin doc creation
            await setDoc(doc(db, 'meta', 'bootstrap_lock'), {
              locked: true,
              bootstrappedByUid: user.uid,
              lockedAt: now,
            }).catch(() => {});
            setBootstrapLocked(true);
          }
        }
        setProfile(loadedProfile);

        // Private PII document
        const privRef = doc(db, 'userPrivate', user.uid);
        const privSnap = await getDoc(privRef);
        if (privSnap.exists()) {
          setPrivateData(privSnap.data() as UserPrivate);
        } else {
          const priv: UserPrivate = {
            uid: user.uid,
            email: safeEmail,
            phone: '',
            theme: 'system',
            notificationPrefs: DEFAULT_PREFS,
            updatedAt: now,
          };
          await setDoc(privRef, priv);
          setPrivateData(priv);
        }

        // Default workspace role matching actual server-verified role
        if (claimPlatformAdmin || hasAdminAccess(loadedProfile.role) || isOneTimeBootstrap) {
          setWorkspaceRoleState('admin');
        } else if (loadedProfile.role === 'teacher' || (loadedProfile.verifiedRoles || []).includes('teacher')) {
          setWorkspaceRoleState('teacher');
        } else {
          setWorkspaceRoleState('student');
        }
        setDataError(null);
      } catch (err) {
        console.error('Failed to bootstrap profile:', err);
        setDataError(getFriendlyError(err));
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  const loadCollection = async <T extends { id: string }>(
    name: string,
    uniId: string,
    extraWhere?: ReturnType<typeof where>,
    max = 100
  ): Promise<T[]> => {
    try {
      const colRef = collection(db, name);
      const q = extraWhere
        ? query(colRef, extraWhere, limit(max))
        : name === 'universities'
        ? query(colRef, limit(max))
        : query(colRef, where('universityId', '==', uniId), limit(max));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) } as T));
    } catch (err) {
      console.warn(`Unable to load ${name}:`, err);
      return [];
    }
  };

  const refreshData = useCallback(async () => {
    if (!firebaseUser) return;
    setDataLoading(true);
    setDataError(null);

    try {
      // Always re-read own user profile first so pending -> active approval takes effect immediately
      const selfSnap = await getDoc(doc(db, 'users', firebaseUser.uid));
      const latestProfile = selfSnap.exists() ? (selfSnap.data() as UserProfile) : profile;
      if (latestProfile) setProfile(latestProfile);
      if (!latestProfile) return;

      const isAdminUser =
        hasPlatformClaim || hasAdminAccess(latestProfile.role) || isBootstrapCandidate;
      const isTeacherUser =
        latestProfile.role === 'teacher' || (latestProfile.verifiedRoles || []).includes('teacher');

      // Pending/registered/suspended non-admin accounts MUST NOT fetch restricted university collections
      if (latestProfile.status !== 'active' && !isAdminUser) {
        setUniversities([]);
        setFaculties([]);
        setDepartments([]);
        setStudyPrograms([]);
        setAcademicYears([]);
        setSemesters([]);
        setGroups([]);
        setSubgroups([]);
        setSubjects([]);
        setTeachingAssignments([]);
        setClassrooms([]);
        setTimetable([]);
        setAssignments([]);
        setSubmissions([]);
        setMaterials([]);
        setStudyDocuments([]);
        setAnnouncements([]);
        setConsultations([]);
        setCampusEvents([]);
        setDirectoryUsers([]);
        setAuditLogs([]);
        setImportHistory([]);
        return;
      }

      const uniId = latestProfile.universityId || DEFAULT_UNIVERSITY_ID;
      const [
        seedFlag,
        unis,
        facs,
        depts,
        progs,
        years,
        sems,
        grps,
        subgrps,
        subs,
        teachAsgs,
        rooms,
        tt,
        asgs,
        mats,
        anns,
        cons,
        evts,
        usersList,
        docsList,
      ] = await Promise.all([
        isSeeded(),
        isAdminUser && hasPlatformClaim
          ? loadCollection<University>('universities', uniId, undefined, 20)
          : getDoc(doc(db, 'universities', uniId))
              .then((snap) => (snap.exists() ? [{ id: snap.id, ...(snap.data() as Omit<University, 'id'>) }] : []))
              .catch(() => [] as University[]),
        loadCollection<Faculty>('faculties', uniId, undefined, 60),
        loadCollection<Department>('departments', uniId, undefined, 80),
        loadCollection<StudyProgram>('studyPrograms', uniId, undefined, 80),
        loadCollection<AcademicYear>('academicYears', uniId, undefined, 20),
        loadCollection<Semester>('semesters', uniId, undefined, 40),
        loadCollection<Group>('groups', uniId, undefined, 80),
        loadCollection<Subgroup>('subgroups', uniId, undefined, 120),
        loadCollection<Subject>('subjects', uniId, undefined, 100),
        loadCollection<TeachingAssignment>('teachingAssignments', uniId, undefined, 200),
        loadCollection<Classroom>('classrooms', uniId, undefined, 80),
        loadCollection<TimetableEntry>('timetableEntries', uniId, undefined, 200),
        loadCollection<Assignment>('assignments', uniId, undefined, 150),
        loadCollection<LearningMaterial>('learningMaterials', uniId, undefined, 150),
        loadCollection<Announcement>('announcements', uniId, undefined, 60),
        loadCollection<Consultation>('consultations', uniId, undefined, 80),
        loadCollection<CampusEvent>('campusEvents', uniId, undefined, 40),
        // Ordinary students NEVER fetch the university user directory
        isAdminUser || isTeacherUser
          ? loadCollection<UserProfile & { id: string }>('users', uniId, undefined, 200)
          : Promise.resolve<UserProfile[]>([]),
        loadCollection<StudyDocument>(
          'studyDocuments',
          uniId,
          where('ownerId', '==', firebaseUser.uid),
          80
        ),
      ]);

      setSeeded(seedFlag);
      setUniversities(unis);
      setFaculties(facs);
      setDepartments(depts);
      setStudyPrograms(progs);
      setAcademicYears(years);
      setSemesters(sems);
      setGroups(grps);
      setSubgroups(subgrps);
      setSubjects(subs);
      setTeachingAssignments(teachAsgs);
      setClassrooms(rooms);
      setTimetable(tt);
      setAssignments(asgs.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')));
      setMaterials(mats.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')));
      setAnnouncements(anns.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')));
      setConsultations(cons.sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)));
      setCampusEvents(evts);
      setDirectoryUsers(usersList);
      setStudyDocuments(docsList.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')));

      // Submissions scoped strictly by verified role
      let subRows: Submission[] = [];
      if (isAdminUser) {
        subRows = await loadCollection<Submission>('submissions', uniId, undefined, 200);
      } else if (isTeacherUser) {
        subRows = await loadCollection<Submission>(
          'submissions',
          uniId,
          where('teacherId', '==', firebaseUser.uid),
          150
        );
      } else {
        subRows = await loadCollection<Submission>(
          'submissions',
          uniId,
          where('studentId', '==', firebaseUser.uid),
          100
        );
      }
      setSubmissions(subRows.sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || '')));

      if (isAdminUser) {
        const [logs, imports] = await Promise.all([
          loadCollection<AuditLog>('auditLogs', uniId, undefined, 150),
          loadCollection<ImportHistoryRecord>('importHistory', uniId, undefined, 80),
        ]);
        setAuditLogs(logs.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
        setImportHistory(imports.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      } else {
        setAuditLogs([]);
        setImportHistory([]);
      }
    } catch (err) {
      setDataError(getFriendlyError(err));
    } finally {
      setDataLoading(false);
    }
  }, [firebaseUser, profile, hasPlatformClaim, isBootstrapCandidate]);

  useEffect(() => {
    if (authReady && firebaseUser && profile) {
      refreshData();
    }
  }, [authReady, firebaseUser, profile?.uid]);

  // Real-time conversations listener (only for active users or admins)
  useEffect(() => {
    if (!authReady || !firebaseUser || !profile) return;
    const isAdminUser = hasPlatformClaim || hasAdminAccess(profile.role) || isBootstrapCandidate;
    if (profile.status !== 'active' && !isAdminUser) {
      setConversations([]);
      return;
    }
    const uniId = profile.universityId || DEFAULT_UNIVERSITY_ID;
    const q = isAdminUser
      ? query(collection(db, 'conversations'), where('universityId', '==', uniId), limit(40))
      : query(collection(db, 'conversations'), where('memberIds', 'array-contains', firebaseUser.uid), limit(40));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Conversation, 'id'>) }))
          .sort((a, b) => (b.lastMessageAt || '').localeCompare(a.lastMessageAt || ''));
        setConversations(list);
      },
      (err) => {
        console.warn('Conversation listener error:', err);
      }
    );
    return () => unsub();
  }, [authReady, firebaseUser, profile?.uid, profile?.role, profile?.status, profile?.universityId, hasPlatformClaim, isBootstrapCandidate]);

  /**
   * Self-service profile update strictly limited to displayName and photoURL.
   * Students cannot self-assign role, status, universityId, facultyId, or groupId.
   */
  const updateOwnProfile = async (
    patch: Partial<Pick<UserProfile, 'displayName' | 'photoURL'>>
  ) => {
    if (!profile) return;
    const next: Partial<UserProfile> = { updatedAt: new Date().toISOString() };
    if (typeof patch.displayName === 'string') {
      next.displayName = patch.displayName.trim().slice(0, 120);
    }
    if (typeof patch.photoURL === 'string') {
      next.photoURL = patch.photoURL.trim().slice(0, 500);
    }
    try {
      await updateDoc(doc(db, 'users', profile.uid), next);
      setProfile((prev) => (prev ? { ...prev, ...next } : prev));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${profile.uid}`);
    }
  };

  const updatePrivatePrefs = async (
    patch: Partial<Pick<UserPrivate, 'phone' | 'theme' | 'notificationPrefs'>>
  ) => {
    if (!profile) return;
    const next = { ...patch, updatedAt: new Date().toISOString() };
    try {
      await updateDoc(doc(db, 'userPrivate', profile.uid), next);
      setPrivateData((prev) => (prev ? { ...prev, ...next } : prev));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `userPrivate/${profile.uid}`);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const university =
    universities.find((u) => u.id === profile?.universityId) || universities[0] || null;

  return (
    <AppContext.Provider
      value={{
        authReady,
        firebaseUser,
        profile,
        privateData,
        isActualAdmin,
        canAdminWrite,
        workspaceRole,
        setWorkspaceRole,
        university,
        universities,
        faculties,
        departments,
        studyPrograms,
        academicYears,
        semesters,
        groups,
        subgroups,
        subjects,
        teachingAssignments,
        classrooms,
        timetable,
        assignments,
        submissions,
        materials,
        studyDocuments,
        announcements,
        consultations,
        campusEvents,
        conversations,
        directoryUsers,
        auditLogs,
        importHistory,
        dataLoading,
        dataError,
        seeded,
        refreshData,
        updateOwnProfile,
        updatePrivatePrefs,
        handleSignOut,
        showToast,
        toast,
        clearToast: () => setToast(null),
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
