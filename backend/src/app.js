const express = require('express');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
const pool = require('./config/db');
const { authRequired } = require('./config/auth');
const metaRouter = require('./routes/meta');
const authRouter = require('./routes/auth');
const uploadRouter = require('./routes/upload');
const clothesRouter = require('./routes/clothes');
const outfitsRouter = require('./routes/outfits');

const app = express();

app.use(cors());
app.use(express.json({ limit: '2mb' }));

const uploadsRoot = path.resolve(__dirname, '../../uploads');
app.use('/uploads', express.static(uploadsRoot));

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ code: 0, message: 'ok', data: { database: 'connected' } });
  } catch (err) {
    res.status(503).json({
      code: 503,
      message: '数据库连接失败，请检查 backend/.env 配置与 MySQL 服务状态',
      detail: err.message
    });
  }
});

app.use('/api/auth', authRouter);
app.use('/api', metaRouter);
app.use('/api/upload', authRequired, uploadRouter);
app.use('/api/clothes', authRequired, clothesRouter);
app.use('/api/outfits', authRequired, outfitsRouter);

app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? '图片大小不能超过 5MB' : err.message;
    res.status(400).json({ code: 400, message: msg });
    return;
  }
  if (err && err.message && err.message.includes('仅支持上传')) {
    res.status(400).json({ code: 400, message: err.message });
    return;
  }
  console.error(err);
  res.status(500).json({ code: 500, message: err.message || '服务器内部错误' });
});

module.exports = app;
