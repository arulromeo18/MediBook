# MediBook

Hospital appointments for patients, doctors and administrators. React talks to a Spring Boot API backed by MongoDB. The API sends verification codes and appointment updates through the Gmail HTTPS API with a send-only OAuth grant.

[Render and Gmail setup guide](RENDER.md) · [Render Blueprint](render.yaml) · [Browser checks](checks/workflows.mjs)

## Render build

The root Dockerfile packages the React site and Java API together. One service handles deep links, `/api` and `/healthz`, so the frontend needs no API hostname or secrets. The Blueprint selects the free plan with automatic code deployments off. Importing it on Render will initiate a first deployment. Use only synthetic data for a college demo.

[Runtime settings](hospitalsystem/runtime.args) limit the Java heap to 224 MiB, use a single active processor and cap native buffers. The heap is one part of the process's memory use. The server bounds request threads and MongoDB connections, batches directory lookups and calculates appointment counts in MongoDB. Free services can go to sleep between visits.

| Role | What you can do |
| --- | --- |
| Patient | Register, verify your email, reset your password, find a doctor, request a time, check the queue number, cancel and rebook |
| Doctor | Sign in on the Doctor tab, review your appointments, filter by status, mark new visits as seen, complete a visit and sign out |
| Admin | Manage hospitals, doctor accounts and schedules, view patients and totals, confirm, complete, cancel or delete an appointment |

A queue number is assigned when the request is saved. **Pending** means the clinic still has to approve it. Only **Cancelled** releases the slot while keeping the visit history. Concurrent requests cannot reserve the same active slot. Daily numbers can have gaps after competing requests.

## Run the application locally

Use JDK 21, Maven 3.9+, Node.js 22 or 24, npm and MongoDB 7 or newer. Always use synthetic data in development. For a fully isolated test including email, skip to [Automated checks](#automated-checks).

### 1. Configure the backend

Set these in the terminal environment or your IDE's private run configuration. Spring Boot does not automatically load a plain `.env` file here. Never put server credentials in a React variable, a tracked file or a screenshot.

| Variable | Value |
| --- | --- |
| `JWT_SECRET` | Required. Generate a unique 64-character random secret in a password manager. Changing it invalidates previously issued tokens when the API restarts. |
| `GMAIL_SENDER` | Gmail account authorized to send email |
| `GMAIL_CLIENT_ID` | Desktop OAuth client ID |
| `GMAIL_CLIENT_SECRET` | Desktop OAuth client secret |
| `GMAIL_REFRESH_TOKEN` | Send-only token from the [one-time setup](RENDER.md#authorize-gmail-once) |
| `SPRING_DATA_MONGODB_URI` | Defaults to `mongodb://127.0.0.1:27017/hospitaldb`. For Atlas use the connection string for a dedicated database user. |
| `MEDIBOOK_DATABASE` | Defaults to `hospitaldb`. This explicitly selects the database even if a URI contains another name. |
| `FRONTEND_URL` | Allowed browser origin and email link base. Defaults to `RENDER_EXTERNAL_URL` on Render and `http://localhost:3000` locally. Omit the trailing slash. |
| `CLINIC_ZONE` | Time zone used to reject past appointments. Defaults to `Asia/Kolkata`. Enter all schedule times in that zone. |
| `PORT` | API port, default `8080` |

Start MongoDB. From the repository root run

```sh
cd hospitalsystem
mvn spring-boot:run
```

### 2. Start the website

In a second terminal, from the repository root run

```sh
cd hospital-frontend
npm ci
npm start
```

Open [MediBook locally](http://localhost:3000). Local development uses `http://localhost:8080` by default. For another API, set `REACT_APP_API_URL` before starting or building React. Use the backend origin without `/api`. Bundled builds use the website's own origin and serve `/api` directly. For separate hosts, configure both this URL and `FRONTEND_URL` on the backend.

### 3. Initialize the directory

1. Register a new account and verify its email. For the first administrator, a trusted database owner should verify the person's identity, find that single verified record in `hospitaldb.patients` using MongoDB Compass and change its `role` to `ROLE_ADMIN`. Sign out and back in on the Patient / Admin tab.
2. Add a hospital, then a doctor. Enter weekdays like `Mon, Wed, Fri` and appointment times like `09:00, 09:30`. To enable doctor login, supply a unique email and password together. Share credentials privately.
3. Register a separate patient account. Book a future slot and confirm the request from the admin dashboard. Use the Doctor tab to review and complete the visit.

Optional directory data is available via `bash database/import.sh` with MongoDB Database Tools installed. Run once on an empty local database. It inserts hospitals and doctor profiles only. It stops on a duplicate and never drops a collection. Assign credentials to a doctor through Admin before using doctor login. No reusable admin or patient accounts are shipped.

## Upgrading an existing database

Before changing an existing installation, back up the database, rehearse against a copy and stop appointment writes. Confirm the database name and review any duplicate active slots or email addresses. The database account needs index creation privileges.

The API creates a unique partial index named `active_slot_v2` for pending, confirmed and completed visits. A legacy all-status unique index prevents cancelled slots from being booked again. If startup reports a legacy index, set `MEDIBOOK_MIGRATE_SLOT_INDEX=true` for **one controlled startup only** with index removal privileges. The replacement must be created successfully before the old index is dropped. The only recognized legacy names are `doctor_date_time_unique` and `doctorId_1_appointmentDate_1_appointmentTime_1`. Remove the flag afterwards. Review unfamiliar indexes manually. Startup does not delete appointment documents. Older accounts without verified emails must use **Verify now** and request a fresh code.

## Automated checks

Use PowerShell, Chrome and a local test machine with port 18883 free. The first run downloads dependencies and MongoDB. No live Gmail, Atlas or Render credentials are used.

```powershell
Set-Location tools/gmail
npm ci
npm test
Set-Location ../../hospital-frontend
npm ci --ignore-scripts
$env:CI = 'true'
$env:GENERATE_SOURCEMAP = 'false'
$env:REACT_APP_API_URL = ''
npm test -- --runInBand --watchAll=false
node node_modules/eslint/bin/eslint.js src --max-warnings 0
npm run build
Set-Location ../hospitalsystem
mvn -B -Pbundled-ui clean package
Set-Location ../checks
npm ci
npm test
```

Keep any local `REACT_APP_API_URL` override out of this test build. The browser suite starts the bundled JAR with the same JVM settings as the image, a disposable local MongoDB database and a loopback HTTP fixture. It runs patient, doctor and admin workflows in separate Chrome sessions, checks deep links and health, and tests concurrent booking, released slots, historical queue numbers, dashboard counts and access restrictions.

The fixture validates OAuth form encoding, bearer tokens, MIME messages and the Gmail API payload. It exercises a failed grant, a rejected token, rate limiting and delivery errors. Only fixed dummy credentials are accepted in fixture mode. A test inbox is no guarantee of delivery from a real Google account. Check your sender after authorization.

## Before connecting an existing hosted service

Rotate any previously exposed database passwords, Gmail app passwords, signing keys and reused demo passwords. Removing a file from the current tree does not erase older commits. Store fresh values only in private environment settings. Review database access logs and account activity. Changing secrets may interrupt existing services.

The `codex/medibook-render` branch disables Vercel Git previews for itself. Changes to the production branch can trigger connected hosting services. Review deployment settings, database migration and credentials before merging.

## Screenshots from the original interface

[Home](screenshots/home1.png) · [Login](screenshots/login.png) · [Doctors](screenshots/doctors.png) · [Booking](screenshots/appointment.png) · [Admin dashboard](screenshots/admin.png)

## Author

Arul Kumar V
