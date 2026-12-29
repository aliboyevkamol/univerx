import type { Group, Subject, TeachingAssignment, TimetableEntry } from '../types/univerx';

/**
 * Non-destructive helper that derives many-to-many TeachingAssignment records
 * from legacy `subjects` (single teacherId) and `timetableEntries`.
 * Never deletes or mutates legacy subject documents.
 */
export function buildTeachingAssignmentDrafts(
  universityId: string,
  subjects: Subject[],
  groups: Group[],
  timetable: TimetableEntry[],
  existing: TeachingAssignment[]
): Omit<TeachingAssignment, 'id'>[] {
  const existingKeys = new Set(
    existing.map((ta) => `${ta.subjectId}::${ta.teacherId}::${ta.groupId}::${ta.lessonType}`)
  );
  const groupMap = new Map(groups.map((g) => [g.id, g]));
  const drafts: Omit<TeachingAssignment, 'id'>[] = [];
  const seen = new Set<string>();
  const now = new Date().toISOString();

  // Prefer timetable entries because they already contain lessonType + groupId + teacherId
  for (const tt of timetable) {
    if (tt.universityId !== universityId) continue;
    const key = `${tt.subjectId}::${tt.teacherId}::${tt.groupId}::${tt.classType}`;
    if (existingKeys.has(key) || seen.has(key)) continue;
    seen.add(key);
    const grp = groupMap.get(tt.groupId);
    drafts.push({
      universityId,
      facultyId: grp?.facultyId || '',
      subjectId: tt.subjectId,
      subjectTitle: tt.subjectTitle,
      teacherId: tt.teacherId,
      teacherName: tt.teacherName,
      groupId: tt.groupId,
      groupName: tt.groupName || grp?.name || tt.groupId,
      lessonType: tt.classType,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });
  }

  // Fallback for subjects with groupIds but no timetable entry yet
  for (const sub of subjects) {
    if (sub.universityId !== universityId) continue;
    const targetGroups = sub.groupIds && sub.groupIds.length > 0 ? sub.groupIds : [];
    for (const gid of targetGroups) {
      const key = `${sub.id}::${sub.teacherId}::${gid}::Ma'ruza`;
      if (existingKeys.has(key) || seen.has(key)) continue;
      seen.add(key);
      const grp = groupMap.get(gid);
      drafts.push({
        universityId,
        facultyId: sub.facultyId || grp?.facultyId || '',
        departmentId: sub.departmentId || '',
        subjectId: sub.id,
        subjectTitle: sub.title,
        teacherId: sub.teacherId,
        teacherName: sub.teacherName,
        groupId: gid,
        groupName: grp?.name || gid,
        lessonType: "Ma'ruza",
        status: 'active',
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  return drafts;
}

/**
 * Resolves the subject IDs assigned to a given teacher using teachingAssignments first,
 * falling back to legacy `subject.teacherId` when no assignment rows exist yet.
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
      (ta.teacherId === teacherUid || (ta.assistantTeacherIds || []).includes(teacherUid))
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
