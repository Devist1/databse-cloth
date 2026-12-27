CREATE DATABASE IF NOT EXISTS wardrobe_db
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE wardrobe_db;

SET FOREIGN_KEY_CHECKS = 0;

DROP VIEW IF EXISTS v_outfit_completion;
DROP VIEW IF EXISTS v_clothing_summary;
DROP VIEW IF EXISTS v_clothing_tag_readable;
DROP PROCEDURE IF EXISTS sp_delete_clothing;
DROP TABLE IF EXISTS outfit_item;
DROP TABLE IF EXISTS outfit;
DROP TABLE IF EXISTS clothing_tag;
DROP TABLE IF EXISTS tag;
DROP TABLE IF EXISTS clothing;
DROP TABLE IF EXISTS category;
DROP TABLE IF EXISTS color_option;
DROP TABLE IF EXISTS color_group;
DROP TABLE IF EXISTS users;

SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE users (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_users_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE category (
  category_id INT AUTO_INCREMENT PRIMARY KEY,
  category_name VARCHAR(32) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  status TINYINT NOT NULL DEFAULT 1,
  UNIQUE KEY uk_category_name (category_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE color_group (
  group_id INT AUTO_INCREMENT PRIMARY KEY,
  group_name VARCHAR(32) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  UNIQUE KEY uk_color_group_name (group_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE color_option (
  color_id INT AUTO_INCREMENT PRIMARY KEY,
  group_id INT NOT NULL,
  color_name VARCHAR(40) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  UNIQUE KEY uk_color_option_name (color_name),
  CONSTRAINT fk_color_option_group
    FOREIGN KEY (group_id) REFERENCES color_group (group_id)
    ON DELETE CASCADE,
  INDEX idx_color_option_group (group_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE clothing (
  clothing_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  clothing_name VARCHAR(100) NOT NULL,
  category_id INT NOT NULL,
  brand VARCHAR(80) DEFAULT NULL,
  color VARCHAR(40) NOT NULL,
  size VARCHAR(20) DEFAULT 'M',
  price DECIMAL(10, 2) DEFAULT NULL,
  image_url VARCHAR(255) DEFAULT NULL,
  status ENUM('在衣橱', '清洗ing', '穿ing') NOT NULL DEFAULT '在衣橱',
  description TEXT DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_clothing_category
    FOREIGN KEY (category_id) REFERENCES category (category_id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT fk_clothing_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE,
  CONSTRAINT chk_clothing_price CHECK (price IS NULL OR price >= 0),
  INDEX idx_clothing_user (user_id),
  INDEX idx_clothing_category (category_id),
  INDEX idx_clothing_status (status),
  INDEX idx_clothing_name (clothing_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE tag (
  tag_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT DEFAULT NULL COMMENT '预置标签为 NULL（全局共享）；自定义标签归属具体用户',
  tag_name VARCHAR(50) NOT NULL,
  tag_type ENUM('季节', '风格', '场合', '喜欢程度', '自定义') NOT NULL,
  status TINYINT NOT NULL DEFAULT 1,
  UNIQUE KEY uk_tag_name_type_user (tag_name, tag_type, user_id),
  CONSTRAINT fk_tag_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE,
  INDEX idx_tag_type (tag_type),
  INDEX idx_tag_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE clothing_tag (
  clothing_id INT NOT NULL,
  tag_id INT NOT NULL,
  PRIMARY KEY (clothing_id, tag_id),
  CONSTRAINT fk_ct_clothing
    FOREIGN KEY (clothing_id) REFERENCES clothing (clothing_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_ct_tag
    FOREIGN KEY (tag_id) REFERENCES tag (tag_id)
    ON DELETE CASCADE,
  INDEX idx_ct_tag (tag_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE outfit (
  outfit_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  outfit_name VARCHAR(100) NOT NULL,
  note TEXT DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_outfit_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE,
  INDEX idx_outfit_user (user_id),
  INDEX idx_outfit_name (outfit_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE outfit_item (
  outfit_id INT NOT NULL,
  clothing_id INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (outfit_id, clothing_id),
  CONSTRAINT fk_oi_outfit
    FOREIGN KEY (outfit_id) REFERENCES outfit (outfit_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_oi_clothing
    FOREIGN KEY (clothing_id) REFERENCES clothing (clothing_id)
    ON DELETE CASCADE,
  INDEX idx_oi_clothing (clothing_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE VIEW v_clothing_summary AS
SELECT
  c.clothing_id,
  c.user_id,
  c.clothing_name,
  c.category_id,
  cat.category_name,
  c.brand,
  c.color,
  c.size,
  c.price,
  c.image_url,
  c.status,
  c.description,
  c.created_at,
  c.updated_at,
  COUNT(DISTINCT oi.outfit_id) AS outfit_count
FROM clothing c
INNER JOIN category cat ON c.category_id = cat.category_id
LEFT JOIN outfit_item oi ON c.clothing_id = oi.clothing_id
GROUP BY
  c.clothing_id,
  c.user_id,
  c.clothing_name,
  c.category_id,
  cat.category_name,
  c.brand,
  c.color,
  c.size,
  c.price,
  c.image_url,
  c.status,
  c.description,
  c.created_at,
  c.updated_at;

CREATE VIEW v_outfit_completion AS
SELECT
  o.outfit_id,
  o.user_id,
  o.outfit_name,
  o.note,
  o.created_at,
  o.updated_at,
  COUNT(oi.clothing_id) AS item_count,
  SUM(CASE WHEN cat.category_name IN ('上衣', '外套', '连衣裙') THEN 1 ELSE 0 END) AS top_count,
  SUM(CASE WHEN cat.category_name IN ('裤装', '裙子', '连衣裙') THEN 1 ELSE 0 END) AS bottom_count,
  SUM(CASE WHEN cat.category_name IN ('鞋子', '袜子') THEN 1 ELSE 0 END) AS shoe_count,
  CASE
    WHEN SUM(CASE WHEN cat.category_name IN ('上衣', '外套', '连衣裙') THEN 1 ELSE 0 END) > 0
     AND SUM(CASE WHEN cat.category_name IN ('裤装', '裙子', '连衣裙') THEN 1 ELSE 0 END) > 0
     AND SUM(CASE WHEN cat.category_name = '鞋子' THEN 1 ELSE 0 END) > 0
    THEN 1
    ELSE 0
  END AS is_complete
FROM outfit o
LEFT JOIN outfit_item oi ON o.outfit_id = oi.outfit_id
LEFT JOIN clothing c ON oi.clothing_id = c.clothing_id
LEFT JOIN category cat ON c.category_id = cat.category_id
GROUP BY
  o.outfit_id,
  o.user_id,
  o.outfit_name,
  o.note,
  o.created_at,
  o.updated_at;

CREATE VIEW v_clothing_tag_readable AS
SELECT
  ct.clothing_id,
  c.clothing_name,
  ct.tag_id,
  t.tag_name,
  t.tag_type
FROM clothing_tag ct
INNER JOIN clothing c ON ct.clothing_id = c.clothing_id
INNER JOIN tag t ON ct.tag_id = t.tag_id;

DELIMITER $$

CREATE TRIGGER trg_clothing_before_insert
BEFORE INSERT ON clothing
FOR EACH ROW
BEGIN
  IF NEW.price IS NOT NULL AND NEW.price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '衣物价格不能为负数';
  END IF;
END$$

CREATE TRIGGER trg_clothing_before_update
BEFORE UPDATE ON clothing
FOR EACH ROW
BEGIN
  IF NEW.price IS NOT NULL AND NEW.price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '衣物价格不能为负数';
  END IF;
END$$

CREATE TRIGGER trg_outfit_item_after_insert
AFTER INSERT ON outfit_item
FOR EACH ROW
BEGIN
  UPDATE outfit
  SET updated_at = CURRENT_TIMESTAMP
  WHERE outfit_id = NEW.outfit_id;
END$$

CREATE TRIGGER trg_outfit_item_after_delete
AFTER DELETE ON outfit_item
FOR EACH ROW
BEGIN
  UPDATE outfit
  SET updated_at = CURRENT_TIMESTAMP
  WHERE outfit_id = OLD.outfit_id;
END$$

CREATE PROCEDURE sp_delete_clothing(IN p_clothing_id INT, IN p_user_id INT)
BEGIN
  DELETE FROM clothing WHERE clothing_id = p_clothing_id AND user_id = p_user_id;

  DELETE FROM outfit o
  WHERE NOT EXISTS (
    SELECT 1 FROM outfit_item oi WHERE oi.outfit_id = o.outfit_id
  );

  DELETE FROM tag
  WHERE tag_type = '自定义'
    AND user_id = p_user_id
    AND NOT EXISTS (
      SELECT 1 FROM clothing_tag ct WHERE ct.tag_id = tag.tag_id
    );
END$$

DELIMITER ;
