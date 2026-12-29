# UniverX — Architecture & Status Documentation

UniverX is an independent, multi-tenant university ecosystem connecting students, teachers, and administrators without HEMIS dependency and without AI features.

## Live Application Stack (Built & Verified)
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4 (`@custom-variant dark` for Light / Dark / System theme persistence).
- **Database & Real-Time**: Firebase Firestore (explicit database ID via `firebase-applet-config.json`), real-time `onSnapshot` listeners for conversations and messages, atomic `runTransaction` for consultation booking.
- **Authentication**: Firebase Auth (`signInWithPopup` Google Sign-In). New accounts default to `student`; Teacher/Admin roles are assigned only through audited administrative actions. Bootstrapped Admin: `aliboyevkamol103@gmail.com`.
- **Security Rules**: Deployed `firestore.rules` with global default-deny, `universityId` tenant isolation, split PII (`users` vs `userPrivate`), role-escalation prevention, strict field validation, and append-only `auditLogs`.

## Modules Implemented
- **Signature Navigation**: Animated floating bottom navigation dock on mobile/tablet (`Asosiy`, `Jadval`, `Fanlar`, `Topshiriqlar`, `Boshqa` for students; `Asosiy`, `Darslar`, `Topshiriqlar`, `Xabarlar`, `Boshqa` for teachers) with sliding active capsule, haptic feedback where supported, and real badge counts; clean fixed sidebar on desktop.
- **Loading & States**: Branded splash screen, skeleton loaders (cards, lists, timetables), empty states, error banners with retry actions, and ErrorBoundary.
- **Student Portal**: Dashboard (`Asosiy`), daily/weekly timetable with tracked changes (`Jadval`), subjects & learning library (`Fanlar`), assignments & submission history (`Topshiriqlar`), results (`Natijalar`), real-time messaging (`Xabarlar`), announcements (`Eʼlonlar`), consultation booking (`Konsultatsiyalar`), campus events (`Kampus`), profile & theme settings (`Profil`).
- **Teacher Portal**: Workload-minimal dashboard (`Asosiy`), assigned classes & learning material publisher (`Darslar`), assignment creation with Uzbek types (`Otrabotka`, `Mustaqil ish`, `Referat`, `Kurs ishi`, `Laboratoriya ishi`, `Amaliy ish`, `Test`, `Boshqa`), individual/group targeting, reusable templates, submission review with feedback & optional scoring (`Topshiriqlar`), real-time messaging (`Xabarlar`), consultation slots, and announcements.
- **Admin Web Panel**: Live overview + one-shot safe sample data initializer, University Structure CRUD (faculties, groups, subjects, classrooms), Users & Role management (audited), Timetable management with tracked room/time changes, Reports & CSV export, and immutable Audit Logs.

## External Dependencies & Future Standalone Targets
| Area | Status | Notes |
| --- | --- | --- |
| Live Web Platform (Student, Teacher, Admin) | Completed | Built, compiled, and type-checked |
| Database & Security Rules (Firestore) | Completed | Provisioned and rules deployed |
| Google Sign-In Authentication | Completed | Active via Firebase Auth |
| Phone OTP & Email/Password Auth | Blocked by external credentials | Enable providers & SMS billing in Firebase Console |
| Binary File Upload Storage (S3 / Firebase Storage) | Blocked by external credentials | Client validates file extension/MIME/size (<=25 MB); HTTPS links work live |
| Push Notifications (FCM / APNs) | Blocked by external credentials | Notification preferences persisted; wire FCM/APNs credentials when deploying mobile |
| Official Brand Logo & App Icon | Pending supplied assets | Centralized in `src/components/BrandMark.tsx` for one-file swap |
| Separate Native React Native / Go / PostgreSQL Repos | Out of container scope | This runtime executes a single Node.js/Vite web applet |

## Verification & Hardening Notes
- Review and harden `firestore.rules` before broad production rollout.
- Configure `APP_URL` and any optional S3/FCM/APNs secrets in environment configuration before production deployment.
