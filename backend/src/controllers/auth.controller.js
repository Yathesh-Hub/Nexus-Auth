'use strict';
const bcrypt = require('bcryptjs');
const { pool } = require('../db/pool');
const { signToken, verifyToken, COOKIE_OPTIONS, CLEAR_COOKIE_OPTIONS } = require('../utils/jwt');
const { generateOTP, hashOTP, verifyOTP } = require('../utils/otp');
const { sendOTPEmail } = require('../services/email.service');

const BCRYPT_ROUNDS = 12;
const OTP_EXPIRY_MINUTES = 5;
const RESET_TOKEN_EXPIRES_IN = '15m';
const MAX_OTP_ATTEMPTS = 5;
const FAKE_HASH = '$2a$12$invalidhashthatisjustheretopreventtimingattacks1234567';

// POST /api/auth/signup
async function signup(req, res, next) {
  const { full_name, email, password } = req.body;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existing = await client.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const password_hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const result = await client.query(
      'INSERT INTO users (full_name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, full_name, email, created_at',
      [full_name.trim(), email, password_hash]
    );

    await client.query('COMMIT');
    const user = result.rows[0];
    const token = signToken({ sub: user.id, email: user.email, purpose: 'auth' });

    res.cookie('nexus_token', token, COOKIE_OPTIONS);
    return res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      user: { id: user.id, full_name: user.full_name, email: user.email, created_at: user.created_at }
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
}

// POST /api/auth/signin
async function signin(req, res, next) {
  const { email, password } = req.body;
  try {
    const result = await pool.query(
      'SELECT id, full_name, email, password_hash, created_at FROM users WHERE email = $1',
      [email]
    );

    const user = result.rows[0];
    // Always run bcrypt compare to prevent timing attacks
    const isValid = user
      ? await bcrypt.compare(password, user.password_hash)
      : await bcrypt.compare(password, FAKE_HASH);

    if (!user || !isValid) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const token = signToken({ sub: user.id, email: user.email, purpose: 'auth' });
    res.cookie('nexus_token', token, COOKIE_OPTIONS);

    return res.status(200).json({
      success: true,
      message: 'Signed in successfully.',
      user: { id: user.id, full_name: user.full_name, email: user.email, created_at: user.created_at }
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/auth/me
async function me(req, res, next) {
  try {
    const result = await pool.query(
      'SELECT id, full_name, email, created_at FROM users WHERE id = $1',
      [req.user.sub]
    );
    if (!result.rows[0]) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    return res.status(200).json({ success: true, user: result.rows[0] });
  } catch (err) {
    next(err);
  }
}

// PUT /api/auth/profile
async function updateProfile(req, res, next) {
  const { full_name } = req.body;
  try {
    const result = await pool.query(
      'UPDATE users SET full_name = $1 WHERE id = $2 RETURNING id, full_name, email, created_at',
      [full_name.trim(), req.user.sub]
    );
    if (!result.rows[0]) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      user: result.rows[0]
    });
  } catch (err) {
    next(err);
  }
}

// PUT /api/auth/change-password
async function changePassword(req, res, next) {
  const { current_password, new_password } = req.body;
  try {
    const result = await pool.query(
      'SELECT id, password_hash FROM users WHERE id = $1',
      [req.user.sub]
    );
    const user = result.rows[0];
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const isCurrentValid = await bcrypt.compare(current_password, user.password_hash);
    if (!isCurrentValid) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
    }

    const isSamePassword = await bcrypt.compare(new_password, user.password_hash);
    if (isSamePassword) {
      return res.status(400).json({ success: false, message: 'New password must be different from current password.' });
    }

    const newHash = await bcrypt.hash(new_password, BCRYPT_ROUNDS);
    await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, user.id]);

    return res.status(200).json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/logout
async function logout(_req, res) {
  res.clearCookie('nexus_token', CLEAR_COOKIE_OPTIONS);
  return res.status(200).json({ success: true, message: 'Logged out successfully.' });
}

// POST /api/auth/forgot-password
async function forgotPassword(req, res, next) {
  const { email } = req.body;
  try {
    // Intentionally identical response regardless of whether email exists
    const userResult = await pool.query('SELECT id, full_name FROM users WHERE email = $1', [email]);

    if (userResult.rows.length === 0) {
      return res.status(200).json({ success: true, message: 'If this email is registered, you will receive an OTP shortly.' });
    }

    const user = userResult.rows[0];

    await pool.query(
      'UPDATE password_reset_otps SET used = TRUE WHERE user_id = $1 AND used = FALSE',
      [user.id]
    );

    const otp = generateOTP();
    const otp_hash = await hashOTP(otp);
    const expires_at = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    await pool.query(
      'INSERT INTO password_reset_otps (user_id, otp_hash, expires_at) VALUES ($1, $2, $3)',
      [user.id, otp_hash, expires_at]
    );

    await sendOTPEmail({ to: email, otp, fullName: user.full_name });

    return res.status(200).json({ success: true, message: 'If this email is registered, you will receive an OTP shortly.' });
  } catch (err) {
    if (err.message.includes('Email service')) {
      return res.status(503).json({ success: false, message: err.message });
    }
    next(err);
  }
}

// POST /api/auth/verify-otp
async function verifyOtp(req, res, next) {
  const { email, otp } = req.body;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const userResult = await client.query('SELECT id FROM users WHERE email = $1', [email]);
    if (!userResult.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Invalid or expired verification code.' });
    }
    const userId = userResult.rows[0].id;

    // Lock the most recent active OTP row to prevent concurrent attempt bypasses
    const otpResult = await client.query(
      `SELECT id, otp_hash, expires_at, attempts FROM password_reset_otps
       WHERE user_id = $1 AND used = FALSE AND expires_at > NOW()
       ORDER BY created_at DESC LIMIT 1
       FOR UPDATE`,
      [userId]
    );

    if (!otpResult.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Invalid or expired verification code. Please request a new one.' });
    }

    const record = otpResult.rows[0];

    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      await client.query('UPDATE password_reset_otps SET used = TRUE WHERE id = $1', [record.id]);
      await client.query('COMMIT');
      return res.status(429).json({ success: false, message: 'Maximum verification attempts exceeded. Please request a new OTP.' });
    }

    await client.query('UPDATE password_reset_otps SET attempts = attempts + 1 WHERE id = $1', [record.id]);

    const isValid = await verifyOTP(otp, record.otp_hash);
    if (!isValid) {
      await client.query('COMMIT');
      const remaining = MAX_OTP_ATTEMPTS - (record.attempts + 1);
      return res.status(400).json({
        success: false,
        message: remaining > 0
          ? `Invalid verification code. ${remaining} attempt${remaining !== 1 ? 's' : ''} remaining.`
          : 'Maximum verification attempts exceeded. Please request a new OTP.'
      });
    }

    const resetToken = signToken(
      { sub: userId, email, purpose: 'password_reset', otpId: record.id },
      { expiresIn: RESET_TOKEN_EXPIRES_IN }
    );
    await client.query('COMMIT');

    return res.status(200).json({
      success: true,
      message: 'OTP verified successfully.',
      reset_token: resetToken
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
}

// POST /api/auth/reset-password
async function resetPassword(req, res, next) {
  const { email, reset_token, password } = req.body;
  const client = await pool.connect();
  try {
    let payload;
    try {
      payload = verifyToken(reset_token);
    } catch (_) {
      return res.status(400).json({ success: false, message: 'Invalid or expired reset token. Please start the password reset process again.' });
    }

    if (payload.purpose !== 'password_reset' || payload.email !== email) {
      return res.status(400).json({ success: false, message: 'Invalid reset token.' });
    }

    await client.query('BEGIN');

    const otpRecord = await client.query(
      'SELECT id FROM password_reset_otps WHERE id = $1 AND user_id = $2 AND used = FALSE FOR UPDATE',
      [payload.otpId, payload.sub]
    );

    if (!otpRecord.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Reset token has already been used or has expired.' });
    }

    const password_hash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    await client.query('UPDATE users SET password_hash = $1 WHERE id = $2', [password_hash, payload.sub]);
    await client.query('UPDATE password_reset_otps SET used = TRUE WHERE user_id = $1', [payload.sub]);

    await client.query('COMMIT');

    res.clearCookie('nexus_token', CLEAR_COOKIE_OPTIONS);

    return res.status(200).json({ success: true, message: 'Password reset successfully. Please sign in with your new password.' });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
}

module.exports = {
  signup,
  signin,
  me,
  updateProfile,
  changePassword,
  logout,
  forgotPassword,
  verifyOtp,
  resetPassword
};
