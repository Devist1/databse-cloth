USE wardrobe_db;

SELECT
  c.clothing_id,
  c.clothing_name,
  cat.category_name,
  c.color,
  c.status,
  GROUP_CONCAT(t.tag_name ORDER BY t.tag_id SEPARATOR ' / ') AS tags
FROM clothing c
INNER JOIN category cat ON c.category_id = cat.category_id
LEFT JOIN clothing_tag ct ON c.clothing_id = ct.clothing_id
LEFT JOIN tag t ON ct.tag_id = t.tag_id
GROUP BY c.clothing_id, c.clothing_name, cat.category_name, c.color, c.status;

SELECT DISTINCT c.clothing_id, c.clothing_name, cat.category_name, c.color, c.brand
FROM clothing c
INNER JOIN category cat ON c.category_id = cat.category_id
LEFT JOIN clothing_tag ct ON c.clothing_id = ct.clothing_id
LEFT JOIN tag t ON ct.tag_id = t.tag_id
WHERE c.clothing_name LIKE '%白%'
   OR c.color LIKE '%白%'
   OR c.brand LIKE '%白%'
   OR cat.category_name LIKE '%白%'
   OR t.tag_name LIKE '%白%';

SELECT c.clothing_id, c.clothing_name, c.color
FROM clothing c
WHERE EXISTS (
    SELECT 1 FROM clothing_tag ct
    INNER JOIN tag t ON ct.tag_id = t.tag_id
    WHERE ct.clothing_id = c.clothing_id
      AND t.tag_type = '季节'
      AND t.tag_name IN ('春季', '秋季')
  )
  AND EXISTS (
    SELECT 1 FROM clothing_tag ct
    INNER JOIN tag t ON ct.tag_id = t.tag_id
    WHERE ct.clothing_id = c.clothing_id
      AND t.tag_type = '场合'
      AND t.tag_name IN ('约会')
  );

SELECT
  outfit_id,
  outfit_name,
  item_count,
  top_count,
  bottom_count,
  shoe_count,
  IF(is_complete = 1, '已完成', '未完成') AS completion_status
FROM v_outfit_completion
ORDER BY is_complete DESC, outfit_id ASC;

SELECT
  o.outfit_id,
  o.outfit_name,
  GROUP_CONCAT(CONCAT(cat.category_name, ':', c.clothing_name) ORDER BY cat.sort_order SEPARATOR ' + ') AS pieces
FROM outfit o
INNER JOIN outfit_item oi ON o.outfit_id = oi.outfit_id
INNER JOIN clothing c ON oi.clothing_id = c.clothing_id
INNER JOIN category cat ON c.category_id = cat.category_id
WHERE o.outfit_id IN (
  SELECT outfit_id FROM outfit_item WHERE clothing_id = 3
)
GROUP BY o.outfit_id, o.outfit_name;

SELECT
  cat.category_name,
  COUNT(c.clothing_id) AS garment_count,
  COALESCE(SUM(c.price), 0) AS total_value
FROM category cat
LEFT JOIN clothing c ON cat.category_id = c.category_id
GROUP BY cat.category_id, cat.category_name
HAVING COUNT(c.clothing_id) > 0
ORDER BY garment_count DESC;

-- 可读视图：直接查看「哪件衣物关联了哪个标签」，避免关联表只有两列数字
SELECT * FROM v_clothing_tag_readable
ORDER BY clothing_id ASC, tag_id ASC;

-- 连衣裙一件式：连衣裙同时满足上衣 + 下衣，配鞋即算已完成
SELECT
  o.outfit_name,
  IF(o.is_complete = 1, '已完成', '未完成') AS completion_status,
  o.top_count,
  o.bottom_count,
  o.shoe_count
FROM v_outfit_completion o
WHERE o.outfit_name = '一件式小黑裙';

-- 某用户（user_id = 1）的全部衣物与穿搭数量
SELECT
  u.username,
  c.clothing_name,
  cat.category_name,
  cs.outfit_count
FROM users u
INNER JOIN v_clothing_summary cs ON cs.user_id = u.user_id
INNER JOIN clothing c ON c.clothing_id = cs.clothing_id
INNER JOIN category cat ON c.category_id = cat.category_id
WHERE u.user_id = 1
ORDER BY cat.sort_order ASC;
