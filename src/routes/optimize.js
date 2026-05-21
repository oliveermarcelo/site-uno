const router = require("express").Router();
const { auth } = require("../middleware/auth");
const { query } = require("../db");

// Só admin pode rodar a otimização em massa
const adminOnly = (req, res, next) => {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ error: "Acesso restrito a administradores" });
  }
  next();
};

// Tabelas e colunas de imagem a varrer
const TARGETS = [
  { table: "BlogPost",    col: "coverImage" },
  { table: "Integration", col: "icon" },
  { table: "Integration", col: "coverImage" },
  { table: "Plugin",      col: "icon" },
  { table: "Plugin",      col: "coverImage" },
];

// GET /api/optimize/list — lista imagens base64 ainda não otimizadas (não-WebP)
router.get("/list", auth, adminOnly, async (_req, res) => {
  try {
    const pending = [];
    for (const t of TARGETS) {
      const rows = await query(
        `SELECT id, ${t.col} AS img FROM ${t.table}
         WHERE ${t.col} LIKE 'data:image/%' AND ${t.col} NOT LIKE 'data:image/webp%'`
      );
      for (const r of rows) {
        pending.push({ table: t.table, col: t.col, id: r.id, img: r.img });
      }
    }
    res.json({ pending, total: pending.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/optimize/save — salva uma imagem otimizada
// body: { table, col, id, img }
router.post("/save", auth, adminOnly, async (req, res) => {
  try {
    const { table, col, id, img } = req.body;
    const valid = TARGETS.find(t => t.table === table && t.col === col);
    if (!valid) return res.status(400).json({ error: "Alvo inválido" });
    if (!img || typeof img !== "string" || !img.startsWith("data:image/")) {
      return res.status(400).json({ error: "Imagem inválida" });
    }
    await query(`UPDATE ${table} SET ${col} = ? WHERE id = ?`, [img, parseInt(id)]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
