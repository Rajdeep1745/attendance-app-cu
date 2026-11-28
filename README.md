# Attendify — website and shared backend

React website, Express API, PostgreSQL schema and retained Python recognition service. The [Flutter client](../attendify_mobile/README.md) shares this API/database. Read [handover.md](handover.md) for architecture and deferred work.

## Current rules

- Public signup is closed on the API and both clients. Only administrators create accounts.
- Attendance is manual, with one record per subject per day. Recognition UI is hidden; recognition code/issues are retained and deferred.
- Programmes, semesters, subject metadata and enrollments come from PostgreSQL, without a bundled application catalogue.
- Matching programme/semester updates re-enroll students, including previous admin removals.
- Teachers view rosters and take attendance; administrators manage accounts, subjects, assignments and enrollment.
- Students and teachers can upload JPEG, PNG or WebP profile photos and edit their required Institution field. Profile changes use authenticated API routes.
- Web write actions ignore repeat clicks while their request is pending. The Flutter app uses the same protection for active writes and navigation taps.
- The mobile teacher dashboard shows total students, classes held, today's present count and today's absent count. Manual attendance saves reload the day and refresh the dashboard; the shared Attendify loading view stays visible for at least one second.
- The mobile Profile info menu shows developer details and offers one bug report or feature request email addressed to both developers.

## Setup

Install compatible Node/npm, PostgreSQL and the locked packages:

```powershell
npm ci
npm --prefix "./attendance-app-cu backend" ci
```

The tracked [.env.example](.env.example) and [backend example](<attendance-app-cu backend/.env.example>) contain safe templates. Existing local secrets were preserved. For a new checkout, copy each example to `.env` and fill the backend credentials.

Root `.env` uses the origin with a trailing slash, without `/api`:

```dotenv
PORT=3000
REACT_APP_BACKEND_URL=/
```

Backend `.env`:

```dotenv
NODE_ENV=development
DB_HOST=localhost
DB_PORT=5432
DB_NAME=attendance_app
DB_USER=attendance_app
DB_PASSWORD=replace-locally
JWT_SECRET=replace-with-a-long-random-secret
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=replace-locally
DEFAULT_ACCOUNT_PASSWORD=12345678
PORT=5000
```

Keep secrets out of React variables. The website calls `/api` on its own origin: the CRA development proxy forwards it to port 5000; a production reverse proxy must forward `/api` to port 5000. Restart `npm start` after changing proxy configuration. The API no longer restricts browser origins; JWT authentication, HTTPS and network access controls remain necessary. Auth attempts are throttled in memory; use a shared store for multiple API processes.

For a **new empty database**, create the database/login and run:

```powershell
npm --prefix "./attendance-app-cu backend" run db:init
```

Bootstrap is not repeatable against existing tables. Configure `academic_programmes` and `academic_programme_semesters` in PostgreSQL; no fixed choices or accounts are seeded from code.

For an **existing database**, pending versioned migrations run automatically whenever the backend starts, before it accepts requests. Already-applied migrations are skipped. If migration fails, startup stops; it does not serve against a partially updated schema. The optional manual command is:

```powershell
npm --prefix "./attendance-app-cu backend" run db:migrate
```

The local account-security/semester migration has been applied. The app's DB role lacks REFERENCES privileges on the academic tables; their owner must apply [academic_constraints.sql](<attendance-app-cu backend/db/admin/academic_constraints.sql>) once to add the existing-database composite foreign keys. The backend already validates choices against those tables. Migration execution preserves data and rolls back on failure.

## Run

```powershell
npm run both
```

This starts React at port 3000 and API at port 5000. Other devices can open the VM's LAN address or a private DNS name on port 3000 for testing. A network administrator can create a campus-only DNS record; a hosts-file entry on each device is a small-scale alternative. `/landing` offers login and `/admin/login` is the admin console. Separate processes: `npm start` and `npm run backend`. For regular campus access, serve the production build behind an HTTPS reverse proxy and forward `/api` to the backend.

The signed-in navbar has an Android download icon beside the profile photo. Its panel stays visible on phones as a bottom sheet. The backend serves the highest-build APK named `Attendify-<version>+<build>.apk` from `public/apk/`; the legacy `Attendify.apk` is used when no versioned APK exists. The Flutter release script can copy a verified versioned APK here with `-CopyToWebsite`; it does not replace the legacy file. The backend checks the folder for each download, so a new APK does not require a website rebuild. If the backend runs separately from this repository, set `APK_DIRECTORY` to the deployed APK folder. Android updates require the same application ID and signing key, and devices may still warn about an APK installed outside an app store.

Python is **not required for the active manual workflow**. Its launch commands remain `npm run face-service` (Windows) and `npm run with-face-service` (all three processes). Existing recognition upload/model contracts remain documented in the handover and have not been repaired or recalibrated.

## Administrator workflow

1. Configure academic options in the database.
2. Log in as admin; add/import student or teacher accounts using the existing forms/CSV templates in [public/data](public/data).
3. New accounts use the shared initial password `12345678`. Creation downloads `new-account-credentials.csv` with the initial credentials. Save/share it securely; existing-account updates preserve passwords and do not return credentials.
4. Users can sign in immediately with the administrator-provided password. Password changes are optional and keep users signed in; existing JWTs remain valid until normal expiry.
5. Create database subjects and assign teachers; matching students enroll automatically.
6. Teachers select a subject/date, mark every enrolled student and save. Existing dates are editable; manual records/summary updates commit together.

Students can view their attendance, reports and roster; peer contact/profile fields are restricted. Account/profile APIs remain JWT-protected. Daily attendance, subject percentages and overall percentages have separate meanings.

## Checks

```powershell
npm run build
npm test -- --watchAll=false --passWithNoTests
```

No new test code was added, per instruction; the global policy requires asking before adding it. The web project currently has no app-owned tests and the backend has no test framework. Run existing build/lint/manual checks and report their actual outcomes. `/health` reports API process health, not a DB readiness query.

No complete deployment pipeline/license file is present. Retained face-service implementation details and deferred risks are in the handover; Android identity/signing is documented in the mobile README.
