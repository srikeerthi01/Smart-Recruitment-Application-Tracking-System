# Talentflow — Smart Recruitment & Applicant Tracking System

A role-separated HR Tech / SaaS recruitment platform built to the Project 1 requirements in `Web Dev.pdf` (pages 1–5). The selected implementation stack is React + Vite, Node.js + Express, PostgreSQL, JWT access tokens in HttpOnly cookies, bcrypt password hashing, private resume storage, SMTP email, and automated Node tests.

> **Data policy:** The specification explicitly requires synthetic demonstration data and prohibits real resumes or personal data in public repositories. This repository contains no candidate/employee seed records. Real information is accepted only through verified, authorized accounts in a properly configured private deployment. Do not upload production data to GitHub.

## Current implementation

- Glassmorphism sign-in and registration with animated, responsive Talentflow branding.
- Candidate, HR, and Admin workspaces with role-specific navigation and dashboard views.
- Email verification flow; HR registration requires employee ID, company, job title, department and phone, and remains pending until Admin approval.
- Password hashing, short-lived signed access JWT, HttpOnly/SameSite cookies, refresh-session records, login rate limiting, Helmet headers, and server-side role middleware.
- PostgreSQL schema for companies, users, candidate profiles, jobs, applications, resume metadata, stage history, interviews, feedback, offers, onboarding tasks, notifications, refresh sessions, and audit logs.
- Public job listing; HR/Admin job creation, edit, publish, close, archive and company-scoped management endpoints.
- Candidate profile management (education, skills, experience), resume upload validation (PDF/DOCX, size limit, file signature), private storage, and authorization-checked downloads.
- Candidate application submission and status tracking; server-enforced stage transition rules and stage history.
- Interview scheduling/cancellation and offer issue/accept/decline API workflows; offers require an Offered-stage application.
- Admin overview and HR approval endpoints.
- SMTP adapter reports `simulated` when SMTP is not configured; it does not claim delivery.

## Important remaining production work

This is an initial runnable foundation, not a certified production HR platform. Before real hiring use, complete and independently review: MFA/step-up verification; refresh-token rotation and revocation endpoint; password reset and account recovery; CSRF protection strategy for cookie-authenticated state changes; transactional database handling across multi-step writes; robust audit logging for every sensitive action; malware scanning and content-disarm for uploaded documents; object storage/KMS encryption and retention/deletion jobs; verified company-domain/employee identity checks; complete interview feedback and onboarding UI; offer PDF template generation; notification retries and delivery webhooks; full analytics with documented cohorts/date windows; accessibility and end-to-end tests; deployment secrets, backups, monitoring, incident response and privacy/legal review.

Do not describe the current password/JWT/cookie setup as “high security” without those additional controls and a security review.

## Requirements mapped to the project brief

| PDF objective | Implementation location |
|---|---|
| Role-specific dashboards and server-side access | `frontend/src/main.jsx`, `backend/src/middleware/auth.js`, route-level `allowRoles` |
| Job creation/publishing and candidate applications | `backend/src/routes/jobs.js`, `backend/src/routes/applications.js` |
| Applied → Screening → Interview → Selected → Offered pipeline | `applications.js` transition map and `application_stage_history` |
| Interview scheduling and notifications | `backend/src/routes/interviews.js`, `backend/src/services/email.js` |
| Offer and onboarding records | `backend/src/routes/offers.js`, database migration tables |
| Hiring analytics | Scoped KPI API and Admin/HR analytics views with explicit stage-conversion, time-to-hire, offer, interview and notification definitions |
| Private resumes and personal information | `backend/src/routes/resumes.js`, private upload directory and DB metadata |
| Four-week lifecycle | `docs/IMPLEMENTATION_PLAN.md` |

## Repository layout

```text
ats-platform/
├── frontend/                 # React + Vite client
├── backend/                  # Express REST API
│   ├── src/middleware/       # Authentication and authorization
│   ├── src/routes/           # Auth, jobs, applications, profile, admin, resumes, interviews, offers
│   ├── src/services/         # SMTP adapter
│   └── scripts/              # Secure initial administrator bootstrap
├── database/migrations/      # PostgreSQL schema
├── database/seed/            # Synthetic-only seed placeholder
├── tests/                    # Test documentation / planned E2E tests
├── docs/                     # Architecture and implementation plan
└── .env.example
```

## Local setup

Prerequisites: Node.js 20+, PostgreSQL 15+, npm.

1. Create a PostgreSQL database and user, then apply the migration:

   ```bash
   createdb ats_db
   psql -d ats_db -f database/migrations/001_initial_schema.sql
   ```

2. Configure backend environment:

   ```bash
   cd backend
   cp .env.example .env
   # Edit DATABASE_URL, JWT secrets, APP_BASE_URL and optional SMTP settings.
   npm install
   ```

   Generate independent secrets (do not commit them):

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```

   Use separate random values for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`.

3. Create the first administrator through the bootstrap script (never use a hard-coded seed password):

   ```bash
   BOOTSTRAP_ADMIN_PASSWORD='use-a-unique-16+-character-secret' node scripts/create-admin.js admin@yourcompany.com 'Platform Administrator'
   ```

4. Install and run the frontend:

   ```bash
   cd ../frontend
   npm install
   npm run dev
   ```

5. In another terminal, run the API:

   ```bash
   cd backend
   npm run dev
   ```

   Frontend: `http://localhost:5173` · API health: `http://localhost:4000/api/health`.

For local email verification, if SMTP is not configured, the API returns a development-only verification URL in its registration response. Never expose that behavior in production. In production, use HTTPS, SMTP credentials, a secure private upload volume, restricted DB network access, and strong secrets.

## KPI definitions to implement and report

The brief's page 2 definitions should be retained:

- **Application completion:** completed applications / starts only if starts are tracked; otherwise report completed count only.
- **Pipeline conversion:** candidates entering a stage / candidates entering the previous stage for a documented cohort and time window.
- **Time-to-hire:** choose and state whether measured from application or requisition approval to offer acceptance/hire; only calculate when dates exist.
- **Interview scheduling reliability:** scheduled interviews with valid date/time and assigned participants; include cancellation/reschedule treatment if tracked.
- **Notification success:** successful deliveries / attempted deliveries; simulated mode must be labeled.
- **Access-control coverage:** automated tests demonstrate allowed actions and denied unauthorized actions.
- **Application data integrity:** valid references, allowed statuses and consistent timestamps.

## Security and privacy notes

- Never commit `.env`, real candidate/employee data, resumes, generated offer documents or production logs.
- Resume storage is outside the public frontend and is not served as a static directory.
- Database access uses parameterized queries. API validation is performed with Zod.
- HR accounts require email verification and administrator approval. Admin accounts are created only by a deliberate bootstrap operation.
- Candidate data must be visible only to the candidate and HR/Admin actors authorized for the relevant company/application. Review and extend every query before production.
- Define retention, deletion, data-subject request, backup encryption and breach-response procedures before onboarding real people.
