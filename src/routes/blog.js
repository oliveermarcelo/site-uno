const router = require("express").Router();
const crypto = require("crypto");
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

// As capas estao gravadas como data: URI dentro do banco (~100KB cada). Com 351
// posts, devolve-las na listagem gerava 34MB de JSON — e a home e o modal de
// busca de todas as paginas puxam essa listagem. A listagem passa a mandar uma
// URL para /api/blog/cover/:id, versionada pelo updatedAt. O front usa
// coverImage direto como src / url(), entao nada muda na interface.
const coverUrl = (p) => {
  const img = p && p.coverImage;
  if (!img) return null;
  if (!String(img).startsWith("data:")) return img;
  const v = p.updatedAt ? new Date(p.updatedAt).getTime() : 0;
  return `/api/blog/cover/${p.id}?v=${v}`;
};

// GET /api/blog — public, published only (sem imagem embutida)
router.get("/", async (req, res) => {
  try {
    const { tag, limit, offset } = req.query;
    let sql = "SELECT id, title, slug, excerpt, tag, coverImage, createdAt, updatedAt FROM BlogPost WHERE published = 1";
    const params = [];
    if (tag) { sql += " AND tag = ?"; params.push(tag); }
    sql += " ORDER BY createdAt DESC";
    // LIMIT/OFFSET entram como inteiros validados: placeholder em prepared
    // statement nao e confiavel aqui.
    const lim = Math.min(Math.max(parseInt(limit, 10) || 0, 0), 500);
    const off = Math.max(parseInt(offset, 10) || 0, 0);
    if (lim) sql += ` LIMIT ${lim} OFFSET ${off}`;
    else if (off) sql += ` LIMIT 500 OFFSET ${off}`;
    const posts = await query(sql, params);
    res.set("Cache-Control", "public, max-age=60");
    res.json(posts.map((p) => {
      const { updatedAt, ...rest } = p;
      return { ...rest, coverImage: coverUrl(p) };
    }));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/blog/cover/:id — serve a capa decodificada, com cache longo.
// Precisa vir antes de /:slug para nao ser capturada por ela.
router.get("/cover/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) return res.status(400).end();
    const row = await queryOne("SELECT coverImage FROM BlogPost WHERE id = ? AND published = 1", [id]);
    const img = row && row.coverImage;
    if (!img) return res.status(404).end();
    if (!String(img).startsWith("data:")) return res.redirect(302, img);
    const m = /^data:([^;,]+);base64,([\s\S]*)$/.exec(img);
    if (!m) return res.status(415).end();
    const buf = Buffer.from(m[2], "base64");
    const etag = '"' + crypto.createHash("sha1").update(buf).digest("hex") + '"';
    if (req.headers["if-none-match"] === etag) return res.status(304).end();
    res.set({
      "Content-Type": m[1],
      "Content-Length": String(buf.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      ETag: etag,
    });
    res.end(buf);
  } catch (err) {
    res.status(500).end();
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
    // coverImage vira URL (mesma troca feita na listagem publica): as capas sao
    // data: URI de ~100KB no banco e sozinhas pesam mais que o resto da lista.
    // Rascunho continua com o data: URI embutido porque /cover/:id so serve post
    // publicado — e <img src> nao manda o header de auth para pedir o contrario.
    res.json(posts.map(p => ({
      ...p,
      published: !!p.published,
      coverImage: p.published ? coverUrl(p) : p.coverImage,
    })));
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
    res.set("Cache-Control", "public, max-age=60");
    res.json({ ...fixPost(post), coverImage: coverUrl(post) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
