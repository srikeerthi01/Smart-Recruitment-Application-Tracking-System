
import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { authenticate, allowRoles } from '../middleware/auth.js';
import { writeAuditLog } from '../services/audit.js';

const router = Router();

const uuidSchema = z.string().uuid();

const decisionSchema = z.object({
  action: z.enum(['approved', 'rejected'])
});

// Admin dashboard overview
router.get(
  '/overview',
  authenticate,
  allowRoles('admin'),
  async (req, res, next) => {
    try {
      const [users, jobs, apps, hr] = await Promise.all([
        query(`SELECT role, COUNT(*)::int AS count
               FROM users GROUP BY role`),

        query(`SELECT status, COUNT(*)::int AS count
               FROM jobs GROUP BY status`),

        query(`SELECT status, COUNT(*)::int AS count
               FROM applications GROUP BY status`),

        query(`SELECT COUNT(*)::int AS count
               FROM users
               WHERE role = 'hr'
               AND hr_approval_status = 'pending'`)
      ]);

      res.json({
        users: users.rows,
        jobs: jobs.rows,
        applications: apps.rows,
        pendingHrApprovals: hr.rows[0].count
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get pending HR requests
router.get(
  '/hr-requests',
  authenticate,
  allowRoles('admin'),
  async (req, res, next) => {
    try {
      const { rows } = await query(
        `SELECT
          u.id,
          u.full_name,
          u.email,
          u.phone,
          u.employee_id,
          u.job_title,
          u.department,
          c.name AS company_name,
          u.created_at
         FROM users u
         LEFT JOIN companies c ON c.id = u.company_id
         WHERE u.role = 'hr'
           AND u.hr_approval_status = 'pending'
         ORDER BY u.created_at ASC`
      );

      res.json({ requests: rows });
    } catch (error) {
      next(error);
    }
  }
);

// Approve or reject HR requests
router.patch(
  '/hr-requests/:id',
  authenticate,
  allowRoles('admin'),
  async (req, res, next) => {
    try {
      const validId = uuidSchema.safeParse(req.params.id);

      if (!validId.success) {
        return res.status(400).json({
          error: 'Invalid HR request ID.'
        });
      }

      const parsed = decisionSchema.safeParse(req.body);

      if (!parsed.success) {
        return res.status(400).json({
          error: 'Action must be approved or rejected.'
        });
      }

      const { action } = parsed.data;

      const { rows } = await query(
        `UPDATE users
         SET hr_approval_status = $1,
             is_active = ($1 = 'approved')
         WHERE id = $2
           AND role = 'hr'
           AND hr_approval_status = 'pending'
         RETURNING id, full_name, email, hr_approval_status, is_active`,
        [action, validId.data]
      );

      if (!rows[0]) {
        return res.status(404).json({
          error: 'Pending HR request not found or already processed.'
        });
      }

      // Record the Admin action
      await writeAuditLog({
        actorId: req.user.id,
        action: `hr_request_${action}`,
        entityType: 'user',
        entityId: rows[0].id,
        ipAddress: req.ip,
        metadata: {
          decision: action,
          targetEmail: rows[0].email
        }
      });

      return res.json({
        message: `HR request ${action} successfully.`,
        request: rows[0]
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
