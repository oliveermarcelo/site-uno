const router = require("express").Router();
const slugify = require("slugify");
const { auth } = require("../middleware/auth");
const { query, queryOne } = require("../db");
const { audit } = require("../audit");
const { sanitizeHtml } = require("../sanitize");

const now = () => new Date().toISOString().slice(0, 19).replace("T", " ");

function parseJson(str) {
  try { return JSON.parse(str || "[]"); } catch { return []; }
}

function enrichItem(item) {
  if (!item) return item;
  return {
    ...item,
    active: !!item.active,
    featured: !!item.featured,
    benefits: parseJson(item.benefits),
    features: parseJson(item.features),
    useCases: parseJson(item.useCases),
    longDescription: sanitizeHtml(item.longDescription),
  };
}

const COLS = ["name","description","category","icon","website","videoUrl","active","featured",
  "sortOrder","longDescription","benefits","features","useCases","coverImage",
  "metaDescription","ctaText","ctaUrl","notes"];

// GET /api/integrations — public list
router.get("/", async (req, res) => {
  try {
    const { category, featured } = req.query;
    let sql = "SELECT * FROM Integration WHERE active = 1";
    const params = [];
    if (category) { sql += " AND category = ?"; params.push(category); }
    if (featured === "true") sql += " AND featured = 1";
    sql += " ORDER BY sortOrder ASC";
    const items = await query(sql, params);
    res.json(items.map(enrichItem));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/integrations/categories — public
router.get("/categories", async (req, res) => {
  try {
    const items = await query("SELECT DISTINCT category FROM Integration WHERE active = 1");
    res.json(items.map(i => i.category));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── ADMIN (must come before /:slug) ───

router.get("/admin/all", auth, async (req, res) => {
  try {
    const items = await query("SELECT * FROM Integration ORDER BY sortOrder ASC");
    res.json(items.map(enrichItem));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/admin", auth, async (req, res) => {
  try {
    const b = req.body;
    const slug = slugify(b.name, { lower: true, strict: true });
    const ts = now();
    const result = await query(
      `INSERT INTO Integration (name, slug, description, category, icon, website, videoUrl, active, featured, sortOrder, longDescription, benefits, features, useCases, coverImage, metaDescription, ctaText, ctaUrl, notes, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [b.name, slug, b.description||"", b.category||"", b.icon||null, b.website||null, b.videoUrl||null,
       b.active===false?0:1, b.featured?1:0, b.sortOrder||0, b.longDescription||null, b.benefits||null,
       b.features||null, b.useCases||null, b.coverImage||null, b.metaDescription||null, b.ctaText||null,
       b.ctaUrl||null, b.notes||null, ts, ts]
    );
    const item = await queryOne("SELECT * FROM Integration WHERE id = ?", [result.insertId]);
    await audit(req, "criar", "integração", item.name);
    res.status(201).json(enrichItem(item));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/admin/:id", auth, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const fields = [];
    const params = [];
    COLS.forEach(c => {
      if (req.body[c] !== undefined) {
        let v = req.body[c];
        if (c === "active" || c === "featured") v = v ? 1 : 0;
        fields.push(`${c} = ?`); params.push(v);
      }
    });
    if (req.body.name) { fields.push("slug = ?"); params.push(slugify(req.body.name, { lower: true, strict: true })); }
    fields.push("updatedAt = ?"); params.push(now());
    params.push(id);
    await query(`UPDATE Integration SET ${fields.join(", ")} WHERE id = ?`, params);
    const item = await queryOne("SELECT * FROM Integration WHERE id = ?", [id]);
    await audit(req, "editar", "integração", item ? item.name : `#${id}`);
    res.json(enrichItem(item));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/admin/:id", auth, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const item = await queryOne("SELECT name FROM Integration WHERE id = ?", [id]);
    await query("DELETE FROM Integration WHERE id = ?", [id]);
    await audit(req, "excluir", "integração", item ? item.name : `#${id}`);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/integrations/:slug — public single (must come AFTER /admin routes)
router.get("/:slug", async (req, res) => {
  try {
    const item = await queryOne("SELECT * FROM Integration WHERE slug = ?", [req.params.slug]);
    if (!item || !item.active) return res.status(404).json({ error: "Integração não encontrada" });
    res.json(enrichItem(item));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
