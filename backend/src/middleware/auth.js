
import jwt from 'jsonwebtoken';
import { query } from '../db.js';

const JWT_ISSUER = 'ats-platform';
const JWT_AUDIENCE = 'ats-client';

export async function authenticate(req, res, next) {
  const token =
    req.cookies?.accessToken ||
    req.headers.authorization?.replace(/^Bearer\s+/i, '');

  if (!token) {
    return res.status(401).json({
      error: 'Authentication required.'
    });
  }

  let payload;

  // 1. Verify access token
  try {
    payload = jwt.verify(
      token,
      process.env.JWT_ACCESS_SECRET,
      {
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE
      }
    );
  } catch {
    return res.status(401).json({
      error: 'Invalid or expired session.'
    });
  }

  if (!payload.sub || !payload.role) {
    return res.status(401).json({
      error: 'Invalid authentication token.'
    });
  }

  // 2. Verify the user against the database
  try {
    const { rows } = await query(
      `SELECT
        id,
        email,
        full_name,
        role,
        is_active,
        email_verified,
        company_id,
        hr_approval_status
       FROM users
       WHERE id = $1`,
      [payload.sub]
    );

    const user = rows[0];

    if (
      !user ||
      !user.is_active ||
      !user.email_verified ||
      payload.role !== user.role
    ) {
      return res.status(401).json({
        error: 'Account is inactive, unverified, or session is invalid.'
      });
    }

    // 3. Only approved HR employees can access HR resources
    if (
      user.role === 'hr' &&
      user.hr_approval_status !== 'approved'
    ) {
      return res.status(403).json({
        error: 'Your HR account has not been approved.'
      });
    }

    // 4. Attach verified database user to request
    req.user = user;

    return next();

  } catch (error) {
    return next(error);
  }
}

// Role-based authorization
export const allowRoles = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({
      error: 'You do not have permission to perform this action.'
    });
  }

  return next();
};
