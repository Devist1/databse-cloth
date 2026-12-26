const express = require('express');
const pool = require('../config/db');
const { parseCsvParam, hydrateOutfits } = require('../utils/formatters');

const router = express.Router();

function appendOutfitTagCondition(where, params, values, tagType) {
  if (!values.length) return;
  const placeholders = values.map(() => '?').join(',');
  where.push(
    `EXISTS (
      SELECT 1 FROM outfit_item oi
      INNER JOIN clothing_tag ct ON oi.clothing_id = ct.clothing_id
      INNER JOIN tag t ON ct.tag_id = t.tag_id
      WHERE oi.outfit_id = vo.outfit_id
        AND t.tag_type = ?
        AND t.tag_name IN (${placeholders})
    )`
  );
  params.push(tagType, ...values);
}

router.get('/', async (req, res, next) => {
  try {
    const keyword = String(req.query.keyword || '').trim();
    const completion = String(req.query.completion || 'all').trim();
    const categories = parseCsvParam(req.query.categories);
    const seasonTags = parseCsvParam(req.query.seasonTags);
    const styleTags = parseCsvParam(req.query.styleTags);
    const occasionTags = parseCsvParam(req.query.occasionTags);
    const preferenceTags = parseCsvParam(req.query.preferenceTags);
    const customTags = parseCsvParam(req.query.customTags);
    const statuses = parseCsvParam(req.query.statuses);

    const where = [];
    const params = [];

    where.push('vo.user_id = ?');
    params.push(req.user.userId);

    if (keyword) {
      where.push(
        `(
          vo.outfit_name LIKE CONCAT('%', ?, '%')
          OR COALESCE(vo.note, '') LIKE CONCAT('%', ?, '%')
          OR EXISTS (
            SELECT 1 FROM outfit_item oi
            INNER JOIN clothing c ON oi.clothing_id = c.clothing_id
            INNER JOIN category cat ON c.category_id = cat.category_id
            LEFT JOIN clothing_tag ct ON c.clothing_id = ct.clothing_id
            LEFT JOIN tag t ON ct.tag_id = t.tag_id
            WHERE oi.outfit_id = vo.outfit_id
              AND (
                c.clothing_name LIKE CONCAT('%', ?, '%')
                OR c.color LIKE CONCAT('%', ?, '%')
                OR COALESCE(c.brand, '') LIKE CONCAT('%', ?, '%')
                OR cat.category_name LIKE CONCAT('%', ?, '%')
                OR t.tag_name LIKE CONCAT('%', ?, '%')
              )
          )
        )`
      );
      params.push(keyword, keyword, keyword, keyword, keyword, keyword, keyword);
    }

    if (categories.length) {
      const ph = categories.map(() => '?').join(',');
      where.push(
        `EXISTS (
          SELECT 1 FROM outfit_item oi
          INNER JOIN clothing c ON oi.clothing_id = c.clothing_id
          INNER JOIN category cat ON c.category_id = cat.category_id
          WHERE oi.outfit_id = vo.outfit_id
            AND cat.category_name IN (${ph})
        )`
      );
      params.push(...categories);
    }

    appendOutfitTagCondition(where, params, seasonTags, '季节');
    appendOutfitTagCondition(where, params, styleTags, '风格');
    appendOutfitTagCondition(where, params, occasionTags, '场合');
    appendOutfitTagCondition(where, params, preferenceTags, '喜欢程度');
    appendOutfitTagCondition(where, params, customTags, '自定义');

    if (statuses.length) {
      const ph = statuses.map(() => '?').join(',');
      where.push(
        `EXISTS (
          SELECT 1 FROM outfit_item oi
          INNER JOIN clothing c ON oi.clothing_id = c.clothing_id
          WHERE oi.outfit_id = vo.outfit_id
            AND c.status IN (${ph})
        )`
      );
      params.push(...statuses);
    }

    const whereClause = `WHERE ${where.join(' AND ')}`;
    const [rows] = await pool.query(
      `SELECT vo.*
       FROM v_outfit_completion vo
       ${whereClause}
       ORDER BY vo.updated_at DESC, vo.outfit_id DESC`,
      params
    );

    const allHydrated = await hydrateOutfits(pool, rows);
    const completedCount = allHydrated.filter((o) => o.isComplete).length;
    const incompleteCount = allHydrated.length - completedCount;

    let filtered = allHydrated;
    if (completion === 'completed') filtered = allHydrated.filter((o) => o.isComplete);
    else if (completion === 'incomplete') filtered = allHydrated.filter((o) => !o.isComplete);

    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 10));
    const total = filtered.length;
    const start = (page - 1) * pageSize;
    const list = filtered.slice(start, start + pageSize);

    res.json({
      code: 0,
      message: 'ok',
      data: {
        list,
        total,
        page,
        pageSize,
        counts: {
          all: allHydrated.length,
          completed: completedCount,
          incomplete: incompleteCount
        }
      }
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ code: 400, message: '无效的搭配编号' });
      return;
    }

    const [rows] = await pool.query(
      'SELECT * FROM outfit WHERE outfit_id = ? AND user_id = ?',
      [id, req.user.userId]
    );
    if (!rows.length) {
      res.status(404).json({ code: 404, message: '搭配方案不存在' });
      return;
    }

    const [outfit] = await hydrateOutfits(pool, rows);
    res.json({ code: 0, message: 'ok', data: outfit });
  } catch (err) {
    next(err);
  }
});

function parseItemIds(rawIds) {
  if (!Array.isArray(rawIds)) return [];
  return Array.from(
    new Set(rawIds.map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0))
  );
}

router.post('/', async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const name = String(req.body.name || '').trim();
    const note = req.body.note ? String(req.body.note).trim() : null;
    const itemIds = parseItemIds(req.body.itemIds);

    if (!name) {
      res.status(400).json({ code: 400, message: '请填写搭配名称' });
      return;
    }
    if (!itemIds.length) {
      res.status(400).json({ code: 400, message: '请至少选择一件单品加入搭配' });
      return;
    }

    const placeholders = itemIds.map(() => '?').join(',');
    const [validRows] = await conn.query(
      `SELECT clothing_id FROM clothing WHERE clothing_id IN (${placeholders}) AND user_id = ?`,
      [...itemIds, req.user.userId]
    );
    if (validRows.length !== itemIds.length) {
      res.status(400).json({ code: 400, message: '所选衣物中存在无效记录' });
      return;
    }

    await conn.beginTransaction();

    const [insertRes] = await conn.query(
      'INSERT INTO outfit (user_id, outfit_name, note) VALUES (?, ?, ?)',
      [req.user.userId, name, note]
    );
    const outfitId = insertRes.insertId;

    for (const clothingId of itemIds) {
      await conn.query(
        'INSERT IGNORE INTO outfit_item (outfit_id, clothing_id) VALUES (?, ?)',
        [outfitId, clothingId]
      );
    }

    await conn.commit();

    const [rows] = await pool.query(
      'SELECT * FROM outfit WHERE outfit_id = ? AND user_id = ?',
      [outfitId, req.user.userId]
    );
    const [created] = await hydrateOutfits(pool, rows);
    res.status(201).json({ code: 0, message: 'ok', data: created });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

router.put('/:id', async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ code: 400, message: '无效的搭配编号' });
      return;
    }

    const name = String(req.body.name || '').trim();
    const note = req.body.note ? String(req.body.note).trim() : null;
    const itemIds = parseItemIds(req.body.itemIds);

    if (!name) {
      res.status(400).json({ code: 400, message: '请填写搭配名称' });
      return;
    }
    if (!itemIds.length) {
      res.status(400).json({ code: 400, message: '请至少选择一件单品加入搭配' });
      return;
    }

    const [[existing]] = await conn.query(
      'SELECT outfit_id FROM outfit WHERE outfit_id = ? AND user_id = ?',
      [id, req.user.userId]
    );
    if (!existing) {
      res.status(404).json({ code: 404, message: '搭配方案不存在' });
      return;
    }

    const placeholders = itemIds.map(() => '?').join(',');
    const [validRows] = await conn.query(
      `SELECT clothing_id FROM clothing WHERE clothing_id IN (${placeholders}) AND user_id = ?`,
      [...itemIds, req.user.userId]
    );
    if (validRows.length !== itemIds.length) {
      res.status(400).json({ code: 400, message: '所选衣物中存在无效记录' });
      return;
    }

    await conn.beginTransaction();

    await conn.query(
      'UPDATE outfit SET outfit_name = ?, note = ? WHERE outfit_id = ? AND user_id = ?',
      [name, note, id, req.user.userId]
    );
    await conn.query('DELETE FROM outfit_item WHERE outfit_id = ?', [id]);

    for (const clothingId of itemIds) {
      await conn.query(
        'INSERT IGNORE INTO outfit_item (outfit_id, clothing_id) VALUES (?, ?)',
        [id, clothingId]
      );
    }

    await conn.commit();

    const [rows] = await pool.query(
      'SELECT * FROM outfit WHERE outfit_id = ? AND user_id = ?',
      [id, req.user.userId]
    );
    const [updated] = await hydrateOutfits(pool, rows);
    res.json({ code: 0, message: 'ok', data: updated });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ code: 400, message: '无效的搭配编号' });
      return;
    }

    const [delRes] = await pool.query(
      'DELETE FROM outfit WHERE outfit_id = ? AND user_id = ?',
      [id, req.user.userId]
    );
    if (delRes.affectedRows === 0) {
      res.status(404).json({ code: 404, message: '搭配方案不存在' });
      return;
    }

    res.json({ code: 0, message: 'ok', data: { id } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
