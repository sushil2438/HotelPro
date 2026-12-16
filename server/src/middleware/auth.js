import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';

export const AUTH_COOKIE_NAME = 'hotelpro_token';

function getJwtSecret() {
  if (process.env.JWT_SECRET) {
    return process.env.JWT_SECRET;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be configured in production.');
  }
  return 'hotelpro-dev-secret-change-in-production-9f8a7b6c5d4e';
}

export function signToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function getCookieOptions() {
  const isProd =
    process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
  const clientUrl = process.env.CLIENT_URL || '';
  const isCrossOriginHttps =
    isProd && (process.env.VERCEL === '1' || clientUrl.startsWith('https://'));

  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isCrossOriginHttps ? 'none' : 'lax',
    path: '/',
  };
}

export function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE_NAME, token, {
    ...getCookieOptions(),
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE_NAME, getCookieOptions());
}

export async function authenticate(req, res, next) {
  try {
    let token = req.cookies?.[AUTH_COOKIE_NAME];

    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.slice(7).trim();
    }

    if (!token) {
      return next(new AppError('Authentication required. Please log in.', 401));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, getJwtSecret());
    } catch {
      return next(new AppError('Invalid or expired session. Please log in again.', 401));
    }

    const user = await User.findById(decoded.sub).select('-password');
    if (!user) {
      return next(new AppError('Account no longer exists.', 401));
    }

    if (user.accountStatus !== 'ACTIVE') {
      return next(new AppError('Your account is suspended. Please contact support.', 403));
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError('Access denied. Insufficient permissions.', 403));
    }
    return next();
  };
}
