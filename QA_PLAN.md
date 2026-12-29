# UniverX — QA & Verification Plan

## Verification Environments
- **Local Container (`/app/applet`)**: Node `v22.24.0`, npm `10.9.9`. Java is **not** installed (`java: not found`), so Firebase Emulator runtime tests cannot execute locally in this container and must be executed in CI / local machine with Java 17+.
- **Live Firebase Project**: `gen-lang-client-0372992667` (`ai-studio-b7664d53-6c10-4641-bf0a-c1a0d70e95d7`). Rules deployment uses `fax.DeployRules`.

## Test Matrix
| Suite | Command | Scope | Executable Here? |
| --- | --- | --- | --- |
| TypeScript Check | `npm run typecheck` (`tsc --noEmit`) | Web app + tests type integrity | YES |
| Production Build | `npm run build` (`vite build`) | Frontend bundle compilation | YES |
| Unit Tests | `npm test` (`tsx --test tests/*.test.ts`) | RBAC helpers, account lifecycle, CSPRNG/SHA-256/lookup hash, teacher invitation policy, timetable conflicts (semester/subgroup/assistant), CSV import pipeline (BOM, quoted commas, invalid refs, duplicates, 100/1000/10000 row scale), legacy migration composite key & dry-run, disabled AI service contract, word counter | YES |
| Firestore Rules Emulator Tests | `firebase emulators:exec --only firestore "npx tsx --test tests/firestore.rules.test.ts"` | Real `@firebase/rules-unit-testing` assertions for unauth, pending, active student, verified teacher, suspended, read_only_admin, faculty_admin, department_admin, university_admin, university_owner, platform_admin, bootstrap lock, cross-tenant/faculty/department denials, `isTeacher` separation, `studyDocuments` owner isolation, `teacherInvitations` protection, `auditLogs` immutability, no `score`/`maxScore` | NO (requires Java 17+ & `@firebase/rules-unit-testing`) |
| Cloud Functions Build & Unit Tests | `cd functions && npm install && npm run build` | `createTeacherInvitation`, `verifyTeacherCode`, `bootstrapPlatformAdmin` compilation & validation | NO (isolated package without installed `node_modules` in preview container) |
| Static Forbidden-Term Scan | `grep -rnIE 'maxScore|StudentResults|@google/genai|Bahoni|\.score\b' src/` | Verifies zero grades, GPA, live AI SDK | YES |
| Secret Scan | `grep -rnIE 'BEGIN PRIVATE KEY|AIzaSy.*(?!client)|service_account' src/ functions/ .env.example` | Verifies no committed private credentials | YES |

## End-to-End Acceptance Scenarios (Manual / Staging Verification Required)
- **Scenario A (Student)**: Register → `pending` → Admin approves & assigns faculty/group → sees only own university/group → timetable/subjects → `O‘qish` doc CRUD → assignment submit & written feedback → denied access to peer's `studyDocuments`.
- **Scenario B (Teacher)**: Admin creates invitation (`invitedEmail` bound or unassigned-approved) → teacher redeems via `verifyTeacherCode` → role granted atomically → sees only assigned `teachingAssignments` → creates assignment → reviews submission with written feedback → denied unrelated university/groups.
- **Scenario C (Admin)**: Scoped admin sees only authorized university/faculty/department → creates structure → creates `teachingAssignments` (including co-teachers/assistants) → imports valid CSV / rejects invalid → detects timetable conflicts → publishes → checks immutable `auditLogs`.
- **Scenario D (Security Attacks)**: Every unauthorized escalation/cross-scope/replay/concurrent-redemption/suspended-access attempt fails at Firestore rules or Cloud Function level.

## Pass Criteria
No test may be marked `PASSED` unless actually executed with output recorded in `PRODUCT_RELEASE_REPORT.md`.
