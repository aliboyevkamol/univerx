import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  canWriteAdmin,
  hasAdminAccess,
  isPlatformAdminRole,
  isReadOnlyRole,
  isUniversityAdminRole,
  isVerifiedTeacherRole,
  ROLE_LABELS,
} from '../src/types/univerx';
import {
  chunkArray,
  computeFallbackCodeLookupHash,
  countStudyWords,
  detectTimetableConflicts,
  generateSalt,
  generateSecureSixDigitCode,
  hashTeacherCode,
  parseCsvText,
  parseTimeToMinutes,
  validateImportRows,
} from '../src/lib/security';
import { AI_STUDY_ACTIONS, aiDocumentService } from '../src/lib/aiService';
import {
  buildTeachingAssignmentDrafts,
  buildTeachingAssignmentKey,
  buildTeachingAssignmentPlan,
  resolveTeacherScope,
} from '../src/lib/migration';
import type { Group, Subject, TeachingAssignment, TimetableEntry } from '../src/types/univerx';

describe('RBAC helpers (orthogonal roles)', () => {
  it('identifies admin access and writable roles accurately', () => {
    assert.equal(hasAdminAccess('student'), false);
    assert.equal(hasAdminAccess('teacher'), false);
    assert.equal(hasAdminAccess('read_only_admin'), true);
    assert.equal(hasAdminAccess('university_owner'), true);
    assert.equal(hasAdminAccess('university_admin'), true);
    assert.equal(hasAdminAccess('faculty_admin'), true);
    assert.equal(hasAdminAccess('department_admin'), true);
    assert.equal(hasAdminAccess('platform_admin'), true);

    assert.equal(isReadOnlyRole('read_only_admin'), true);
    assert.equal(canWriteAdmin('read_only_admin'), false);
    assert.equal(canWriteAdmin('university_admin'), true);
    assert.equal(canWriteAdmin('student'), false);

    assert.equal(isPlatformAdminRole('platform_admin'), true);
    assert.equal(isPlatformAdminRole('admin'), false);
    assert.equal(isPlatformAdminRole('university_admin'), false);

    assert.equal(isUniversityAdminRole('university_owner'), true);
    assert.equal(isUniversityAdminRole('admin'), true);
    assert.equal(isUniversityAdminRole('faculty_admin'), false);
    assert.ok(ROLE_LABELS.student.length > 0);
    assert.ok(ROLE_LABELS.read_only_admin.length > 0);
  });

  it('keeps teacher authority strictly orthogonal from admin roles', () => {
    assert.equal(isVerifiedTeacherRole('teacher'), true);
    assert.equal(isVerifiedTeacherRole('student'), false);
    assert.equal(isVerifiedTeacherRole('university_admin'), false);
    assert.equal(isVerifiedTeacherRole('platform_admin'), false);
    assert.equal(isVerifiedTeacherRole('admin'), false);
    // Explicit dual-role grant via verifiedRoles
    assert.equal(isVerifiedTeacherRole('university_admin', ['teacher']), true);
    assert.equal(isVerifiedTeacherRole('student', ['teacher']), true);
  });
});

describe('Security helpers (CSPRNG + salted SHA-256 + lookup hash + chunking)', () => {
  it('generates valid 6-digit numeric codes with high entropy', () => {
    const sample = new Set<string>();
    for (let i = 0; i < 100; i += 1) {
      const code = generateSecureSixDigitCode();
      assert.match(code, /^\d{6}$/);
      sample.add(code);
    }
    assert.ok(sample.size >= 95, `Expected near-unique codes, got ${sample.size}`);
  });

  it('produces deterministic salted SHA-256 digests and distinguishes salts/codes', async () => {
    const saltA = generateSalt(16);
    const saltB = generateSalt(16);
    assert.notEqual(saltA, saltB);
    assert.equal(saltA.length, 32);

    const h1 = await hashTeacherCode('123456', saltA);
    const h2 = await hashTeacherCode('123456', saltA);
    const h3 = await hashTeacherCode('123456', saltB);
    const h4 = await hashTeacherCode('654321', saltA);

    assert.equal(h1.length, 64);
    assert.equal(h1, h2);
    assert.notEqual(h1, h3);
    assert.notEqual(h1, h4);
  });

  it('computes university-scoped fallback lookup hash deterministically', async () => {
    const a1 = await computeFallbackCodeLookupHash('uni_1', '654321');
    const a2 = await computeFallbackCodeLookupHash('uni_1', '654321');
    const b1 = await computeFallbackCodeLookupHash('uni_2', '654321');
    assert.equal(a1.length, 64);
    assert.equal(a1, a2);
    assert.notEqual(a1, b1);
  });

  it('splits large arrays safely below Firestore 500-write batch limit', () => {
    const items = Array.from({ length: 1005 }, (_, i) => i);
    const chunks = chunkArray(items, 400);
    assert.equal(chunks.length, 3);
    assert.equal(chunks[0].length, 400);
    assert.equal(chunks[1].length, 400);
    assert.equal(chunks[2].length, 205);

    const clamped = chunkArray(items, 9999);
    assert.equal(clamped[0].length, 450);
  });
});

describe('Timetable conflict detection (semester, subgroup, substitute, assistant)', () => {
  const existing: TimetableEntry[] = [
    {
      id: 'tt_1',
      universityId: 'uni_1',
      subjectId: 'sub_1',
      subjectTitle: 'Algoritmlar',
      teacherId: 't_1',
      teacherName: 'R. Karimov',
      substituteTeacherId: 't_sub',
      assistantTeacherIds: ['t_asst'],
      groupId: 'g_1',
      groupName: '301-guruh',
      subgroupId: 'sg_1',
      subgroupName: '1-kichik guruh',
      semesterId: 'sem_fall',
      dayOfWeek: 1,
      startTime: '09:00',
      endTime: '10:30',
      classroom: 'A-204',
      classType: 'Laboratoriya',
    },
  ];

  it('parses valid HH:MM times and rejects invalid values', () => {
    assert.equal(parseTimeToMinutes('09:30'), 570);
    assert.equal(parseTimeToMinutes('23:59'), 1439);
    assert.equal(parseTimeToMinutes('25:00'), null);
    assert.equal(parseTimeToMinutes('bad'), null);
  });

  it('detects room, teacher, and group overlaps for same semester and subgroup', () => {
    const conflicts = detectTimetableConflicts(
      {
        universityId: 'uni_1',
        subjectId: 'sub_2',
        subjectTitle: 'Fizika',
        teacherId: 't_1',
        teacherName: 'R. Karimov',
        groupId: 'g_1',
        groupName: '301-guruh',
        subgroupId: 'sg_1',
        semesterId: 'sem_fall',
        dayOfWeek: 1,
        startTime: '10:00',
        endTime: '11:30',
        classroom: 'a-204',
        classType: 'Amaliy',
      },
      existing
    );
    const kinds = new Set(conflicts.map((c) => c.kind));
    assert.ok(kinds.has('room'));
    assert.ok(kinds.has('teacher'));
    assert.ok(kinds.has('group'));
  });

  it('allows different subgroups of the same group simultaneously', () => {
    const conflicts = detectTimetableConflicts(
      {
        universityId: 'uni_1',
        subjectId: 'sub_2',
        subjectTitle: 'Ingliz tili',
        teacherId: 't_other',
        teacherName: 'M. Aliyeva',
        groupId: 'g_1',
        groupName: '301-guruh',
        subgroupId: 'sg_2',
        semesterId: 'sem_fall',
        dayOfWeek: 1,
        startTime: '09:00',
        endTime: '10:30',
        classroom: 'B-305',
        classType: 'Amaliy',
      },
      existing
    );
    assert.equal(conflicts.length, 0);
  });

  it('ignores overlaps across different semesters', () => {
    const conflicts = detectTimetableConflicts(
      {
        universityId: 'uni_1',
        subjectId: 'sub_1',
        subjectTitle: 'Algoritmlar',
        teacherId: 't_1',
        teacherName: 'R. Karimov',
        groupId: 'g_1',
        semesterId: 'sem_spring',
        dayOfWeek: 1,
        startTime: '09:00',
        endTime: '10:30',
        classroom: 'A-204',
        classType: "Ma'ruza",
      },
      existing
    );
    assert.equal(conflicts.length, 0);
  });

  it('catches assistant and substitute teacher overlaps', () => {
    const assistantOverlap = detectTimetableConflicts(
      {
        universityId: 'uni_1',
        subjectId: 'sub_3',
        subjectTitle: 'Tarmoqlar',
        teacherId: 't_asst',
        teacherName: 'Assist',
        groupId: 'g_2',
        semesterId: 'sem_fall',
        dayOfWeek: 1,
        startTime: '09:30',
        endTime: '11:00',
        classroom: 'C-101',
        classType: 'Amaliy',
      },
      existing
    );
    assert.ok(assistantOverlap.some((c) => c.kind === 'teacher'));

    const subOverlap = detectTimetableConflicts(
      {
        universityId: 'uni_1',
        subjectId: 'sub_4',
        subjectTitle: 'DB',
        teacherId: 't_2',
        teacherName: 'Main',
        substituteTeacherId: 't_sub',
        groupId: 'g_2',
        semesterId: 'sem_fall',
        dayOfWeek: 1,
        startTime: '09:30',
        endTime: '11:00',
        classroom: 'C-102',
        classType: 'Amaliy',
      },
      existing
    );
    assert.ok(subOverlap.some((c) => c.kind === 'teacher'));
  });

  it('allows adjacent non-overlapping sessions and self-edits', () => {
    const adjacent = detectTimetableConflicts(
      {
        universityId: 'uni_1',
        subjectId: 'sub_2',
        subjectTitle: 'Fizika',
        teacherId: 't_1',
        teacherName: 'R. Karimov',
        groupId: 'g_1',
        semesterId: 'sem_fall',
        dayOfWeek: 1,
        startTime: '10:30',
        endTime: '12:00',
        classroom: 'A-204',
        classType: 'Amaliy',
      },
      existing
    );
    assert.equal(adjacent.length, 0);

    const selfEdit = detectTimetableConflicts({ ...existing[0] }, existing);
    assert.equal(selfEdit.length, 0);
  });
});

describe('CSV import parser, validator & scale tests (100 / 1,000 / 10,000 rows)', () => {
  it('parses quoted fields and detects valid, duplicate, and invalid rows', () => {
    const csv = [
      '\uFEFFcode,title,teacher',
      'CS101,"Algoritmlar, ma’lumotlar",Karimov',
      'CS101,Duplicate Code,Karimov',
      'CS102,,Aliyev',
      'CS103,Mavjud Fan,Sobirov',
    ].join('\n');

    const parsed = parseCsvText(csv);
    assert.deepEqual(parsed.headers, ['code', 'title', 'teacher']);
    assert.equal(parsed.rows.length, 4);
    assert.equal(parsed.rows[0].title, 'Algoritmlar, ma’lumotlar');

    const validated = validateImportRows(
      parsed.rows,
      ['code', 'title', 'teacher'],
      (r) => r.code,
      new Set(['cs103'])
    );
    assert.equal(validated[0].status, 'valid');
    assert.equal(validated[1].status, 'duplicate');
    assert.equal(validated[2].status, 'invalid');
    assert.equal(validated[3].status, 'duplicate');
  });

  for (const size of [100, 1000, 10000]) {
    it(`parses, validates, and chunks ${size} CSV rows without truncation`, () => {
      const lines = ['name,courseYear,facultyCode'];
      for (let i = 0; i < size; i += 1) {
        lines.push(`KI-${i + 1},${(i % 4) + 1},KI`);
      }
      const parsed = parseCsvText(lines.join('\n'));
      assert.equal(parsed.rows.length, size);

      const validated = validateImportRows(
        parsed.rows,
        ['name', 'courseYear', 'facultyCode'],
        (r) => r.name,
        new Set()
      );
      const validCount = validated.filter((r) => r.status === 'valid').length;
      assert.equal(validCount, size);

      const chunks = chunkArray(validated, 400);
      const totalChunked = chunks.reduce((acc, c) => acc + c.length, 0);
      assert.equal(totalChunked, size);
    });
  }
});

describe('Disabled AI service contract', () => {
  it('is strictly disabled and always returns Tez orada', () => {
    assert.equal(aiDocumentService.enabled, false);
    assert.equal(aiDocumentService.statusLabel, 'Tez orada');
    assert.equal(AI_STUDY_ACTIONS.length, 5);

    for (const action of AI_STUDY_ACTIONS) {
      const res = aiDocumentService.requestAction(action.id, { type: 'referat', topic: 'Test' });
      assert.equal(res.available, false);
      assert.equal(res.status, 'coming_soon');
      assert.equal(res.message, 'Tez orada');
      assert.equal(res.action, action.id);
    }
  });
});

describe('Study word counter & non-destructive migration planner', () => {
  it('counts words accurately without HTML parsing', () => {
    assert.equal(countStudyWords([]), 0);
    assert.equal(
      countStudyWords([
        { heading: 'Kirish qismi', content: 'UniverX talabalari uchun qulay muhit.' },
        { heading: 'Xulosa', content: 'Hammasi tartibli.' },
      ]),
      10
    );
  });

  it('builds composite uniqueness keys keeping distinct subgroups and semesters separate', () => {
    const k1 = buildTeachingAssignmentKey({
      subjectId: 's_1',
      teacherId: 't_1',
      groupId: 'g_1',
      subgroupId: 'sg_1',
      semesterId: 'sem_1',
      lessonType: 'Laboratoriya',
    });
    const k2 = buildTeachingAssignmentKey({
      subjectId: 's_1',
      teacherId: 't_1',
      groupId: 'g_1',
      subgroupId: 'sg_2',
      semesterId: 'sem_1',
      lessonType: 'Laboratoriya',
    });
    const k3 = buildTeachingAssignmentKey({
      subjectId: 's_1',
      teacherId: 't_1',
      groupId: 'g_1',
      subgroupId: 'sg_1',
      semesterId: 'sem_2',
      lessonType: 'Laboratoriya',
    });
    assert.notEqual(k1, k2);
    assert.notEqual(k1, k3);
  });

  it('builds idempotent dry-run migration plan, reports conflicts, and respects substitute/assistant scope', () => {
    const groups: Group[] = [
      { id: 'g_1', universityId: 'u_1', facultyId: 'f_1', name: '301-guruh', courseYear: 3 },
    ];
    const subjects: Subject[] = [
      {
        id: 's_1',
        universityId: 'u_1',
        facultyId: 'f_1',
        code: 'CS101',
        title: 'Algoritmlar',
        teacherId: 't_legacy',
        teacherName: 'Legacy Teacher',
        groupIds: ['g_1'],
      },
      {
        id: 's_orphan',
        universityId: 'u_1',
        facultyId: 'f_1',
        code: 'ORPH',
        title: 'O‘qituvchisiz fan',
        teacherId: '',
        teacherName: '',
        groupIds: ['g_1'],
      },
    ];
    const timetable: TimetableEntry[] = [
      {
        id: 'tt_1',
        universityId: 'u_1',
        subjectId: 's_1',
        subjectTitle: 'Algoritmlar',
        teacherId: 't_new',
        teacherName: 'New Teacher',
        groupId: 'g_1',
        groupName: '301-guruh',
        subgroupId: 'sg_1',
        semesterId: 'sem_1',
        dayOfWeek: 2,
        startTime: '11:00',
        endTime: '12:30',
        classroom: 'B-101',
        classType: 'Laboratoriya',
      },
      {
        id: 'tt_2',
        universityId: 'u_1',
        subjectId: 's_1',
        subjectTitle: 'Algoritmlar',
        teacherId: 't_new',
        teacherName: 'New Teacher',
        groupId: 'g_1',
        groupName: '301-guruh',
        subgroupId: 'sg_2',
        semesterId: 'sem_1',
        dayOfWeek: 2,
        startTime: '11:00',
        endTime: '12:30',
        classroom: 'B-102',
        classType: 'Laboratoriya',
      },
    ];

    const plan1 = buildTeachingAssignmentPlan('u_1', subjects, groups, timetable, [], 'mig_test_1');
    // Two distinct subgroup labs + 1 legacy Ma'ruza fallback = 3 drafts, 1 conflict for orphan subject
    assert.equal(plan1.drafts.length, 3);
    assert.equal(plan1.conflicts.length, 1);
    assert.equal(plan1.migrationRunId, 'mig_test_1');

    // Re-running with committed assignments is 100% idempotent
    const committed: TeachingAssignment[] = plan1.drafts.map((d, i) => ({ ...d, id: `ta_${i}` }));
    const plan2 = buildTeachingAssignmentPlan('u_1', subjects, groups, timetable, committed, 'mig_test_2');
    assert.equal(plan2.drafts.length, 0);
    assert.equal(plan2.skippedExistingCount, 3);

    // Backward-compatible wrapper still works
    assert.equal(buildTeachingAssignmentDrafts('u_1', subjects, groups, timetable, committed).length, 0);

    const legacyScope = resolveTeacherScope('t_legacy', subjects, []);
    assert.equal(legacyScope.usingLegacyFallback, true);
    assert.ok(legacyScope.subjectIds.has('s_1'));

    const activeTa: TeachingAssignment[] = [
      { ...plan1.drafts[0], id: 'ta_1', teacherId: 't_new', substituteTeacherId: 't_sub', assistantTeacherIds: ['t_asst'] },
    ];
    assert.equal(resolveTeacherScope('t_new', subjects, activeTa).usingLegacyFallback, false);
    assert.ok(resolveTeacherScope('t_sub', subjects, activeTa).subjectIds.has('s_1'));
    assert.ok(resolveTeacherScope('t_asst', subjects, activeTa).groupIds.has('g_1'));
  });
});
