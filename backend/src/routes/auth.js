const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const { signToken, authRequired } = require('../config/auth');

const router = express.Router();

router.post('/register', async (req, res, next) => {
  try {
    const username = String(req.body.username || '').trim();
    const password = String(req.body.password || '');

    if (username.length < 2) {
      res.status(400).json({ code: 400, message: '用户名至少 2 个字符' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ code: 400, message: '密码至少 6 位' });
      return;
    }

    const [exists] = await pool.query('SELECT user_id FROM users WHERE username = ?', [username]);
    if (exists.length) {
      res.status(409).json({ code: 409, message: '用户名已存在' });
      return;
    }

    const hash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO users (username, password_hash) VALUES (?, ?)',
      [username, hash]
    );

    const user = { user_id: result.insertId, username };
    const token = signToken(user);
    res.status(201).json({
      code: 0,
      message: 'ok',
      data: { token, user: { id: user.user_id, username: user.username } }
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const username = String(req.body.username || '').trim();
    const password = String(req.body.password || '');

    const [rows] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
    if (!rows.length) {
      res.status(401).json({ code: 401, message: '用户名或密码错误' });
      return;
    }

    const user = rows[0];
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      res.status(401).json({ code: 401, message: '用户名或密码错误' });
      return;
    }

    const token = signToken(user);
    res.json({
      code: 0,
      message: 'ok',
      data: { token, user: { id: user.user_id, username: user.username } }
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authRequired, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT user_id, username, created_at FROM users WHERE user_id = ?',
      [req.user.userId]
    );
    if (!rows.length) {
      res.status(401).json({ code: 401, message: '用户不存在' });
      return;
    }
    res.json({
      code: 0,
      message: 'ok',
      data: { id: rows[0].user_id, username: rows[0].username }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
