# REST API outline

Base path: `/api`.

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/auth/register` | Public | Candidate/HR registration |
| POST | `/auth/verify-email` | Public token | Verify email |
| POST | `/auth/login` | Public, rate limited | Sign in |
| POST | `/auth/logout` | Authenticated | Revoke refresh session and clear cookies |
| GET | `/auth/me` | Authenticated | Current identity |
| GET | `/jobs` | Public | Published jobs |
| POST | `/jobs` | HR/Admin | Create job |
| PATCH | `/jobs/:id` | HR/Admin | Edit job |
| PATCH | `/jobs/:id/status` | HR/Admin | Publish, close or archive job |
| GET | `/jobs/manage` | HR/Admin | Company-scoped job management |
| PATCH | `/jobs/:id/publish` | HR/Admin | Publish job (shortcut) |
| POST | `/applications` | Candidate | Apply to job |
| GET | `/applications/mine` | Candidate | Own applications |
| GET | `/applications` | HR/Admin | Company-scoped pipeline |
| PATCH | `/applications/:id/status` | HR/Admin | Controlled stage transition |
| GET/PUT | `/profile/candidate` | Candidate | Own profile |
| POST | `/resumes` | Candidate | Secure resume upload |
| GET | `/resumes/:id` | Authorized owner/HR/Admin | Controlled resume download |
| GET/POST | `/interviews` | Authenticated / HR/Admin | List and schedule interviews |
| PATCH | `/interviews/:id/cancel` | HR/Admin | Cancel interview |
| GET/POST | `/offers` | Authenticated / HR/Admin | List and issue offers |
| PATCH | `/offers/:id/respond` | Candidate | Accept/decline own offer |
| GET | `/admin/overview` | Admin | Aggregate platform metrics |
| GET | `/admin/hr-requests` | Admin | Pending HR approvals |
| PATCH | `/admin/hr-requests/:id` | Admin | Approve/reject HR |
| GET | `/analytics?from=YYYY-MM-DD&to=YYYY-MM-DD` | HR/Admin | Scoped hiring KPIs and definitions |
