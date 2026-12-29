import type { Group, Subject, TeachingAssignment, TimetableEntry } from '../types/univerx';

/**
 * Full composite uniqueness key for a teaching assignment.
 * Includes subgroupId and semesterId so distinct semesters or subgroups never merge.
 */
export function buildTeachingAssignmentKey(input: {
  subjectId: string;
  teacherId: string;
  groupId: string;
  subgroupId?: string;
  semesterId?: string;
  lessonType: string;
}): string {
  return [
    input.subjectId.trim(),
    input.teacherId.trim(),
    input.groupId.trim(),
    (input.subgroupId || '').trim(),
    (input.semesterId || '').trim(),
    input.lessonType.trim(),
  ].join('::');
}

export interface MigrationConflict {
  key: string;
  source: 'timetable' | 'subject';
  reason: string;
}

export interface MigrationPlan {
  drafts: Omit<TeachingAssignment, 'id'>[];
  skippedExistingCount: number;
  conflicts: MigrationConflict[];
  sourceTimetableCount: number;
  sourceSubjectCount: number;
  existingAssignmentCount: number;
  migrationRunId: string;
}

/**
 * Non-destructive dry-run planner that derives many-to-many TeachingAssignment records
 * from legacy `subjects` and `timetableEntries`.
 * Never deletes or mutates legacy documents.
 */
export function buildTeachingAssignmentPlan(
  universityId: string,
  subjects: Subject[],
  groups: Group[],
  timetable: TimetableEntry[],
  existing: TeachingAssignment[],
  migrationRunId = `mig_${Date.now()}`
): MigrationPlan {
  const existingKeys = new Set(existing.map((ta) => buildTeachingAssignmentKey(ta)));
  const groupMap = new Map(groups.map((g) => [g.id, g]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const drafts: Omit<TeachingAssignment, 'id'>[] = [];
  const conflicts: MigrationConflict[] = [];
  const seen = new Set<string>();
  let skippedExistingCount = 0;
  const now = new Date().toISOString();

  const uniTimetable = timetable.filter((t) => t.universityId === universityId);
  const uniSubjects = subjects.filter((s) => s.universityId === universityId);

  // Prefer timetable entries because they contain lessonType + groupId + subgroupId + semesterId
  for (const tt of uniTimetable) {
    if (!tt.subjectId || !tt.teacherId || !tt.groupId) {
      conflicts.push({
        key: tt.id,
        source: 'timetable',
        reason: `Majburiy bog‘lanish yetishmaydi (fan/o‘qituvchi/guruh): ${tt.subjectTitle || tt.id}`,
      });
      continue;
    }
    const key = buildTeachingAssignmentKey({
      subjectId: tt.subjectId,
      teacherId: tt.teacherId,
      groupId: tt.groupId,
      subgroupId: tt.subgroupId,
      semesterId: tt.semesterId,
      lessonType: tt.classType,
    });
    if (existingKeys.has(key)) {
      skippedExistingCount += 1;
      continue;
    }
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    const grp = groupMap.get(tt.groupId);
    const sub = subjectMap.get(tt.subjectId);
    drafts.push({
      universityId,
      facultyId: sub?.facultyId || grp?.facultyId || '',
      departmentId: sub?.departmentId || '',
      programId: grp?.programId || '',
      subjectId: tt.subjectId,
      subjectTitle: tt.subjectTitle,
      teacherId: tt.teacherId,
      teacherName: tt.teacherName,
      assistantTeacherIds: tt.assistantTeacherIds || [],
      groupId: tt.groupId,
      groupName: tt.groupName || grp?.name || tt.groupId,
      subgroupId: tt.subgroupId || '',
      subgroupName: tt.subgroupName || '',
      semesterId: tt.semesterId || '',
      lessonType: tt.classType,
      status: 'active',
      source: 'migration',
      migrationRunId,
      createdAt: now,
      updatedAt: now,
    });
  }

  // Fallback for subjects with groupIds but no matching timetable row for the same composite key
  for (const sub of uniSubjects) {
    const targetGroups = sub.groupIds && sub.groupIds.length > 0 ? sub.groupIds : [];
    for (const gid of targetGroups) {
      if (!sub.teacherId) {
        conflicts.push({
          key: `${sub.id}::${gid}`,
          source: 'subject',
          reason: `Fanda o‘qituvchi ko‘rsatilmagan: ${sub.title}`,
        });
        continue;
      }
      const key = buildTeachingAssignmentKey({
        subjectId: sub.id,
        teacherId: sub.teacherId,
        groupId: gid,
        lessonType: "Ma'ruza",
      });
      if (existingKeys.has(key)) {
        skippedExistingCount += 1;
        continue;
      }
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      const grp = groupMap.get(gid);
      drafts.push({
        universityId,
        facultyId: sub.facultyId || grp?.facultyId || '',
        departmentId: sub.departmentId || '',
        programId: grp?.programId || '',
        subjectId: sub.id,
        subjectTitle: sub.title,
        teacherId: sub.teacherId,
        teacherName: sub.teacherName,
        assistantTeacherIds: [],
        groupId: gid,
        groupName: grp?.name || gid,
        subgroupId: '',
        subgroupName: '',
        semesterId: '',
        lessonType: "Ma'ruza",
        status: 'active',
        source: 'migration',
        migrationRunId,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  return {
    drafts,
    skippedExistingCount,
    conflicts,
    sourceTimetableCount: uniTimetable.length,
    sourceSubjectCount: uniSubjects.length,
    existingAssignmentCount: existing.length,
    migrationRunId,
  };
}

/**
 * Backward-compatible wrapper returning only the draft list.
 */
export function buildTeachingAssignmentDrafts(
  universityId: string,
  subjects: Subject[],
  groups: Group[],
  timetable: TimetableEntry[],
  existing: TeachingAssignment[]
): Omit<TeachingAssignment, 'id'>[] {
  return buildTeachingAssignmentPlan(universityId, subjects, groups, timetable, existing).drafts;
}

/**
 * Resolves the subject & group scope assigned to a given teacher using active teachingAssignments first,
 * falling back to legacy `subject.teacherId` only when no assignment rows exist yet.
 */
export function resolveTeacherScope(
  teacherUid: string,
  subjects: Subject[],
  teachingAssignments: TeachingAssignment[]
): {
  subjectIds: Set<string>;
  groupIds: Set<string>;
  assignments: TeachingAssignment[];
  usingLegacyFallback: boolean;
} {
  const activeForTeacher = teachingAssignments.filter(
    (ta) =>
      ta.status === 'active' &&
      (ta.teacherId === teacherUid ||
        ta.substituteTeacherId === teacherUid ||
        (ta.assistantTeacherIds || []).includes(teacherUid))
  );

  if (activeForTeacher.length > 0) {
    return {
      subjectIds: new Set(activeForTeacher.map((a) => a.subjectId)),
      groupIds: new Set(activeForTeacher.map((a) => a.groupId)),
      assignments: activeForTeacher,
      usingLegacyFallback: false,
    };
  }

  const legacySubjects = subjects.filter((s) => s.teacherId === teacherUid);
  const gids = new Set<string>();
  legacySubjects.forEach((s) => (s.groupIds || []).forEach((g) => gids.add(g)));
  return {
    subjectIds: new Set(legacySubjects.map((s) => s.id)),
    groupIds: gids,
    assignments: [],
    usingLegacyFallback: true,
  };
}
