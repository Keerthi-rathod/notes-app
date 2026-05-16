const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const { query } = require('../db');
const { validate, credentialsSchema } = require('../validators');

const router = express.Router();

router.post('/register', async (req, res, next) => {
  try {
    const { email, password } = validate(credentialsSchema, req.body || {});

    const existing = await query('SELECT 1 FROM users WHERE email = $1', [email]);
    if (existing.rowCount > 0) {
      return res.status(409).json({ message: 'A user with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await query(
      'INSERT INTO users (email, password_hash) VALUES ($1, $2)',
      [email, passwordHash]
    );

    return res.status(201).json({ message: 'User registered successfully' });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    let credentials;
    try {
      credentials = validate(credentialsSchema, req.body || {});
    } catch (_validationErr) {
      // Per spec, login failures should return 401 with a single message.
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    const { email, password } = credentials;

    const result = await query(
      'SELECT id, email, password_hash FROM users WHERE email = $1',
      [email]
    );
    const user = result.rows[0];

    const passwordOk = user ? await bcrypt.compare(password, user.password_hash) : false;
    if (!user || !passwordOk) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = jwt.sign(
      { sub: user.id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    return res.status(200).json({ access_token: token });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
