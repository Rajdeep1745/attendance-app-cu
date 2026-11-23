# Smart Attendance — website and shared backend

Attendance management for teachers, students, and administrators, with manual marking and face recognition from classroom photographs. This folder contains the React website, shared Express API, PostgreSQL schema, and Python recognition service. The sibling [Flutter app](../attendify_mobile/README.md) uses the same API and database.

Read [handover.md](handover.md) for architecture, API contracts, business rules, file locations, and known issues. Documentation reflects the workspace reviewed on **23 November 2026**.

## Implemented features

- Teacher/student authentication, profiles, password changes, and teacher preferences.
- Admin account management, CSV import/export, subject management, teacher assignment, and enrollment management.
- Database-driven programmes, semesters, and subject names; enrollment synchronization by programme/semester.
- Teacher dashboards, thresholds, daily attendance, reports, and frequent absentees.
- Backend-connected student dashboards, attendance history, reports, and class rosters.
- Face registration with one or two photos and 512-dimensional ArcFace templates.
- Automatic attendance from one to eight classroom photos, followed by teacher corrections.
- Manual attendance for every enrolled student on a selected date.

The former README's batch/Supabase/lecture-planning description is obsolete. Some older UI actions remain out of sync with the API; see the handover.

## Architecture

```text
React website (3000) ─┐
                     ├─ Express API (5000) ─ PostgreSQL (normally 5432)
Flutter app ─────────┘          │
                               └─ Flask face service (5001)
                                  RetinaFace + ArcFace / ONNX
```

Clients use app-managed JWTs. Only Express accesses PostgreSQL. Clients upload images to Express; Express sends base64 images and enrolled students' templates to Python.

## Prerequisites

- Node.js/npm compatible with the checked-in locks. No Node version is pinned; check dependency engine requirements.
- PostgreSQL with permission to create the schema and `pgcrypto` extension.
- For the bundled Windows face launcher: 64-bit Python 3.10, pip, and sufficient disk/RAM for TensorFlow and model weights.
- Network access for initial model downloads unless weights are already cached.

## Setup

Run from this folder:

```powershell
npm ci
npm --prefix "./attendance-app-cu backend" ci
```

Create a root `.env` with the API origin **including a trailing slash**:

```dotenv
REACT_APP_BACKEND_URL=http://localhost:5000/
```

Create `attendance-app-cu backend/.env` with your own values:

```dotenv
DB_HOST=localhost
DB_PORT=5432
DB_NAME=attendance_app
DB_USER=attendance_app
DB_PASSWORD=replace-with-your-database-password
JWT_SECRET=replace-with-a-long-random-secret
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=replace-with-your-admin-password
FACE_SERVICE_URL=http://127.0.0.1:5001
FACE_SERVICE_TIMEOUT=120000
```

`JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` are required at API startup. Admin credentials come from the environment; no admin signup or database row is used. Keep backend secrets out of React environment variables.

Create the empty database and database login role yourself, then initialize once:

```powershell
npm --prefix "./attendance-app-cu backend" run db:init
```

**Use an empty database.** The SQL has unconditional `CREATE TABLE` statements: this is a bootstrap, not a repeatable migration. It seeds B.Tech semesters 1–8 and M.Tech/MSc/MCA semesters 1–4, but no subjects or accounts. Do not uncomment schema-drop instructions against existing data.

## Running

On Windows, start all three processes:

```powershell
npm run both
```

Or use separate terminals:

```powershell
npm start
npm run backend
npm run face-service
```

| Process | Address | Notes |
| --- | --- | --- |
| Website | `http://localhost:3000` | `/landing` for login/signup; `/admin/login` for admin |
| API | `http://localhost:5000` | Port is hardcoded in `server.js` |
| Python | `http://127.0.0.1:5001` | Configurable through its process environment |

The Windows launcher creates `face_service/.venv`, attempts installation of the bundled legacy dlib wheel, installs `requirements.txt`, then starts `app.py`. The current engine uses RetinaFace/ArcFace. The launcher installs dependencies on each run and can exit successfully after warning that Python is missing; confirm service health independently.

On Linux/macOS, install `face_service/requirements.txt` into a suitable virtual environment, then run from `face_service`:

```bash
python app.py
# Alternatively, with gunicorn installed:
PORT=5001 bash start.sh
```

`npm run both` is Windows-specific because it invokes PowerShell. Python reads process environment variables, not the backend `.env` automatically.

## First workflow

1. Sign in at `/admin/login` with the configured credentials.
2. Create/import teachers and students. Students require a programme and semester.
3. Create a subject and assign a teacher. Database triggers enroll matching students.
4. Log in as the teacher and select the subject. Mark manually or register student faces before automatic marking.
5. Upload classroom photos and a date for recognition. Recognition **immediately saves attendance**; corrections save subsequent overrides.
6. Log in as a student to view saved records and register their own face from the website profile.

New admin-imported accounts use the source-defined initial password `12345678`; users should change it through their profile. Existing imported accounts retain their password. CSV templates are in [public/data](public/data).

## Face contracts

- Registration: multipart `faceImages`, one or two files, up to 5 MiB each.
- Attendance: multipart `faceImages`, one to eight files, up to 10 MiB each, plus `date=YYYY-MM-DD`.
- Images must be JPEG, PNG, or WebP. Active attendance routes do not accept video.
- Each registration photo must contain exactly one usable face; two photos must match the same person.
- Recognition in any classroom photo marks a student present. All other enrolled students, including those without templates, are absent until corrected.
- Similarity defaults: classroom `0.50`, registration pair `0.60`. These provisional model thresholds are separate from attendance percentage thresholds.

## Checks and build

```powershell
npm run build
npm test -- --watchAll=false --passWithNoTests
```

The frontend test command was executed during this documentation update and returned **No tests found**. Testing Library is installed, but no app-owned web test files are present. The backend has no test script/framework. `face_service/test_registration.py` is a live-service manual probe using local images, not an isolated automated suite. Production build and live database/recognition flows were not validated in this documentation task.

After startup, check `/health` on the API, `/health` on Python, and Python `/health/models`. API health does not query PostgreSQL; model health loads/checks models and may be slow.

## Known limitations

- Teacher roster add/remove buttons call endpoints absent from the active router; use admin management.
- Mobile face uploads use an incompatible field, and mobile student signup omits required academic fields. Both handovers explain these gaps.
- The mobile static curriculum asset can hide or mislabel database-created subjects.
- There is one attendance record per subject/date, without separate same-day lecture sessions.
- Attendance writes/recalculations are not a single transaction and can partially update.
- Production hardening is unfinished: open CORS, no configured rate limiting, JWTs in client storage, environment-based admin password, fixed import passwords, and an unauthenticated Python service.

Deployment needs real API URLs, HTTPS, SPA route fallback, database backups, private Python access, persistent model storage, and appropriate worker resources. No complete deployment pipeline or dedicated license file is present; the backend package declares ISC.
