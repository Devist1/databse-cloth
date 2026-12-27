const VALID_STATUSES = ['在衣橱', '清洗ing', '穿ing'];

function parseCsvParam(value) {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.flatMap((v) => String(v).split(',')).map((s) => s.trim()).filter(Boolean);
  }
  return String(value).split(',').map((s) => s.trim()).filter(Boolean);
}

function groupTagsByType(tagRows) {
  const grouped = {
    seasonTags: [],
    styleTags: [],
    occasionTags: [],
    preferenceTags: [],
    customTags: []
  };

  for (const row of tagRows) {
    if (row.tag_type === '季节') grouped.seasonTags.push(row.tag_name);
    else if (row.tag_type === '风格') grouped.styleTags.push(row.tag_name);
    else if (row.tag_type === '场合') grouped.occasionTags.push(row.tag_name);
    else if (row.tag_type === '喜欢程度') grouped.preferenceTags.push(row.tag_name);
    else grouped.customTags.push(row.tag_name);
  }

  return grouped;
}

async function attachTagsToClothes(conn, clothingRows) {
  if (!clothingRows.length) return [];

  const ids = clothingRows.map((r) => r.clothing_id);
  const placeholders = ids.map(() => '?').join(',');
  const [tagRows] = await conn.query(
    `SELECT ct.clothing_id, t.tag_id, t.tag_name, t.tag_type
     FROM clothing_tag ct
     INNER JOIN tag t ON ct.tag_id = t.tag_id
     WHERE ct.clothing_id IN (${placeholders})
     ORDER BY t.tag_id ASC`,
    ids
  );

  const tagMap = new Map();
  for (const row of tagRows) {
    if (!tagMap.has(row.clothing_id)) tagMap.set(row.clothing_id, []);
    tagMap.get(row.clothing_id).push(row);
  }

  return clothingRows.map((row) => {
    const grouped = groupTagsByType(tagMap.get(row.clothing_id) || []);
    return {
      id: row.clothing_id,
      name: row.clothing_name,
      categoryId: row.category_id,
      category: row.category_name,
      brand: row.brand || '',
      color: row.color,
      size: row.size || '',
      price: row.price !== null && row.price !== undefined ? Number(row.price) : '',
      imageUrl: row.image_url || '',
      status: row.status,
      description: row.description || '',
      outfitCount: Number(row.outfit_count || 0),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      ...grouped
    };
  });
}

function classifyOutfitSlots(items) {
  const tops = items.filter((i) => ['上衣', '外套', '连衣裙'].includes(i.category));
  const bottoms = items.filter((i) => ['裤装', '裙子'].includes(i.category));
  const shoes = items.filter((i) => ['鞋子', '袜子'].includes(i.category));
  const accents = items.filter((i) => ['包包', '配饰'].includes(i.category));
  const hasDress = items.some((i) => i.category === '连衣裙');
  const hasShoes = shoes.some((i) => i.category === '鞋子');

  const missing = [];
  const topOk = tops.length > 0;
  const bottomOk = bottoms.length > 0 || hasDress;
  if (!topOk) missing.push('上衣');
  if (!bottomOk) missing.push('下衣');
  if (!hasShoes) missing.push('鞋子');

  return {
    tops,
    bottoms,
    shoes,
    accents,
    missing,
    isComplete: missing.length === 0
  };
}

async function hydrateOutfits(conn, outfitRows) {
  if (!outfitRows.length) return [];

  const outfitIds = outfitRows.map((o) => o.outfit_id);
  const placeholders = outfitIds.map(() => '?').join(',');
  const [linkRows] = await conn.query(
    `SELECT oi.outfit_id, cs.*
     FROM outfit_item oi
     INNER JOIN v_clothing_summary cs ON oi.clothing_id = cs.clothing_id
     INNER JOIN category cat ON cs.category_id = cat.category_id
     WHERE oi.outfit_id IN (${placeholders})
     ORDER BY cat.sort_order ASC, cs.clothing_id ASC`,
    outfitIds
  );

  const uniqueClothesMap = new Map();
  for (const row of linkRows) {
    if (!uniqueClothesMap.has(row.clothing_id)) {
      uniqueClothesMap.set(row.clothing_id, row);
    }
  }

  const hydratedClothes = await attachTagsToClothes(conn, Array.from(uniqueClothesMap.values()));
  const clothesById = new Map(hydratedClothes.map((c) => [c.id, c]));

  const outfitItemsMap = new Map();
  for (const row of linkRows) {
    if (!outfitItemsMap.has(row.outfit_id)) outfitItemsMap.set(row.outfit_id, []);
    const item = clothesById.get(row.clothing_id);
    if (item) outfitItemsMap.get(row.outfit_id).push(item);
  }

  return outfitRows.map((o) => {
    const items = outfitItemsMap.get(o.outfit_id) || [];
    const slots = classifyOutfitSlots(items);
    const allTags = Array.from(
      new Set(
        items.flatMap((i) => [
          ...i.seasonTags,
          ...i.styleTags,
          ...i.occasionTags,
          ...i.preferenceTags,
          ...i.customTags
        ])
      )
    );

    return {
      id: o.outfit_id,
      name: o.outfit_name,
      note: o.note || '',
      itemIds: items.map((i) => i.id),
      items,
      slots,
      isComplete: slots.isComplete,
      missing: slots.missing,
      tags: allTags,
      createdAt: o.created_at,
      updatedAt: o.updated_at
    };
  });
}

async function ensureTag(conn, name, type, userId) {
  const ownerId = type === '自定义' ? userId : null;
  const ownerCond = ownerId === null ? 'user_id IS NULL' : 'user_id = ?';
  const ownerParams = ownerId === null ? [] : [ownerId];
  const [[existing]] = await conn.query(
    `SELECT tag_id FROM tag WHERE tag_name = ? AND tag_type = ? AND ${ownerCond}`,
    [name, type, ...ownerParams]
  );
  if (existing) return existing.tag_id;

  const [r] = await conn.query(
    'INSERT INTO tag (tag_name, tag_type, status, user_id) VALUES (?, ?, 1, ?)',
    [name, type, ownerId]
  );
  return r.insertId;
}

async function syncClothingTags(conn, clothingId, payload, userId) {
  await conn.query('DELETE FROM clothing_tag WHERE clothing_id = ?', [clothingId]);

  const tagEntries = [];
  const pushGroup = (list, type) => {
    const unique = Array.from(
      new Set((Array.isArray(list) ? list : []).map((v) => String(v).trim()).filter(Boolean))
    );
    for (const name of unique) {
      tagEntries.push({ name, type });
    }
  };

  pushGroup(payload.seasonTags, '季节');
  pushGroup(payload.styleTags, '风格');
  pushGroup(payload.occasionTags, '场合');
  pushGroup(payload.preferenceTags, '喜欢程度');
  pushGroup(payload.customTags, '自定义');

  for (const entry of tagEntries) {
    const tagId = await ensureTag(conn, entry.name, entry.type, userId);
    if (tagId) {
      await conn.query(
        'INSERT IGNORE INTO clothing_tag (clothing_id, tag_id) VALUES (?, ?)',
        [clothingId, tagId]
      );
    }
  }
}

module.exports = {
  VALID_STATUSES,
  parseCsvParam,
  attachTagsToClothes,
  classifyOutfitSlots,
  hydrateOutfits,
  ensureTag,
  syncClothingTags
};
