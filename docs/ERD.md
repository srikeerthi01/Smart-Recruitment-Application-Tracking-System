# Entity relationship diagram

```mermaid
erDiagram
  COMPANIES ||--o{ USERS : employs
  COMPANIES ||--o{ JOBS : publishes
  USERS ||--o| CANDIDATE_PROFILES : owns
  USERS ||--o{ JOBS : creates
  CANDIDATE_PROFILES ||--o{ RESUME_FILES : uploads
  CANDIDATE_PROFILES ||--o{ APPLICATIONS : submits
  JOBS ||--o{ APPLICATIONS : receives
  APPLICATIONS ||--o{ APPLICATION_STAGE_HISTORY : records
  USERS ||--o{ APPLICATION_STAGE_HISTORY : changes
  APPLICATIONS ||--o{ INTERVIEW_EVENTS : schedules
  INTERVIEW_EVENTS ||--o{ INTERVIEW_FEEDBACK : receives
  USERS ||--o{ INTERVIEW_FEEDBACK : reviews
  APPLICATIONS ||--o| OFFER_RECORDS : may_receive
  OFFER_RECORDS ||--o{ ONBOARDING_TASKS : contains
  USERS ||--o{ NOTIFICATION_EVENTS : receives
  USERS ||--o{ REFRESH_SESSIONS : authenticates
  USERS ||--o{ AUDIT_LOGS : performs
```

See `database/migrations/001_initial_schema.sql` for primary/foreign keys, enums, constraints, indexes and timestamps.
