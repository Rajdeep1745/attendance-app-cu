# Attendify — website and backend handover

## Network/security update (2026-11-28)

The website uses same-origin `/api` with a CRA development proxy; a production HTTPS reverse proxy must forward `/api` to the backend. Give the VM a private DNS record if users need a campus-only name. API responses use `Cache-Control: no-store` and Express does not advertise its framework. New admin-imported accounts continue to use `DEFAULT_ACCOUNT_PASSWORD=12345678`, as requested. Existing passwords and sessions are unchanged. Student and teacher profile photos use the authenticated `/api/users/me/avatar` route. Profile-photo uploads accept JPEG, PNG and WebP with no route-specific file-size cap.

Profile updates and admin student/teacher imports or teacher updates now require a nonblank Institution. A fresh schema enforces this in `users`; no existing database was rewritten because historical blank institutions need their actual values. The mobile profile exposes this field and checks persisted avatars by reading `/api/users/me` after upload. Redeploy and restart the VM backend to activate student photo uploads and the Institution validation.

The website now sends student photos through the same multipart `/api/users/me/avatar` route as teacher photos, immediately on selection. Its old student path embedded the image as a data URL in a later JSON profile update, which could exceed the separate JSON body limit or fail the required Institution validation. Profile saves no longer resend avatars, and upload/profile errors display the API message to identify a remaining deployed-server failure.

The API no longer maintains a browser-origin allowlist. Express uses unrestricted CORS response headers so browser requests from any origin can reach the normal JWT and role checks. CRA uses its simple same-origin `/api` development proxy again; production still uses the VM HTTPS reverse proxy. This removes the origin-based 403 that blocked profile photo uploads.

Active website mutations use `useSingleFlight` to reject repeat clicks while a request is pending. This covers profile changes, manual attendance, teacher thresholds, admin accounts, imports, subjects and enrollment. Buttons keep their existing saving states; profile saves and delete confirmations now show a busy state too.

The signed-in navbar has an Android install popover beside the profile photo. It is rendered at the document level so the navbar blur cannot clip it; on phones it becomes a bottom sheet with a scrollable height and safe-area padding. Its download link always targets `/apk/Attendify.apk` from the manually maintained `public/apk/Attendify.apk`. Keep that exact filename when replacing the APK. Android updates require the same application ID and signing key; sideload warnings may still appear. The current release APK bundles an HTTP API URL, while its Android manifest disallows cleartext traffic, so API access on a phone remains unverified.

## Start here

Current policy: public signup is closed; only administrators create accounts. Manual attendance is active, one subject/date record per day. Programme/semester choices come from database tables only. Matching academic updates re-enroll students, as requested. Face-recognition code remains retained and hidden from normal entry points; its known limitations are listed below.

Read [README.md](README.md) for setup and the sibling [mobile handover](../attendify_mobile/handover.md) for Flutter. Check git status before editing. The global test policy at C:/Users/Dell/.codex/test.md requires explicit opt-in before writing test code; the user declined new test code for this task.

## Changes from the original review

- POST /api/auth/signup always returns 403. Login uses administrator-issued accounts only.
- New admin-imported accounts use DEFAULT_ACCOUNT_PASSWORD (12345678 in the local configuration and code fallback), returned in the creation response and downloaded by the admin UI as a credentials CSV. Existing passwords are preserved. Share/store that download securely.
- Password changes are optional. No forced redirect or setup restriction remains. A voluntary password change preserves current sessions; there is no token-version counter or revocation check.
- Teacher roster is read-only; admin controls accounts/enrollments. The student's roster response excludes peer contact/department/institution fields.
- Manual/override saves validate UUIDs, dates, real booleans and unique IDs, lock subject/student rows, and save records/aggregates transactionally through services/attendanceService.js.
- Student deletion refreshes enrollment counts and daily aggregates in the same transaction.
- Student subject responses now include DB program/semester. Overview separates overallAttendance from subjectAverage; avgAttendance aliases the actual subject average.
- Browser origins are unrestricted; authentication has bounded process-local throttling; PORT is configurable. Browser layout JSON parsing is guarded. Express currently uses its default JSON parser limit; do not send profile photos as JSON.
- Backend startup runs pending versioned migrations transactionally before listening, skips applied versions, and fails closed on a migration error. db:migrate remains an optional manual command. The account-security fields and removal of the separate student semester cap were applied to the local DB. The app role lacks REFERENCES privileges on academic tables: their owner must run db/admin/academic_constraints.sql for existing-database composite FKs. Active controllers validate against DB options regardless; fresh bootstrap includes those FKs.
- npm run both starts website/API only; with-face-service additionally starts Python. Recognition internals were not changed.

## Website UI maintenance

- Teacher dashboard/roster share `src/components/subjectUi/SubjectUi.jsx`; use prefixed `tw-` Tailwind utilities (v3, preflight disabled) alongside existing Bootstrap without resetting its global styles.
- Login fields have explicit visible labels/text colors; authenticated pages use a neutral canvas without the previous metallic overlay; the attendance DayPicker is centered with scoped third-party overrides.

## Product and architecture

Attendify manages academic subjects, enrollment, daily attendance, and reports.

- Admin: manages student/teacher accounts, CSV imports/exports, subjects, teacher assignment, and enrollment.
- Teacher: selects assigned subjects, marks manual attendance, sees rosters/reports, and changes preferences. Recognition code is retained but hidden from normal use.
- Student: views enrolled subjects, personal attendance/reports and class roster, edits profile/password, with face registration currently hidden.

```text
React 19 / Router 7 / CRA 5 (src/, :3000) ─┐
Flutter sibling ─────────────────────────┴─ Express 5 (:5000)
                                              ├─ pg Pool → PostgreSQL
                                              └─ axios → Flask (:5001)
                                                          RetinaFace + ArcFace ONNX
                                                          CPU process workers
```

No active Supabase client or mobile-local recognition exists. Supabase remains a backend dependency, but controllers use `config/db.js` and SQL through `pg`. The active API is `/api/subject` (singular), not `/api/batches`. Legacy component names do not establish an active batch API.

## File map

All backend paths in this document are relative to `attendance-app-cu backend/` unless otherwise stated.

| Area                | Files and responsibilities                                                                                                                                      |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser startup     | `src/index.js`: StrictMode plus Auth/Alert/Subject providers; `src/App.js`: routes                                                                              |
| Public auth         | `src/app/login/LandingPage.js` opens LoginForm only; legacy signup files are inactive                                                                           |
| Web state           | `src/context/auth/AuthContext.js`, `subject/SubjectState.js`, `alert/AlertState.js`                                                                             |
| Layout              | `src/app/layout/Layout.js`, `navbar/`, `sidebar/TeacherSidebar.js`, `sidebar/StudentSidebar.js`, `footer/`                                                      |
| Teacher features    | `src/app/teacher/{dashboard,attendance,students,reports}/`                                                                                                      |
| Student features    | `src/app/student/{dashboard,attendance,students,reports}/`; real backend calls                                                                                  |
| Admin               | `src/app/admin/AdminLayout.jsx`, `AdminLogin.jsx`, `AdminDashboard.jsx`, `AdminStudents.jsx`, `AdminTeachers.jsx`, `AdminSubjects.jsx`                          |
| Profile             | `src/app/profile/Profile.js`: personal details, student/teacher avatar and password change; `src/components/apkInstall/ApkInstallPopover.jsx`: navbar APK panel |
| Attendance UI       | `src/components/manualAttendance/ManualAttendancePanel.js`, `autoAttendance/AutoAttendancePanel.js`                                                             |
| Face registration   | `src/components/faceRegisterModal/FaceRegisterModal.js`, reused by roster/profile                                                                               |
| Shared UI           | `components/{alert,confirm,skeletons,studentModal,studentDetailsModal,premiumDatePicker}/`; `hooks/useDelayedLoading.js` delays skeletons 140 ms by default     |
| Public assets       | `public/data/*_import_template.csv`, images, manifest, `public/index.html`, fixed APK `public/apk/Attendify.apk`                                                |
| API startup         | `server.js`: route mounts, JSON parsing, health, API 404, errors, configurable PORT (default 5000)                                                              |
| DB                  | `config/db.js`, `scripts/initDb.js`, `db/schema.sql`                                                                                                            |
| API boundaries      | `routes/` and `middleware/{authMiddleware,roleMiddleware,uploadMiddleware}.js`                                                                                  |
| Business logic      | `controllers/{auth,users,academic,subject,student,attendance,face,admin}Controller.js`                                                                          |
| Python adapter      | `utils/faceService.js`: buffers → base64 JSON, axios, timeout                                                                                                   |
| Face service        | Root `face_service/{app,face_engine,image_utils,recognition_worker,config}.py`                                                                                  |
| Dependencies/launch | Root/backend package manifests and locks; `face_service/requirements.txt`, `start.ps1`, `start.sh`                                                              |

The website uses existing CSS and Bootstrap utilities. `public/index.html` loads Bootstrap 5.3.8 CSS/JS, Font Awesome and a Google font externally; Lucide is also installed. Tailwind v3 is configured with the `tw-` prefix and preflight disabled. Follow the user's UI UX Pro Max/Tailwind-first instructions for future UI changes while preserving existing themes.

## Browser navigation and state

| URL                                                               | Behavior                                                                            |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `/`, unknown routes                                               | Stored token/user → `/:userId`; otherwise `/landing`                                |
| `/landing`                                                        | Marketing and modal login only                                                      |
| `/admin/login`                                                    | Separate admin login                                                                |
| `/admin`, `/admin/students`, `/admin/teachers`, `/admin/subjects` | Admin console                                                                       |
| `/:userId`                                                        | Shared layout; teacher selects subject; student sidebar can select enrolled subject |
| `/:userId/:subjectId/dashboard`                                   | Teacher or student dashboard by stored role                                         |
| `/:userId/:subjectId/attendance`                                  | Daily attendance                                                                    |
| `/:userId/:subjectId/students`                                    | Subject roster                                                                      |
| `/:userId/:subjectId/reports`                                     | Role-specific reports                                                               |
| `/profile`                                                        | Standalone profile route; backend authentication still applies                      |

The landing page offers login only; no public signup screen is active. There are no active lecture planning routes.

Browser keys: `token`, serialized `user`, `lastActiveSubjectId`, and separate `adminToken`/`adminUser`. AuthContext synchronizes stored user and listens for storage events from other documents. App routing also reads storage directly; login performs a full page navigation. Client guards are not the authorization boundary.

`Layout.js` validates URL user/subject IDs and keeps hooks before conditional returns. SubjectState normalizes `subject_id`, name, threshold, counts, `programme` from database `program`, and semester. TeacherSidebar groups DB-assigned subjects by programme/semester; StudentSidebar selects the last valid enrollment or first subject. Most features use local fetch implementations, without a central API interceptor.

## Database and business rules

`db/schema.sql` is the authoritative bootstrap, not a migration history. `db:init` uses a `pg.Client` to execute it. Many table/index/trigger statements are unconditional: **run only against a new empty database**, not as an update procedure. Database contents and deployed schema were not inspected during this task.

| Table                          | Identity and purpose                                                                                                            |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `users`                        | UUID id, unique email, bcrypt hash, role/profile/avatar, historical unused must_change_password column; no token-version column |
| `teachers`                     | `teacher_id` = users.id; default mode manual, threshold 75                                                                      |
| `academic_programmes`          | Programme text primary key                                                                                                      |
| `academic_programme_semesters` | Programme/semester key; configured positive semesters in DB                                                                     |
| `subjects`                     | Text subject_id, name, program, semester, nullable teacher_id, threshold 0–100, cached total_students                           |
| `students`                     | student_id = users.id, roll_no default `-`, program, semester, face_registered, cached overall percentage                       |
| `enrollments`                  | Unique student/subject pair with UUID row key                                                                                   |
| `subject_attendances`          | Unique subject/date summary with percentage/presences                                                                           |
| `student_attendances`          | Unique student/subject/date with boolean present                                                                                |
| `student_face_data`            | Unique student/sample_index (1–2), JSONB embedding, nullable image_url, timestamps                                              |

No academic choices or accounts are seeded by application files. Existing DB choices are preserved; populate academic_programmes and academic_programme_semesters in PostgreSQL for a new installation. Subject creation accepts optional `subjectId`, otherwise generates a UUID string: do not assume every ID follows old codes like `bt1_phy`.

Enrollment triggers:

1. Subject insert or program/semester update removes incompatible enrollments, inserts all matching students, and refreshes its count.
2. Student insert or program/semester update removes incompatible enrollments, inserts matching subjects, and refreshes subject counts.

Some admin controllers repeat count/enrollment maintenance. Explicit admin removals can be reversed by subsequent matching trigger updates. Controllers validate DB combinations; fresh installs have composite academic foreign keys. The migration removes the separate student 1–8 cap; active code validates configured DB combinations. Existing-database composite FKs require the owner-only SQL step noted above.

Account/subject deletion cascades dependent records. Teacher deletion leaves subjects unassigned. Admin student deletion recalculates enrollment counts and daily summaries before committing. Changing enrollment does not automatically rewrite historical attendance.

Attendance is daily, not per lecture/session. Re-marking a subject/date upserts records. Missing records are distinct from false/Absent: teacher daily API returns null; student daily API reports `No Class`.

Subject/date percentage is rounded present rows / recorded rows. Overall student percentage is present / all recorded rows across subjects, cached to one decimal. Subject-specific attendance is calculated independently. SQL numeric fields sometimes serialize as strings; clients must parse them.

## API and authentication

Protected calls use `Authorization: Bearer <token>`; middleware also accepts a raw token. User JWTs contain `{id,role}` and expire in seven days. Admin login signs `{id:"admin",role:"admin"}` without a database account. Normal signup never accepts admin.

Startup requires `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`. No fallback secret is accepted. Login normalizes email; bcrypt cost is 10. Signup is closed; protected admin imports create accounts.

| Method/path                                            | Contract                                                                                                                                                             |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/academic/options`                            | Public `{programmes:[{program,semesters:[]}]}`                                                                                                                       |
| `POST /api/auth/signup`                                | Always 403: signup is closed                                                                                                                                         |
| `POST /api/auth/login`                                 | `{email,password}` → `{token,user:{id,name,email,role,avatar}}`                                                                                                      |
| `GET /api/users/me`                                    | Flat profile with DB-derived student attendance_target; teacher `default_mode/default_threshold`; student `student_id/roll_no/face_registered/attendance_percentage` |
| `PATCH /api/users/me`                                  | `{name,department,institution,avatar,defaultMode,defaultThreshold}` as needed; teacher preferences only apply to teacher                                             |
| `PATCH /api/users/me/avatar`                           | Teacher/student multipart `avatar`, JPEG/PNG/WebP; no route-specific file-size cap → updated user with avatar                                                        |
| `PATCH /api/users/me/password`                         | `{currentPassword,newPassword}`; new password 8–128 chars and different                                                                                              |
| `GET /api/subject/teacher`                             | Assigned subjects as DB-shaped array with subject_id/program                                                                                                         |
| `GET /api/subject/student`                             | Enrollments as `{subjectId,name,threshold,totalStudents,teacher,joinedOn}[]`                                                                                         |
| `GET /api/subject/:subjectId`                          | Assigned teacher/enrolled student → DB-shaped subject                                                                                                                |
| `PATCH /api/subject/:subjectId/threshold`              | Assigned teacher `{threshold}` → subject                                                                                                                             |
| `GET /api/subject/:subjectId/overview`                 | Enrolled student → metadata, myAttendance, overallAttendance, avgAttendance, threshold/gap                                                                           |
| `GET /api/subject/:subjectId/reports`                  | Enrolled student → attendance, subject average, class counts, date/status history                                                                                    |
| `GET /api/students/:subjectId`                         | Assigned teacher/enrolled student → `{id,name,email,roll,department,institution,avatar,subjectId,teacher,faceRegistered,attendance}[]`                               |
| `GET /api/attendance/:subjectId/stats`                 | Teacher owner → totalClasses, avgAttendance, best/worst `{percentage,date}`                                                                                          |
| `GET /api/attendance/:subjectId/graph`                 | Teacher owner → date/attendance_percentage array                                                                                                                     |
| `GET /api/attendance/:subjectId/daily?date=YYYY-MM-DD` | Teacher owner → `{studentId,name,avatar,roll,subjectPercentage,overallPercentage,present}[]`                                                                         |
| `GET /api/attendance/:subjectId/frequent-absentees`    | Teacher owner → `{id,name,absences}[]`                                                                                                                               |
| `GET /api/attendance/student?date=YYYY-MM-DD`          | Student → `{subjectId,status,recordedAt}[]` across enrollments                                                                                                       |
| `POST /api/attendance/:subjectId/mark`                 | Teacher owner `{date,attendance:[{student_id,present}]}` for every enrollment                                                                                        |
| `PATCH /api/attendance/:subjectId/override`            | Teacher owner `{date,overrides:[{student_id,present}]}`; subset allowed                                                                                              |
| `POST /api/attendance/:subjectId/face`                 | Teacher owner multipart date and faceImages (1–8, ≤10 MiB each)                                                                                                      |
| `POST /api/face/students/me/register-face`             | Student multipart faceImages (1–2, ≤5 MiB each)                                                                                                                      |
| `POST /api/face/students/:id/register-face`            | Teacher sharing assigned subject with student; same registration contract                                                                                            |

Teacher access is determined by subjects.teacher_id; student access by enrollments, never client roles/URL IDs alone. Inaccessible-subject statuses vary (403/404). Errors generally use `{error}`.

Overview myAttendance is selected-subject percentage; overallAttendance is the overall student percentage; subjectAverage/avgAttendance are the actual subject average. Reports uses subjectAverage with the same meaning.

### Admin routes

All require admin role except `POST /api/admin/login` (email/password → token/user). The following paths are relative to `/api/admin`:

| Resource         | Routes/payloads                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Students         | GET /students; GET/PATCH/DELETE /students/:studentId; PATCH requires roll_no,program,semester                            |
| Student transfer | POST /students/import `{students:[...]}`; GET /students/export                                                           |
| Teachers         | GET /teachers; PATCH/DELETE /teachers/:teacherId; PATCH name,email,department,institution                                |
| Teacher transfer | POST /teachers/import `{teachers:[...]}`; GET /teachers/export                                                           |
| Subjects         | GET/POST /subjects; PATCH/DELETE /subjects/:subjectId; create/update name,program,semester; optional subjectId on create |
| Assignment       | PATCH /subjects/:subjectId/teacher `{teacherId}`; DELETE same path                                                       |
| Enrollment       | GET/POST /subjects/:subjectId/students; POST `{studentId}`; DELETE /subjects/:subjectId/students/:studentId              |

Lists wrap arrays in students/teachers/subjects; detail mutations commonly wrap student/teacher/subject. Enrollment list returns eligible students and an enrolled flag. Browser parses CSV to JSON for imports; exports return JSON that the browser converts to CSV. Templates are in public/data.

Student import requires name,email,institution,roll_no,program,semester; department/avatar optional. Teacher import requires name,email,institution; department optional. Both cap at 2,000 rows and reject duplicate emails up front. Same-role existing accounts retain passwords; role conflicts are rejected. New accounts use the configured default password 12345678, downloaded by the admin UI; password changes are optional. Existing-account updates preserve their passwords. Each row uses its own transaction, permitting partial success and row summaries. Teacher import/export now has one authoritative implementation.

## Face registration and recognition

### Registration

1. Client submits one or two JPEG/PNG/WebP photos as repeated `faceImages`.
2. Multer holds buffers in memory. FaceController checks self-access or teacher/student relationship.
3. Node sends `{images:[base64,...]}` to Flask `/extract-embeddings`.
4. Python applies EXIF orientation, decodes to BGR, detects RetinaFace landmarks, validates exactly one face and registration quality, aligns to 112×112, generates/L2-normalizes a 512-value ArcFace embedding.
5. Two samples must have cosine similarity ≥0.60 by default. Blur, size, lighting, multiple faces, and mismatched identity produce specific registration errors.
6. Node checks dimensionality/finite values, then transactionally replaces templates, sets face_registered, and stores first photo as an inline data URL in users.avatar. image_url stays null; second raw photo is not persisted.

Changing embedding models needs a compatibility/re-registration strategy. Legacy dlib encodings cannot be mixed with current 512-value templates.

### Classroom marking

1. Teacher submits date plus 1–8 faceImages. Node validates ownership and enrollment.
2. Node groups enrolled templates and sends `/recognize` JSON `{images,students:[{id,embeddings}],threshold:0.5}`.
3. Each image runs in a Python process owning its models. Detection uses original image, enlarged overlapping tiles, difficult-light recovery, and duplicate-box suppression.
4. Each face selects the strongest cosine template match above threshold. Per-image matches deduplicate by student; results union across images.
5. Recognition in any image marks present. All other enrolled students, including unregistered ones, are absent. With no usable templates, Node skips Python and saves everyone absent.
6. Node immediately upserts all enrolled students' records and recalculates subject/date summary and overall student percentages. This is not a preview-only endpoint.
7. Response contains present_count,total_count,unregistered_count,images_processed,recognized_count,recognized and attendance rows with student_id,present,auto_recognized,has_face,similarity,observations,image_indices. Rows do not contain display names/roll/avatar: join the roster.
8. Teacher corrections call override and recalculate summaries again.

Attendance loops/recalculations are not transactional. Re-running recognition replaces prior corrections for that day. Manual marking requires all enrolled students; overrides accept a subset. Booleans use Boolean(...) coercion: send actual booleans, not the string "false".

### Python operations and tuning

- GET /health: process metadata, without model readiness proof.
- GET /health/models: loads/checks models; initialization failure gives 503.
- POST /extract-embedding: legacy `{image_b64}`.
- POST /extract-embeddings: active registration.
- POST /recognize: active multi-image recognition and evidence aggregation.

Defaults: buffalo_l model pack; w600k_r50.onnx ArcFace; CPU inference; model root ~/.insightface, configurable via INSIGHTFACE_HOME. RetinaFace/TensorFlow and ONNX weights need cached models or first-run network access. TF_USE_LEGACY_KERAS=1 is set before TensorFlow/RetinaFace imports; preserve this order.

config.py is the tuning reference. Key defaults: FACE_SERVICE_HOST=0.0.0.0; FACE_SERVICE_PORT=5001 (fallback PORT); RECOGNITION_WORKERS=4; RECOGNITION_CPU_THREADS_PER_WORKER=2; RECOGNITION_MAX_PARALLEL_IMAGES=4. Every worker owns model memory. Additional gunicorn workers multiply pools; start.sh uses one with a 120-second timeout. Creating the process pool alone does not guarantee models are warm before the first submitted task.

Detection defaults: registration 0.90; classroom 0.75; tile recovery 0.55. Pair similarity 0.60; classroom cosine 0.50. Node explicitly sends 0.5, so changing only Python's default does not alter this API path. These provisional model thresholds differ from the subject's attendance threshold (usually 75%). Python request limit is 140 MiB; Node binary limits apply before base64 encoding. Some Python image-limit constants are not enforced by the decoder itself.

start.ps1 creates a Python 3.10 venv, attempts the bundled legacy dlib installation, installs requirements every invocation, and runs app.py. Current engine does not use dlib. start.sh assumes installed dependencies and PORT. Python does not load the backend .env automatically.

## Configuration and startup

Use README for complete commands. Root .env uses REACT_APP_BACKEND_URL=/ (trailing slash; omit /api). Backend .env uses DB_HOST,DB_PORT,DB_NAME,DB_USER,DB_PASSWORD,JWT_SECRET,ADMIN_EMAIL,ADMIN_PASSWORD,FACE_SERVICE_URL,FACE_SERVICE_TIMEOUT. DB pool defaults localhost:5432, max 20, idle 30 seconds, connect timeout 5 seconds. PORT defaults to 5000. No browser-origin configuration is needed. No SSL configuration is supplied by config/db.js.

Root scripts: start (CRA), backend, both (web/API), face-service (PowerShell), with-face-service (all three), build, test, eject. Backend scripts: start, dev, db:init, db:migrate. React values are baked at start/build; restart after changes. Never expose DB/admin/JWT secrets through REACT_APP variables.

## Remaining/deferred work

Face-recognition findings remain deferred; only change them if they block manual attendance. Daily attendance and matching academic re-enrollment are explicit user decisions. Existing-database academic foreign keys require the database owner's SQL step. Android release identity/signing must remain stable across distributed updates. Login throttling is process-local; multi-instance deployments need shared storage.

## Verification and next-agent workflow

No new test code was requested or added. Existing checks, builds, formatters, analysis and manual review may run; report exact outcomes. Do not delete or weaken existing tests. Follow the global opt-in test-code policy.

Before implementation inspect relevant controllers/routes/services/UI and actual schema, coordinate both clients, preserve user changes, use UI UX Pro Max for interfaces, and update handovers. Do not run db:init against an existing database: backend startup automatically applies pending migrations; db:migrate is optional for manual operation. Never include temporary credentials in ordinary exports/logs.

The face pipeline sections above describe retained inactive code. Its recognition writes/matching behavior are intentionally unchanged; ordinary manual/override saves now use the transactional service described above.

## Verification baseline from the preceding update

- Web production build with CI=true: passed, including the configured ESLint checks.
- Flutter analyze --no-pub: no issues; existing flutter test --no-pub: 1 widget test passed.
- Android debug APK was built during the earlier manual-workflow update. The current website APK matches a later local release artifact. Existing AGP/Kotlin future-support warnings were not addressed here.
- Backend JavaScript syntax checks, documentation links, formatting and diff whitespace checks: passed.
- Local API checks: signup 403; invalid login types 400; configured admin login/list reads 200; academic options 200. No attendance records/accounts were created or deleted during verification.
- Website and Flutter web login interfaces were visually reviewed; website invalid-login feedback was checked. No physical Android/iOS device was connected; full device/manual-save acceptance remains to be performed.
- No new or modified test code; recognition source files remain unchanged. Existing data was preserved; the applied migration changes schema/security fields only.

## Latest startup/password-policy update

Pending versioned migrations now run before the API listens; failures stop startup. Migration 002 clears historical password-change flags without changing passwords. There are no forced password-change checks in active backend/web/mobile code; voluntary password changes remain, without session revocation. New accounts now use the shared configured initial password 12345678; credential CSV downloads remain available. Web production build, Flutter analysis and the existing widget test passed. Startup was checked applying migration 002, restarting without reapplying it, and failing before listening when the DB was unavailable. No test code was added or modified.

## Current password and environment policy

Token versioning is fully removed from active authentication and password updates. Migration 003 removes its database column; historical migrations are retained unchanged. Existing JWT signatures/expiry and account/role validation still apply; changing a password no longer invalidates existing sessions or signs out the current client. New admin-created accounts default to 12345678 via DEFAULT_ACCOUNT_PASSWORD; existing passwords are never reset by this update. Optional password changes and closed signup remain.

.env.example files are tracked for React, backend and Flutter; local .env files are ignored and existing secrets were preserved. Backend browser origins are unrestricted. Flutter uses flutter_dotenv to load its bundled .env before runApp; plain flutter run works without extra flags. The client environment contains only public configuration such as API_BASE_URL. The face-recognition service remains inactive and unchanged.

Previous verification: startup automatically applied migration 003; database inspection confirmed token_version is absent and DEFAULT_ACCOUNT_PASSWORD is 12345678. Web production build, Flutter analysis, existing widget test, backend syntax and formatting/whitespace checks passed. No test source was added or modified; existing account passwords and attendance records were not reset.
