const express = require('express');
const pool = require('../config/db');
const { authRequired } = require('../config/auth');
const { ensureTag } = require('../utils/formatters');

const router = express.Router();

const STATUSES = ['在衣橱', '清洗ing', '穿ing'];
const TAG_TYPES = ['季节', '风格', '场合', '喜欢程度', '自定义'];

function isTagOwnedOrGlobal(tag, userId) {
  if (tag.tag_type !== '自定义') return true;
  return tag.user_id === userId;
}

function ownerScope(type, userId) {
  if (type === '自定义') {
    return { ownerId: userId, cond: 'user_id = ?', params: [userId] };
  }
  return { ownerId: null, cond: 'user_id IS NULL', params: [] };
}

async function fetchColorGroups() {
  const [groups] = await pool.query(
    'SELECT group_id AS id, group_name AS name, sort_order AS sortOrder FROM color_group ORDER BY sort_order ASC, group_id ASC'
  );
  const [colors] = await pool.query(
    'SELECT color_id AS id, group_id AS groupId, color_name AS name FROM color_option ORDER BY sort_order ASC, color_id ASC'
  );
  return groups.map((g) => ({
    ...g,
    colors: colors.filter((c) => c.groupId === g.id).map((c) => ({ id: c.id, name: c.name }))
  }));
}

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

router.get('/tags', authRequired, async (req, res, next) => {
  try {
    const { type } = req.query;
    const params = [req.user.userId];
    let sql =
      "SELECT tag_id AS id, tag_name AS name, tag_type AS type FROM tag " +
      "WHERE status = 1 AND (tag_type <> '自定义' OR user_id = ?)";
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

router.get('/color-groups', async (_req, res, next) => {
  try {
    res.json({ code: 0, message: 'ok', data: await fetchColorGroups() });
  } catch (err) {
    next(err);
  }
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

// 标签管理（自定义标签按用户隔离；预置类型标签为全局共享）
router.post('/tags', authRequired, async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const type = String(req.body.type || '').trim();
    if (!name || !TAG_TYPES.includes(type)) {
      res.status(400).json({ code: 400, message: '请填写标签名称并选择类型' });
      return;
    }
    const scope = ownerScope(type, req.user.userId);
    const [dup] = await pool.query(
      `SELECT tag_id FROM tag WHERE tag_name = ? AND tag_type = ? AND ${scope.cond}`,
      [name, type, ...scope.params]
    );
    if (dup.length) {
      res.status(409).json({ code: 409, message: '该标签已存在' });
      return;
    }
    const [r] = await pool.query(
      'INSERT INTO tag (tag_name, tag_type, status, user_id) VALUES (?, ?, 1, ?)',
      [name, type, scope.ownerId]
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
    const [[existing]] = await pool.query(
      'SELECT tag_id, tag_type, user_id FROM tag WHERE tag_id = ?',
      [id]
    );
    if (!existing || !isTagOwnedOrGlobal(existing, req.user.userId)) {
      res.status(404).json({ code: 404, message: '标签不存在或无权操作' });
      return;
    }
    const scope = ownerScope(existing.tag_type, req.user.userId);
    const [dup] = await pool.query(
      `SELECT tag_id FROM tag WHERE tag_name = ? AND tag_type = ? AND ${scope.cond} AND tag_id <> ?`,
      [name, existing.tag_type, ...scope.params, id]
    );
    if (dup.length) {
      res.status(409).json({ code: 409, message: '该标签已存在' });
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
    const [[existing]] = await pool.query(
      'SELECT tag_id, tag_type, user_id FROM tag WHERE tag_id = ?',
      [id]
    );
    if (!existing || !isTagOwnedOrGlobal(existing, req.user.userId)) {
      res.status(404).json({ code: 404, message: '标签不存在或无权操作' });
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

    const scope = ownerScope(type, req.user.userId);

    await conn.beginTransaction();

    const targetId = await ensureTag(conn, targetName, type, scope.ownerId);

    for (const sn of sourceNames) {
      const [[s]] = await conn.query(
        `SELECT tag_id FROM tag WHERE tag_name = ? AND tag_type = ? AND ${scope.cond}`,
        [sn, type, ...scope.params]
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

// 色系管理（全局共享，与分类、预置标签一致）
router.post('/color-groups', authRequired, async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    if (!name) {
      res.status(400).json({ code: 400, message: '请填写色系名称' });
      return;
    }
    const [dup] = await pool.query('SELECT group_id FROM color_group WHERE group_name = ?', [name]);
    if (dup.length) {
      res.status(409).json({ code: 409, message: '色系已存在' });
      return;
    }
    const [[{ maxSort }]] = await pool.query(
      'SELECT COALESCE(MAX(sort_order), 0) AS maxSort FROM color_group'
    );
    const sortOrder = req.body.sortOrder !== undefined && Number.isFinite(Number(req.body.sortOrder))
      ? Number(req.body.sortOrder)
      : Number(maxSort) + 1;
    const [r] = await pool.query(
      'INSERT INTO color_group (group_name, sort_order) VALUES (?, ?)',
      [name, sortOrder]
    );
    res.status(201).json({ code: 0, message: 'ok', data: { id: r.insertId, name, sortOrder } });
  } catch (err) {
    next(err);
  }
});

router.put('/color-groups/:id', authRequired, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const name = String(req.body.name || '').trim();
    if (!Number.isInteger(id) || id <= 0 || !name) {
      res.status(400).json({ code: 400, message: '参数不合法' });
      return;
    }
    const [[existing]] = await pool.query('SELECT group_id FROM color_group WHERE group_id = ?', [id]);
    if (!existing) {
      res.status(404).json({ code: 404, message: '色系不存在' });
      return;
    }
    const [dup] = await pool.query(
      'SELECT group_id FROM color_group WHERE group_name = ? AND group_id <> ?',
      [name, id]
    );
    if (dup.length) {
      res.status(409).json({ code: 409, message: '色系已存在' });
      return;
    }
    const sortOrder = req.body.sortOrder !== undefined && Number.isFinite(Number(req.body.sortOrder))
      ? Number(req.body.sortOrder)
      : null;
    await pool.query(
      'UPDATE color_group SET group_name = ?, sort_order = COALESCE(?, sort_order) WHERE group_id = ?',
      [name, sortOrder, id]
    );
    res.json({ code: 0, message: 'ok', data: { id } });
  } catch (err) {
    next(err);
  }
});

router.delete('/color-groups/:id', authRequired, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ code: 400, message: '无效的色系编号' });
      return;
    }
    const [delRes] = await pool.query('DELETE FROM color_group WHERE group_id = ?', [id]);
    if (delRes.affectedRows === 0) {
      res.status(404).json({ code: 404, message: '色系不存在' });
      return;
    }
    res.json({ code: 0, message: 'ok', data: { id } });
  } catch (err) {
    next(err);
  }
});

router.post('/color-groups/:id/colors', authRequired, async (req, res, next) => {
  try {
    const groupId = Number(req.params.id);
    const name = String(req.body.name || '').trim();
    if (!Number.isInteger(groupId) || groupId <= 0 || !name) {
      res.status(400).json({ code: 400, message: '参数不合法' });
      return;
    }
    const [[group]] = await pool.query('SELECT group_id FROM color_group WHERE group_id = ?', [groupId]);
    if (!group) {
      res.status(404).json({ code: 404, message: '色系不存在' });
      return;
    }
    const [dup] = await pool.query('SELECT color_id, group_id FROM color_option WHERE color_name = ?', [name]);
    if (dup.length) {
      res.status(409).json({
        code: 409,
        message: dup[0].group_id === groupId ? '该颜色已存在于当前色系' : '该颜色已存在于其他色系'
      });
      return;
    }
    const [[{ maxSort }]] = await pool.query(
      'SELECT COALESCE(MAX(sort_order), 0) AS maxSort FROM color_option WHERE group_id = ?',
      [groupId]
    );
    const [r] = await pool.query(
      'INSERT INTO color_option (group_id, color_name, sort_order) VALUES (?, ?, ?)',
      [groupId, name, Number(maxSort) + 1]
    );
    res.status(201).json({ code: 0, message: 'ok', data: { id: r.insertId, name, groupId } });
  } catch (err) {
    next(err);
  }
});

router.put('/colors/:id', authRequired, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const id = Number(req.params.id);
    const name = String(req.body.name || '').trim();
    if (!Number.isInteger(id) || id <= 0 || !name) {
      res.status(400).json({ code: 400, message: '参数不合法' });
      return;
    }
    const [[existing]] = await conn.query(
      'SELECT color_id, color_name FROM color_option WHERE color_id = ?',
      [id]
    );
    if (!existing) {
      res.status(404).json({ code: 404, message: '颜色不存在' });
      return;
    }
    if (existing.color_name === name) {
      res.json({ code: 0, message: 'ok', data: { id } });
      return;
    }
    const [dup] = await conn.query(
      'SELECT color_id FROM color_option WHERE color_name = ? AND color_id <> ?',
      [name, id]
    );
    if (dup.length) {
      res.status(409).json({ code: 409, message: '该颜色已存在' });
      return;
    }
    await conn.beginTransaction();
    await conn.query('UPDATE color_option SET color_name = ? WHERE color_id = ?', [name, id]);
    await conn.query('UPDATE clothing SET color = ? WHERE color = ?', [name, existing.color_name]);
    await conn.commit();
    res.json({ code: 0, message: 'ok', data: { id } });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

router.delete('/colors/:id', authRequired, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ code: 400, message: '无效的颜色编号' });
      return;
    }
    const [delRes] = await pool.query('DELETE FROM color_option WHERE color_id = ?', [id]);
    if (delRes.affectedRows === 0) {
      res.status(404).json({ code: 404, message: '颜色不存在' });
      return;
    }
    res.json({ code: 0, message: 'ok', data: { id } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
