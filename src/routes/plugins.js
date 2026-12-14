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

// categories vem do banco como string JSON ("[\"Aplicativos\",\"Fiscal\"]")
// ou como null/undefined. Devolve sempre array. Se null e existir 'module',
// usa module como fallback para retrocompat.
function parseCategories(catStr, moduleFallback) {
  if (catStr) {
    try {
      const arr = JSON.parse(catStr);
      if (Array.isArray(arr) && arr.length > 0) return arr;
    } catch {}
  }
  if (moduleFallback) return [moduleFallback];
  return [];
}

function enrichItem(item) {
  if (!item) return item;
  const categories = parseCategories(item.categories, item.module);
  return {
    ...item,
    active: !!item.active,
    featured: !!item.featured,
    benefits: parseJson(item.benefits),
    features: parseJson(item.features),
    useCases: parseJson(item.useCases),
    longDescription: sanitizeHtml(item.longDescription),
    categories,                          // array (novo)
    module: item.module || categories[0] || null, // compat: primeira categoria
  };
}

// Migration lazy: adiciona coluna categories se faltar.
let _colMigrationDone = false;
async function ensureCategoriesColumn() {
  if (_colMigrationDone) return;
  try {
    const cols = await query("SHOW COLUMNS FROM `Plugin`");
    if (!cols.map(c => c.Field).includes("categories")) {
      await query("ALTER TABLE `Plugin` ADD COLUMN categories TEXT NULL AFTER module");
      console.log("[Plugin] coluna categories adicionada");
    }
    _colMigrationDone = true;
  } catch (e) { console.warn("[Plugin] migration categories:", e.message.split("\n")[0]); }
}

const COLS = ["name","description","module","categories","icon","videoUrl","active","featured",
  "sortOrder","longDescription","benefits","features","useCases","coverImage",
  "metaDescription","ctaText","ctaUrl","notes"];

// GET /api/plugins — public list
// Filtro: ?module=Aplicativos (compat) OU ?category=Aplicativos (busca em
// categories JSON e no module legacy).
router.get("/", async (req, res) => {
  try {
    await ensureCategoriesColumn();
    const { module: mod, category, featured } = req.query;
    let sql = "SELECT * FROM Plugin WHERE active = 1";
    const params = [];
    if (mod) { sql += " AND module = ?"; params.push(mod); }
    if (category) {
      // JSON_CONTAINS busca a string dentro do array categories; fallback pra module.
      sql += " AND (JSON_VALID(categories) AND JSON_CONTAINS(categories, JSON_QUOTE(?)) OR module = ?)";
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

// GET /api/plugins/modules — public (compat: retorna todas as categorias unicas)
router.get("/modules", async (req, res) => {
  try {
    await ensureCategoriesColumn();
    const items = await query("SELECT module, categories FROM Plugin WHERE active = 1");
    const set = new Set();
    for (const it of items) {
      const cats = parseCategories(it.categories, it.module);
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
    const items = await query("SELECT * FROM Plugin ORDER BY sortOrder ASC");
    res.json(items.map(enrichItem));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Normaliza categories vindo do body: aceita array ou string JSON.
// Persiste sempre como string JSON. Mantem sincronizado o campo legacy `module`
// (recebe a primeira categoria) para nao quebrar consumidores antigos.
function normalizeCategoriesFromBody(b) {
  let cats = b.categories;
  if (Array.isArray(cats)) cats = cats.filter(Boolean);
  else if (typeof cats === "string") { try { const p = JSON.parse(cats); cats = Array.isArray(p) ? p.filter(Boolean) : null; } catch { cats = null; } }
  else cats = null;
  const catsJson = cats && cats.length ? JSON.stringify(cats) : null;
  // se veio categories mas nao veio module explicito, sincroniza module = cats[0]
  const moduleValue = b.module !== undefined ? b.module : (cats && cats.length ? cats[0] : "");
  return { catsJson, moduleValue };
}

router.post("/admin", auth, async (req, res) => {
  try {
    await ensureCategoriesColumn();
    const b = req.body;
    const slug = slugify(b.name, { lower: true, strict: true });
    const ts = now();
    const { catsJson, moduleValue } = normalizeCategoriesFromBody(b);
    const result = await query(
      `INSERT INTO Plugin (name, slug, description, module, categories, icon, videoUrl, active, featured, sortOrder, longDescription, benefits, features, useCases, coverImage, metaDescription, ctaText, ctaUrl, notes, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [b.name, slug, b.description||"", moduleValue||"", catsJson, b.icon||null, b.videoUrl||null,
       b.active===false?0:1, b.featured?1:0, b.sortOrder||0, b.longDescription||null, b.benefits||null,
       b.features||null, b.useCases||null, b.coverImage||null, b.metaDescription||null, b.ctaText||null,
       b.ctaUrl||null, b.notes||null, ts, ts]
    );
    const item = await queryOne("SELECT * FROM Plugin WHERE id = ?", [result.insertId]);
    await audit(req, "criar", "plugin", item.name);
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
    // Se veio "categories", processa antes: serializa como JSON e sincroniza module.
    if (req.body.categories !== undefined) {
      const { catsJson, moduleValue } = normalizeCategoriesFromBody(req.body);
      fields.push("categories = ?"); params.push(catsJson);
      if (req.body.module === undefined) { fields.push("module = ?"); params.push(moduleValue || ""); }
    }
    COLS.forEach(c => {
      if (c === "categories") return; // ja tratado
      if (req.body[c] !== undefined) {
        let v = req.body[c];
        if (c === "active" || c === "featured") v = v ? 1 : 0;
        fields.push(`${c} = ?`); params.push(v);
      }
    });
    if (req.body.name) { fields.push("slug = ?"); params.push(slugify(req.body.name, { lower: true, strict: true })); }
    fields.push("updatedAt = ?"); params.push(now());
    params.push(id);
    await query(`UPDATE Plugin SET ${fields.join(", ")} WHERE id = ?`, params);
    const item = await queryOne("SELECT * FROM Plugin WHERE id = ?", [id]);
    await audit(req, "editar", "plugin", item ? item.name : `#${id}`);
    res.json(enrichItem(item));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/admin/:id", auth, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const item = await queryOne("SELECT name FROM Plugin WHERE id = ?", [id]);
    await query("DELETE FROM Plugin WHERE id = ?", [id]);
    await audit(req, "excluir", "plugin", item ? item.name : `#${id}`);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/plugins/:slug — public single (must come AFTER /admin routes)
router.get("/:slug", async (req, res) => {
  try {
    const item = await queryOne("SELECT * FROM Plugin WHERE slug = ?", [req.params.slug]);
    if (!item || !item.active) return res.status(404).json({ error: "Plugin não encontrado" });
    res.json(enrichItem(item));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
