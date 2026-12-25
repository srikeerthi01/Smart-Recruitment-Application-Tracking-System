
import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { authenticate, allowRoles } from '../middleware/auth.js';
import { writeAuditLog } from '../services/audit.js';

const router = Router();

const uuidSchema = z.string().uuid();

const jobSchema = z.object({
  title: z.string().trim().min(3).max(160),
  department: z.string().trim().max(100).optional(),
  location: z.string().trim().max(160),
  employmentType: z.enum([
    'Full-time',
    'Part-time',
    'Contract',
    'Internship'
  ]),
  description: z.string().trim().min(30).max(12000),
  requirements: z.array(
    z.string().trim().min(2).max(300)
  ).min(1).max(30),
  salaryMin: z.number().int().nonnegative().optional(),
  salaryMax: z.number().int().positive().optional(),
  currency: z.string().length(3).default('INR'),
  applicationDeadline: z.string().date().optional()
});

// Public: Get published jobs
router.get('/', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT
        j.id,
        j.title,
        j.department,
        j.location,
        j.employment_type,
        j.description,
        j.requirements,
        j.salary_min,
        j.salary_max,
        j.currency,
        j.application_deadline,
        j.created_at,
        c.name AS company_name
       FROM jobs j
       JOIN companies c ON c.id = j.company_id
       WHERE j.status = 'published'
         AND (
           j.application_deadline IS NULL
           OR j.application_deadline >= CURRENT_DATE
         )
       ORDER BY j.created_at DESC`
    );

    return res.json({ jobs: rows });
  } catch (error) {
    next(error);
  }
});

// Create a job
router.post(
  '/',
  authenticate,
  allowRoles('hr', 'admin'),
  async (req, res, next) => {
    try {
      const d = jobSchema.parse(req.body);

      if (req.user.role === 'hr' && !req.user.company_id) {
        return res.status(403).json({
          error: 'HR account is not assigned to a company.'
        });
      }

      const companyId =
        req.user.role === 'admin'
          ? req.body.companyId
          : req.user.company_id;

      if (!companyId) {
        return res.status(400).json({
          error: 'Company is required.'
        });
      }

      if (!uuidSchema.safeParse(companyId).success) {
        return res.status(400).json({
          error: 'Invalid company ID.'
        });
      }

      if (
        d.salaryMin !== undefined &&
        d.salaryMax !== undefined &&
        d.salaryMin > d.salaryMax
      ) {
        return res.status(400).json({
          error: 'Minimum salary cannot exceed maximum salary.'
        });
      }

      const { rows } = await query(
        `INSERT INTO jobs (
          company_id,
          created_by,
          title,
          department,
          location,
          employment_type,
          description,
          requirements,
          salary_min,
          salary_max,
          currency,
          application_deadline,
          status
        )
        VALUES (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'draft'
        )
        RETURNING *`,
        [
          companyId,
          req.user.id,
          d.title,
          d.department || null,
          d.location,
          d.employmentType,
          d.description,
          d.requirements,
          d.salaryMin ?? null,
          d.salaryMax ?? null,
          d.currency,
          d.applicationDeadline || null
        ]
      );

      const job = rows[0];

      await writeAuditLog({
        actorId: req.user.id,
        action: 'job_created',
        entityType: 'job',
        entityId: job.id,
        ipAddress: req.ip,
        metadata: {
          title: job.title,
          companyId
        }
      });

      return res.status(201).json({ job });
    } catch (error) {
      next(error);
    }
  }
);

// HR/Admin: Manage jobs
router.get(
  '/manage',
  authenticate,
  allowRoles('hr', 'admin'),
  async (req, res, next) => {
    try {
      const { rows } = await query(
        `SELECT j.*, c.name AS company_name
         FROM jobs j
         JOIN companies c ON c.id = j.company_id
         WHERE ($1 = 'admin' OR j.company_id = $2)
         ORDER BY j.created_at DESC`,
        [req.user.role, req.user.company_id]
      );

      return res.json({ jobs: rows });
    } catch (error) {
      next(error);
    }
  }
);

// Update job details
router.patch(
  '/:id',
  authenticate,
  allowRoles('hr', 'admin'),
  async (req, res, next) => {
    try {
      const validId = uuidSchema.safeParse(req.params.id);

      if (!validId.success) {
        return res.status(400).json({
          error: 'Invalid job ID.'
        });
      }

      const d = jobSchema.partial().parse(req.body);

      if (
        d.salaryMin !== undefined &&
        d.salaryMax !== undefined &&
        d.salaryMin > d.salaryMax
      ) {
        return res.status(400).json({
          error: 'Minimum salary cannot exceed maximum salary.'
        });
      }

      const { rows } = await query(
        `UPDATE jobs
         SET
           title = COALESCE($1, title),
           department = COALESCE($2, department),
           location = COALESCE($3, location),
           employment_type = COALESCE($4, employment_type),
           description = COALESCE($5, description),
           requirements = COALESCE($6, requirements),
           salary_min = COALESCE($7, salary_min),
           salary_max = COALESCE($8, salary_max),
           application_deadline = COALESCE($9, application_deadline),
           updated_at = NOW()
         WHERE id = $10
           AND ($11 = 'admin' OR company_id = $12)
         RETURNING *`,
        [
          d.title ?? null,
          d.department ?? null,
          d.location ?? null,
          d.employmentType ?? null,
          d.description ?? null,
          d.requirements ?? null,
          d.salaryMin ?? null,
          d.salaryMax ?? null,
          d.applicationDeadline ?? null,
          validId.data,
          req.user.role,
          req.user.company_id
        ]
      );

      if (!rows[0]) {
        return res.status(404).json({
          error: 'Job not found or access denied.'
        });
      }

      await writeAuditLog({
        actorId: req.user.id,
        action: 'job_updated',
        entityType: 'job',
        entityId: rows[0].id,
        ipAddress: req.ip,
        metadata: {
          updatedFields: Object.keys(d)
        }
      });

      return res.json({ job: rows[0] });
    } catch (error) {
      next(error);
    }
  }
);

// Change job status
router.patch(
  '/:id/status',
  authenticate,
  allowRoles('hr', 'admin'),
  async (req, res, next) => {
    try {
      const validId = uuidSchema.safeParse(req.params.id);

      if (!validId.success) {
        return res.status(400).json({
          error: 'Invalid job ID.'
        });
      }

      const status = z.enum([
        'published',
        'closed',
        'archived'
      ]).parse(req.body.status);

      const { rows } = await query(
        `UPDATE jobs
         SET status = $1, updated_at = NOW()
         WHERE id = $2
           AND ($3 = 'admin' OR company_id = $4)
         RETURNING id, title, status`,
        [
          status,
          validId.data,
          req.user.role,
          req.user.company_id
        ]
      );

      if (!rows[0]) {
        return res.status(404).json({
          error: 'Job not found or access denied.'
        });
      }

      await writeAuditLog({
        actorId: req.user.id,
        action: `job_${status}`,
        entityType: 'job',
        entityId: rows[0].id,
        ipAddress: req.ip,
        metadata: {
          title: rows[0].title,
          status
        }
      });

      return res.json({ job: rows[0] });
    } catch (error) {
      next(error);
    }
  }
);

// Publish a job
router.patch(
  '/:id/publish',
  authenticate,
  allowRoles('hr', 'admin'),
  async (req, res, next) => {
    try {
      const validId = uuidSchema.safeParse(req.params.id);

      if (!validId.success) {
        return res.status(400).json({
          error: 'Invalid job ID.'
        });
      }

      const { rows } = await query(
        `UPDATE jobs
         SET status = 'published', updated_at = NOW()
         WHERE id = $1
           AND ($2 = 'admin' OR company_id = $3)
         RETURNING id, title, status`,
        [
          validId.data,
          req.user.role,
          req.user.company_id
        ]
      );

      if (!rows[0]) {
        return res.status(404).json({
          error: 'Job not found or access denied.'
        });
      }

      await writeAuditLog({
        actorId: req.user.id,
        action: 'job_published',
        entityType: 'job',
        entityId: rows[0].id,
        ipAddress: req.ip,
        metadata: {
          title: rows[0].title
        }
      });

      return res.json({ job: rows[0] });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
