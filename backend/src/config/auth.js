const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'wardrobe-dev-secret-change-me';

function signToken(user) {
  return jwt.sign(
    { userId: user.user_id, username: user.username },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    res.status(401).json({ code: 401, message: '请先登录' });
    return;
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = { userId: payload.userId, username: payload.username };
    next();
  } catch (err) {
    res.status(401).json({ code: 401, message: '登录已过期，请重新登录' });
  }
}

module.exports = { signToken, authRequired, JWT_SECRET };
