
import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { z } from 'zod';

import { pool, query } from '../db.js';
import { authenticate } from '../middleware/auth.js';
import { sendMail } from '../services/email.js';

const router = Router();

const ISSUER = 'ats-platform';
const AUDIENCE = 'ats-client';

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/'
};

const refreshDays = Number(
  process.env.REFRESH_TOKEN_TTL_DAYS || 7
);

const accessCookieMaxAge = 15 * 60 * 1000;
const refreshCookieMaxAge = refreshDays * 24 * 60 * 60 * 1000;

const personalEmailDomains = new Set([
  'gmail.com',
  'yahoo.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'icloud.com',
  'proton.me',
  'protonmail.com'
]);

// --------------------------------------------------
// VALIDATION
// --------------------------------------------------

const emptyToUndefined = (value) =>
  typeof value === 'string' && value.trim() === ''
    ? undefined
    : value;

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(128),
  role: z.enum(['candidate', 'hr']).default('candidate'),

  phone: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(7).max(20).optional()
  ),

  companyName: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(2).max(160).optional()
  ),
  companyWebsite: z.preprocess(
    emptyToUndefined,
    z.string().url().max(255).optional()
  ),

  employeeId: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(2).max(80).optional()
  ),
  jobTitle: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(2).max(120).optional()
  ),
  department: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(100).optional()
  ),

  invitationToken: z.preprocess(
    emptyToUndefined,
    z.string().min(32).max(128).optional()
  )
}).superRefine((data, ctx) => {
  if (data.role === 'hr') {
    for (const field of [
      'companyName',
      'companyWebsite',
      'employeeId',
      'jobTitle'
    ]) {
      if (!data[field]) {
        ctx.addIssue({
          code: 'custom',
          path: [field],
          message: `${field} is required for HR registration.`
        });
      }
    }
  }
});

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128)
});

const verificationSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/i)
});

const invitationSchema = z.object({
  email: z.string().trim().email().max(254)
});

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function hashToken(token) {
  return crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');
}

function getDomain(value) {
  return value.trim().toLowerCase().replace(/^www\./, '');
}

function getWebsiteDomain(website) {
  const parsed = new URL(website);

  if (parsed.protocol !== 'https:') {
    throw new Error('Company website must use HTTPS.');
  }

  return getDomain(parsed.hostname);
}

function issueTokens(user) {
  if (
    !process.env.JWT_ACCESS_SECRET ||
    !process.env.JWT_REFRESH_SECRET
  ) {
    throw new Error('Authentication configuration is incomplete.');
  }

  const accessToken = jwt.sign(
    {
      sub: user.id,
      role: user.role
    },
    process.env.JWT_ACCESS_SECRET,
    {
      expiresIn: process.env.ACCESS_TOKEN_TTL || '15m',
      issuer: ISSUER,
      audience: AUDIENCE
    }
  );

  const refreshToken = jwt.sign(
    {
      sub: user.id,
      type: 'refresh'
    },
    process.env.JWT_REFRESH_SECRET,
    {
      expiresIn: `${refreshDays}d`,
      issuer: ISSUER,
      audience: AUDIENCE
    }
  );

  return { accessToken, refreshToken };
}

function setAuthCookies(res, tokens) {
  res.cookie('accessToken', tokens.accessToken, {
    ...cookieOptions,
    maxAge: accessCookieMaxAge
  });

  res.cookie('refreshToken', tokens.refreshToken, {
    ...cookieOptions,
    maxAge: refreshCookieMaxAge
  });
}

function clearAuthCookies(res) {
  res.clearCookie('accessToken', cookieOptions);
  res.clearCookie('refreshToken', cookieOptions);
}

// --------------------------------------------------
// REGISTER
// --------------------------------------------------

router.post('/register', async (req, res, next) => {
  const client = await pool.connect();

  try {
    const parsed = registerSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid registration details.',
        details: parsed.error.issues
      });
    }

    const input = parsed.data;
    const email = input.email.toLowerCase();

    const rounds = Number(process.env.BCRYPT_ROUNDS || 12);

    if (!Number.isInteger(rounds) || rounds < 10 || rounds > 15) {
      throw new Error('Invalid password hashing configuration.');
    }

    const passwordHash = await bcrypt.hash(input.password, rounds);

    let companyId = null;
    let isFirstCompanyUser = false;

    await client.query('BEGIN');

    const existingUser = await client.query(
      'SELECT id FROM users WHERE email = $1',
      [email]
    );

    if (existingUser.rowCount) {
      await client.query('ROLLBACK');

      return res.status(409).json({
        error: 'An account with this email already exists.'
      });
    }

    if (input.role === 'hr') {
      const emailDomain = getDomain(email.split('@')[1]);
      const websiteDomain = getWebsiteDomain(input.companyWebsite);

      if (
        personalEmailDomains.has(emailDomain) ||
        emailDomain !== websiteDomain
      ) {
        await client.query('ROLLBACK');

        return res.status(400).json({
          error: 'Use your official company email matching your company website.'
        });
      }

      const existingCompany = await client.query(
        `SELECT id, domain_verified_at
         FROM companies
         WHERE email_domain = $1
         FOR UPDATE`,
        [emailDomain]
      );

      if (existingCompany.rowCount) {
        const company = existingCompany.rows[0];

        if (!company.domain_verified_at) {
          await client.query('ROLLBACK');

          return res.status(403).json({
            error: 'This company has not completed its initial verification.'
          });
        }

        if (!input.invitationToken) {
          await client.query('ROLLBACK');

          return res.status(403).json({
            error: 'This company already exists. An invitation from an approved company HR is required.'
          });
        }

        const invitation = await client.query(
          `SELECT id
           FROM company_invitations
           WHERE token_hash = $1
             AND company_id = $2
             AND used_at IS NULL
             AND expires_at > NOW()
           FOR UPDATE`,
          [
            hashToken(input.invitationToken),
            company.id
          ]
        );

        if (!invitation.rowCount) {
          await client.query('ROLLBACK');

          return res.status(403).json({
            error: 'Invalid, expired, or already-used company invitation.'
          });
        }

        companyId = company.id;

        const insertedUser = await client.query(
          `INSERT INTO users (
            email,
            password_hash,
            full_name,
            phone,
            role,
            company_id,
            email_verified,
            hr_approval_status,
            employee_id,
            job_title,
            department
          )
          VALUES ($1, $2, $3, $4, 'hr', $5, false, 'pending', $6, $7, $8)
          RETURNING id`,
          [
            email,
            passwordHash,
            input.fullName,
            input.phone || null,
            companyId,
            input.employeeId,
            input.jobTitle,
            input.department || null
          ]
        );

        await client.query(
          `UPDATE company_invitations
           SET used_at = NOW()
           WHERE id = $1`,
          [invitation.rows[0].id]
        );

        var userId = insertedUser.rows[0].id;
      } else {
        const company = await client.query(
          `INSERT INTO companies (
            name,
            website,
            email_domain
          )
          VALUES ($1, $2, $3)
          RETURNING id`,
          [
            input.companyName,
            input.companyWebsite,
            emailDomain
          ]
        );

        companyId = company.rows[0].id;
        isFirstCompanyUser = true;

        const insertedUser = await client.query(
          `INSERT INTO users (
            email,
            password_hash,
            full_name,
            phone,
            role,
            company_id,
            email_verified,
            hr_approval_status,
            employee_id,
            job_title,
            department
          )
          VALUES ($1, $2, $3, $4, 'hr', $5, false, 'pending', $6, $7, $8)
          RETURNING id`,
          [
            email,
            passwordHash,
            input.fullName,
            input.phone || null,
            companyId,
            input.employeeId,
            input.jobTitle,
            input.department || null
          ]
        );

        var userId = insertedUser.rows[0].id;
      }
    } else {
      const insertedUser = await client.query(
        `INSERT INTO users (
          email,
          password_hash,
          full_name,
          phone,
          role,
          company_id,
          email_verified,
          hr_approval_status
        )
        VALUES ($1, $2, $3, $4, 'candidate', NULL, false, 'not_required')
        RETURNING id`,
        [
          email,
          passwordHash,
          input.fullName,
          input.phone || null
        ]
      );

      var userId = insertedUser.rows[0].id;
    }

    const rawToken = crypto.randomBytes(32).toString('hex');

    await client.query(
      `INSERT INTO email_verification_tokens (
        user_id,
        token_hash,
        expires_at
      )
      VALUES ($1, $2, NOW() + INTERVAL '30 minutes')`,
      [userId, hashToken(rawToken)]
    );

    await client.query('COMMIT');

    const appBaseUrl = process.env.APP_BASE_URL?.replace(/\/+$/, '');

    if (!appBaseUrl) {
      throw new Error('Application URL configuration is missing.');
    }

    const verificationUrl =
      `${appBaseUrl}/verify-email?token=${rawToken}`;

    await sendMail({
      to: email,
      subject: 'Verify your ATS account',
      text: `Verify your account using this link: ${verificationUrl}`
    });

    return res.status(201).json({
      message: 'Account created. Verify your email before signing in.',
      companyRegistration: input.role === 'hr',
      firstCompanyUser: isFirstCompanyUser,
      ...(process.env.NODE_ENV === 'development' && {
        developmentVerificationUrl: verificationUrl
      })
    });

  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {}

    if (error.code === '23505') {
      return res.status(409).json({
        error: 'This email or company domain is already registered.'
      });
    }

    next(error);
  } finally {
    client.release();
  }
});

// --------------------------------------------------
// VERIFY EMAIL
// --------------------------------------------------

router.post('/verify-email', async (req, res, next) => {
  const client = await pool.connect();

  try {
    const parsed = verificationSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid verification token.'
      });
    }

    await client.query('BEGIN');

    const tokenHash = hashToken(parsed.data.token);

    const result = await client.query(
      `WITH valid_token AS (
        UPDATE email_verification_tokens
        SET consumed_at = NOW()
        WHERE token_hash = $1
          AND expires_at > NOW()
          AND consumed_at IS NULL
        RETURNING user_id
      )
      UPDATE users u
      SET
        email_verified = true,
        hr_approval_status = CASE
          WHEN u.role = 'hr' THEN 'approved'
          ELSE u.hr_approval_status
        END
      FROM valid_token v
      WHERE u.id = v.user_id
      RETURNING u.id, u.role, u.company_id`,
      [tokenHash]
    );

    if (!result.rowCount) {
      await client.query('ROLLBACK');

      return res.status(400).json({
        error: 'Verification link is invalid, expired, or already used.'
      });
    }

    const user = result.rows[0];

    if (user.role === 'hr') {
      if (!user.company_id) {
        throw new Error('HR account has no associated company.');
      }

      await client.query(
        `UPDATE companies
         SET domain_verified_at =
           COALESCE(domain_verified_at, NOW())
         WHERE id = $1`,
        [user.company_id]
      );
    }

    await client.query('COMMIT');

    return res.json({
      message: 'Email verified successfully. You can now sign in.'
    });

  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {}

    next(error);
  } finally {
    client.release();
  }
});

// --------------------------------------------------
// SEND COMPANY INVITATION
// --------------------------------------------------

router.post(
  '/company-invitations',
  authenticate,
  async (req, res, next) => {
    try {
      if (
        req.user.role !== 'hr' ||
        !req.user.company_id ||
        req.user.hr_approval_status !== 'approved'
      ) {
        return res.status(403).json({
          error: 'Only approved company HR users can invite employees.'
        });
      }

      const parsed = invitationSchema.safeParse(req.body);

      if (!parsed.success) {
        return res.status(400).json({
          error: 'Enter a valid employee email.'
        });
      }

      const email = parsed.data.email.toLowerCase();

      const companyResult = await query(
        `SELECT name, email_domain, domain_verified_at
         FROM companies
         WHERE id = $1`,
        [req.user.company_id]
      );

      const company = companyResult.rows[0];

      if (!company || !company.domain_verified_at) {
        return res.status(403).json({
          error: 'Your company has not completed verification.'
        });
      }

      if (
        getDomain(email.split('@')[1]) !== company.email_domain
      ) {
        return res.status(400).json({
          error: 'The invitation email must belong to your verified company domain.'
        });
      }

      const existingUser = await query(
        'SELECT id FROM users WHERE email = $1',
        [email]
      );

      if (existingUser.rowCount) {
        return res.status(409).json({
          error: 'An account with this email already exists.'
        });
      }

      const rawToken = crypto.randomBytes(32).toString('hex');

      await query(
        `INSERT INTO company_invitations (
          company_id,
          token_hash,
          created_by,
          expires_at
        )
        VALUES ($1, $2, $3, NOW() + INTERVAL '48 hours')`,
        [
          req.user.company_id,
          hashToken(rawToken),
          req.user.id
        ]
      );

      const appBaseUrl = process.env.APP_BASE_URL?.replace(/\/+$/, '');

      if (!appBaseUrl) {
        throw new Error('Application URL configuration is missing.');
      }

      const invitationUrl =
        `${appBaseUrl}/register?invite=${rawToken}`;

      await sendMail({
        to: email,
        subject: 'Invitation to join your company ATS workspace',
        text: `You have been invited to join ${company.name} on the ATS platform. Complete your HR registration using this invitation: ${invitationUrl}`
      });

      return res.status(201).json({
        message: 'Company invitation sent successfully.'
      });

    } catch (error) {
      next(error);
    }
  }
);

// --------------------------------------------------
// LOGIN
// --------------------------------------------------

router.post('/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid email or password format.'
      });
    }

    const email = parsed.data.email.toLowerCase();

    const { rows } = await query(
      `SELECT
        id,
        email,
        password_hash,
        full_name,
        role,
        company_id,
        is_active,
        email_verified,
        hr_approval_status
       FROM users
       WHERE email = $1`,
      [email]
    );

    const user = rows[0];

    if (
      !user ||
      !(await bcrypt.compare(
        parsed.data.password,
        user.password_hash
      ))
    ) {
      return res.status(401).json({
        error: 'Invalid email or password.'
      });
    }

    if (!user.email_verified) {
      return res.status(403).json({
        error: 'Please verify your email before signing in.'
      });
    }

    if (
      !user.is_active ||
      (user.role === 'hr' &&
        user.hr_approval_status !== 'approved')
    ) {
      return res.status(403).json({
        error: 'Your account is awaiting authorization or is disabled.'
      });
    }

    const tokens = issueTokens(user);

    await query(
      `INSERT INTO refresh_sessions (
        user_id,
        token_hash,
        expires_at
      )
      VALUES (
        $1,
        $2,
        NOW() + ($3 * INTERVAL '1 day')
      )`,
      [
        user.id,
        hashToken(tokens.refreshToken),
        refreshDays
      ]
    );

    setAuthCookies(res, tokens);

    return res.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
        companyId: user.company_id
      }
    });

  } catch (error) {
    next(error);
  }
});

// --------------------------------------------------
// REFRESH TOKEN ROTATION
// --------------------------------------------------

router.post('/refresh', async (req, res, next) => {
  const client = await pool.connect();

  try {
    const oldToken = req.cookies?.refreshToken;

    if (!oldToken) {
      clearAuthCookies(res);

      return res.status(401).json({
        error: 'Refresh session required.'
      });
    }

    let payload;

    try {
      payload = jwt.verify(
        oldToken,
        process.env.JWT_REFRESH_SECRET,
        {
          issuer: ISSUER,
          audience: AUDIENCE
        }
      );
    } catch {
      clearAuthCookies(res);

      return res.status(401).json({
        error: 'Refresh session is invalid or expired.'
      });
    }

    if (payload.type !== 'refresh' || !payload.sub) {
      clearAuthCookies(res);

      return res.status(401).json({
        error: 'Invalid refresh token.'
      });
    }

    await client.query('BEGIN');

    const revoked = await client.query(
      `UPDATE refresh_sessions rs
       SET revoked_at = NOW()
       FROM users u
       WHERE rs.user_id = u.id
         AND rs.token_hash = $1
         AND rs.revoked_at IS NULL
         AND rs.expires_at > NOW()
         AND u.id = $2
         AND u.is_active = true
         AND u.email_verified = true
         AND (u.role <> 'hr' OR u.hr_approval_status = 'approved')
       RETURNING
         u.id,
         u.email,
         u.full_name,
         u.role,
         u.company_id`,
      [
        hashToken(oldToken),
        payload.sub
      ]
    );

    if (!revoked.rowCount) {
      await client.query('ROLLBACK');
      clearAuthCookies(res);

      return res.status(401).json({
        error: 'Refresh session has expired or been revoked.'
      });
    }

    const user = revoked.rows[0];
    const tokens = issueTokens(user);

    await client.query(
      `INSERT INTO refresh_sessions (
        user_id,
        token_hash,
        expires_at
      )
      VALUES (
        $1,
        $2,
        NOW() + ($3 * INTERVAL '1 day')
      )`,
      [
        user.id,
        hashToken(tokens.refreshToken),
        refreshDays
      ]
    );

    await client.query('COMMIT');

    setAuthCookies(res, tokens);

    return res.json({
      message: 'Session refreshed.',
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
        companyId: user.company_id
      }
    });

  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {}

    next(error);
  } finally {
    client.release();
  }
});

// --------------------------------------------------
// LOGOUT
// --------------------------------------------------

router.post('/logout', async (req, res, next) => {
  try {
    const token = req.cookies?.refreshToken;

    if (token) {
      await query(
        `UPDATE refresh_sessions
         SET revoked_at = NOW()
         WHERE token_hash = $1
           AND revoked_at IS NULL`,
        [hashToken(token)]
      );
    }

    clearAuthCookies(res);

    return res.json({
      message: 'Signed out successfully.'
    });

  } catch (error) {
    next(error);
  }
});

// --------------------------------------------------
// CURRENT USER
// --------------------------------------------------

router.get('/me', authenticate, (req, res) => {
  return res.json({
    user: req.user
  });
});

export default router;
