const router = require("express").Router();
const slugify = require("slugify");
const { auth } = require("../middleware/auth");
const { query, queryOne } = require("../db");
const { audit } = require("../audit");

const now = () => new Date().toISOString().slice(0, 19).replace("T", " ");

let _migrationDone = false;
async function ensureTable() {
  if (_migrationDone) return;
  try {
    await query(`CREATE TABLE IF NOT EXISTS IntegrationCategory (
      id INTEGER NOT NULL AUTO_INCREMENT,
      name VARCHAR(191) NOT NULL,
      slug VARCHAR(191) NOT NULL UNIQUE,
      description VARCHAR(500) NULL,
      sortOrder INTEGER NOT NULL DEFAULT 0,
      active TINYINT(1) NOT NULL DEFAULT 1,
      createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (id),
      INDEX IntegrationCategory_sort_idx (sortOrder)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    // Seed automatico: se a tabela esta vazia, importa as categorias ja em uso
    // pelas integracoes existentes (Integration.category + JSON categories).
    const [{ c: count }] = await query("SELECT COUNT(*) as c FROM IntegrationCategory");
    if (count === 0) {
      try {
        const rows = await query("SELECT category, categories FROM Integration");
        const set = new Set();
        for (const r of rows) {
          if (r.category) set.add(r.category);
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
              "INSERT INTO IntegrationCategory (name, slug, sortOrder, active, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)",
              [name, slug, 0, 1, ts, ts]
            );
            seeded++;
          } catch {}
        }
        if (seeded > 0) console.log(`[IntegrationCategory] seed inicial: ${seeded} categorias importadas de Integration`);
      } catch (e) { console.warn("[IntegrationCategory] seed:", e.message.split("\n")[0]); }
    }
    _migrationDone = true;
  } catch (e) {
    console.warn("[IntegrationCategory] migration:", e.message.split("\n")[0]);
  }
}

router.get("/", async (req, res) => {
  try {
    await ensureTable();
    const items = await query("SELECT * FROM IntegrationCategory WHERE active = 1 ORDER BY sortOrder ASC, name ASC");
    res.json(items.map(c => ({ ...c, active: !!c.active })));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get("/admin/all", auth, async (req, res) => {
  try {
    await ensureTable();
    const items = await query("SELECT * FROM IntegrationCategory ORDER BY sortOrder ASC, name ASC");
    res.json(items.map(c => ({ ...c, active: !!c.active })));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post("/admin", auth, async (req, res) => {
  try {
    await ensureTable();
    const b = req.body || {};
    if (!b.name) return res.status(400).json({ error: "nome obrigatório" });
    const slug = slugify(b.name, { lower: true, strict: true });
    const ts = now();
    const r = await query(
      "INSERT INTO IntegrationCategory (name, slug, description, sortOrder, active, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [b.name, slug, b.description || null, b.sortOrder || 0, b.active === false ? 0 : 1, ts, ts]
    );
    const item = await queryOne("SELECT * FROM IntegrationCategory WHERE id = ?", [r.insertId]);
    await audit(req, "criar", "categoria-integracao", item.name);
    res.status(201).json({ ...item, active: !!item.active });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") return res.status(409).json({ error: "categoria já existe" });
    res.status(500).json({ error: err.message });
  }
});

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
    await query(`UPDATE IntegrationCategory SET ${fields.join(", ")} WHERE id = ?`, params);
    const item = await queryOne("SELECT * FROM IntegrationCategory WHERE id = ?", [id]);
    await audit(req, "editar", "categoria-integracao", item ? item.name : `#${id}`);
    res.json({ ...item, active: !!item.active });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete("/admin/:id", auth, async (req, res) => {
  try {
    await ensureTable();
    const id = parseInt(req.params.id);
    const item = await queryOne("SELECT name FROM IntegrationCategory WHERE id = ?", [id]);
    await query("DELETE FROM IntegrationCategory WHERE id = ?", [id]);
    await audit(req, "excluir", "categoria-integracao", item ? item.name : `#${id}`);
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
