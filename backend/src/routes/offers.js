
import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { authenticate, allowRoles } from '../middleware/auth.js';
import { sendMail } from '../services/email.js';

const router = Router();

// GET: View offers based on user role
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT
        o.id,
        o.job_title,
        o.salary_amount,
        o.currency,
        o.joining_date,
        o.status,
        o.issued_at,
        cu.full_name AS candidate_name
       FROM offer_records o
       JOIN applications a ON a.id = o.application_id
       JOIN jobs j ON j.id = a.job_id
       JOIN candidate_profiles cp ON cp.id = a.candidate_id
       JOIN users cu ON cu.id = cp.user_id
       WHERE (
         $1 = 'admin'
         OR ($1 = 'hr' AND j.company_id = $2)
         OR ($1 = 'candidate' AND cu.id = $3)
       )
       ORDER BY o.created_at DESC`,
      [req.user.role, req.user.company_id, req.user.id]
    );

    res.json({ offers: rows });
  } catch (e) {
    next(e);
  }
});

// POST: HR/Admin issues an offer
router.post('/', authenticate, allowRoles('hr', 'admin'), async (req, res, next) => {
  try {
    const d = z.object({
      applicationId: z.string().uuid(),
      salaryAmount: z.number().int().positive(),
      currency: z.string().length(3).default('INR'),
      joiningDate: z.string().date().optional()
    }).parse(req.body);

    const app = await query(
      `SELECT
        a.id,
        a.status,
        j.company_id,
        j.title,
        cu.email
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       JOIN candidate_profiles cp ON cp.id = a.candidate_id
       JOIN users cu ON cu.id = cp.user_id
       WHERE a.id = $1`,
      [d.applicationId]
    );

    if (
      !app.rowCount ||
      (req.user.role === 'hr' &&
        app.rows[0].company_id !== req.user.company_id)
    ) {
      return res.status(404).json({ error: 'Application not found.' });
    }

    if (app.rows[0].status !== 'Offered') {
      return res.status(409).json({
        error: 'Move the application to Offered before issuing an offer.'
      });
    }

    const { rows } = await query(
      `INSERT INTO offer_records
       (application_id, created_by, job_title, salary_amount,
        currency, joining_date, status, issued_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'issued', NOW())
       RETURNING *`,
      [
        d.applicationId,
        req.user.id,
        app.rows[0].title,
        d.salaryAmount,
        d.currency,
        d.joiningDate || null
      ]
    );

    const delivery = await sendMail({
      to: app.rows[0].email,
      subject: 'You have received an offer',
      text: `An offer for ${app.rows[0].title} is available in your candidate portal.`
    });

    await query(
      `INSERT INTO notification_events
       (user_id, company_id, channel, event_type, payload,
        delivery_status, attempts, delivered_at)
       SELECT
        cp.user_id,
        j.company_id,
        'email',
        'offer_issued',
        $2,
        $3,
        1,
        $4
       FROM applications a
       JOIN candidate_profiles cp ON cp.id = a.candidate_id
       JOIN jobs j ON j.id = a.job_id
       WHERE a.id = $1`,
      [
        d.applicationId,
        JSON.stringify({ offerId: rows[0].id }),
        delivery.delivered ? 'delivered' : 'simulated',
        delivery.delivered ? new Date() : null
      ]
    );

    res.status(201).json({
      offer: rows[0],
      emailMode: delivery.mode
    });
  } catch (e) {
    next(e);
  }
});

// PATCH: Candidate accepts or declines an offer
router.patch('/:id/respond', authenticate, allowRoles('candidate'), async (req, res, next) => {
  try {
    const status = z.enum(['accepted', 'declined']).parse(req.body.status);

    const { rows } = await query(
      `UPDATE offer_records o
       SET status = $1, responded_at = NOW()
       FROM applications a
       JOIN candidate_profiles cp ON cp.id = a.candidate_id
       WHERE o.application_id = a.id
         AND cp.user_id = $2
         AND o.id = $3
         AND o.status = 'issued'
       RETURNING o.id, o.application_id, o.status, o.responded_at`,
      [status, req.user.id, req.params.id]
    );

    if (!rows[0]) {
      return res.status(404).json({
        error: 'Offer not found or no longer available.'
      });
    }

    const nextApplicationStatus =
      status === 'accepted' ? 'Hired' : 'Declined';

    const previous = await query(
      'SELECT status FROM applications WHERE id = $1',
      [rows[0].application_id]
    );

    await query(
      'UPDATE applications SET status = $1, updated_at = NOW() WHERE id = $2',
      [nextApplicationStatus, rows[0].application_id]
    );

    await query(
      `INSERT INTO application_stage_history
       (application_id, from_stage, to_stage, changed_by)
       VALUES ($1, $2, $3, $4)`,
      [
        rows[0].application_id,
        previous.rows[0].status,
        nextApplicationStatus,
        req.user.id
      ]
    );

    res.json({ offer: rows[0] });
  } catch (e) {
    next(e);
  }
});

export default router;
