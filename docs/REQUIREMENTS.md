# ATS requirements baseline

**Industry:** HR Tech / SaaS. This document preserves the first-project scope in the supplied Web Development PDF, pages 1–5.

## Problem
Recruitment teams manage job posts, resumes, interviews and offers across disconnected tools. The ATS centralizes the lifecycle from job publication through offer and onboarding, enforces role-based access, and records application-stage history.

## Objectives
- Separate Admin, HR and Candidate dashboards with server-side permissions.
- Authorized job create/edit/publish/close/archive operations and validated candidate applications.
- Track Applied → Screening → Interview → Selected → Offered with controlled transitions and audit trail.
- Interview scheduling and email notifications with delivery status and retry handling where feasible.
- Template-based offer letters, offer states and onboarding tasks.
- Hiring analytics: openings, applications, stage conversion, time-to-hire where dates exist, offer acceptance where captured.
- Protect resumes and personal information; validate inputs and test auth, authorization and uploads.

## Roles and user journeys
- Admin: bootstrap/login, review HR identity and company requests, manage roles and platform configuration, view aggregate hiring activity.
- HR: register with employee/company identity, verify email, await admin approval, create/publish jobs, review applicants for its company, progress candidates, schedule interviews, issue offers and track onboarding.
- Candidate: register, verify email, complete professional profile, upload resume, discover jobs, apply, track stages, view interviews and respond to offers.

## Data and privacy assumptions
The demo uses synthetic records only. Production candidate/employee data must be entered by authorized users after verification and must not be copied into a public repository. Collect only fields needed for recruitment. Resume binaries stay in private storage; PostgreSQL stores metadata and a controlled storage key. Define retention and deletion policy before production.
