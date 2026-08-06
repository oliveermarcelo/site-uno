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

function parseCategories(catStr, fallback) {
  if (catStr) {
    try {
      const arr = JSON.parse(catStr);
      if (Array.isArray(arr) && arr.length > 0) return arr;
    } catch {}
  }
  if (fallback) return [fallback];
  return [];
}

function enrichItem(item) {
  if (!item) return item;
  const categories = parseCategories(item.categories, item.category);
  return {
    ...item,
    active: !!item.active,
    featured: !!item.featured,
    benefits: parseJson(item.benefits),
    features: parseJson(item.features),
    useCases: parseJson(item.useCases),
    longDescription: sanitizeHtml(item.longDescription),
    categories,
    category: item.category || categories[0] || null,
  };
}

let _colMigrationDone = false;
async function ensureCategoriesColumn() {
  if (_colMigrationDone) return;
  try {
    const cols = await query("SHOW COLUMNS FROM `Integration`");
    if (!cols.map(c => c.Field).includes("categories")) {
      await query("ALTER TABLE `Integration` ADD COLUMN categories TEXT NULL AFTER category");
      console.log("[Integration] coluna categories adicionada");
    }
    _colMigrationDone = true;
  } catch (e) { console.warn("[Integration] migration categories:", e.message.split("\n")[0]); }
}

function normalizeCategoriesFromBody(b) {
  let cats = b.categories;
  if (Array.isArray(cats)) cats = cats.filter(Boolean);
  else if (typeof cats === "string") { try { const p = JSON.parse(cats); cats = Array.isArray(p) ? p.filter(Boolean) : null; } catch { cats = null; } }
  else cats = null;
  const catsJson = cats && cats.length ? JSON.stringify(cats) : null;
  const categoryValue = b.category !== undefined ? b.category : (cats && cats.length ? cats[0] : "");
  return { catsJson, categoryValue };
}

const COLS = ["name","description","category","categories","icon","website","videoUrl","active","featured",
  "sortOrder","longDescription","benefits","features","useCases","coverImage",
  "metaDescription","ctaText","ctaUrl","notes"];

// GET /api/integrations — public list
router.get("/", async (req, res) => {
  try {
    await ensureCategoriesColumn();
    const { category, featured } = req.query;
    let sql = "SELECT * FROM Integration WHERE active = 1";
    const params = [];
    if (category) {
      sql += " AND (JSON_VALID(categories) AND JSON_CONTAINS(categories, JSON_QUOTE(?)) OR category = ?)";
      params.push(category, category);
    }
    if (featured === "true") sql += " AND featured = 1";
    sql += " ORDER BY sortOrder ASC";
    const items = await query(sql, params);
    res.json(items.map(enrichItem));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/integrations/categories — public (categorias unicas em uso)
router.get("/categories", async (req, res) => {
  try {
    await ensureCategoriesColumn();
    const items = await query("SELECT category, categories FROM Integration WHERE active = 1");
    const set = new Set();
    for (const it of items) {
      const cats = parseCategories(it.categories, it.category);
      cats.forEach(c => c && set.add(c));
    }
    res.json([...set].sort());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── ADMIN (must come before /:slug) ───

router.get("/admin/all", auth, async (req, res) => {
  try {
    await ensureCategoriesColumn();
    const items = await query("SELECT * FROM Integration ORDER BY sortOrder ASC");
    res.json(items.map(enrichItem));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/admin", auth, async (req, res) => {
  try {
    await ensureCategoriesColumn();
    const b = req.body;
    const slug = slugify(b.name, { lower: true, strict: true });
    const ts = now();
    const { catsJson, categoryValue } = normalizeCategoriesFromBody(b);
    const result = await query(
      `INSERT INTO Integration (name, slug, description, category, categories, icon, website, videoUrl, active, featured, sortOrder, longDescription, benefits, features, useCases, coverImage, metaDescription, ctaText, ctaUrl, notes, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [b.name, slug, b.description||"", categoryValue||"", catsJson, b.icon||null, b.website||null, b.videoUrl||null,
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
    await ensureCategoriesColumn();
    const id = parseInt(req.params.id);
    const fields = [];
    const params = [];
    if (req.body.categories !== undefined) {
      const { catsJson, categoryValue } = normalizeCategoriesFromBody(req.body);
      fields.push("categories = ?"); params.push(catsJson);
      if (req.body.category === undefined) { fields.push("category = ?"); params.push(categoryValue || ""); }
    }
    COLS.forEach(c => {
      if (c === "categories") return;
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
