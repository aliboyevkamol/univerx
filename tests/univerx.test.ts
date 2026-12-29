import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  canWriteAdmin,
  hasAdminAccess,
  isPlatformAdminRole,
  isReadOnlyRole,
  isUniversityAdminRole,
  ROLE_LABELS,
} from '../src/types/univerx';
import {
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
import { buildTeachingAssignmentDrafts, resolveTeacherScope } from '../src/lib/migration';
import type { Group, Subject, TeachingAssignment, TimetableEntry } from '../src/types/univerx';

describe('RBAC helpers', () => {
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
});

describe('Security helpers (CSPRNG + salted SHA-256)', () => {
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
});

describe('Timetable conflict detection', () => {
  const existing: TimetableEntry[] = [
    {
      id: 'tt_1',
      universityId: 'uni_1',
      subjectId: 'sub_1',
      subjectTitle: 'Algoritmlar',
      teacherId: 't_1',
      teacherName: 'R. Karimov',
      groupId: 'g_1',
      groupName: '301-guruh',
      dayOfWeek: 1,
      startTime: '09:00',
      endTime: '10:30',
      classroom: 'A-204',
      classType: "Ma'ruza",
    },
  ];

  it('parses valid HH:MM times and rejects invalid values', () => {
    assert.equal(parseTimeToMinutes('09:30'), 570);
    assert.equal(parseTimeToMinutes('23:59'), 1439);
    assert.equal(parseTimeToMinutes('25:00'), null);
    assert.equal(parseTimeToMinutes('bad'), null);
  });

  it('detects room, teacher, and group overlaps on the same day', () => {
    const conflicts = detectTimetableConflicts(
      {
        universityId: 'uni_1',
        subjectId: 'sub_2',
        subjectTitle: 'Fizika',
        teacherId: 't_1',
        teacherName: 'R. Karimov',
        groupId: 'g_1',
        groupName: '301-guruh',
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

  it('allows adjacent non-overlapping sessions and self-edits', () => {
    const adjacent = detectTimetableConflicts(
      {
        universityId: 'uni_1',
        subjectId: 'sub_2',
        subjectTitle: 'Fizika',
        teacherId: 't_1',
        teacherName: 'R. Karimov',
        groupId: 'g_1',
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

describe('CSV import parser & validator', () => {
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

describe('Study word counter & legacy migration helpers', () => {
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

  it('builds non-destructive teaching assignments and prefers active assignments over legacy fallback', () => {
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
        dayOfWeek: 2,
        startTime: '11:00',
        endTime: '12:30',
        classroom: 'B-101',
        classType: 'Laboratoriya',
      },
    ];

    const drafts = buildTeachingAssignmentDrafts('u_1', subjects, groups, timetable, []);
    assert.equal(drafts.length, 2); // timetable Laboratoriya + fallback Ma'ruza

    const legacyScope = resolveTeacherScope('t_legacy', subjects, []);
    assert.equal(legacyScope.usingLegacyFallback, true);
    assert.ok(legacyScope.subjectIds.has('s_1'));
    assert.ok(legacyScope.groupIds.has('g_1'));

    const activeTa: TeachingAssignment[] = [
      { ...drafts[0], id: 'ta_1', teacherId: 't_new', assistantTeacherIds: ['t_asst'] },
    ];
    const newScope = resolveTeacherScope('t_new', subjects, activeTa);
    assert.equal(newScope.usingLegacyFallback, false);
    assert.ok(newScope.subjectIds.has('s_1'));

    const assistantScope = resolveTeacherScope('t_asst', subjects, activeTa);
    assert.equal(assistantScope.usingLegacyFallback, false);
    assert.ok(assistantScope.groupIds.has('g_1'));
  });
});
