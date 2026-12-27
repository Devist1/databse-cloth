const express = require('express');
const pool = require('../config/db');
const {
  VALID_STATUSES,
  parseCsvParam,
  attachTagsToClothes,
  classifyOutfitSlots,
  hydrateOutfits,
  syncClothingTags
} = require('../utils/formatters');
const { removeImageFile } = require('../utils/storage');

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

function buildListWhere(query) {
  const keyword = String(query.keyword || '').trim();
  const categories = parseCsvParam(query.categories);
  const seasonTags = parseCsvParam(query.seasonTags);
  const styleTags = parseCsvParam(query.styleTags);
  const occasionTags = parseCsvParam(query.occasionTags);
  const preferenceTags = parseCsvParam(query.preferenceTags);
  const customTags = parseCsvParam(query.customTags);
  const colors = parseCsvParam(query.colors);
  const statuses = parseCsvParam(query.statuses);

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
  appendTagGroupCondition(where, params, customTags, '自定义');

  if (colors.length) {
    const ph = colors.map(() => '?').join(',');
    where.push(`cs.color IN (${ph})`);
    params.push(...colors);
  }

  if (statuses.length) {
    const ph = statuses.map(() => '?').join(',');
    where.push(`cs.status IN (${ph})`);
    params.push(...statuses);
  }

  return { where, params };
}

router.get('/', async (req, res, next) => {
  try {
    const { where, params } = buildListWhere(req.query);
    const userId = req.user.userId;

    where.push('cs.user_id = ?');
    params.push(userId);

    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 12));
    const offset = (page - 1) * pageSize;

    const whereClause = `WHERE ${where.join(' AND ')}`;

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM v_clothing_summary cs ${whereClause}`,
      params
    );

    const [rows] = await pool.query(
      `SELECT cs.*
       FROM v_clothing_summary cs
       ${whereClause}
       ORDER BY cs.created_at DESC, cs.clothing_id DESC
       LIMIT ? OFFSET ?`,
      [...params, pageSize, offset]
    );

    const list = await attachTagsToClothes(pool, rows);
    res.json({
      code: 0,
      message: 'ok',
      data: { list, total: Number(total), page, pageSize }
    });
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
      'SELECT * FROM v_clothing_summary WHERE clothing_id = ? AND user_id = ?',
      [id, req.user.userId]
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
       WHERE oi.clothing_id = ? AND o.user_id = ?
       ORDER BY o.updated_at DESC, o.outfit_id DESC`,
      [id, req.user.userId]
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
  const imageUrl = String(body.imageUrl || '').trim();
  const seasonTags = Array.isArray(body.seasonTags)
    ? body.seasonTags.map((v) => String(v).trim()).filter(Boolean)
    : [];
  const status = body.status ? String(body.status).trim() : '在衣橱';

  if (!name) return '请填写衣物名称';
  if (!imageUrl) return '请上传衣物主图';
  if (!color) return '请填写衣物颜色';
  if (!seasonTags.length) return '请至少选择一个季节标签';
  if (!VALID_STATUSES.includes(status)) return '衣物状态不合法';

  if (body.price !== '' && body.price !== null && body.price !== undefined) {
    const num = Number(body.price);
    if (Number.isNaN(num) || num < 0) return '价格必须为非负数字';
  }
  return null;
}

function normalizePrice(value) {
  if (value === '' || value === null || value === undefined) return null;
  const num = Number(value);
  return Number.isNaN(num) ? null : num;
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

    await conn.beginTransaction();

    const [insertRes] = await conn.query(
      `INSERT INTO clothing (
        user_id, clothing_name, category_id, brand, color, size, price, image_url, status, description
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.userId,
        String(req.body.name).trim(),
        categoryId,
        req.body.brand ? String(req.body.brand).trim() : null,
        String(req.body.color).trim(),
        req.body.size ? String(req.body.size).trim() : 'M',
        normalizePrice(req.body.price),
        req.body.imageUrl ? String(req.body.imageUrl).trim() : null,
        req.body.status || '在衣橱',
        req.body.description ? String(req.body.description).trim() : null
      ]
    );

    const newId = insertRes.insertId;
    await syncClothingTags(conn, newId, req.body, req.user.userId);

    await conn.commit();

    const [rows] = await pool.query(
      'SELECT * FROM v_clothing_summary WHERE clothing_id = ? AND user_id = ?',
      [newId, req.user.userId]
    );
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

    const [[existing]] = await conn.query(
      'SELECT image_url FROM clothing WHERE clothing_id = ? AND user_id = ?',
      [id, req.user.userId]
    );
    if (!existing) {
      res.status(404).json({ code: 404, message: '衣物不存在' });
      return;
    }

    const categoryId = await resolveCategoryId(conn, req.body.category, req.body.categoryId);
    if (!categoryId) {
      res.status(400).json({ code: 400, message: '请选择有效的衣物分类' });
      return;
    }

    const newImageUrl = req.body.imageUrl ? String(req.body.imageUrl).trim() : null;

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
       WHERE clothing_id = ? AND user_id = ?`,
      [
        String(req.body.name).trim(),
        categoryId,
        req.body.brand ? String(req.body.brand).trim() : null,
        String(req.body.color).trim(),
        req.body.size ? String(req.body.size).trim() : 'M',
        normalizePrice(req.body.price),
        newImageUrl,
        req.body.status || '在衣橱',
        req.body.description ? String(req.body.description).trim() : null,
        id,
        req.user.userId
      ]
    );

    await syncClothingTags(conn, id, req.body, req.user.userId);

    await conn.commit();

    if (existing.image_url && existing.image_url !== newImageUrl) {
      removeImageFile(existing.image_url);
    }

    const [rows] = await pool.query(
      'SELECT * FROM v_clothing_summary WHERE clothing_id = ? AND user_id = ?',
      [id, req.user.userId]
    );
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
      'UPDATE clothing SET status = ? WHERE clothing_id = ? AND user_id = ?',
      [status, id, req.user.userId]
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

    const [[existing]] = await conn.query(
      'SELECT image_url FROM clothing WHERE clothing_id = ? AND user_id = ?',
      [id, req.user.userId]
    );
    if (!existing) {
      res.status(404).json({ code: 404, message: '衣物不存在' });
      return;
    }

    const [emptying] = await conn.query(
      `SELECT o.outfit_id, o.outfit_name
       FROM outfit o
       INNER JOIN outfit_item oi ON o.outfit_id = oi.outfit_id
       WHERE o.user_id = ?
         AND o.outfit_id IN (
           SELECT outfit_id FROM outfit_item WHERE clothing_id = ?
         )
       GROUP BY o.outfit_id, o.outfit_name
       HAVING COUNT(oi.clothing_id) = 1`,
      [req.user.userId, id]
    );

    const [affectedOutfitRows] = await conn.query(
      `SELECT o.*
       FROM outfit o
       INNER JOIN outfit_item oi ON o.outfit_id = oi.outfit_id
       WHERE oi.clothing_id = ? AND o.user_id = ?`,
      [id, req.user.userId]
    );
    const hydratedOutfits = await hydrateOutfits(conn, affectedOutfitRows);
    const incompleteOutfits = [];
    const remainingOutfitIds = [];
    for (const outfit of hydratedOutfits) {
      const remainingItems = outfit.items.filter((item) => item.id !== id);
      if (!remainingItems.length) continue;
      remainingOutfitIds.push(outfit.id);
      const slotsAfter = classifyOutfitSlots(remainingItems);
      if (outfit.isComplete && !slotsAfter.isComplete) {
        incompleteOutfits.push(outfit.name);
      }
    }

    await conn.beginTransaction();
    await conn.query(
      'DELETE FROM clothing WHERE clothing_id = ? AND user_id = ?',
      [id, req.user.userId]
    );
    await conn.query(
      `DELETE FROM outfit o
       WHERE NOT EXISTS (
         SELECT 1 FROM outfit_item oi WHERE oi.outfit_id = o.outfit_id
       )`
    );
    if (remainingOutfitIds.length) {
      const placeholders = remainingOutfitIds.map(() => '?').join(',');
      await conn.query(
        `UPDATE outfit SET updated_at = CURRENT_TIMESTAMP WHERE outfit_id IN (${placeholders})`,
        remainingOutfitIds
      );
    }
    await conn.query(
      `DELETE FROM tag
       WHERE tag_type = '自定义'
         AND user_id = ?
         AND NOT EXISTS (
           SELECT 1 FROM clothing_tag ct WHERE ct.tag_id = tag.tag_id
         )`,
      [req.user.userId]
    );
    await conn.commit();

    removeImageFile(existing.image_url);

    res.json({
      code: 0,
      message: 'ok',
      data: {
        id,
        deletedOutfits: emptying.map((o) => o.outfit_name),
        incompleteOutfits
      }
    });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

module.exports = router;
