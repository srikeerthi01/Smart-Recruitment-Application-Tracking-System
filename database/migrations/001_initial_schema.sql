CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TYPE user_role AS ENUM ('admin','hr','candidate');
CREATE TYPE job_status AS ENUM ('draft','published','closed','archived');
CREATE TYPE application_status AS ENUM ('Applied','Screening','Interview','Selected','Offered','Hired','Rejected','Declined');
CREATE TYPE offer_status AS ENUM ('draft','issued','accepted','declined','withdrawn');
CREATE TABLE companies (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name VARCHAR(160) NOT NULL, website TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE TABLE users (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), email VARCHAR(254) NOT NULL UNIQUE, password_hash TEXT NOT NULL,
 full_name VARCHAR(120) NOT NULL, phone VARCHAR(20), role user_role NOT NULL DEFAULT 'candidate',
 company_id UUID REFERENCES companies(id) ON DELETE RESTRICT, is_active BOOLEAN NOT NULL DEFAULT TRUE,
 email_verified BOOLEAN NOT NULL DEFAULT FALSE,
 hr_approval_status VARCHAR(16) NOT NULL DEFAULT 'not_required' CHECK (hr_approval_status IN ('not_required','pending','approved','rejected')),
 mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE, last_login_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), CHECK ((role='hr' AND hr_approval_status IN ('pending','approved','rejected')) OR (role<>'hr' AND hr_approval_status='not_required'))
);
CREATE INDEX users_company_role_idx ON users(company_id,role);
CREATE TABLE email_verification_tokens (id UUID PRIMARY KEY DEFAULT gen_random_uuid(),user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,token_hash TEXT NOT NULL UNIQUE,expires_at TIMESTAMPTZ NOT NULL,consumed_at TIMESTAMPTZ,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE TABLE refresh_sessions (id UUID PRIMARY KEY DEFAULT gen_random_uuid(),user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,token_hash TEXT NOT NULL UNIQUE,expires_at TIMESTAMPTZ NOT NULL,revoked_at TIMESTAMPTZ,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE TABLE candidate_profiles (id UUID PRIMARY KEY DEFAULT gen_random_uuid(),user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,phone VARCHAR(20),headline VARCHAR(180),location VARCHAR(160),education JSONB NOT NULL DEFAULT '[]',skills TEXT[] NOT NULL DEFAULT '{}',years_experience NUMERIC(4,1) NOT NULL DEFAULT 0,portfolio_url TEXT,resume_file_id UUID,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE TABLE jobs (id UUID PRIMARY KEY DEFAULT gen_random_uuid(),company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,title VARCHAR(160) NOT NULL,department VARCHAR(100),location VARCHAR(160) NOT NULL,employment_type VARCHAR(30) NOT NULL,description TEXT NOT NULL,requirements TEXT[] NOT NULL DEFAULT '{}',salary_min BIGINT,salary_max BIGINT,currency CHAR(3) NOT NULL DEFAULT 'INR',application_deadline DATE,status job_status NOT NULL DEFAULT 'draft',created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),CHECK(salary_min IS NULL OR salary_max IS NULL OR salary_max>=salary_min));
CREATE INDEX jobs_public_idx ON jobs(status,created_at DESC);
CREATE TABLE applications (id UUID PRIMARY KEY DEFAULT gen_random_uuid(),job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE RESTRICT,candidate_id UUID NOT NULL REFERENCES candidate_profiles(id) ON DELETE RESTRICT,status application_status NOT NULL DEFAULT 'Applied',cover_letter TEXT,expected_salary BIGINT,notice_period VARCHAR(100),applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),UNIQUE(job_id,candidate_id));
CREATE INDEX applications_job_status_idx ON applications(job_id,status);
CREATE TABLE resume_files (id UUID PRIMARY KEY DEFAULT gen_random_uuid(),candidate_id UUID NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,original_name VARCHAR(255) NOT NULL,storage_name TEXT NOT NULL UNIQUE,mime_type VARCHAR(100) NOT NULL,size_bytes BIGINT NOT NULL,sha256 CHAR(64) NOT NULL,uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),deleted_at TIMESTAMPTZ);
ALTER TABLE candidate_profiles ADD CONSTRAINT candidate_resume_fk FOREIGN KEY(resume_file_id) REFERENCES resume_files(id) ON DELETE SET NULL;
CREATE TABLE application_stage_history (id UUID PRIMARY KEY DEFAULT gen_random_uuid(),application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,from_stage application_status,to_stage application_status NOT NULL,changed_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),note TEXT);
CREATE TABLE interview_events (id UUID PRIMARY KEY DEFAULT gen_random_uuid(),application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,created_by UUID NOT NULL REFERENCES users(id),scheduled_at TIMESTAMPTZ NOT NULL,duration_minutes INT NOT NULL DEFAULT 45 CHECK(duration_minutes BETWEEN 15 AND 240),mode VARCHAR(20) NOT NULL CHECK(mode IN ('online','onsite','phone')),meeting_url TEXT,location TEXT,status VARCHAR(20) NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','rescheduled','cancelled','completed')),created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE TABLE interview_feedback (id UUID PRIMARY KEY DEFAULT gen_random_uuid(),interview_id UUID NOT NULL REFERENCES interview_events(id) ON DELETE CASCADE,reviewer_id UUID NOT NULL REFERENCES users(id),rating INT CHECK(rating BETWEEN 1 AND 5),feedback TEXT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),UNIQUE(interview_id,reviewer_id));
CREATE TABLE offer_records (id UUID PRIMARY KEY DEFAULT gen_random_uuid(),application_id UUID NOT NULL UNIQUE REFERENCES applications(id) ON DELETE RESTRICT,created_by UUID NOT NULL REFERENCES users(id),job_title VARCHAR(160) NOT NULL,salary_amount BIGINT NOT NULL,currency CHAR(3) NOT NULL DEFAULT 'INR',joining_date DATE,status offer_status NOT NULL DEFAULT 'draft',document_storage_name TEXT,issued_at TIMESTAMPTZ,responded_at TIMESTAMPTZ,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE TABLE onboarding_tasks (id UUID PRIMARY KEY DEFAULT gen_random_uuid(),offer_id UUID NOT NULL REFERENCES offer_records(id) ON DELETE CASCADE,title VARCHAR(180) NOT NULL,description TEXT,due_date DATE,completed_at TIMESTAMPTZ,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE TABLE notification_events (id UUID PRIMARY KEY DEFAULT gen_random_uuid(),user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,channel VARCHAR(20) NOT NULL CHECK(channel IN ('in_app','email')),event_type VARCHAR(80) NOT NULL,payload JSONB NOT NULL DEFAULT '{}',delivery_status VARCHAR(20) NOT NULL DEFAULT 'queued' CHECK(delivery_status IN ('queued','delivered','failed','simulated')),attempts INT NOT NULL DEFAULT 0,last_error TEXT,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),delivered_at TIMESTAMPTZ);
CREATE TABLE audit_logs (id UUID PRIMARY KEY DEFAULT gen_random_uuid(),actor_id UUID REFERENCES users(id) ON DELETE SET NULL,action VARCHAR(100) NOT NULL,entity_type VARCHAR(80) NOT NULL,entity_id UUID,ip_address INET,metadata JSONB NOT NULL DEFAULT '{}',created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE INDEX audit_logs_created_idx ON audit_logs(created_at DESC);
ALTER TABLE users ADD COLUMN employee_id VARCHAR(80);
ALTER TABLE users ADD COLUMN job_title VARCHAR(120);
ALTER TABLE users ADD COLUMN department VARCHAR(100);
CREATE UNIQUE INDEX users_employee_id_unique ON users(employee_id) WHERE employee_id IS NOT NULL;
ALTER TABLE notification_events ADD COLUMN company_id UUID REFERENCES companies(id) ON DELETE SET NULL;
CREATE INDEX notification_company_created_idx ON notification_events(company_id,created_at DESC);
