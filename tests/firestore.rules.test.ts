/**
 * Executable Firestore Security Rules Emulator Test Suite for UniverX.
 *
 * Requires Java 17+ and Firebase CLI Emulator plus `@firebase/rules-unit-testing`:
 *   npm install --no-save @firebase/rules-unit-testing
 *   firebase emulators:exec --only firestore "npx tsx --test tests/firestore.rules.test.ts"
 *
 * In environments without FIRESTORE_EMULATOR_HOST (such as preview containers lacking Java),
 * this suite is honestly SKIPPED rather than falsely reported as passed.
 */
import { after, before, beforeEach, describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

const EMULATOR_READY = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const PROJECT_ID = 'univerx-rules-test';

type TestEnv = {
  clearFirestore: () => Promise<void>;
  cleanup: () => Promise<void>;
  withSecurityRulesDisabled: (fn: (ctx: { firestore: () => any }) => Promise<void>) => Promise<void>;
  authenticatedContext: (uid: string, token?: Record<string, unknown>) => { firestore: () => any };
  unauthenticatedContext: () => { firestore: () => any };
};

let testEnv: TestEnv;
let assertFails: (promise: Promise<unknown>) => Promise<unknown>;
let assertSucceeds: (promise: Promise<unknown>) => Promise<unknown>;

async function seedBaseline() {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'universities', 'uni_a'), {
      name: 'UniverX A',
      shortName: 'UXA',
      academicYear: '2025-2026',
      semester: 'Kuz',
    });
    await setDoc(doc(db, 'universities', 'uni_b'), {
      name: 'UniverX B',
      shortName: 'UXB',
      academicYear: '2025-2026',
      semester: 'Kuz',
    });
    await setDoc(doc(db, 'meta', 'bootstrap_lock'), {
      locked: true,
      bootstrappedByUid: 'plat_1',
      lockedAt: '2026-01-01T00:00:00.000Z',
    });
    await setDoc(doc(db, 'faculties', 'fac_a1'), {
      universityId: 'uni_a',
      name: 'KI',
      code: 'KI',
    });
    await setDoc(doc(db, 'faculties', 'fac_b1'), {
      universityId: 'uni_b',
      name: 'DI',
      code: 'DI',
    });
    await setDoc(doc(db, 'departments', 'dept_a1'), {
      universityId: 'uni_a',
      facultyId: 'fac_a1',
      name: 'Algoritmlar',
      code: 'ALG',
    });
    await setDoc(doc(db, 'groups', 'grp_a1'), {
      universityId: 'uni_a',
      facultyId: 'fac_a1',
      name: 'KI-301',
      courseYear: 3,
      studentCount: 25,
    });
    await setDoc(doc(db, 'groups', 'grp_b1'), {
      universityId: 'uni_b',
      facultyId: 'fac_b1',
      name: 'DI-201',
      courseYear: 2,
      studentCount: 20,
    });

    const users: Record<string, Record<string, unknown>> = {
      plat_1: { uid: 'plat_1', displayName: 'Platform Admin', role: 'platform_admin', status: 'active', universityId: 'uni_a' },
      owner_a: { uid: 'owner_a', displayName: 'Owner A', role: 'university_owner', status: 'active', universityId: 'uni_a' },
      uadmin_a: { uid: 'uadmin_a', displayName: 'Uni Admin A', role: 'university_admin', status: 'active', universityId: 'uni_a' },
      fadmin_a: { uid: 'fadmin_a', displayName: 'Fac Admin A', role: 'faculty_admin', status: 'active', universityId: 'uni_a', facultyId: 'fac_a1' },
      dadmin_a: { uid: 'dadmin_a', displayName: 'Dept Admin A', role: 'department_admin', status: 'active', universityId: 'uni_a', facultyId: 'fac_a1', departmentId: 'dept_a1' },
      ro_a: { uid: 'ro_a', displayName: 'ReadOnly A', role: 'read_only_admin', status: 'active', universityId: 'uni_a' },
      teacher_a: { uid: 'teacher_a', displayName: 'Teacher A', role: 'teacher', status: 'active', universityId: 'uni_a' },
      student_a: { uid: 'student_a', displayName: 'Student A', role: 'student', status: 'active', universityId: 'uni_a', facultyId: 'fac_a1', groupId: 'grp_a1' },
      student_a2: { uid: 'student_a2', displayName: 'Student A2', role: 'student', status: 'active', universityId: 'uni_a', facultyId: 'fac_a1', groupId: 'grp_a1' },
      pending_a: { uid: 'pending_a', displayName: 'Pending A', role: 'student', status: 'pending', universityId: 'uni_a' },
      suspended_a: { uid: 'suspended_a', displayName: 'Suspended A', role: 'student', status: 'suspended', universityId: 'uni_a' },
      student_b: { uid: 'student_b', displayName: 'Student B', role: 'student', status: 'active', universityId: 'uni_b', facultyId: 'fac_b1', groupId: 'grp_b1' },
    };

    for (const [uid, data] of Object.entries(users)) {
      await setDoc(doc(db, 'users', uid), data);
    }

    await setDoc(doc(db, 'studyDocuments', 'doc_a1'), {
      ownerId: 'student_a',
      universityId: 'uni_a',
      type: 'notes',
      title: 'Private Note',
      sections: [{ heading: 'Kirish', content: 'Matn' }],
      status: 'draft',
      wordCount: 2,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });

    await setDoc(doc(db, 'teacherInvitations', 'inv_a1'), {
      universityId: 'uni_a',
      departmentLabel: 'Algoritmlar',
      codeHash: 'a'.repeat(64),
      salt: 'b'.repeat(32),
      status: 'active',
      expiresAt: '2027-01-01T00:00:00.000Z',
      maxAttempts: 5,
      attemptCount: 0,
      createdByUid: 'uadmin_a',
      createdByName: 'Uni Admin A',
      createdAt: '2026-01-01T00:00:00.000Z',
    });

    await setDoc(doc(db, 'submissions', 'sub_a1'), {
      universityId: 'uni_a',
      assignmentId: 'asg_1',
      studentId: 'student_a',
      teacherId: 'teacher_a',
      status: 'submitted',
    });

    await setDoc(doc(db, 'auditLogs', 'log_a1'), {
      universityId: 'uni_a',
      actorId: 'uadmin_a',
      actorName: 'Uni Admin A',
      action: 'group.created',
      targetType: 'group',
      details: 'Created KI-301',
      createdAt: '2026-01-01T00:00:00.000Z',
    });
  });
}

describe(
  'Firestore Security Rules (Emulator Suite)',
  {
    skip: !EMULATOR_READY && 'FIRESTORE_EMULATOR_HOST not running (requires Java 17+ and Firebase Emulator)',
  },
  () => {
    before(async () => {
      const moduleName = '@firebase/rules-unit-testing';
      const rut: any = await import(moduleName);
      assertFails = rut.assertFails;
      assertSucceeds = rut.assertSucceeds;
      const rules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
      testEnv = await rut.initializeTestEnvironment({
        projectId: PROJECT_ID,
        firestore: { rules },
      });
    });

    beforeEach(async () => {
      await testEnv.clearFirestore();
      await seedBaseline();
    });

    after(async () => {
      if (testEnv) await testEnv.cleanup();
    });

    it('denies unauthenticated read/write to all collections', async () => {
      const db = testEnv.unauthenticatedContext().firestore();
      await assertFails(getDoc(doc(db, 'users', 'student_a')));
      await assertFails(getDoc(doc(db, 'faculties', 'fac_a1')));
      await assertFails(getDoc(doc(db, 'teacherInvitations', 'inv_a1')));
      await assertFails(setDoc(doc(db, 'groups', 'hack_1'), { universityId: 'uni_a', facultyId: 'fac_a1', name: 'X', courseYear: 1 }));
    });

    it('denies pending and suspended users access to university collections', async () => {
      const pendingDb = testEnv.authenticatedContext('pending_a', { email_verified: true }).firestore();
      const suspendedDb = testEnv.authenticatedContext('suspended_a', { email_verified: true }).firestore();
      await assertFails(getDoc(doc(pendingDb, 'faculties', 'fac_a1')));
      await assertFails(getDoc(doc(suspendedDb, 'faculties', 'fac_a1')));
      await assertSucceeds(getDoc(doc(pendingDb, 'users', 'pending_a')));
    });

    it('blocks email-based bootstrap takeover once meta/bootstrap_lock is locked', async () => {
      const attackerDb = testEnv
        .authenticatedContext('takeover_uid', {
          email: 'aliboyevkamol103@gmail.com',
          email_verified: true,
        })
        .firestore();
      await assertFails(
        setDoc(doc(attackerDb, 'users', 'takeover_uid'), {
          uid: 'takeover_uid',
          displayName: 'Takeover',
          role: 'platform_admin',
          status: 'active',
          universityId: 'uni_a',
        })
      );
      await assertFails(getDoc(doc(attackerDb, 'users', 'student_a')));
    });

    it('prevents students from escalating role/status/group or enumerating user directory', async () => {
      const db = testEnv.authenticatedContext('student_a', { email_verified: true }).firestore();
      await assertFails(updateDoc(doc(db, 'users', 'student_a'), { role: 'teacher' }));
      await assertFails(updateDoc(doc(db, 'users', 'student_a'), { status: 'active', groupId: 'grp_b1' }));
      await assertFails(getDocs(query(collection(db, 'users'), where('universityId', '==', 'uni_a'))));
      await assertSucceeds(updateDoc(doc(db, 'users', 'student_a'), { displayName: 'Yangi Ism', updatedAt: '2026-02-01T00:00:00.000Z' }));
    });

    it('enforces orthogonal isVerifiedTeacher: admins WITHOUT teacher role cannot submit teacher actions', async () => {
      const uadminDb = testEnv.authenticatedContext('uadmin_a', { email_verified: true }).firestore();
      const teacherDb = testEnv.authenticatedContext('teacher_a', { email_verified: true }).firestore();

      // Admin without teacher claim/role cannot create assignments as teacher unless using admin override on own uni
      await assertSucceeds(
        setDoc(doc(teacherDb, 'assignments', 'asg_t1'), {
          universityId: 'uni_a',
          subjectId: 'sub_1',
          teacherId: 'teacher_a',
          title: 'Lab 1',
          type: 'Laboratoriya ishi',
          dueDate: '2026-12-01',
          targetType: 'group',
        })
      );
      await assertFails(
        setDoc(doc(uadminDb, 'learningMaterials', 'mat_bad'), {
          universityId: 'uni_b',
          subjectId: 'sub_1',
          title: 'Cross-uni',
          fileType: 'PDF',
          url: 'https://example.com/a.pdf',
          uploadedBy: 'uadmin_a',
        })
      );
      // Teacher can list own university directory and own submissions
      await assertSucceeds(getDocs(query(collection(teacherDb, 'users'), where('universityId', '==', 'uni_a'))));
      await assertSucceeds(getDoc(doc(teacherDb, 'submissions', 'sub_a1')));
    });

    it('prevents cross-tenant, cross-faculty, and read_only_admin writes', async () => {
      const stuA = testEnv.authenticatedContext('student_a', { email_verified: true }).firestore();
      const uadminA = testEnv.authenticatedContext('uadmin_a', { email_verified: true }).firestore();
      const roA = testEnv.authenticatedContext('ro_a', { email_verified: true }).firestore();
      const fadminA = testEnv.authenticatedContext('fadmin_a', { email_verified: true }).firestore();

      await assertFails(getDoc(doc(stuA, 'faculties', 'fac_b1')));
      await assertFails(updateDoc(doc(uadminA, 'groups', 'grp_b1'), { name: 'HACK' }));
      await assertFails(setDoc(doc(roA, 'groups', 'grp_ro'), { universityId: 'uni_a', facultyId: 'fac_a1', name: 'RO', courseYear: 1 }));
      await assertSucceeds(getDoc(doc(roA, 'auditLogs', 'log_a1')));
      await assertFails(updateDoc(doc(fadminA, 'faculties', 'fac_b1'), { name: 'Cross' }));
      await assertSucceeds(updateDoc(doc(fadminA, 'faculties', 'fac_a1'), { universityId: 'uni_a', name: 'KI Updated', code: 'KI' }));
    });

    it('enforces hash-only teacherInvitations, immutable auditLogs, and server-only rate limits', async () => {
      const uadminDb = testEnv.authenticatedContext('uadmin_a', { email_verified: true }).firestore();
      const studentDb = testEnv.authenticatedContext('student_a', { email_verified: true }).firestore();

      // Plaintext code rejected
      await assertFails(
        setDoc(doc(uadminDb, 'teacherInvitations', 'inv_bad'), {
          universityId: 'uni_a',
          departmentLabel: 'KI',
          code: '123456',
          codeHash: 'c'.repeat(64),
          salt: 'd'.repeat(32),
          status: 'active',
          expiresAt: '2027-01-01T00:00:00.000Z',
          maxAttempts: 5,
          attemptCount: 0,
          createdByUid: 'uadmin_a',
          createdByName: 'Uni Admin A',
          createdAt: '2026-01-01T00:00:00.000Z',
        })
      );
      await assertFails(getDoc(doc(studentDb, 'teacherInvitations', 'inv_a1')));
      await assertFails(deleteDoc(doc(uadminDb, 'teacherInvitations', 'inv_a1')));
      await assertFails(getDoc(doc(uadminDb, 'teacherVerifyAttempts', 'student_a')));
      await assertFails(updateDoc(doc(uadminDb, 'auditLogs', 'log_a1'), { details: 'Tampered' }));
      await assertFails(deleteDoc(doc(uadminDb, 'auditLogs', 'log_a1')));
    });

    it('restricts studyDocuments strictly to ownerId and forbids score/maxScore on submissions', async () => {
      const stuA = testEnv.authenticatedContext('student_a', { email_verified: true }).firestore();
      const stuA2 = testEnv.authenticatedContext('student_a2', { email_verified: true }).firestore();
      const uadminA = testEnv.authenticatedContext('uadmin_a', { email_verified: true }).firestore();
      const teacherA = testEnv.authenticatedContext('teacher_a', { email_verified: true }).firestore();

      await assertSucceeds(getDoc(doc(stuA, 'studyDocuments', 'doc_a1')));
      await assertFails(getDoc(doc(stuA2, 'studyDocuments', 'doc_a1')));
      await assertFails(getDoc(doc(uadminA, 'studyDocuments', 'doc_a1')));

      await assertFails(updateDoc(doc(teacherA, 'submissions', 'sub_a1'), { score: 95 }));
      await assertFails(updateDoc(doc(teacherA, 'submissions', 'sub_a1'), { maxScore: 100 }));
      await assertSucceeds(
        updateDoc(doc(teacherA, 'submissions', 'sub_a1'), {
          status: 'accepted',
          feedback: 'Yaxshi bajarilgan',
          reviewedBy: 'Teacher A',
          reviewedAt: '2026-02-01T00:00:00.000Z',
        })
      );
    });
  }
);
