const router = require("express").Router();
const slugify = require("slugify");
const { auth } = require("../middleware/auth");
const { query, queryOne } = require("../db");
const { audit } = require("../audit");
const { sanitizeHtml } = require("../sanitize");

const now = () => new Date().toISOString().slice(0, 19).replace("T", " ");
// Sanitiza o HTML do post no momento do RESPONSE (preserva conteudo no banco
// como o admin salvou — XSS so seria explorado se algo escapar do DOMPurify,
// e fazemos isso uma vez por leitura ao inves de bagunçar o conteudo armazenado).
const fixPost = (p) => p ? { ...p, published: !!p.published, content: sanitizeHtml(p.content) } : p;

// GET /api/blog — public, published only
router.get("/", async (req, res) => {
  try {
    const { tag, limit } = req.query;
    let sql = "SELECT id, title, slug, excerpt, tag, coverImage, createdAt FROM BlogPost WHERE published = 1";
    const params = [];
    if (tag) { sql += " AND tag = ?"; params.push(tag); }
    sql += " ORDER BY createdAt DESC";
    if (limit) { sql += " LIMIT ?"; params.push(parseInt(limit)); }
    const posts = await query(sql, params);
    res.json(posts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── ADMIN ROUTES (auth required) — must come before /:slug ───

// GET /api/blog/admin/stats — contagens para os cards do dashboard.
// Existe para o dashboard nao precisar baixar a tabela inteira so pra contar.
router.get("/admin/stats", auth, async (req, res) => {
  try {
    const row = await queryOne(
      "SELECT COUNT(*) AS total, SUM(published = 1) AS published FROM BlogPost"
    );
    res.json({ total: Number(row.total) || 0, published: Number(row.published) || 0 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/blog/admin/all — all posts including drafts.
// Sem a coluna `content`: a listagem nao usa o corpo do post e ele responde por
// quase todo o peso da tabela (~2MB). Quem edita busca o post por id.
router.get("/admin/all", auth, async (req, res) => {
  try {
    let sql = "SELECT id, title, slug, excerpt, tag, coverImage, published, createdAt, updatedAt FROM BlogPost ORDER BY createdAt DESC";
    const params = [];
    // LIMIT interpolado, nao como placeholder: mysql2 usa execute() (prepared
    // statement) e `LIMIT ?` falha com ER_WRONG_ARGUMENTS. Seguro porque o valor
    // passa por parseInt e so entra na query se for inteiro positivo.
    const limit = parseInt(req.query.limit);
    if (Number.isInteger(limit) && limit > 0) sql += ` LIMIT ${Math.min(limit, 500)}`;
    const posts = await query(sql, params);
    res.json(posts.map(p => ({ ...p, published: !!p.published })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/blog/admin/:id — post completo (com content) para a tela de edicao.
// A listagem nao traz mais `content`, entao o editor busca por id ao abrir.
router.get("/admin/:id", auth, async (req, res) => {
  try {
    const post = await queryOne("SELECT * FROM BlogPost WHERE id = ?", [parseInt(req.params.id)]);
    if (!post) return res.status(404).json({ error: "Post não encontrado" });
    res.json(fixPost(post));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/blog/admin
router.post("/admin", auth, async (req, res) => {
  try {
    const { title, excerpt, content, tag, coverImage, imageUrl, published } = req.body;
    const slug = slugify(title, { lower: true, strict: true });
    const ts = now();
    const result = await query(
      "INSERT INTO BlogPost (title, slug, excerpt, content, tag, coverImage, published, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [title, slug, excerpt || "", content || "", tag || "", coverImage || imageUrl || null, published ? 1 : 0, ts, ts]
    );
    const post = await queryOne("SELECT * FROM BlogPost WHERE id = ?", [result.insertId]);
    await audit(req, "criar", "post", post.title);
    res.status(201).json(fixPost(post));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/blog/admin/:id
router.put("/admin/:id", auth, async (req, res) => {
  try {
    const { title, excerpt, content, tag, coverImage, imageUrl, published } = req.body;
    const id = parseInt(req.params.id);
    const slug = title ? slugify(title, { lower: true, strict: true }) : null;
    const fields = [];
    const params = [];
    if (title !== undefined)   { fields.push("title = ?", "slug = ?"); params.push(title, slug); }
    if (excerpt !== undefined) { fields.push("excerpt = ?"); params.push(excerpt); }
    if (content !== undefined) { fields.push("content = ?"); params.push(content); }
    if (tag !== undefined)     { fields.push("tag = ?"); params.push(tag); }
    fields.push("coverImage = ?"); params.push(coverImage || imageUrl || null);
    if (published !== undefined) { fields.push("published = ?"); params.push(published ? 1 : 0); }
    fields.push("updatedAt = ?"); params.push(now());
    params.push(id);
    await query(`UPDATE BlogPost SET ${fields.join(", ")} WHERE id = ?`, params);
    const post = await queryOne("SELECT * FROM BlogPost WHERE id = ?", [id]);
    await audit(req, "editar", "post", post ? post.title : `#${id}`);
    res.json(fixPost(post));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/blog/admin/:id
router.delete("/admin/:id", auth, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const post = await queryOne("SELECT title FROM BlogPost WHERE id = ?", [id]);
    await query("DELETE FROM BlogPost WHERE id = ?", [id]);
    await audit(req, "excluir", "post", post ? post.title : `#${id}`);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/blog/:slug — public (must come AFTER /admin routes)
router.get("/:slug", async (req, res) => {
  try {
    const post = await queryOne("SELECT * FROM BlogPost WHERE slug = ?", [req.params.slug]);
    if (!post || !post.published) return res.status(404).json({ error: "Post não encontrado" });
    res.json(fixPost(post));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
