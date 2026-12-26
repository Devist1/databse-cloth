const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');

const router = express.Router();

const uploadDir = path.resolve(__dirname, '../../../uploads/clothes');
fs.mkdirSync(uploadDir, { recursive: true });

function detectImageType(buf) {
  if (!buf || buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  // WEBP: RIFF .... WEBP
  if (
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) return 'webp';
  return null;
}

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }
});

router.post('/', upload.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ code: 400, message: '请选择需要上传的图片文件' });
    return;
  }

  const ext = detectImageType(req.file.buffer);
  if (!ext) {
    res.status(400).json({ code: 400, message: '仅支持上传 JPG、PNG 或 WEBP 格式图片' });
    return;
  }

  const filename = `${Date.now()}-${Math.round(Math.random() * 1e6)}.${ext}`;
  const filePath = path.join(uploadDir, filename);
  fs.writeFile(filePath, req.file.buffer, (err) => {
    if (err) {
      console.error('图片写入失败:', err.message);
      res.status(500).json({ code: 500, message: '图片保存失败' });
      return;
    }
    res.json({
      code: 0,
      message: 'ok',
      data: { imageUrl: `/uploads/clothes/${filename}` }
    });
  });
});

module.exports = router;
