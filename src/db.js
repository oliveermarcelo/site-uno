// Conexão MySQL via mysql2 — substitui o Prisma (que panica no Hostinger)
const mysql2 = require("mysql2/promise");
const fs = require("fs");

let _pool = null;

function getPool() {
  if (_pool) return _pool;
  const url = new URL(process.env.DATABASE_URL);
  const config = {
    user: url.username,
    password: decodeURIComponent(url.password),
    database: url.pathname.slice(1),
    waitForConnections: true,
    connectionLimit: 5,
  };
  // Hostinger MySQL usa socket Unix
  const sockets = [
    "/var/run/mysqld/mysqld.sock",
    "/tmp/mysql.sock",
    "/var/lib/mysql/mysql.sock",
    "/run/mysqld/mysqld.sock",
  ];
  const found = sockets.find(s => { try { return fs.existsSync(s); } catch { return false; } });
  if (found) {
    config.socketPath = found;
  } else {
    config.host = url.hostname || "localhost";
    config.port = parseInt(url.port) || 3306;
  }
  _pool = mysql2.createPool(config);
  return _pool;
}

// query(sql, params) → linhas
async function query(sql, params = []) {
  const [rows] = await getPool().execute(sql, params);
  return rows;
}

// queryOne(sql, params) → primeira linha ou null
async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0] || null;
}

module.exports = { query, queryOne, getPool };
