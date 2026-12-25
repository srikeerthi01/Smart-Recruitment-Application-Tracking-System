
import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { authenticate, allowRoles } from '../middleware/auth.js';

const router = Router();

const dateSchema = z.object({
  from: z.string().date().optional(),
  to: z.string().date().optional()
});

router.get(
  '/',
  authenticate,
  allowRoles('admin', 'hr'),
  async (req, res, next) => {
    try {
      const parsed = dateSchema.safeParse(req.query);

      if (!parsed.success) {
        return res.status(400).json({
          error: 'Invalid date format. Use YYYY-MM-DD.'
        });
      }

      const from = parsed.data.from || '2000-01-01';
      const to = parsed.data.to || '2100-01-01';

      if (from > to) {
        return res.status(400).json({
          error: 'The from date must be on or before the to date.'
        });
      }

      // Admin sees all companies; HR sees only their company.
      const isAdmin = req.user.role === 'admin';
      const companyId = req.user.company_id;

      if (!isAdmin && !companyId) {
        return res.status(403).json({
          error: 'Your account is not associated with a company.'
        });
      }

      const params = [isAdmin, companyId, from, to];

      // Job statistics
      const jobs = await query(
        `SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (
            WHERE j.status = 'published'
          )::int AS published
         FROM jobs j
         WHERE ($1::boolean OR j.company_id = $2)
           AND j.created_at >= $3::date
           AND j.created_at < ($4::date + INTERVAL '1 day')`,
        params
      );

      // Applications grouped by current stage
      const stages = await query(
        `SELECT
          a.status,
          COUNT(*)::int AS count
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         WHERE ($1::boolean OR j.company_id = $2)
           AND a.applied_at >= $3::date
           AND a.applied_at < ($4::date + INTERVAL '1 day')
         GROUP BY a.status`,
        params
      );

      // Actual stage transitions
      const transitions = await query(
        `SELECT
          h.from_stage,
          h.to_stage,
          COUNT(DISTINCT h.application_id)::int AS count
         FROM application_stage_history h
         JOIN applications a ON a.id = h.application_id
         JOIN jobs j ON j.id = a.job_id
         WHERE ($1::boolean OR j.company_id = $2)
           AND h.changed_at >= $3::date
           AND h.changed_at < ($4::date + INTERVAL '1 day')
           AND h.from_stage IS NOT NULL
         GROUP BY h.from_stage, h.to_stage`,
        params
      );

      const transitionMap = Object.fromEntries(
        transitions.rows.map(row => [
          `${row.from_stage}->${row.to_stage}`,
          row.count
        ])
      );

      const transitionPairs = [
        ['Applied', 'Screening'],
        ['Screening', 'Interview'],
        ['Interview', 'Selected'],
        ['Selected', 'Offered'],
        ['Offered', 'Hired'],
        ['Offered', 'Declined']
      ];

      const pipelineTransitions = transitionPairs.map(
        ([from, to]) => ({
          from,
          to,
          count: transitionMap[`${from}->${to}`] || 0
        })
      );

      // Offer statistics
      const offers = await query(
        `SELECT
          COUNT(*)::int AS issued,
          COUNT(*) FILTER (
            WHERE o.status = 'accepted'
          )::int AS accepted,
          COUNT(*) FILTER (
            WHERE o.status = 'declined'
          )::int AS declined,
          AVG(
            EXTRACT(
              EPOCH FROM (o.responded_at - a.applied_at)
            ) / 86400
          ) FILTER (
            WHERE o.status = 'accepted'
              AND o.responded_at IS NOT NULL
          )::numeric(10,2) AS avg_days_to_accept
         FROM offer_records o
         JOIN applications a ON a.id = o.application_id
         JOIN jobs j ON j.id = a.job_id
         WHERE ($1::boolean OR j.company_id = $2)
           AND o.issued_at >= $3::date
           AND o.issued_at < ($4::date + INTERVAL '1 day')`,
        params
      );

      // Interview statistics
      const interviews = await query(
        `SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (
            WHERE i.status IN ('scheduled', 'rescheduled')
              AND i.scheduled_at IS NOT NULL
              AND i.created_by IS NOT NULL
          )::int AS valid_scheduled,
          COUNT(*) FILTER (
            WHERE i.status = 'cancelled'
          )::int AS cancelled
         FROM interview_events i
         JOIN applications a ON a.id = i.application_id
         JOIN jobs j ON j.id = a.job_id
         WHERE ($1::boolean OR j.company_id = $2)
           AND i.created_at >= $3::date
           AND i.created_at < ($4::date + INTERVAL '1 day')`,
        params
      );

      // Notification delivery statistics
      const notifications = await query(
        `SELECT
          COUNT(*)::int AS attempted,
          COUNT(*) FILTER (
            WHERE n.delivery_status = 'delivered'
          )::int AS delivered,
          COUNT(*) FILTER (
            WHERE n.delivery_status = 'simulated'
          )::int AS simulated,
          COUNT(*) FILTER (
            WHERE n.delivery_status = 'failed'
          )::int AS failed
         FROM notification_events n
         WHERE ($1::boolean OR n.company_id = $2)
           AND n.created_at >= $3::date
           AND n.created_at < ($4::date + INTERVAL '1 day')`,
        params
      );

      const offer = offers.rows[0];
      const interview = interviews.rows[0];
      const notification = notifications.rows[0];

      const totalApplications = stages.rows.reduce(
        (total, row) => total + row.count,
        0
      );

      res.json({
        period: {
          from,
          to
        },

        jobs: jobs.rows[0],

        applications: {
          total: totalApplications,
          byStage: stages.rows,
          completionRate: null,
          completionNote:
            'Application starts are not tracked; completed application count is reported.'
        },

        pipelineTransitions,

        offerAcceptanceTime: {
          averageDaysFromApplicationToAcceptance:
            offer.avg_days_to_accept === null
              ? null
              : Number(offer.avg_days_to_accept),

          definition:
            'Average days from application submission to recorded offer acceptance.'
        },

        offers: {
          issued: offer.issued,
          accepted: offer.accepted,
          declined: offer.declined,

          acceptanceRate: offer.issued
            ? Number(
                ((offer.accepted / offer.issued) * 100).toFixed(1)
              )
            : null
        },

        interviews: {
          total: interview.total,
          validScheduled: interview.valid_scheduled,
          cancelled: interview.cancelled,

          reliabilityRate: interview.total
            ? Number(
                (
                  (interview.valid_scheduled / interview.total) * 100
                ).toFixed(1)
              )
            : null
        },

        notifications: {
          attempted: notification.attempted,
          delivered: notification.delivered,
          simulated: notification.simulated,
          failed: notification.failed,

          deliveryRate: notification.attempted
            ? Number(
                (
                  (notification.delivered / notification.attempted) * 100
                ).toFixed(1)
              )
            : null,

          deliveryNote:
            'Simulated notifications are not counted as successful email deliveries.'
        }
      });

    } catch (error) {
      next(error);
    }
  }
);

export default router;
