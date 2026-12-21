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
