
import { Router } from 'express';
import { z } from 'zod';
import { query, pool } from '../db.js';
import { authenticate, allowRoles } from '../middleware/auth.js';
import { applicationTransitions } from '../domain/applicationTransitions.js';
import { writeAuditLog } from '../services/audit.js';

const router = Router();

const applySchema = z.object({
  jobId: z.string().uuid(),
  coverLetter: z.string().max(5000).optional(),
  expectedSalary: z.number().int().positive().optional(),
  noticePeriod: z.string().max(100).optional()
});

// Candidate applies for a job
router.post('/', authenticate, allowRoles('candidate'), async (req, res, next) => {
  try {
    const d = applySchema.parse(req.body);

    const profile = await query(
      'SELECT id, resume_file_id FROM candidate_profiles WHERE user_id=$1',
      [req.user.id]
    );

    if (!profile.rowCount) {
      return res.status(400).json({ error: 'Complete your candidate profile before applying.' });
    }

    if (!profile.rows[0].resume_file_id) {
      return res.status(400).json({ error: 'Upload a valid resume before applying.' });
    }

    const job = await query(
      `SELECT id FROM jobs
       WHERE id=$1 AND status='published'
       AND (application_deadline IS NULL OR application_deadline>=CURRENT_DATE)`,
      [d.jobId]
    );

    if (!job.rowCount) {
      return res.status(404).json({ error: 'This job is not accepting applications.' });
    }

    const { rows } = await query(
      `INSERT INTO applications
       (job_id,candidate_id,cover_letter,expected_salary,notice_period)
       VALUES($1,$2,$3,$4,$5)
       RETURNING id,status,applied_at`,
      [d.jobId, profile.rows[0].id, d.coverLetter || null, d.expectedSalary ?? null, d.noticePeriod || null]
    );

    await query(
      `INSERT INTO application_stage_history
       (application_id,to_stage,changed_by)
       VALUES($1,'Applied',$2)`,
      [rows[0].id, req.user.id]
    );

    return res.status(201).json({ application: rows[0] });
  } catch (e) {
    if (e.code === '23505') {
      return res.status(409).json({ error: 'You have already applied for this job.' });
    }
    next(e);
  }
});

// Candidate views own applications
router.get('/mine', authenticate, allowRoles('candidate'), async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT a.id,a.status,a.applied_at,j.title,j.location,
       j.employment_type,c.name AS company_name
       FROM applications a
       JOIN candidate_profiles cp ON cp.id=a.candidate_id
       JOIN jobs j ON j.id=a.job_id
       JOIN companies c ON c.id=j.company_id
       WHERE cp.user_id=$1
       ORDER BY a.applied_at DESC`,
      [req.user.id]
    );

    return res.json({ applications: rows });
  } catch (e) {
    next(e);
  }
});

// HR/Admin views applications
router.get('/', authenticate, allowRoles('hr', 'admin'), async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT a.id,a.status,a.applied_at,j.title,
       u.full_name AS candidate_name,cp.headline,
       cp.years_experience,u.email
       FROM applications a
       JOIN jobs j ON j.id=a.job_id
       JOIN candidate_profiles cp ON cp.id=a.candidate_id
       JOIN users u ON u.id=cp.user_id
       WHERE ($1='admin' OR j.company_id=$2)
       ORDER BY a.applied_at DESC`,
      [req.user.role, req.user.company_id]
    );

    return res.json({ applications: rows });
  } catch (e) {
    next(e);
  }
});

// HR/Admin updates application status
router.patch('/:id/status', authenticate, allowRoles('hr', 'admin'), async (req, res, next) => {
  const client = await pool.connect();

  try {
    const id = z.string().uuid().parse(req.params.id);
    const status = z.enum([
      'Screening', 'Interview', 'Selected',
      'Offered', 'Hired', 'Rejected', 'Declined'
    ]).parse(req.body.status);

    await client.query('BEGIN');

    const current = await client.query(
      `SELECT a.status,j.company_id
       FROM applications a
       JOIN jobs j ON j.id=a.job_id
       WHERE a.id=$1
       FOR UPDATE OF a`,
      [id]
    );

    if (
      !current.rowCount ||
      (req.user.role === 'hr' && current.rows[0].company_id !== req.user.company_id)
    ) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Application not found.' });
    }

    const previousStatus = current.rows[0].status;

    if (!applicationTransitions[previousStatus]?.includes(status)) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        error: `Transition from ${previousStatus} to ${status} is not allowed.`
      });
    }

    const updated = await client.query(
      `UPDATE applications
       SET status=$1,updated_at=NOW()
       WHERE id=$2
       RETURNING id,status`,
      [status, id]
    );

    await client.query(
      `INSERT INTO application_stage_history
       (application_id,from_stage,to_stage,changed_by)
       VALUES($1,$2,$3,$4)`,
      [id, previousStatus, status, req.user.id]
    );

    await client.query('COMMIT');

    // Audit after successful transaction
    await writeAuditLog({
      actorId: req.user.id,
      action: 'application_status_changed',
      entityType: 'application',
      entityId: id,
      ipAddress: req.ip,
      metadata: { from: previousStatus, to: status }
    });

    return res.json({ application: updated.rows[0] });

  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    next(e);
  } finally {
    client.release();
  }
});

export default router;
