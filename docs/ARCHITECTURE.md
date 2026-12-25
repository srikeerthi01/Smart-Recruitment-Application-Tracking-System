# Architecture and trust boundaries

```text
Browser (React)
  └── HTTPS + HttpOnly/SameSite session cookies
      └── Express REST API
          ├── Authentication middleware (verify token + active/verified user)
          ├── Role middleware (Admin / HR / Candidate)
          ├── Zod request validation
          ├── Parameterized PostgreSQL queries
          ├── Private resume storage (never static/public)
          └── SMTP adapter (real SMTP or explicitly simulated mode)
```

## Roles
- **Admin:** platform-wide user/role governance, HR approval, system-level reporting.
- **HR:** company-scoped jobs, applicants, interviews, feedback, offers and onboarding.
- **Candidate:** own profile, own resumes, own applications, own interviews and offers.

## Security invariants
1. Frontend navigation is convenience only; API/data access is authoritative.
2. HR data operations must be constrained to the HR user's company ID.
3. Candidate operations must be constrained to the authenticated user's candidate profile.
4. Resume bytes are private; downloads require an authorization-checked API request.
5. Passwords are never stored in plaintext; verification tokens are stored as hashes.
6. No real credentials, resumes or production records are committed to source control.

The initial code is an engineering baseline. Perform a formal threat model, penetration test, privacy review and authorization test suite before production use.
