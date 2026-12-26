const path = require('path');
const fs = require('fs');

const clothesDir = path.resolve(__dirname, '../../uploads/clothes');

function removeImageFile(imageUrl) {
  if (!imageUrl || typeof imageUrl !== 'string') return;
  const filename = imageUrl.split('/').pop();
  if (!filename) return;
  const filePath = path.join(clothesDir, filename);
  fs.unlink(filePath, (err) => {
    if (err && err.code !== 'ENOENT') {
      console.warn('删除图片文件失败:', err.message);
    }
  });
}

module.exports = { removeImageFile, clothesDir };
