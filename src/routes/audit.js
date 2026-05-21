const router = require("express").Router();
const { auth } = require("../middleware/auth");
const { query } = require("../db");

// Middleware: exige role admin
const adminOnly = (req, res, next) => {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ error: "Acesso restrito a administradores" });
  }
  next();
};

// GET /api/audit — lista o log (somente admin), paginado
router.get("/", auth, adminOnly, async (req, res) => {
  try {
    const limit  = Math.min(parseInt(req.query.limit) || 100, 500);
    const offset = parseInt(req.query.offset) || 0;
    const logs = await query(
      "SELECT id, userName, userEmail, action, entity, target, createdAt FROM AuditLog ORDER BY createdAt DESC LIMIT ? OFFSET ?",
      [limit, offset]
    );
    const [{ total }] = await query("SELECT COUNT(*) as total FROM AuditLog");
    res.json({ logs, total });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
