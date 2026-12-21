require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

function splitSqlStatements(sqlText) {
  const lines = sqlText.replace(/\r\n/g, '\n').split('\n');
  let delimiter = ';';
  let buffer = '';
  const statements = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('--')) continue;

    if (trimmed.toUpperCase().startsWith('DELIMITER ')) {
      delimiter = trimmed.slice('DELIMITER '.length).trim();
      continue;
    }

    buffer += `${rawLine}\n`;
    const check = buffer.trimEnd();
    if (check.endsWith(delimiter)) {
      const stmt = check.slice(0, -delimiter.length).trim();
      if (stmt) statements.push(stmt);
      buffer = '';
    }
  }

  const tail = buffer.trim();
  if (tail) statements.push(tail);
  return statements;
}

async function runSqlFile(conn, filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const statements = splitSqlStatements(content);
  for (const stmt of statements) {
    await conn.query(stmt);
  }
}

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    charset: 'utf8mb4'
  });

  try {
    const sqlDir = path.resolve(__dirname, '../sql');
    await runSqlFile(conn, path.join(sqlDir, 'schema.sql'));
    await runSqlFile(conn, path.join(sqlDir, 'seed.sql'));
    console.log('Database wardrobe_db initialized and seeded successfully.');
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('Database initialization failed:', err.message);
  process.exit(1);
});
