# UniverX — Release Checklist & Gates

## Mandatory Release Gates
| Gate | Description | Status | Blocking Reason |
| --- | --- | --- | --- |
| GATE 1 — Security | Zero unresolved P0 authorization vulnerabilities; Firestore rules verified via emulator tests; Cloud Functions deployed with restricted CORS & keyed HMAC. | **FAIL / PENDING** | Code hardened & rules deployed, but Emulator runtime tests (no Java), `functions/` deploy (`VITE_TEACHER_INVITE_CREATE_ENDPOINT` / `VITE_TEACHER_VERIFY_ENDPOINT`), and bootstrap lock migration on live project are pending. |
| GATE 2 — Data | Non-destructive, idempotent legacy migration with full composite key; strict CSV import; `firestore.indexes.json` deployed. | **PARTIAL** | Code fixed & unit-tested; live `firestore.indexes.json` deployment & real staging migration run pending. |
| GATE 3 — Core Functionality | Student (`Asosiy`, `Jadval`, `O‘qish`, `Fanlar`, `Boshqa`), Teacher, and Admin workflows operational without grades/GPA/HEMIS/AI. | **PASS (Web)** | Verified via build, typecheck, and unit tests; teacher code backend requires external deploy. |
| GATE 4 — Reliability | Real automated tests pass, errors handled gracefully, no silent truncation/failures. | **PARTIAL** | Unit tests pass locally; emulator & Cloud Function runtime tests require external CI/Java. |
| GATE 5 — Performance | Scoped multi-tenant queries, role-restricted loading, composite indexes, pagination plan. | **PARTIAL** | Scoped loading improved & indexes authored; real load tests at thousands of students NOT yet executed. |
| GATE 6 — UI | Responsive light/dark UI, official `#6366F1` palette, no dead buttons, clear disabled `"Tez orada"` AI actions. | **PASS (Code)** | Palette unified, empty/disabled states explicit; browser visual QA across all viewports recommended before release. |
| GATE 7 — Infrastructure | `firebase.json`, `firestore.indexes.json`, `.github/workflows/ci.yml`, `.env.example`, rollback docs. | **PARTIAL** | Config files & CI workflow added; GitHub repo branch `release/univerx-production-hardening` cannot be pushed from non-git container. |
| GATE 8 — Acceptance | Scenarios A–D executed end-to-end on staging with real Auth/Functions/Firestore. | **PENDING** | Blocked by Cloud Functions deploy, Auth providers (Email/SMS), and staging test accounts. |

## Overall Release Decision
**`NOT READY FOR PRODUCTION`** (pending external Cloud Functions deployment, bootstrap claim migration, Firestore Emulator CI run, `firestore.indexes.json` deploy, Auth provider setup, and live staging E2E Scenarios A–D).

## Rollback Strategy
1. **Frontend**: Revert release tag/branch commit in GitHub and redeploy previous verified `dist/` build.
2. **Firestore Rules**: Keep previous snapshot of `firestore.rules`; redeploy via `firebase deploy --only firestore:rules`.
3. **Cloud Functions**: Redeploy prior pinned revision or pause HTTPS endpoint in Firebase Console while falling back to manual admin role approval.
4. **Legacy Migration**: Non-destructive — original `subjects` and `timetableEntries` are never deleted. If rollback is needed, archive/delete only documents created with `source: 'migration'` / `migrationRunId` tag.
