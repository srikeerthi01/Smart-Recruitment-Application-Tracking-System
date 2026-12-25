# Four-week implementation plan — ATS

This plan follows Project 1, pages 3–4 of the supplied requirements.

## Week 1 — Requirements, architecture and core data model
- Confirm Admin, HR and Candidate journeys; define routes and permission matrix.
- Set up React/Vite, Express, PostgreSQL, environment configuration and test harness.
- Apply initial migration and build authentication foundations.
- Deliver: requirements, wireframes, ER model, permission matrix, migrations, project skeleton and setup instructions.

## Week 2 — Job posting, candidate applications and pipeline
- Implement job listing/detail, job management, candidate profile and resume upload.
- Enforce server-side validation and private file handling.
- Implement application submission, stage transitions, search/filter and pagination.
- Deliver: job/application workflow, validated uploads, candidate search, pipeline UI and API tests.

## Week 3 — Interviews, notifications and offer letters
- Implement interview create/schedule/reschedule/cancel and candidate/HR views.
- Configure SMTP and notification event delivery status/retry handling.
- Generate offer documents from approved templates and record draft/issued/accepted/declined.
- Deliver: interview workflow, notification service, offer generation, activity log and integration tests.

## Week 4 — Analytics, security hardening and deployment
- Build hiring analytics with explicit denominators, cohorts, date filters and empty states.
- Review authentication, authorization, upload limits, file access, validation, secrets and error handling.
- Test role boundaries and candidate data isolation end-to-end.
- Deliver: Admin/HR analytics, test report, deployed demo or deployment guide, README, synthetic data and final presentation.
