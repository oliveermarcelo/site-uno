const path = require("path");
const fs   = require("fs");

const BUILD_VERSION = "2026-05-28-v29-mysql";
console.log(`\n⚙️  BUILD ${BUILD_VERSION}`);
console.log(`⚙️  DATABASE_URL → ${(process.env.DATABASE_URL||"").replace(/:([^:@]+)@/, ":***@")}`);

// ── Captura global de erros — grava em arquivo para diagnóstico ───────────────
const crashLogPath = path.join(__dirname, "..", "crash.log");
function logCrash(label, err) {
  const msg = `[${new Date().toISOString()}] ${label}: ${err && err.stack ? err.stack : err}\n`;
  try { fs.appendFileSync(crashLogPath, msg); } catch {}
  console.error(msg);
}
process.on("uncaughtException", (e) => logCrash("uncaughtException", e));
process.on("unhandledRejection", (e) => logCrash("unhandledRejection", e));

const express = require("express");
const { query } = require("./db");
const {
  helmetMiddleware, corsMiddleware,
  loginLimiter, leadLimiter, maintenanceGuard, assertJwtSecret,
} = require("./middleware/security");

const authRoutes        = require("./routes/auth");
const blogRoutes        = require("./routes/blog");
const integrationRoutes = require("./routes/integrations");
const pluginRoutes      = require("./routes/plugins");
const pluginCategoryRoutes      = require("./routes/plugin-categories");
const integrationCategoryRoutes = require("./routes/integration-categories");
const leadRoutes        = require("./routes/leads");
const auditRoutes       = require("./routes/audit");
const optimizeRoutes    = require("./routes/optimize");
const app    = express();
const PORT   = process.env.PORT || 3000;

assertJwtSecret();
// Express atras de reverse proxy (Hostinger) — necessario pro rate-limit ler IP real
app.set("trust proxy", 1);

const distDir  = path.join(__dirname, "..", "dist", "public");
const srcDir   = path.join(__dirname, "..", "public");
const publicDir = fs.existsSync(distDir) ? distDir : srcDir;

const blogTpl     = fs.existsSync(path.join(srcDir, "blog.html"))      ? path.join(srcDir, "blog.html")      : path.join(distDir, "blog.html");
const blogPostTpl = fs.existsSync(path.join(srcDir, "blog-post.html")) ? path.join(srcDir, "blog-post.html") : path.join(distDir, "blog-post.html");

app.use(helmetMiddleware);
app.use(corsMiddleware);
// Body parser: 100KB para forms publicos (mais que suficiente: nome+email+msg
// nao chegam nem perto disso). 10MB so para rotas /api/blog/admin, integrations
// e plugins que aceitam imagens em base64.
app.use(express.urlencoded({ extended: true, limit: "100kb" }));
app.use((req, res, next) => {
  const isAdminUpload = /^\/api\/(blog|integrations|plugins|optimize)\/admin/.test(req.path);
  return express.json({ limit: isAdminUpload ? "10mb" : "100kb" })(req, res, next);
});

// ── Diagnóstico ───────────────────────────────────────────────────────────────
app.get("/version", (_, res) => {
  let served = "?", hasBabel = null, prerendered = null;
  try {
    const idx = path.join(publicDir, "index.html");
    if (fs.existsSync(idx)) {
      const html = fs.readFileSync(idx, "utf8");
      served = publicDir === distDir ? "dist (otimizado)" : "public (fonte)";
      hasBabel = html.includes("babel");
      prerendered = !/<div id="root">\s*<\/div>/.test(html);
    }
  } catch {}
  res.json({
    version: BUILD_VERSION, distExists: fs.existsSync(distDir), publicDir,
    served, hasBabel, prerendered, node: process.version,
  });
});

app.get("/api/crashlog", maintenanceGuard, (_, res) => {
  try {
    if (!fs.existsSync(crashLogPath)) return res.json({ crashes: "nenhum crash registrado" });
    res.type("text/plain").send(fs.readFileSync(crashLogPath, "utf8"));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Diagnóstico específico da tabela Lead — confirma se ela existe, tenta inserir
// um lead de teste, e retorna o erro real se algo falhar.
app.get("/api/leadtest", maintenanceGuard, async (_, res) => {
  const out = { steps: [] };
  try {
    // 1. Tabela existe?
    try {
      const tables = await query("SHOW TABLES LIKE 'Lead'");
      out.steps.push({ check: "tabela Lead", existe: tables.length > 0 });
      if (tables.length === 0) {
        // Tenta criar agora
        await query(`CREATE TABLE IF NOT EXISTS Lead (
          id INTEGER NOT NULL AUTO_INCREMENT,
          name VARCHAR(191) NOT NULL,
          email VARCHAR(191) NOT NULL,
          phone VARCHAR(191) NULL,
          company VARCHAR(191) NULL,
          cnpj VARCHAR(32) NULL,
          segment VARCHAR(191) NULL,
          faturamento VARCHAR(64) NULL,
          message TEXT NULL,
          page VARCHAR(191) NULL,
          createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          PRIMARY KEY (id),
          INDEX Lead_createdAt_idx (createdAt)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
        out.steps.push({ acao: "criada agora" });
      }
    } catch (e) { out.steps.push({ check: "tabela Lead", erro: e.message }); }

    // 2. Estrutura
    try {
      const cols = await query("SHOW COLUMNS FROM `Lead`");
      out.steps.push({ colunas: cols.map(c => c.Field) });
    } catch (e) { out.steps.push({ erro_colunas: e.message }); }

    // 3. Tenta inserir
    try {
      const now = new Date().toISOString().slice(0, 19).replace("T", " ");
      const r = await query(
        "INSERT INTO `Lead` (name, email, phone, company, segment, message, page, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        ["Lead Teste API", "teste@unoerp.com.br", "00000000000", null, "diagnóstico", "teste de inserção", "/api/leadtest", now]
      );
      out.steps.push({ insert: "ok", id: r.insertId });
    } catch (e) { out.steps.push({ insert: "erro", erro: e.message, code: e.code, sqlState: e.sqlState }); }

    // 4. Conta total
    try {
      const [{ total }] = await query("SELECT COUNT(*) as total FROM `Lead`");
      out.steps.push({ total_no_banco: total });
    } catch (e) { out.steps.push({ erro_count: e.message }); }

    res.json(out);
  } catch (e) {
    res.status(500).json({ error: e.message, ...out });
  }
});

app.get("/api/dbtest", maintenanceGuard, async (_, res) => {
  try {
    const rows = await query("SELECT 1 as ok");
    res.json({ ok: true, result: rows });
  } catch (e) {
    res.status(500).json({ error: e.message, code: e.code });
  }
});

app.get("/api/debug", maintenanceGuard, async (_, res) => {
  try {
    const sockets = ["/var/run/mysqld/mysqld.sock","/tmp/mysql.sock","/var/lib/mysql/mysql.sock","/run/mysqld/mysqld.sock"].map(s => ({ path: s, exists: fs.existsSync(s) }));
    const blogJsonPath = path.join(__dirname, "..", "prisma", "blog-posts.json");
    const blogJsonExists = fs.existsSync(blogJsonPath);
    let blogJsonCount = 0;
    if (blogJsonExists) { try { blogJsonCount = JSON.parse(fs.readFileSync(blogJsonPath, "utf8")).length; } catch {} }
    res.json({ version: BUILD_VERSION, DATABASE_URL: (process.env.DATABASE_URL||"").replace(/:([^:@]+)@/,":***@"), blogJsonExists, blogJsonCount, sockets });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Migração: campos de imagem para LONGTEXT + limpeza de base64 truncado ─────
app.get("/api/migrate-images", maintenanceGuard, async (_, res) => {
  const done = [];
  try {
    // Amplia colunas de imagem para LONGTEXT (suporta base64)
    const alters = [
      "ALTER TABLE Integration MODIFY icon LONGTEXT",
      "ALTER TABLE Integration MODIFY coverImage LONGTEXT",
      "ALTER TABLE Plugin MODIFY icon LONGTEXT",
      "ALTER TABLE Plugin MODIFY coverImage LONGTEXT",
      "ALTER TABLE BlogPost MODIFY coverImage LONGTEXT",
    ];
    for (const sql of alters) {
      try { await query(sql); done.push(sql.replace("ALTER TABLE ", "").replace(" MODIFY", ":")); }
      catch (e) { done.push(`ERRO ${sql}: ${e.message}`); }
    }
    // Limpa base64 truncado (data URLs cortadas que não têm a vírgula completa)
    const fixTruncated = async (table, col) => {
      // base64 válido começa com "data:image" e contém vírgula; truncado em VARCHAR(191) raramente fecha
      const r = await query(
        `UPDATE ${table} SET ${col} = NULL WHERE ${col} LIKE 'data:image%' AND LENGTH(${col}) <= 191`
      );
      return r.affectedRows;
    };
    const cleaned = {
      integrationIcon: await fixTruncated("Integration", "icon"),
      integrationCover: await fixTruncated("Integration", "coverImage"),
      pluginIcon: await fixTruncated("Plugin", "icon"),
      pluginCover: await fixTruncated("Plugin", "coverImage"),
      blogCover: await fixTruncated("BlogPost", "coverImage"),
    };
    res.json({ ok: true, altered: done, cleanedTruncated: cleaned });
  } catch (e) {
    res.status(500).json({ error: e.message, done });
  }
});

// ── Seed manual endpoint ──────────────────────────────────────────────────────
app.get("/api/seed-now", maintenanceGuard, async (_req, res) => {
  try {
    const mysql2 = require("mysql2/promise");
    const bcrypt = require("bcryptjs");
    const rootDir = path.resolve(__dirname, "..");

    // Parse DATABASE_URL: mysql://user:pass@host:port/dbname
    const url = new URL(process.env.DATABASE_URL);
    const connConfig = {
      user: url.username,
      password: decodeURIComponent(url.password),
      database: url.pathname.slice(1),
    };
    // Tenta vários socket paths comuns em hosting compartilhado
    const socketCandidates = [
      "/var/run/mysqld/mysqld.sock",
      "/tmp/mysql.sock",
      "/var/lib/mysql/mysql.sock",
      "/run/mysqld/mysqld.sock",
    ];
    const foundSocket = socketCandidates.find(s => fs.existsSync(s));
    if (foundSocket) {
      connConfig.socketPath = foundSocket;
    } else {
      connConfig.host = "localhost";
      connConfig.port = parseInt(url.port) || 3306;
    }
    const conn = await mysql2.createConnection(connConfig);

    // Admin user — senha lida de env var (ADMIN_INITIAL_PASSWORD) ou gerada aleatoria.
    // Em produção, defina ADMIN_INITIAL_PASSWORD via painel da Hostinger.
    // NUNCA mantenha senha em codigo (vai pro repositorio publico).
    let adminPassword = process.env.ADMIN_INITIAL_PASSWORD;
    let passwordSource = "env";
    if (!adminPassword) {
      adminPassword = require("crypto").randomBytes(18).toString("base64").replace(/[^a-zA-Z0-9]/g, "").slice(0, 16) + "!1";
      passwordSource = "gerada-temporaria";
    }
    // Só atualiza a senha do admin se ele AINDA NÃO EXISTIR.
    // Se ja existe, preserva a senha atual (evita reset acidental).
    const [existing] = await conn.execute(
      "SELECT id FROM User WHERE email = ?",
      ["marcelo.oliveira@unosolucoes.com.br"]
    );
    let adminCreated = false;
    if (existing.length === 0) {
      const hash = await bcrypt.hash(adminPassword, 10);
      await conn.execute(
        "INSERT INTO User (name, email, password, role) VALUES (?, ?, ?, ?)",
        ["Administrador", "marcelo.oliveira@unosolucoes.com.br", hash, "admin"]
      );
      adminCreated = true;
    }

    // ── TRAVA DE SEGURANÇA ──────────────────────────────────────────────────
    // Cada tabela só é populada se estiver VAZIA. Se já tem conteúdo, pula —
    // assim o seed nunca recria algo que foi editado/deletado pelo time.
    const force = _req && _req.query && _req.query.force === "sim";
    const now = new Date().toISOString().slice(0, 19).replace("T", " ");
    const skipped = [];

    // Blog posts
    const [[{ c: blogCount }]] = await conn.execute("SELECT COUNT(*) as c FROM BlogPost");
    let postsInserted = 0;
    const blogJsonPath = path.resolve(rootDir, "prisma", "blog-posts.json");
    if (blogCount > 0 && !force) {
      skipped.push(`BlogPost (já tem ${blogCount} registros)`);
    } else if (fs.existsSync(blogJsonPath)) {
      const posts = JSON.parse(fs.readFileSync(blogJsonPath, "utf8"));
      const toMysqlDate = (v) => {
        if (!v) return now;
        const d = new Date(typeof v === "number" ? v : v);
        if (isNaN(d.getTime())) return now;
        return d.toISOString().slice(0, 19).replace("T", " ");
      };
      for (const p of posts) {
        const created = toMysqlDate(p.createdAt);
        const updated = toMysqlDate(p.updatedAt || p.createdAt);
        const [r] = await conn.execute(
          "INSERT IGNORE INTO BlogPost (title, slug, excerpt, content, tag, coverImage, published, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
          [p.title, p.slug, p.excerpt||"", p.content||"", p.tag||"Blog", p.coverImage||null, p.published?1:0, created, updated]
        );
        if (r.affectedRows) postsInserted++;
      }
    }

    // Integrations
    const [[{ c: intCount }]] = await conn.execute("SELECT COUNT(*) as c FROM Integration");
    let intInserted = 0;
    const intJsonPath = path.resolve(rootDir, "prisma", "integrations.json");
    if (intCount > 0 && !force) {
      skipped.push(`Integration (já tem ${intCount} registros)`);
    } else if (fs.existsSync(intJsonPath)) {
      const items = JSON.parse(fs.readFileSync(intJsonPath, "utf8"));
      for (const i of items) {
        const [r] = await conn.execute(
          "INSERT IGNORE INTO Integration (name, slug, description, category, website, featured, active, sortOrder, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          [i.name, i.slug, i.description||"", i.category||"", i.website||null, i.featured?1:0, i.active!==false?1:0, i.sortOrder||0, now, now]
        );
        if (r.affectedRows) intInserted++;
      }
    }

    // Plugins
    const [[{ c: plugCount }]] = await conn.execute("SELECT COUNT(*) as c FROM Plugin");
    let plugInserted = 0;
    const plugJsonPath = path.resolve(rootDir, "prisma", "plugins.json");
    if (plugCount > 0 && !force) {
      skipped.push(`Plugin (já tem ${plugCount} registros)`);
    } else if (fs.existsSync(plugJsonPath)) {
      const items = JSON.parse(fs.readFileSync(plugJsonPath, "utf8"));
      for (const i of items) {
        const [r] = await conn.execute(
          "INSERT IGNORE INTO Plugin (name, slug, description, module, featured, active, sortOrder, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
          [i.name, i.slug, i.description||"", i.module||"", i.featured?1:0, i.active!==false?1:0, i.sortOrder||0, now, now]
        );
        if (r.affectedRows) plugInserted++;
      }
    }

    const [[{ totalPosts }]] = await conn.execute("SELECT COUNT(*) as totalPosts FROM BlogPost");
    const [[{ totalInt }]]   = await conn.execute("SELECT COUNT(*) as totalInt FROM Integration");
    const [[{ totalPlug }]]  = await conn.execute("SELECT COUNT(*) as totalPlug FROM Plugin");
    await conn.end();

    res.json({
      ok: true, postsInserted, intInserted, plugInserted, totalPosts, totalInt, totalPlug, skipped,
      admin: adminCreated
        ? (passwordSource === "env"
            ? "criado com senha de ADMIN_INITIAL_PASSWORD"
            : `criado com senha temporaria: ${adminPassword} (TROQUE IMEDIATAMENTE)`)
        : "ja existia, senha preservada",
      nota: skipped.length ? "Tabelas com conteúdo foram puladas (proteção). Use ?force=sim só se quiser repopular." : undefined,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Corrige datas dos posts em produção a partir do blog-posts.json ──────────
app.get("/api/fix-blog-dates", maintenanceGuard, async (_req, res) => {
  try {
    const blogJsonPath = path.resolve(__dirname, "..", "prisma", "blog-posts.json");
    if (!fs.existsSync(blogJsonPath)) return res.status(404).json({ error: "blog-posts.json não encontrado" });
    const posts = JSON.parse(fs.readFileSync(blogJsonPath, "utf8"));
    const toMysqlDate = (v) => {
      if (!v) return null;
      const d = new Date(typeof v === "number" ? v : v);
      return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 19).replace("T", " ");
    };
    let updated = 0, skipped = 0;
    for (const p of posts) {
      const created = toMysqlDate(p.createdAt);
      const updatedAt = toMysqlDate(p.updatedAt || p.createdAt);
      if (!created) { skipped++; continue; }
      const r = await query(
        "UPDATE BlogPost SET createdAt = ?, updatedAt = ? WHERE slug = ?",
        [created, updatedAt, p.slug]
      );
      if (r.affectedRows) updated++; else skipped++;
    }
    res.json({ ok: true, updated, skipped, total: posts.length });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── API routes (antes do static) ─────────────────────────────────────────────
app.use("/api/auth",         authRoutes);
app.use("/api/blog",         blogRoutes);
app.use("/api/integrations", integrationRoutes);
app.use("/api/plugins",      pluginRoutes);
app.use("/api/plugin-categories",      pluginCategoryRoutes);
app.use("/api/integration-categories", integrationCategoryRoutes);
app.use("/api/leads",        leadRoutes);
app.use("/api/audit",        auditRoutes);
app.use("/api/optimize",     optimizeRoutes);

// ── Blog — servido como estático, sem SSR ────────────────────────────────────
// HTML nunca deve ficar em cache (assets sim) — evita páginas desatualizadas
// na raiz "/" servidas pelo proxy/cache da Hostinger.
const NO_CACHE_HTML = {
  "Cache-Control": "no-cache, no-store, must-revalidate",
  "Pragma": "no-cache",
  "Expires": "0",
  "X-LiteSpeed-Cache-Control": "no-cache",
};
const sendHtml = (res, file) => res.set(NO_CACHE_HTML).sendFile(file);
const staticHtmlHeaders = (res, filePath) => {
  if (filePath.endsWith(".html") || /(?:whatsapp-widget|chatvolt-widget|lgpd|rdstation-tracker)\.js$/.test(filePath)) {
    res.set("Cache-Control", "no-cache, no-store, must-revalidate");
    res.set("Pragma", "no-cache");
    res.set("Expires", "0");
    res.set("X-LiteSpeed-Cache-Control", "no-cache");
  }
};

// Raiz "/" servida explicitamente ANTES do static, com headers no-cache
// (inclui X-LiteSpeed-Cache-Control) — evita o LiteSpeed cachear a home.
app.get("/", (_, res) => sendHtml(res, path.join(publicDir, "index.html")));
app.get("/index.html", (_, res) => sendHtml(res, path.join(publicDir, "index.html")));

app.get("/blog",      (_, res) => sendHtml(res, blogTpl));
app.get("/blog.html", (_, res) => res.redirect(301, "/blog"));
app.get("/blog/:slug",(_, res) => sendHtml(res, blogPostTpl));

// Redirect 301 de /bi-google → /bi (renomeada para tirar a marca "Google" do label)
app.get("/bi-google",      (_, res) => res.redirect(301, "/bi"));
app.get("/bi-google.html", (_, res) => res.redirect(301, "/bi"));

// ── Static files (depois das rotas dinâmicas) ─────────────────────────────────
app.use(express.static(publicDir, { index: false, maxAge: "7d", setHeaders: staticHtmlHeaders }));
if (publicDir !== srcDir) app.use(express.static(srcDir, { index: false, maxAge: "7d", setHeaders: staticHtmlHeaders }));
app.use("/uploads", express.static(path.join(__dirname, "..", "uploads"), { maxAge: "30d" }));

// ── Admin ─────────────────────────────────────────────────────────────────────
app.get("/admin*", (_, res) => sendHtml(res, path.join(__dirname, "..", "admin", "index.html")));

// ── Páginas HTML explícitas ───────────────────────────────────────────────────
const htmlPages = [
  "crm","planos","iau","bi","app-uno-erp","m-commerce","wms-para-pme",
  "site-b2b","integracoes-b2c","integracoes-e-plugins","industria",
  "distribuicao-revenda","servicos","desenvolvimento","dashboards",
  "sistema-de-gestao","suporte-tecnico","parcerias","reforma-tributaria",
  "unia","agente-ia","sites","ia",
  "politica-de-privacidade","termos-de-uso","trabalhe-conosco",
  "iau-studio","desenvolvimento-nocode","mcp-nativo","automacoes",
];
htmlPages.forEach(page => {
  const file = () => {
    const d = path.join(distDir, `${page}.html`);
    const s = path.join(srcDir,  `${page}.html`);
    return fs.existsSync(d) ? d : s;
  };
  app.get(`/${page}`,      (_, res) => sendHtml(res, file()));
  app.get(`/${page}.html`, (_, res) => sendHtml(res, file()));
});

// ── Detail pages ──────────────────────────────────────────────────────────────
const detailTpl = (name) => {
  const d = path.join(distDir, `${name}.html`);
  const s = path.join(srcDir,  `${name}.html`);
  return fs.existsSync(d) ? d : s;
};
app.get("/integracoes/:slug", (_, res) => sendHtml(res, detailTpl("integracao-detalhe")));
app.get("/plugins/:slug",     (_, res) => sendHtml(res, detailTpl("plugin-detalhe")));

// ── Sitemap dinâmico ──────────────────────────────────────────────────────────
const baseUrl = "https://unoerp.com.br";
app.get("/sitemap.xml", async (_, res) => {
  try {
    const posts = await query("SELECT slug, updatedAt FROM BlogPost WHERE published = 1 ORDER BY updatedAt DESC");
    const staticUrls = [
      { loc: baseUrl,                              priority: "1.0", changefreq: "weekly"  },
      { loc: `${baseUrl}/blog`,                    priority: "0.9", changefreq: "daily"   },
      { loc: `${baseUrl}/integracoes-e-plugins`,   priority: "0.8", changefreq: "weekly"  },
      { loc: `${baseUrl}/planos`,                  priority: "0.8", changefreq: "monthly" },
      { loc: `${baseUrl}/sistema-de-gestao`,       priority: "0.8", changefreq: "monthly" },
    ];
    const postUrls = posts.map(p => ({ loc: `${baseUrl}/blog/${p.slug}`, lastmod: new Date(p.updatedAt).toISOString().split("T")[0], priority: "0.7", changefreq: "monthly" }));
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...staticUrls,...postUrls].map(u=>`  <url>\n    <loc>${u.loc}</loc>${u.lastmod?`\n    <lastmod>${u.lastmod}</lastmod>`:""}\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`).join("\n")}\n</urlset>`;
    res.header("Content-Type", "application/xml").send(xml);
  } catch { res.status(500).send("Sitemap error"); }
});

// ── Fallback ──────────────────────────────────────────────────────────────────
// Rota desconhecida: mostra a home, mas com status 404 de verdade.
// Antes respondia 200 para qualquer URL (soft 404), e buscadores/IAs
// recebiam a home no lugar de arquivos como /llms.txt.
app.get("*", (_, res) => res.status(404).set(NO_CACHE_HTML).sendFile(path.join(publicDir, "index.html")));

app.listen(PORT, () => {
  console.log(`\n🚀 UNO ERP rodando em http://localhost:${PORT}`);
  console.log(`📋 Admin: http://localhost:${PORT}/admin`);
  console.log(`📡 API:   http://localhost:${PORT}/api\n`);

  // Setup de banco no boot (idempotente — não falha se já existir)
  setTimeout(async () => {
    const alters = [
      "ALTER TABLE Integration MODIFY icon LONGTEXT",
      "ALTER TABLE Integration MODIFY coverImage LONGTEXT",
      "ALTER TABLE Plugin MODIFY icon LONGTEXT",
      "ALTER TABLE Plugin MODIFY coverImage LONGTEXT",
      "ALTER TABLE BlogPost MODIFY coverImage LONGTEXT",
    ];
    for (const sql of alters) {
      try { await query(sql); } catch (e) { console.warn("⚠️  ALTER:", e.message.split("\n")[0]); }
    }
    console.log("✓ Colunas de imagem verificadas (LONGTEXT)");

    // Tabela de auditoria
    try {
      await query(`CREATE TABLE IF NOT EXISTS AuditLog (
        id INTEGER NOT NULL AUTO_INCREMENT,
        userId INTEGER NULL,
        userName VARCHAR(191) NULL,
        userEmail VARCHAR(191) NULL,
        action VARCHAR(32) NOT NULL,
        entity VARCHAR(32) NOT NULL,
        target VARCHAR(255) NULL,
        createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        PRIMARY KEY (id),
        INDEX AuditLog_createdAt_idx (createdAt)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
      console.log("✓ Tabela AuditLog verificada");
    } catch (e) { console.warn("⚠️  AuditLog:", e.message.split("\n")[0]); }

    // Tabela de leads (formulários do site)
    try {
      await query(`CREATE TABLE IF NOT EXISTS Lead (
        id INTEGER NOT NULL AUTO_INCREMENT,
        name VARCHAR(191) NOT NULL,
        email VARCHAR(191) NOT NULL,
        phone VARCHAR(191) NULL,
        company VARCHAR(191) NULL,
        cnpj VARCHAR(32) NULL,
        segment VARCHAR(191) NULL,
        faturamento VARCHAR(64) NULL,
        message TEXT NULL,
        page VARCHAR(191) NULL,
        createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        PRIMARY KEY (id),
        INDEX Lead_createdAt_idx (createdAt)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
      // Migration: adiciona cnpj e faturamento se a tabela ja existia sem essas colunas
      try {
        const cols = await query("SHOW COLUMNS FROM `Lead`");
        const names = cols.map(c => c.Field);
        if (!names.includes("cnpj")) {
          await query("ALTER TABLE `Lead` ADD COLUMN cnpj VARCHAR(32) NULL AFTER company");
          console.log("  + coluna cnpj adicionada em Lead");
        }
        if (!names.includes("faturamento")) {
          await query("ALTER TABLE `Lead` ADD COLUMN faturamento VARCHAR(64) NULL AFTER segment");
          console.log("  + coluna faturamento adicionada em Lead");
        }
      } catch (e) { console.warn("  migration Lead:", e.message.split("\n")[0]); }
      console.log("✓ Tabela Lead verificada");
    } catch (e) { console.warn("⚠️  Lead:", e.message.split("\n")[0]); }
  }, 3000);
});
