# Smart Attendance — website and backend handover

## Start here

Snapshot: **23 November 2026**, based on the local working tree, not a verified production deployment. This document gives a new chat or AI agent the system context; inspect the feature-specific files below before changing behavior. Setup commands are in [README.md](README.md). The sibling [mobile handover](../attendify_mobile/handover.md) explains the Flutter client, which shares this backend and database.

Observed web HEAD: `9c37b59` (`add password update feature`). Pre-existing user changes were deleted `src/data/programmes.js`, deleted `attendance-app-cu backend/config/programmes.js`, and modified tracked `face_service/__pycache__/recognition_worker.cpython-310.pyc`. They were preserved. Do not restore the catalogues merely because old comments mention them: web academic metadata now comes from PostgreSQL.

The previous root README and ignored `PROJECT_AI_GUIDE.md` contain outdated batch/Supabase/lecture-planning assumptions. Referenced `sample.sql`, `ATTENDANCE_APP_GUIDE.md`, student mock services, and lecture routes are absent from this snapshot. Treat this handover and active code as the current reference.

## Product and architecture

Smart Attendance manages academic subjects, enrollment, daily attendance, and reports.

- Admin: manages student/teacher accounts, CSV imports/exports, subjects, teacher assignment, and enrollment.
- Teacher: selects assigned subjects, marks manual/face attendance, corrects recognition, sees reports, registers enrolled students' faces, and changes preferences.
- Student: views enrolled subjects, personal attendance/reports and class roster, edits profile/password, and self-registers face through the website.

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

| Area | Files and responsibilities |
| --- | --- |
| Browser startup | `src/index.js`: StrictMode plus Auth/Alert/Subject providers; `src/App.js`: routes |
| Public auth | `src/app/login/LandingPage.js` opens `LoginForm.jsx` and `SignupForm.jsx` modals; standalone `Login.js`/`Signup.js` are not routed |
| Web state | `src/context/auth/AuthContext.js`, `subject/SubjectState.js`, `alert/AlertState.js` |
| Layout | `src/app/layout/Layout.js`, `navbar/`, `sidebar/TeacherSidebar.js`, `sidebar/StudentSidebar.js`, `footer/` |
| Teacher features | `src/app/teacher/{dashboard,attendance,students,reports}/` |
| Student features | `src/app/student/{dashboard,attendance,students,reports}/`; real backend calls |
| Admin | `src/app/admin/AdminLayout.jsx`, `AdminLogin.jsx`, `AdminDashboard.jsx`, `AdminStudents.jsx`, `AdminTeachers.jsx`, `AdminSubjects.jsx` |
| Profile | `src/app/profile/Profile.js`: personal details, teacher avatar, password change, student face registration |
| Attendance UI | `src/components/manualAttendance/ManualAttendancePanel.js`, `autoAttendance/AutoAttendancePanel.js` |
| Face registration | `src/components/faceRegisterModal/FaceRegisterModal.js`, reused by roster/profile |
| Shared UI | `components/{alert,confirm,skeletons,studentModal,studentDetailsModal,premiumDatePicker}/`; `hooks/useDelayedLoading.js` delays skeletons 140 ms by default |
| Public assets | `public/data/*_import_template.csv`, images, manifest, `public/index.html` |
| API startup | `server.js`: route mounts, CORS/JSON, health, API 404, errors, hardcoded port 5000 |
| DB | `config/db.js`, `scripts/initDb.js`, `db/schema.sql` |
| API boundaries | `routes/` and `middleware/{authMiddleware,roleMiddleware,uploadMiddleware}.js` |
| Business logic | `controllers/{auth,users,academic,subject,student,attendance,face,admin}Controller.js` |
| Python adapter | `utils/faceService.js`: buffers → base64 JSON, axios, timeout |
| Face service | Root `face_service/{app,face_engine,image_utils,recognition_worker,config}.py` |
| Dependencies/launch | Root/backend package manifests and locks; `face_service/requirements.txt`, `start.ps1`, `start.sh` |

The website uses existing CSS and Bootstrap utilities. `public/index.html` loads Bootstrap 5.3.8 CSS/JS, Font Awesome and a Google font externally; Lucide is also installed. Tailwind is not configured. Follow the user's UI UX Pro Max/Tailwind-first instructions for future UI changes while preserving existing themes; do not silently migrate the whole app during an unrelated change.

## Browser navigation and state

| URL | Behavior |
| --- | --- |
| `/`, unknown routes | Stored token/user → `/:userId`; otherwise `/landing` |
| `/landing` | Marketing and modal login/signup |
| `/admin/login` | Separate admin login |
| `/admin`, `/admin/students`, `/admin/teachers`, `/admin/subjects` | Admin console |
| `/:userId` | Shared layout; teacher selects subject; student sidebar can select enrolled subject |
| `/:userId/:subjectId/dashboard` | Teacher or student dashboard by stored role |
| `/:userId/:subjectId/attendance` | Daily attendance |
| `/:userId/:subjectId/students` | Subject roster |
| `/:userId/:subjectId/reports` | Role-specific reports |
| `/profile` | Standalone profile route; backend authentication still applies |

`/login` and `/signup` are not explicit routes. Modal signup currently navigates to `/login`, so the wildcard redirects based on stored auth. There are no active lecture planning routes.

Browser keys: `token`, serialized `user`, `lastActiveSubjectId`, and separate `adminToken`/`adminUser`. AuthContext synchronizes stored user and listens for storage events from other documents. App routing also reads storage directly; login performs a full page navigation. Client guards are not the authorization boundary.

`Layout.js` validates URL user/subject IDs and keeps hooks before conditional returns. SubjectState normalizes `subject_id`, name, threshold, counts, `programme` from database `program`, and semester. Its programmes.js comments are stale. TeacherSidebar groups DB-assigned subjects by programme/semester; StudentSidebar selects the last valid enrollment or first subject. Most features use local fetch implementations, without a central API interceptor.

## Database and business rules

`db/schema.sql` is the authoritative bootstrap, not a migration history. `db:init` uses a `pg.Client` to execute it. Many table/index/trigger statements are unconditional: **run only against a new empty database**, not as an update procedure. Database contents and deployed schema were not inspected during this task.

| Table | Identity and purpose |
| --- | --- |
| `users` | UUID `id`, unique email, bcrypt hash, role teacher/student, name/contact/profile/avatar |
| `teachers` | `teacher_id` = users.id; default mode manual, threshold 75 |
| `academic_programmes` | Programme text primary key |
| `academic_programme_semesters` | Programme/semester key; semesters allowed 1–12 |
| `subjects` | Text subject_id, name, program, semester, nullable teacher_id, threshold 0–100, cached total_students |
| `students` | student_id = users.id, roll_no default `-`, program, semester, face_registered, cached overall percentage |
| `enrollments` | Unique student/subject pair with UUID row key |
| `subject_attendances` | Unique subject/date summary with percentage/presences |
| `student_attendances` | Unique student/subject/date with boolean present |
| `student_face_data` | Unique student/sample_index (1–2), JSONB embedding, nullable image_url, timestamps |

Seeded choices: B.Tech 1–8; M.Tech, MSc, MCA 1–4. No subjects/accounts are seeded. Subject creation accepts optional `subjectId`, otherwise generates a UUID string: do not assume every ID follows old codes like `bt1_phy`.

Enrollment triggers:

1. Subject insert or program/semester update removes incompatible enrollments, inserts all matching students, and refreshes its count.
2. Student insert or program/semester update removes incompatible enrollments, inserts matching subjects, and refreshes subject counts.

Some admin controllers repeat count/enrollment maintenance. Explicit admin removals can be reversed by subsequent matching trigger updates. Controllers validate academic combinations; subjects have no composite academic foreign key. Student semester is constrained to 1–8 despite academic options allowing up to 12, so adding semesters above 8 needs a coordinated schema change.

Account/subject deletion cascades dependent records. Teacher deletion leaves subjects unassigned. Student deletion removes enrollment without a dedicated deletion count trigger, so subject cached counts may become stale. Changing enrollment does not automatically rewrite historical attendance.

Attendance is daily, not per lecture/session. Re-marking a subject/date upserts records. Missing records are distinct from false/Absent: teacher daily API returns null; student daily API reports `No Class`.

Subject/date percentage is rounded present rows / recorded rows. Overall student percentage is present / all recorded rows across subjects, cached to one decimal. Subject-specific attendance is calculated independently. SQL numeric fields sometimes serialize as strings; clients must parse them.

## API and authentication

Protected calls use `Authorization: Bearer <token>`; middleware also accepts a raw token. JWTs contain `{id,role}` and expire in seven days. Admin login signs `{id:"admin",role:"admin"}` without a database account. Normal signup never accepts admin.

Startup requires `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`. The auth middleware fallback secret is legacy; imported controllers prevent startup without the real secret. Normal login/signup normalize emails; bcrypt cost is 10. Signup creates users and role profiles transactionally.

| Method/path | Contract |
| --- | --- |
| `GET /api/academic/options` | Public `{programmes:[{program,semesters:[]}]}` |
| `POST /api/auth/signup` | `{name,email,password,department,role,program?,semester?}`; academic fields required for student; 201 `{message,userId,role}` |
| `POST /api/auth/login` | `{email,password}` → `{token,user:{id,name,email,role,avatar}}` |
| `GET /api/users/me` | Flat profile; teacher `default_mode/default_threshold`; student `student_id/roll_no/face_registered/attendance_percentage` |
| `PATCH /api/users/me` | `{name,department,institution,avatar,defaultMode,defaultThreshold}` as needed; teacher preferences only apply to teacher |
| `PATCH /api/users/me/avatar` | Teacher multipart `avatar`, JPEG/PNG/WebP ≤5 MiB → updated user with avatar |
| `PATCH /api/users/me/password` | `{currentPassword,newPassword}`; new password 8–128 chars and different |
| `GET /api/subject/teacher` | Assigned subjects as DB-shaped array with subject_id/program |
| `GET /api/subject/student` | Enrollments as `{subjectId,name,threshold,totalStudents,teacher,joinedOn}[]` |
| `GET /api/subject/:subjectId` | Assigned teacher/enrolled student → DB-shaped subject |
| `PATCH /api/subject/:subjectId/threshold` | Assigned teacher `{threshold}` → subject |
| `GET /api/subject/:subjectId/overview` | Enrolled student → metadata, myAttendance, overallAttendance, avgAttendance, threshold/gap |
| `GET /api/subject/:subjectId/reports` | Enrolled student → attendance, subject average, class counts, date/status history |
| `GET /api/students/:subjectId` | Assigned teacher/enrolled student → `{id,name,email,roll,department,institution,avatar,subjectId,teacher,faceRegistered,attendance}[]` |
| `GET /api/attendance/:subjectId/stats` | Teacher owner → totalClasses, avgAttendance, best/worst `{percentage,date}` |
| `GET /api/attendance/:subjectId/graph` | Teacher owner → date/attendance_percentage array |
| `GET /api/attendance/:subjectId/daily?date=YYYY-MM-DD` | Teacher owner → `{studentId,name,avatar,roll,subjectPercentage,overallPercentage,present}[]` |
| `GET /api/attendance/:subjectId/frequent-absentees` | Teacher owner → `{id,name,absences}[]` |
| `GET /api/attendance/student?date=YYYY-MM-DD` | Student → `{subjectId,status,recordedAt}[]` across enrollments |
| `POST /api/attendance/:subjectId/mark` | Teacher owner `{date,attendance:[{student_id,present}]}` for every enrollment |
| `PATCH /api/attendance/:subjectId/override` | Teacher owner `{date,overrides:[{student_id,present}]}`; subset allowed |
| `POST /api/attendance/:subjectId/face` | Teacher owner multipart date and faceImages (1–8, ≤10 MiB each) |
| `POST /api/face/students/me/register-face` | Student multipart faceImages (1–2, ≤5 MiB each) |
| `POST /api/face/students/:id/register-face` | Teacher sharing assigned subject with student; same registration contract |

Teacher access is determined by subjects.teacher_id; student access by enrollments, never client roles/URL IDs alone. Inaccessible-subject statuses vary (403/404). Errors generally use `{error}`.

Naming trap: overview `myAttendance` is selected-subject percentage. Overview `avgAttendance` and `overallAttendance` both contain the student's cached overall percentage, despite confusing comments. Reports `subjectAverage` is the actual subject average.

### Admin routes

All require admin role except `POST /api/admin/login` (email/password → token/user). The following paths are relative to `/api/admin`:

| Resource | Routes/payloads |
| --- | --- |
| Students | GET /students; GET/PATCH/DELETE /students/:studentId; PATCH requires roll_no,program,semester |
| Student transfer | POST /students/import `{students:[...]}`; GET /students/export |
| Teachers | GET /teachers; PATCH/DELETE /teachers/:teacherId; PATCH name,email,department,institution |
| Teacher transfer | POST /teachers/import `{teachers:[...]}`; GET /teachers/export |
| Subjects | GET/POST /subjects; PATCH/DELETE /subjects/:subjectId; create/update name,program,semester; optional subjectId on create |
| Assignment | PATCH /subjects/:subjectId/teacher `{teacherId}`; DELETE same path |
| Enrollment | GET/POST /subjects/:subjectId/students; POST `{studentId}`; DELETE /subjects/:subjectId/students/:studentId |

Lists wrap arrays in students/teachers/subjects; detail mutations commonly wrap student/teacher/subject. Enrollment list returns eligible students and an enrolled flag. Browser parses CSV to JSON for imports; exports return JSON that the browser converts to CSV. Templates are in public/data.

Student import requires name,email,roll_no,program,semester; department/institution/avatar optional. Teacher import requires name/email; department/institution optional. Both cap at 2,000 rows and reject duplicate emails up front. Same-role existing accounts retain passwords; role conflicts are rejected. New accounts use `12345678`. Each row uses its own transaction, permitting partial success and row summaries. `adminController.js` defines importTeachers/exportTeachers twice; later definitions override earlier ones. Inspect effective definitions before changing behavior.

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

Use README for complete commands. Root .env uses REACT_APP_BACKEND_URL=http://localhost:5000/ (trailing slash; omit /api). Backend .env uses DB_HOST,DB_PORT,DB_NAME,DB_USER,DB_PASSWORD,JWT_SECRET,ADMIN_EMAIL,ADMIN_PASSWORD,FACE_SERVICE_URL,FACE_SERVICE_TIMEOUT. DB pool defaults localhost:5432, max 20, idle 30 seconds, connect timeout 5 seconds. API port is hardcoded 5000. No SSL configuration is supplied by config/db.js.

Root scripts: start (CRA), backend (backend nodemon), face-service (PowerShell), both (all three via concurrently), build, test, eject. Backend scripts: start, dev, db:init. npm run both is Windows-specific. React values are baked at start/build; restart after changes. Never expose DB/admin/JWT secrets through REACT_APP variables.

## Known issues and follow-up priorities

These are source-review findings, not live reproductions unless stated.

1. TeacherStudents.js calls POST /api/students and DELETE /api/students/:studentId/:subjectId, but the active student router only exposes GET. Use admin account/enrollment management until reconciled.
2. Mobile face upload uses faceMedia instead of faceImages; student signup omits required program/semester. Mobile static curriculum enrichment can hide new DB subjects. See sibling handover for additional mismatches.
3. Old comments/guides, unused batch/join UI, duplicate admin exports, and stale auth navigation can mislead changes.
4. Nontransactional attendance writes can partially update; cached counts can drift after account deletion; matching programme/semester updates resynchronize enrollment. Add regression tests when changing these paths.
5. Date/boolean/type validation is incomplete in places and sometimes relies on DB constraints. Invalid input can yield 500s. express.json uses its default body limit, so large CSV-to-JSON requests may fail before the 2,000-row cap.
6. Security hardening is incomplete: unrestricted CORS, no configured rate limits/refresh/revocation, environment-based admin password, fixed initial import passwords, and JWTs in browser/shared-preference storage. Password changes do not revoke tokens. Python HTTP endpoints have no authentication; keep them private.
7. There is no implemented liveness/anti-spoofing workflow. Thresholds remain provisional; preserve teacher correction and subject-scoped matching.
8. Templates are biometric DB data; first face photo and teacher avatars are inline base64 in users rows. No dedicated retention/storage policy is implemented. Enrolled-student roster access currently exposes peer email/profile fields.
9. No complete CI/deployment pipeline or migration system is checked in. SPA hosting needs route fallback; deployment needs HTTPS, production URLs, backups, persistent weights, and appropriate worker resources. Bundled OCR/wheel artifacts and unused dependencies should not be deleted as unrelated cleanup.

## Verification and next-agent workflow

During this documentation task, npm test -- --watchAll=false --passWithNoTests ran in CI mode and exited 0 with **No tests found**. Frontend Testing Library/Jest dependencies exist, but no app-owned web tests were found. Backend has no test script/framework. face_service/test_registration.py is a running-service probe using ignored local images, not an isolated test suite. Documentation links, code fences, title/whitespace checks, and git diff --check passed. The sibling Flutter test could not execute because its SDK cache lockfile was not writable in this environment. Production build, database bootstrap, real-image recognition, deployment state, and database contents were not validated here.

For implementation work:

1. Read this handover, inspect git status in both repos, and preserve user changes. Update handovers when contracts change.
2. Inspect only the relevant router/controller/UI/service and actual schema. Coordinate changes across both clients.
3. Follow supplied AGENTS instructions: modular code, preserve business logic, UI UX Pro Max for UI work, actual UI review, format changed files, ask before destructive actions.
4. Backend changes require unit/integration/regression tests. No framework exists: recommend an appropriate one before introducing it. Cover invalid input, ownership, enrollment, DB/service errors, and success; mock Python for Node tests.
5. Use CRA Testing Library/Jest and Flutter tests for client changes. Report executed checks accurately.
6. Disposable-database smoke flow: admin creates/imports accounts → subject/teacher assignment → enrollment synchronization → each role login → registration → manual marking → recognition → correction → report/history agreement → unauthorized access rejection.

This task changed documentation only: README.md and handover.md in each repository. No application code or database data was changed.
