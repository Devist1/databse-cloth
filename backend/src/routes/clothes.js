const express = require('express');
const pool = require('../config/db');
const {
  VALID_STATUSES,
  parseCsvParam,
  attachTagsToClothes,
  hydrateOutfits,
  syncClothingTags
} = require('../utils/formatters');

const router = express.Router();

function appendTagGroupCondition(where, params, values, tagType) {
  if (!values.length) return;
  const placeholders = values.map(() => '?').join(',');
  where.push(
    `EXISTS (
      SELECT 1 FROM clothing_tag ct
      INNER JOIN tag t ON ct.tag_id = t.tag_id
      WHERE ct.clothing_id = cs.clothing_id
        AND t.tag_type = ?
        AND t.tag_name IN (${placeholders})
    )`
  );
  params.push(tagType, ...values);
}

router.get('/', async (req, res, next) => {
  try {
    const keyword = String(req.query.keyword || '').trim();
    const categories = parseCsvParam(req.query.categories);
    const seasonTags = parseCsvParam(req.query.seasonTags);
    const styleTags = parseCsvParam(req.query.styleTags);
    const occasionTags = parseCsvParam(req.query.occasionTags);
    const preferenceTags = parseCsvParam(req.query.preferenceTags);
    const statuses = parseCsvParam(req.query.statuses);

    const where = [];
    const params = [];

    if (keyword) {
      where.push(
        `(
          cs.clothing_name LIKE CONCAT('%', ?, '%')
          OR cs.color LIKE CONCAT('%', ?, '%')
          OR COALESCE(cs.brand, '') LIKE CONCAT('%', ?, '%')
          OR cs.category_name LIKE CONCAT('%', ?, '%')
          OR EXISTS (
            SELECT 1 FROM clothing_tag ct
            INNER JOIN tag t ON ct.tag_id = t.tag_id
            WHERE ct.clothing_id = cs.clothing_id
              AND t.tag_name LIKE CONCAT('%', ?, '%')
          )
        )`
      );
      params.push(keyword, keyword, keyword, keyword, keyword);
    }

    if (categories.length) {
      const ph = categories.map(() => '?').join(',');
      where.push(`cs.category_name IN (${ph})`);
      params.push(...categories);
    }

    appendTagGroupCondition(where, params, seasonTags, '季节');
    appendTagGroupCondition(where, params, styleTags, '风格');
    appendTagGroupCondition(where, params, occasionTags, '场合');
    appendTagGroupCondition(where, params, preferenceTags, '喜欢程度');

    if (statuses.length) {
      const ph = statuses.map(() => '?').join(',');
      where.push(`cs.status IN (${ph})`);
      params.push(...statuses);
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [rows] = await pool.query(
      `SELECT cs.*
       FROM v_clothing_summary cs
       ${whereClause}
       ORDER BY cs.created_at DESC, cs.clothing_id DESC`,
      params
    );

    const items = await attachTagsToClothes(pool, rows);
    res.json({ code: 0, message: 'ok', data: items });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ code: 400, message: '无效的衣物编号' });
      return;
    }

    const [rows] = await pool.query(
      'SELECT * FROM v_clothing_summary WHERE clothing_id = ?',
      [id]
    );
    if (!rows.length) {
      res.status(404).json({ code: 404, message: '衣物不存在' });
      return;
    }

    const [item] = await attachTagsToClothes(pool, rows);
    const [outfitRows] = await pool.query(
      `SELECT o.*
       FROM outfit o
       INNER JOIN outfit_item oi ON o.outfit_id = oi.outfit_id
       WHERE oi.clothing_id = ?
       ORDER BY o.updated_at DESC, o.outfit_id DESC`,
      [id]
    );
    const outfits = await hydrateOutfits(pool, outfitRows);

    res.json({ code: 0, message: 'ok', data: { ...item, outfits } });
  } catch (err) {
    next(err);
  }
});

async function resolveCategoryId(conn, categoryName, categoryId) {
  if (categoryId) {
    const [[row]] = await conn.query(
      'SELECT category_id FROM category WHERE category_id = ? AND status = 1',
      [Number(categoryId)]
    );
    if (row) return row.category_id;
  }
  if (categoryName) {
    const [[row]] = await conn.query(
      'SELECT category_id FROM category WHERE category_name = ? AND status = 1',
      [String(categoryName).trim()]
    );
    if (row) return row.category_id;
  }
  return null;
}

function validateClothingPayload(body) {
  const name = String(body.name || '').trim();
  const color = String(body.color || '').trim();
  const seasonTags = Array.isArray(body.seasonTags)
    ? body.seasonTags.map((v) => String(v).trim()).filter(Boolean)
    : [];
  const status = body.status ? String(body.status).trim() : '在衣橱';

  if (!name) return '请填写衣物名称';
  if (!color) return '请填写衣物颜色';
  if (!seasonTags.length) return '请至少选择一个季节标签';
  if (!VALID_STATUSES.includes(status)) return '衣物状态不合法';

  if (body.price !== '' && body.price !== null && body.price !== undefined) {
    const num = Number(body.price);
    if (Number.isNaN(num) || num < 0) return '价格必须为非负数字';
  }
  return null;
}

router.post('/', async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const validationErr = validateClothingPayload(req.body);
    if (validationErr) {
      res.status(400).json({ code: 400, message: validationErr });
      return;
    }

    const categoryId = await resolveCategoryId(conn, req.body.category, req.body.categoryId);
    if (!categoryId) {
      res.status(400).json({ code: 400, message: '请选择有效的衣物分类' });
      return;
    }

    const priceVal =
      req.body.price === '' || req.body.price === null || req.body.price === undefined
        ? null
        : Number(req.body.price);

    await conn.beginTransaction();

    const [insertRes] = await conn.query(
      `INSERT INTO clothing (
        clothing_name, category_id, brand, color, size, price, image_url, status, description
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        String(req.body.name).trim(),
        categoryId,
        req.body.brand ? String(req.body.brand).trim() : null,
        String(req.body.color).trim(),
        req.body.size ? String(req.body.size).trim() : 'M',
        priceVal,
        req.body.imageUrl ? String(req.body.imageUrl).trim() : null,
        req.body.status || '在衣橱',
        req.body.description ? String(req.body.description).trim() : null
      ]
    );

    const newId = insertRes.insertId;
    await syncClothingTags(conn, newId, req.body);

    await conn.commit();

    const [rows] = await pool.query('SELECT * FROM v_clothing_summary WHERE clothing_id = ?', [newId]);
    const [created] = await attachTagsToClothes(pool, rows);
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
      res.status(400).json({ code: 400, message: '无效的衣物编号' });
      return;
    }

    const validationErr = validateClothingPayload(req.body);
    if (validationErr) {
      res.status(400).json({ code: 400, message: validationErr });
      return;
    }

    const [[existing]] = await conn.query('SELECT clothing_id FROM clothing WHERE clothing_id = ?', [id]);
    if (!existing) {
      res.status(404).json({ code: 404, message: '衣物不存在' });
      return;
    }

    const categoryId = await resolveCategoryId(conn, req.body.category, req.body.categoryId);
    if (!categoryId) {
      res.status(400).json({ code: 400, message: '请选择有效的衣物分类' });
      return;
    }

    const priceVal =
      req.body.price === '' || req.body.price === null || req.body.price === undefined
        ? null
        : Number(req.body.price);

    await conn.beginTransaction();

    await conn.query(
      `UPDATE clothing
       SET clothing_name = ?,
           category_id = ?,
           brand = ?,
           color = ?,
           size = ?,
           price = ?,
           image_url = ?,
           status = ?,
           description = ?
       WHERE clothing_id = ?`,
      [
        String(req.body.name).trim(),
        categoryId,
        req.body.brand ? String(req.body.brand).trim() : null,
        String(req.body.color).trim(),
        req.body.size ? String(req.body.size).trim() : 'M',
        priceVal,
        req.body.imageUrl ? String(req.body.imageUrl).trim() : null,
        req.body.status || '在衣橱',
        req.body.description ? String(req.body.description).trim() : null,
        id
      ]
    );

    await syncClothingTags(conn, id, req.body);

    await conn.commit();

    const [rows] = await pool.query('SELECT * FROM v_clothing_summary WHERE clothing_id = ?', [id]);
    const [updated] = await attachTagsToClothes(pool, rows);
    res.json({ code: 0, message: 'ok', data: updated });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

router.patch('/:id/status', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const status = String(req.body.status || '').trim();
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ code: 400, message: '无效的衣物编号' });
      return;
    }
    if (!VALID_STATUSES.includes(status)) {
      res.status(400).json({ code: 400, message: '状态仅支持：在衣橱、清洗ing、穿ing' });
      return;
    }

    const [result] = await pool.query(
      'UPDATE clothing SET status = ? WHERE clothing_id = ?',
      [status, id]
    );
    if (result.affectedRows === 0) {
      res.status(404).json({ code: 404, message: '衣物不存在' });
      return;
    }

    res.json({ code: 0, message: 'ok', data: { id, status } });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ code: 400, message: '无效的衣物编号' });
      return;
    }

    await conn.beginTransaction();

    const [delRes] = await conn.query('DELETE FROM clothing WHERE clothing_id = ?', [id]);
    if (delRes.affectedRows === 0) {
      await conn.rollback();
      res.status(404).json({ code: 404, message: '衣物不存在' });
      return;
    }

    await conn.query(
      `DELETE FROM outfit
       WHERE NOT EXISTS (
         SELECT 1 FROM outfit_item oi WHERE oi.outfit_id = outfit.outfit_id
       )`
    );

    await conn.commit();
    res.json({ code: 0, message: 'ok', data: { id } });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

module.exports = router;
