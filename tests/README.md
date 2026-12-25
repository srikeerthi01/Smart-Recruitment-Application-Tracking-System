# Test plan

Automate at minimum:
- Registration rejects malformed email, weak password and missing HR employee/company details.
- Unverified candidate cannot log in; pending HR cannot log in; approved HR can log in.
- Candidate cannot access Admin/HR endpoints or another candidate's profile/application/resume.
- HR cannot read or mutate another company's jobs, applicants, interviews or offers.
- Admin-only HR approval endpoint rejects HR and Candidate roles.
- Application transitions reject skipped/invalid transitions and record history.
- Resume upload rejects oversized files, unsupported extensions/MIME types and invalid file signatures.
- Resume download denies unrelated candidates and unrelated companies.
- Interview and offer APIs enforce company/candidate ownership.
- Notification metrics distinguish SMTP delivery from simulated mode.

Run backend tests with `npm test --prefix backend`. Browser E2E tests should be added with Playwright before final evaluation.
