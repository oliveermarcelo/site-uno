const router = require("express").Router();
const slugify = require("slugify");
const { auth } = require("../middleware/auth");
const { query, queryOne } = require("../db");
const { audit } = require("../audit");

const now = () => new Date().toISOString().slice(0, 19).replace("T", " ");

// Migration lazy: garante que a tabela existe. Idempotente.
let _migrationDone = false;
async function ensureTable() {
  if (_migrationDone) return;
  try {
    await query(`CREATE TABLE IF NOT EXISTS PluginCategory (
      id INTEGER NOT NULL AUTO_INCREMENT,
      name VARCHAR(191) NOT NULL,
      slug VARCHAR(191) NOT NULL UNIQUE,
      description VARCHAR(500) NULL,
      sortOrder INTEGER NOT NULL DEFAULT 0,
      active TINYINT(1) NOT NULL DEFAULT 1,
      createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (id),
      INDEX PluginCategory_sort_idx (sortOrder)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    // Seed automatico: se a tabela esta vazia, importa as categorias/modulos ja
    // em uso pelos plugins existentes (Plugin.module + JSON categories).
    const [{ c: count }] = await query("SELECT COUNT(*) as c FROM PluginCategory");
    if (count === 0) {
      try {
        const rows = await query("SELECT module, categories FROM Plugin");
        const set = new Set();
        for (const r of rows) {
          if (r.module) set.add(r.module);
          if (r.categories) {
            try { const arr = JSON.parse(r.categories); if (Array.isArray(arr)) arr.forEach(x => x && set.add(x)); } catch {}
          }
        }
        const ts = new Date().toISOString().slice(0, 19).replace("T", " ");
        const slugify = require("slugify");
        let seeded = 0;
        for (const name of [...set].sort()) {
          const slug = slugify(name, { lower: true, strict: true });
          try {
            await query(
              "INSERT INTO PluginCategory (name, slug, sortOrder, active, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)",
              [name, slug, 0, 1, ts, ts]
            );
            seeded++;
          } catch {}
        }
        if (seeded > 0) console.log(`[PluginCategory] seed inicial: ${seeded} categorias importadas de Plugin`);
      } catch (e) { console.warn("[PluginCategory] seed:", e.message.split("\n")[0]); }
    }
    _migrationDone = true;
  } catch (e) {
    console.warn("[PluginCategory] migration:", e.message.split("\n")[0]);
  }
}

// GET /api/plugin-categories — public list (ativas)
router.get("/", async (req, res) => {
  try {
    await ensureTable();
    const items = await query("SELECT * FROM PluginCategory WHERE active = 1 ORDER BY sortOrder ASC, name ASC");
    res.json(items.map(c => ({ ...c, active: !!c.active })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/plugin-categories/admin/all — protected
router.get("/admin/all", auth, async (req, res) => {
  try {
    await ensureTable();
    const items = await query("SELECT * FROM PluginCategory ORDER BY sortOrder ASC, name ASC");
    res.json(items.map(c => ({ ...c, active: !!c.active })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/plugin-categories/admin
router.post("/admin", auth, async (req, res) => {
  try {
    await ensureTable();
    const b = req.body || {};
    if (!b.name) return res.status(400).json({ error: "nome obrigatório" });
    const slug = slugify(b.name, { lower: true, strict: true });
    const ts = now();
    const r = await query(
      "INSERT INTO PluginCategory (name, slug, description, sortOrder, active, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [b.name, slug, b.description || null, b.sortOrder || 0, b.active === false ? 0 : 1, ts, ts]
    );
    const item = await queryOne("SELECT * FROM PluginCategory WHERE id = ?", [r.insertId]);
    await audit(req, "criar", "categoria-plugin", item.name);
    res.status(201).json({ ...item, active: !!item.active });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") return res.status(409).json({ error: "categoria já existe" });
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/plugin-categories/admin/:id
router.put("/admin/:id", auth, async (req, res) => {
  try {
    await ensureTable();
    const id = parseInt(req.params.id);
    const b = req.body || {};
    const fields = []; const params = [];
    if (b.name !== undefined) { fields.push("name = ?"); params.push(b.name); fields.push("slug = ?"); params.push(slugify(b.name, { lower: true, strict: true })); }
    if (b.description !== undefined) { fields.push("description = ?"); params.push(b.description || null); }
    if (b.sortOrder !== undefined) { fields.push("sortOrder = ?"); params.push(b.sortOrder); }
    if (b.active !== undefined) { fields.push("active = ?"); params.push(b.active ? 1 : 0); }
    fields.push("updatedAt = ?"); params.push(now());
    params.push(id);
    await query(`UPDATE PluginCategory SET ${fields.join(", ")} WHERE id = ?`, params);
    const item = await queryOne("SELECT * FROM PluginCategory WHERE id = ?", [id]);
    await audit(req, "editar", "categoria-plugin", item ? item.name : `#${id}`);
    res.json({ ...item, active: !!item.active });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/plugin-categories/admin/:id
router.delete("/admin/:id", auth, async (req, res) => {
  try {
    await ensureTable();
    const id = parseInt(req.params.id);
    const item = await queryOne("SELECT name FROM PluginCategory WHERE id = ?", [id]);
    await query("DELETE FROM PluginCategory WHERE id = ?", [id]);
    await audit(req, "excluir", "categoria-plugin", item ? item.name : `#${id}`);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
