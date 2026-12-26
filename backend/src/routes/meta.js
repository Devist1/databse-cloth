const express = require('express');
const pool = require('../config/db');
const { authRequired } = require('../config/auth');

const router = express.Router();

const STATUSES = ['在衣橱', '清洗ing', '穿ing'];
const TAG_TYPES = ['季节', '风格', '场合', '喜欢程度', '自定义'];

router.get('/categories', async (_req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT category_id AS id, category_name AS name, sort_order AS sortOrder, status FROM category ORDER BY sort_order ASC, category_id ASC'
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

router.get('/statuses', (_req, res) => {
  res.json({ code: 0, message: 'ok', data: STATUSES });
});

// 分类管理
router.post('/categories', authRequired, async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    if (!name) {
      res.status(400).json({ code: 400, message: '请填写分类名称' });
      return;
    }
    const [dup] = await pool.query('SELECT category_id FROM category WHERE category_name = ?', [name]);
    if (dup.length) {
      res.status(409).json({ code: 409, message: '分类已存在' });
      return;
    }
    const sortOrder = Number(req.body.sortOrder) || 0;
    const [r] = await pool.query(
      'INSERT INTO category (category_name, sort_order) VALUES (?, ?)',
      [name, sortOrder]
    );
    res.status(201).json({ code: 0, message: 'ok', data: { id: r.insertId, name, sortOrder } });
  } catch (err) {
    next(err);
  }
});

router.put('/categories/:id', authRequired, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const name = String(req.body.name || '').trim();
    if (!Number.isInteger(id) || id <= 0 || !name) {
      res.status(400).json({ code: 400, message: '参数不合法' });
      return;
    }
    const [[existing]] = await pool.query('SELECT category_id FROM category WHERE category_id = ?', [id]);
    if (!existing) {
      res.status(404).json({ code: 404, message: '分类不存在' });
      return;
    }
    const sortOrder = req.body.sortOrder !== undefined ? Number(req.body.sortOrder) : undefined;
    await pool.query(
      'UPDATE category SET category_name = ?, sort_order = COALESCE(?, sort_order) WHERE category_id = ?',
      [name, sortOrder, id]
    );
    res.json({ code: 0, message: 'ok', data: { id } });
  } catch (err) {
    next(err);
  }
});

router.delete('/categories/:id', authRequired, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ code: 400, message: '无效的分类编号' });
      return;
    }
    const [[{ cnt }]] = await pool.query(
      'SELECT COUNT(*) AS cnt FROM clothing WHERE category_id = ?',
      [id]
    );
    if (Number(cnt) > 0) {
      res.status(409).json({ code: 409, message: '该分类下仍有衣物，请先处理相关衣物' });
      return;
    }
    const [delRes] = await pool.query('DELETE FROM category WHERE category_id = ?', [id]);
    if (delRes.affectedRows === 0) {
      res.status(404).json({ code: 404, message: '分类不存在' });
      return;
    }
    res.json({ code: 0, message: 'ok', data: { id } });
  } catch (err) {
    next(err);
  }
});

// 标签管理
router.post('/tags', authRequired, async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const type = String(req.body.type || '').trim();
    if (!name || !TAG_TYPES.includes(type)) {
      res.status(400).json({ code: 400, message: '请填写标签名称并选择类型' });
      return;
    }
    const [dup] = await pool.query(
      'SELECT tag_id FROM tag WHERE tag_name = ? AND tag_type = ?',
      [name, type]
    );
    if (dup.length) {
      res.status(409).json({ code: 409, message: '该标签已存在' });
      return;
    }
    const [r] = await pool.query(
      'INSERT INTO tag (tag_name, tag_type, status) VALUES (?, ?, 1)',
      [name, type]
    );
    res.status(201).json({ code: 0, message: 'ok', data: { id: r.insertId, name, type } });
  } catch (err) {
    next(err);
  }
});

router.put('/tags/:id', authRequired, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const name = String(req.body.name || '').trim();
    if (!Number.isInteger(id) || id <= 0 || !name) {
      res.status(400).json({ code: 400, message: '参数不合法' });
      return;
    }
    const [[existing]] = await pool.query('SELECT tag_id, tag_type FROM tag WHERE tag_id = ?', [id]);
    if (!existing) {
      res.status(404).json({ code: 404, message: '标签不存在' });
      return;
    }
    await pool.query('UPDATE tag SET tag_name = ? WHERE tag_id = ?', [name, id]);
    res.json({ code: 0, message: 'ok', data: { id } });
  } catch (err) {
    next(err);
  }
});

router.delete('/tags/:id', authRequired, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ code: 400, message: '无效的标签编号' });
      return;
    }
    const [delRes] = await pool.query('DELETE FROM tag WHERE tag_id = ?', [id]);
    if (delRes.affectedRows === 0) {
      res.status(404).json({ code: 404, message: '标签不存在' });
      return;
    }
    res.json({ code: 0, message: 'ok', data: { id } });
  } catch (err) {
    next(err);
  }
});

router.post('/tags/merge', authRequired, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const type = String(req.body.type || '').trim();
    const targetName = String(req.body.targetName || '').trim();
    const sourceNames = Array.isArray(req.body.sourceNames)
      ? req.body.sourceNames.map((s) => String(s).trim()).filter(Boolean)
      : [];

    if (!TAG_TYPES.includes(type) || !targetName) {
      res.status(400).json({ code: 400, message: '请选择标签类型并填写目标标签' });
      return;
    }
    if (!sourceNames.length) {
      res.status(400).json({ code: 400, message: '请至少选择一个要合并的标签' });
      return;
    }

    await conn.beginTransaction();

    let targetId;
    const [[t]] = await conn.query(
      'SELECT tag_id FROM tag WHERE tag_name = ? AND tag_type = ?',
      [targetName, type]
    );
    if (t) {
      targetId = t.tag_id;
    } else {
      const [r] = await conn.query(
        'INSERT INTO tag (tag_name, tag_type, status) VALUES (?, ?, 1)',
        [targetName, type]
      );
      targetId = r.insertId;
    }

    for (const sn of sourceNames) {
      const [[s]] = await conn.query(
        'SELECT tag_id FROM tag WHERE tag_name = ? AND tag_type = ?',
        [sn, type]
      );
      if (!s || s.tag_id === targetId) continue;
      await conn.query(
        'INSERT IGNORE INTO clothing_tag (clothing_id, tag_id) SELECT clothing_id, ? FROM clothing_tag WHERE tag_id = ?',
        [targetId, s.tag_id]
      );
      await conn.query('DELETE FROM clothing_tag WHERE tag_id = ?', [s.tag_id]);
      await conn.query('DELETE FROM tag WHERE tag_id = ?', [s.tag_id]);
    }

    await conn.commit();
    res.json({ code: 0, message: 'ok', data: { targetId, targetName } });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

module.exports = router;
