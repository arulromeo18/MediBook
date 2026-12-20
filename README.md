# MediBook

Hospital appointments for patients, doctors and administrators. React talks to a Spring Boot API backed by MongoDB. The API sends verification codes and appointment updates over SMTP.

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
| `SPRING_MAIL_USERNAME` | Required. Sender Gmail address |
| `SPRING_MAIL_PASSWORD` | Required. An app password for the sender with two-step verification enabled |
| `SPRING_DATA_MONGODB_URI` | Defaults to `mongodb://127.0.0.1:27017/hospitaldb`. For Atlas use the connection string for a dedicated database user. |
| `MEDIBOOK_DATABASE` | Defaults to `hospitaldb`. This explicitly selects the database even if a URI contains another name. |
| `FRONTEND_URL` | Allowed browser origin and email link base. Defaults to `http://localhost:3000`. Omit the trailing slash. |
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

Open [MediBook locally](http://localhost:3000). Local development uses `http://localhost:8080` by default. For another API, set `REACT_APP_API_URL` before starting or building React. Use the backend origin without `/api`. Production builds default to the website's own origin and require a proxy for `/api` if served that way. For separate hosts, configure both this URL and `FRONTEND_URL` on the backend.

### 3. Initialize the directory

1. Register a new account and verify its email. For the first administrator, a trusted database owner should verify the person's identity, find that single verified record in `hospitaldb.patients` using MongoDB Compass and change its `role` to `ROLE_ADMIN`. Sign out and back in on the Patient / Admin tab.
2. Add a hospital, then a doctor. Enter weekdays like `Mon, Wed, Fri` and appointment times like `09:00, 09:30`. To enable doctor login, supply a unique email and password together. Share credentials privately.
3. Register a separate patient account. Book a future slot and confirm the request from the admin dashboard. Use the Doctor tab to review and complete the visit.

Optional directory data is available via `bash database/import.sh` with MongoDB Database Tools installed. Run once on an empty local database. It inserts hospitals and doctor profiles only. It stops on a duplicate and never drops a collection. Assign credentials to a doctor through Admin before using doctor login. No reusable admin or patient accounts are shipped.

## Upgrading an existing database

Before changing an existing installation, back up the database, rehearse against a copy and stop appointment writes. Confirm the database name and review any duplicate active slots or email addresses. The database account needs index creation privileges.

The API creates a unique partial index named `active_slot_v2` for pending, confirmed and completed visits. A legacy all-status unique index prevents cancelled slots from being booked again. If startup reports a legacy index, set `MEDIBOOK_MIGRATE_SLOT_INDEX=true` for **one controlled startup only** with index removal privileges. The replacement must be created successfully before the old index is dropped. The only recognized legacy names are `doctor_date_time_unique` and `doctorId_1_appointmentDate_1_appointmentTime_1`. Remove the flag afterwards. Review unfamiliar indexes manually. Startup does not delete appointment documents. Older accounts without verified emails must use **Verify now** and request a fresh code.

## Automated checks

Run the following in PowerShell from the repository root. Install Chrome and keep port 18883 free. The first run needs internet access for dependencies and a MongoDB binary. No Atlas account, real mailbox or app secrets are needed.

```powershell
Set-Location hospitalsystem
mvn -B clean package
Set-Location ../hospital-frontend
npm ci
$env:CI = 'true'
npm test -- --runInBand --watchAll=false
node node_modules/eslint/bin/eslint.js src --max-warnings 0
$env:REACT_APP_API_URL = 'http://127.0.0.1:18883'
npm run build
Remove-Item Env:REACT_APP_API_URL
Set-Location ../checks
npm ci
npm test
```

The browser suite uses the built React site and Java JAR, a temporary local MongoDB, a local mail inbox and three separate Chrome sessions. It exercises the role journeys, a legacy slot index, queue numbers, simultaneous requests, rejected dates, protected records and status emails. It discards its temporary database at the end. The build above points to the test server. Always rebuild with the intended API origin before using it elsewhere.

## Before connecting an existing hosted service

Rotate any previously exposed database passwords, Gmail app passwords, signing keys and reused demo passwords. Removing a file from the current tree does not erase older commits. Store fresh values only in private environment settings. Review database access logs and account activity. Changing secrets may interrupt existing services.

The `codex/medibook-fixes` branch disables Vercel Git previews for itself. Changes to the production branch can trigger connected hosting services. Review deployment settings, database migration and credentials before merging.

## Screenshots from the original interface

[Home](screenshots/home1.png) · [Login](screenshots/login.png) · [Doctors](screenshots/doctors.png) · [Booking](screenshots/appointment.png) · [Admin dashboard](screenshots/admin.png)

## Author

Arul Kumar V
