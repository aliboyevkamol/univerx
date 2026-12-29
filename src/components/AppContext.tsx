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
  Announcement,
  Assignment,
  AuditLog,
  CampusEvent,
  Classroom,
  Consultation,
  Conversation,
  Faculty,
  Group,
  LearningMaterial,
  NotificationPrefs,
  Subject,
  Submission,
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
  workspaceRole: 'student' | 'teacher' | 'admin';
  setWorkspaceRole: (role: 'student' | 'teacher' | 'admin') => void;
  university: University | null;
  universities: University[];
  faculties: Faculty[];
  groups: Group[];
  subjects: Subject[];
  classrooms: Classroom[];
  timetable: TimetableEntry[];
  assignments: Assignment[];
  submissions: Submission[];
  materials: LearningMaterial[];
  announcements: Announcement[];
  consultations: Consultation[];
  campusEvents: CampusEvent[];
  conversations: Conversation[];
  directoryUsers: UserProfile[];
  auditLogs: AuditLog[];
  dataLoading: boolean;
  dataError: string | null;
  seeded: boolean;
  refreshData: () => Promise<void>;
  updateOwnProfile: (patch: Partial<Pick<UserProfile, 'displayName' | 'facultyId' | 'groupId' | 'groupName' | 'department'>>) => Promise<void>;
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
  const [groups, setGroups] = useState<Group[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [materials, setMaterials] = useState<LearningMaterial[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [campusEvents, setCampusEvents] = useState<CampusEvent[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [directoryUsers, setDirectoryUsers] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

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

  const isActualAdmin: boolean = Boolean(
    profile &&
      (profile.role === 'admin' ||
        profile.role === 'platform_admin' ||
        (firebaseUser?.emailVerified && firebaseUser.email === BOOTSTRAP_ADMIN_EMAIL))
  );

  const setWorkspaceRole = useCallback(
    (role: 'student' | 'teacher' | 'admin') => {
      if (isActualAdmin) {
        setWorkspaceRoleState(role);
      } else if (profile?.role === 'teacher' && role === 'teacher') {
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
        setAuthReady(true);
        return;
      }

      try {
        const userRef = doc(db, 'users', user.uid);
        const snap = await getDoc(userRef);
        const isBootstrap = user.emailVerified && user.email === BOOTSTRAP_ADMIN_EMAIL;
        const now = new Date().toISOString();

        let loadedProfile: UserProfile;
        if (snap.exists()) {
          loadedProfile = snap.data() as UserProfile;
          if (isBootstrap && loadedProfile.role !== 'platform_admin' && loadedProfile.role !== 'admin') {
            loadedProfile = { ...loadedProfile, role: 'platform_admin', updatedAt: now };
            await setDoc(userRef, loadedProfile);
          }
        } else {
          const initialRole: UserRole = isBootstrap ? 'platform_admin' : 'student';
          loadedProfile = {
            uid: user.uid,
            displayName: user.displayName || (user.email ? user.email.split('@')[0] : 'UniverX User'),
            role: initialRole,
            status: 'active',
            universityId: DEFAULT_UNIVERSITY_ID,
            photoURL: user.photoURL || '',
            createdAt: now,
            updatedAt: now,
          };
          await setDoc(userRef, loadedProfile);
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
            email: user.email || '',
            phone: '',
            theme: 'system',
            notificationPrefs: DEFAULT_PREFS,
            updatedAt: now,
          };
          await setDoc(privRef, priv);
          setPrivateData(priv);
        }

        // Default workspace role matching actual role
        if (loadedProfile.role === 'admin' || loadedProfile.role === 'platform_admin' || isBootstrap) {
          setWorkspaceRoleState('admin');
        } else if (loadedProfile.role === 'teacher') {
          setWorkspaceRoleState('teacher');
        } else {
          setWorkspaceRoleState('student');
        }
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
    max = 80
  ): Promise<T[]> => {
    try {
      const colRef = collection(db, name);
      const q = extraWhere
        ? query(colRef, extraWhere, limit(max))
        : name === 'universities' || name === 'auditLogs'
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
    if (!firebaseUser || !profile) return;
    setDataLoading(true);
    setDataError(null);
    const uniId = profile.universityId || DEFAULT_UNIVERSITY_ID;
    const isAdminUser =
      profile.role === 'admin' ||
      profile.role === 'platform_admin' ||
      (firebaseUser.emailVerified && firebaseUser.email === BOOTSTRAP_ADMIN_EMAIL);

    try {
      const [
        seedFlag,
        unis,
        facs,
        grps,
        subs,
        rooms,
        tt,
        asgs,
        mats,
        anns,
        cons,
        evts,
        usersList,
      ] = await Promise.all([
        isSeeded(),
        loadCollection<University>('universities', uniId, undefined, 20),
        loadCollection<Faculty>('faculties', uniId, undefined, 50),
        loadCollection<Group>('groups', uniId, undefined, 60),
        loadCollection<Subject>('subjects', uniId, undefined, 80),
        loadCollection<Classroom>('classrooms', uniId, undefined, 60),
        loadCollection<TimetableEntry>('timetableEntries', uniId, undefined, 120),
        loadCollection<Assignment>('assignments', uniId, undefined, 100),
        loadCollection<LearningMaterial>('learningMaterials', uniId, undefined, 100),
        loadCollection<Announcement>('announcements', uniId, undefined, 60),
        loadCollection<Consultation>('consultations', uniId, undefined, 80),
        loadCollection<CampusEvent>('campusEvents', uniId, undefined, 40),
        loadCollection<UserProfile & { id: string }>('users', uniId, undefined, 100),
      ]);

      setSeeded(seedFlag);
      setUniversities(unis);
      setFaculties(facs);
      setGroups(grps);
      setSubjects(subs);
      setClassrooms(rooms);
      setTimetable(tt);
      setAssignments(asgs.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')));
      setMaterials(mats.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')));
      setAnnouncements(anns.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')));
      setConsultations(cons.sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)));
      setCampusEvents(evts);
      setDirectoryUsers(usersList);

      // Submissions scoped strictly by role (enforced by Firestore rules too!)
      let subRows: Submission[] = [];
      if (isAdminUser) {
        subRows = await loadCollection<Submission>('submissions', uniId, undefined, 150);
      } else if (profile.role === 'teacher') {
        subRows = await loadCollection<Submission>(
          'submissions',
          uniId,
          where('teacherId', '==', firebaseUser.uid),
          120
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
        const logs = await loadCollection<AuditLog>('auditLogs', uniId, undefined, 100);
        setAuditLogs(logs.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      } else {
        setAuditLogs([]);
      }
    } catch (err) {
      setDataError(getFriendlyError(err));
    } finally {
      setDataLoading(false);
    }
  }, [firebaseUser, profile]);

  useEffect(() => {
    if (authReady && firebaseUser && profile) {
      refreshData();
    }
  }, [authReady, firebaseUser, profile?.uid, refreshData]);

  // Real-time conversations listener (strictly scoped by memberIds)
  useEffect(() => {
    if (!authReady || !firebaseUser || !profile) return;
    const isAdminUser =
      profile.role === 'admin' ||
      profile.role === 'platform_admin' ||
      (firebaseUser.emailVerified && firebaseUser.email === BOOTSTRAP_ADMIN_EMAIL);
    const q = isAdminUser
      ? query(collection(db, 'conversations'), limit(40))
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
  }, [authReady, firebaseUser, profile?.uid, profile?.role]);

  const updateOwnProfile = async (
    patch: Partial<Pick<UserProfile, 'displayName' | 'facultyId' | 'groupId' | 'groupName' | 'department'>>
  ) => {
    if (!profile) return;
    const next = { ...patch, updatedAt: new Date().toISOString() };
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
        workspaceRole,
        setWorkspaceRole,
        university,
        universities,
        faculties,
        groups,
        subjects,
        classrooms,
        timetable,
        assignments,
        submissions,
        materials,
        announcements,
        consultations,
        campusEvents,
        conversations,
        directoryUsers,
        auditLogs,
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
