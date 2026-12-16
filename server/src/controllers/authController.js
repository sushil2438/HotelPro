import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import {
  clearAuthCookie,
  setAuthCookie,
  signToken,
} from '../middleware/auth.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^[+\d][\d\s()-]{6,18}\d$/;
const PASSWORD_STRENGTH_REGEX = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[\W_]).{8,}$/;

export async function register(req, res, next) {
  try {
    const {
      name = '',
      email = '',
      password = '',
      confirmPassword = '',
      phone = '',
      userType,
      role,
    } = req.body || {};

    // Public registration must NEVER create Admin accounts
    const requestedType = String(userType || role || 'CUSTOMER').trim().toUpperCase();
    if (requestedType === 'ADMIN') {
      return next(
        new AppError(
          'Admin accounts cannot be created through public registration. Please register as a Customer.',
          403
        )
      );
    }

    const trimmedName = String(name).trim();
    const trimmedEmail = String(email).trim().toLowerCase();
    const trimmedPhone = String(phone).trim();

    if (trimmedName.length < 2) {
      return next(new AppError('Full name must be at least 2 characters long.', 400));
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      return next(new AppError('Please provide a valid email address.', 400));
    }
    if (!PHONE_REGEX.test(trimmedPhone)) {
      return next(new AppError('Please provide a valid phone number (8-20 digits).', 400));
    }
    if (!PASSWORD_STRENGTH_REGEX.test(password)) {
      return next(
        new AppError(
          'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.',
          400
        )
      );
    }
    if (password !== confirmPassword) {
      return next(new AppError('Password and Confirm Password do not match.', 400));
    }

    const existing = await User.findOne({ email: trimmedEmail });
    if (existing) {
      return next(new AppError('An account with this email address already exists.', 409));
    }

    const user = await User.create({
      name: trimmedName,
      email: trimmedEmail,
      password,
      phone: trimmedPhone,
      role: 'CUSTOMER',
      accountStatus: 'ACTIVE',
    });

    const token = signToken(user);
    setAuthCookie(res, token);

    return res.status(201).json({
      success: true,
      message: 'Registration successful. Welcome to HotelPro!',
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email = '', password = '', portal } = req.body || {};
    const trimmedEmail = String(email).trim().toLowerCase();

    if (!trimmedEmail || !password) {
      return next(new AppError('Email address and password are required.', 400));
    }

    const user = await User.findOne({ email: trimmedEmail }).select('+password');
    if (!user) {
      return next(new AppError('Invalid email address or password.', 401));
    }

    if (user.accountStatus !== 'ACTIVE') {
      return next(new AppError('Your account is suspended. Please contact administration.', 403));
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return next(new AppError('Invalid email address or password.', 401));
    }

    if (portal === 'ADMIN' && user.role !== 'ADMIN') {
      return next(
        new AppError('Access denied. Administrator credentials are required for this portal.', 403)
      );
    }

    const token = signToken(user);
    setAuthCookie(res, token);

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res) {
  return res.status(200).json({
    success: true,
    user: req.user.toSafeJSON(),
  });
}

export async function updateProfile(req, res, next) {
  try {
    const { name, phone } = req.body || {};
    const updates = {};

    if (name !== undefined) {
      const trimmedName = String(name).trim();
      if (trimmedName.length < 2 || trimmedName.length > 100) {
        return next(new AppError('Full name must be between 2 and 100 characters.', 400));
      }
      updates.name = trimmedName;
    }

    if (phone !== undefined) {
      const trimmedPhone = String(phone).trim();
      if (!PHONE_REGEX.test(trimmedPhone)) {
        return next(new AppError('Please provide a valid phone number.', 400));
      }
      updates.phone = trimmedPhone;
    }

    if (Object.keys(updates).length === 0) {
      return next(new AppError('Provide name or phone to update.', 400));
    }

    const updated = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    }).select('-password');

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      user: updated.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function logout(_req, res) {
  clearAuthCookie(res);
  return res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
}
