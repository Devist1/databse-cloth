const express = require('express');
const pool = require('../config/db');

const router = express.Router();

router.get('/categories', async (_req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT category_id AS id, category_name AS name, sort_order AS sortOrder FROM category WHERE status = 1 ORDER BY sort_order ASC, category_id ASC'
    );
    res.json({ code: 0, message: 'ok', data: rows });
  } catch (err) {
    next(err);
  }
});

router.get('/tags', async (req, res, next) => {
  try {
    const { type } = req.query;
    const params = [];
    let sql = 'SELECT tag_id AS id, tag_name AS name, tag_type AS type FROM tag WHERE status = 1';
    if (type) {
      sql += ' AND tag_type = ?';
      params.push(type);
    }
    sql += ' ORDER BY tag_id ASC';

    const [rows] = await pool.query(sql, params);
    const grouped = {
      季节: [],
      风格: [],
      场合: [],
      喜欢程度: [],
      自定义: []
    };
    for (const row of rows) {
      if (grouped[row.type]) grouped[row.type].push(row.name);
    }

    res.json({ code: 0, message: 'ok', data: { list: rows, grouped } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
