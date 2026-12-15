const express = require('express');
const bcrypt = require('bcryptjs');
const { pool, withTransaction } = require('../config/db');
const { authenticate, signToken } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { requireNonEmptyString, requireValidEmail } = require('../utils/validators');

const router = express.Router();

function sanitizeUser(row) {
  return {
    userId: row.user_id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    phone: row.phone,
    shippingAddress: row.shipping_address,
    createdAt: row.created_at,
  };
}

// C1: Customer Sign Up (creates user + empty cart atomically)
router.post('/register', async (req, res, next) => {
  try {
    const fullName = requireNonEmptyString(req.body.fullName, 'Full name', 2);
    const email = requireValidEmail(req.body.email);
    const password = requireNonEmptyString(req.body.password, 'Password', 6);
    const phone = req.body.phone ? String(req.body.phone).trim() : null;
    const shippingAddress = req.body.shippingAddress ? String(req.body.shippingAddress).trim() : null;

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await withTransaction(async (conn) => {
      const [existing] = await conn.execute('SELECT user_id FROM users WHERE email = ?', [email]);
      if (existing.length > 0) {
        throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
      }

      const [result] = await conn.execute(
        `INSERT INTO users (full_name, email, password_hash, role, phone, shipping_address)
         VALUES (?, ?, ?, 'CUSTOMER', ?, ?)`,
        [fullName, email, passwordHash, phone, shippingAddress]
      );

      await conn.execute('INSERT INTO carts (customer_id) VALUES (?)', [result.insertId]);

      const [rows] = await conn.execute(
        'SELECT user_id, full_name, email, role, phone, shipping_address, created_at FROM users WHERE user_id = ?',
        [result.insertId]
      );
      return rows[0];
    });

    const token = signToken(user);
    return res.status(201).json({
      success: true,
      data: { token, user: sanitizeUser(user) },
    });
  } catch (err) {
    return next(err);
  }
});

// C1 & Admin: Log In
router.post('/login', async (req, res, next) => {
  try {
    const email = requireValidEmail(req.body.email);
    const password = requireNonEmptyString(req.body.password, 'Password', 1);

    const [rows] = await pool.execute(
      `SELECT user_id, full_name, email, password_hash, role, phone, shipping_address, created_at
       FROM users WHERE email = ?`,
      [email]
    );

    if (rows.length === 0) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const user = rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const token = signToken(user);
    return res.json({
      success: true,
      data: { token, user: sanitizeUser(user) },
    });
  } catch (err) {
    return next(err);
  }
});

// C1: Get current user profile
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      'SELECT user_id, full_name, email, role, phone, shipping_address, created_at FROM users WHERE user_id = ?',
      [req.user.userId]
    );
    if (rows.length === 0) {
      throw new AppError('User account not found.', 404, 'USER_NOT_FOUND');
    }
    return res.json({ success: true, data: sanitizeUser(rows[0]) });
  } catch (err) {
    return next(err);
  }
});

// C1: Update current user information
router.put('/me', authenticate, async (req, res, next) => {
  try {
    const fullName = requireNonEmptyString(req.body.fullName, 'Full name', 2);
    const phone = req.body.phone !== undefined ? (String(req.body.phone).trim() || null) : null;
    const shippingAddress =
      req.body.shippingAddress !== undefined ? (String(req.body.shippingAddress).trim() || null) : null;

    let newPasswordHash = null;
    if (req.body.newPassword) {
      const currentPassword = requireNonEmptyString(req.body.currentPassword, 'Current password', 1);
      const newPassword = requireNonEmptyString(req.body.newPassword, 'New password', 6);
      const [rows] = await pool.execute('SELECT password_hash FROM users WHERE user_id = ?', [req.user.userId]);
      if (rows.length === 0) {
        throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
      }
      const ok = await bcrypt.compare(currentPassword, rows[0].password_hash);
      if (!ok) {
        throw new AppError('Current password is incorrect.', 400, 'INVALID_PASSWORD');
      }
      newPasswordHash = await bcrypt.hash(newPassword, 10);
    }

    if (newPasswordHash) {
      await pool.execute(
        `UPDATE users SET full_name = ?, phone = ?, shipping_address = ?, password_hash = ? WHERE user_id = ?`,
        [fullName, phone, shippingAddress, newPasswordHash, req.user.userId]
      );
    } else {
      await pool.execute(
        `UPDATE users SET full_name = ?, phone = ?, shipping_address = ? WHERE user_id = ?`,
        [fullName, phone, shippingAddress, req.user.userId]
      );
    }

    const [updated] = await pool.execute(
      'SELECT user_id, full_name, email, role, phone, shipping_address, created_at FROM users WHERE user_id = ?',
      [req.user.userId]
    );
    return res.json({ success: true, data: sanitizeUser(updated[0]) });
  } catch (err) {
    return next(err);
  }
});

// C1: Log out (client drops JWT token)
router.post('/logout', authenticate, (_req, res) => {
  return res.json({ success: true, message: 'Logged out successfully.' });
});

module.exports = router;
