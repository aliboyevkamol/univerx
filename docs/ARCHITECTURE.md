# UniverX — Architecture & Audit Status Documentation

UniverX is an independent, multi-tenant university ecosystem connecting students, teachers, and administrators without HEMIS dependency, without official grades/GPA/attendance, and without live AI API calls at this stage.

## Live Application Stack
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4 (`@custom-variant dark` for Light / Dark / System theme persistence).
- **Database & Real-Time**: Firebase Firestore (explicit database ID via `firebase-applet-config.json`), real-time `onSnapshot` listeners for conversations and messages, atomic `runTransaction` for consultation booking.
- **Authentication**: Firebase Auth (`signInWithPopup` Google Sign-In). New accounts default to `student`; Teacher/Admin roles are assigned only through audited administrative actions or verified server-side Cloud Function invitations. Bootstrap Admin: `aliboyevkamol103@gmail.com`.
- **RBAC Roles (8 + legacy `admin`)**: `student`, `teacher`, `university_owner`, `university_admin`, `faculty_admin`, `department_admin`, `read_only_admin`, `platform_admin` (legacy `admin` mapped to platform admin compatibility).
- **Security Rules**: Hardened `firestore.rules` with global default-deny, `universityId` tenant isolation, split PII (`users` vs `userPrivate`), student profile write restriction (`displayName`, `photoURL`, `updatedAt` only), hash-only `teacherInvitations`, server-only `teacherVerifyAttempts`, strictly owner-scoped `studyDocuments`, no `score`/`maxScore` on submissions, and append-only `auditLogs`.

## Modules Implemented
- **Signature Navigation**: Animated curved glass bottom dock on mobile/tablet:
  - **Student (exact 5 tabs)**: `Asosiy`, `Jadval`, **`O‘qish`** (highlighted center button), `Fanlar`, `Boshqa` (badge aggregates assignments/messages/announcements).
  - **Teacher (5 tabs)**: `Asosiy`, `Darslar`, `Topshiriqlar`, `Xabarlar`, `Boshqa`.
- **Student Portal**: Dashboard (`Asosiy` with 2x2 study tools), daily/weekly timetable (`Jadval`), **`O‘qish` Study Workspace** (9 document categories/templates, Firestore CRUD, structured editor, safe toolbar without `dangerouslySetInnerHTML`, version history, `.md`/`.txt`/Print-to-PDF export, honest DOCX/PPTX `"Tez orada"`, 5 disabled `"Tez orada"` AI actions via `src/lib/aiService.ts`), subjects & library (`Fanlar`), assignments & written feedback (`Topshiriqlar`, zero grades), global search including `studyDocuments`, messages, announcements, consultations, campus events, teacher verification code screen (`TeacherVerifyCodeView`), and read-only faculty/group profile settings.
- **Teacher Portal**: Workload-minimal dashboard, classes & materials scoped via `teachingAssignments` (with non-destructive legacy `subject.teacherId` fallback), assignment creation and status/written-feedback review (no numeric scores), messaging, consultations, announcements.
- **Admin Web Panel**: Live overview, expanded 9-tab University Structure (`faculties`, `departments`, `programs`, `years`, `semesters`, `groups`, `subgroups`, `subjects`, `classrooms`), Many-to-Many **Teaching Assignments** CRUD + non-destructive legacy migration button, **CSV Bulk Import** (RFC-4180 parser, preview, duplicate/invalid detection, batch write, `importHistory`), Users & 8-role RBAC management + admin-only group assignment, **Teacher Verification Codes** (CSPRNG 6-digit shown once, salted SHA-256 hash stored in `teacherInvitations`, zero `localStorage`), **Timetable** with live room/teacher/group overlap conflict detection & publish toggle, Reports & CSV export (no grades), and immutable Audit Logs.

## Standalone Cloud Functions Backend (`functions/`)
`functions/src/index.ts` implements `verifyTeacherCode` (Firebase Functions v2) with ID token verification, rate limiting (`teacherVerifyAttempts`), timing-safe salted SHA-256 hash check, expiration validation, single-use transaction consumption, role promotion, and audit logging. It is decoupled from the root Vite app because AI Studio preview projects lack IAM for `firebase-admin`.

## External Prerequisites & Honest Status
| Area | Status | Notes |
| --- | --- | --- |
| Web Application (Student, Teacher, Admin) | Completed & built | Verified via `npm run build`, `npm run lint`, `npm test` |
| Firestore Rules (`firestore.rules`) | Hardened & deployed | Redeploy after any edits; review before production launch |
| Automated Unit Tests (`tests/univerx.test.ts`) | Passing | Run with `npm test` |
| Firestore Rules Emulator Runtime Tests | Spec written (skipped here) | Container lacks Java Runtime required by Firebase Emulator |
| Cloud Function (`verifyTeacherCode`) | Source written | Must deploy externally & set `VITE_TEACHER_VERIFY_ENDPOINT` |
| GitHub Branch `fix/univerx-complete-audit` | Not pushed | Workspace is not a git repository |
| Email/Password & Phone SMS OTP Auth | Pending | Enable providers & SMS billing in Firebase Console |
| Binary File Upload (Storage/S3) | Pending credentials | Client validates file links; HTTPS URLs work live |
| XLSX Import / Native DOCX & PPTX Export | Honest `"Tez orada"` | CSV import and `.md`/`.txt`/PDF-print export work live |
| Native Android / iOS Apps | Out of container scope | Single Node.js/Vite web workspace |

## Verification & Hardening Notes
- Review and harden `firestore.rules` before broad production rollout.
- Unused `@google/genai` dependency removed from root `package.json`.
