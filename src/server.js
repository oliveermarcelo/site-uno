const path = require("path");
const { execSync } = require("child_process");

const rootDir = path.resolve(__dirname, "..");
const dbPath = path.resolve(rootDir, "prisma", "dev.db");
process.env.DATABASE_URL = `file:${dbPath}`;

const prismaEntry  = path.resolve(rootDir, "node_modules", "prisma", "build", "index.js");
const seedScript   = path.resolve(rootDir, "prisma", "seed.js");
const initDbScript = path.resolve(rootDir, "scripts", "init-db.js");
const opts = { stdio: "inherit", cwd: rootDir, env: process.env };

const BUILD_VERSION = "2026-05-20-v18";
console.log(`\n⚙️  BUILD ${BUILD_VERSION}`);
console.log(`⚙️  DATABASE_URL → ${process.env.DATABASE_URL}`);

// 1. Cria tabelas e seed via node:sqlite direto (rápido, sem Prisma CLI)
try {
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(dbPath);
  db.exec(`CREATE TABLE IF NOT EXISTS "User" ("id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,"name" TEXT NOT NULL,"email" TEXT NOT NULL,"password" TEXT NOT NULL,"role" TEXT NOT NULL DEFAULT 'admin',"createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
  db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS "User_email_key" ON "User"("email")`);
  db.exec(`CREATE TABLE IF NOT EXISTS "BlogPost" ("id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,"title" TEXT NOT NULL,"slug" TEXT NOT NULL,"excerpt" TEXT NOT NULL DEFAULT '',"content" TEXT NOT NULL DEFAULT '',"tag" TEXT NOT NULL DEFAULT 'Blog',"coverImage" TEXT,"published" BOOLEAN NOT NULL DEFAULT 0,"createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
  db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS "BlogPost_slug_key" ON "BlogPost"("slug")`);
  db.exec(`CREATE TABLE IF NOT EXISTS "Integration" ("id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,"name" TEXT NOT NULL,"slug" TEXT NOT NULL,"description" TEXT NOT NULL DEFAULT '',"category" TEXT NOT NULL DEFAULT '',"icon" TEXT,"website" TEXT,"videoUrl" TEXT,"active" BOOLEAN NOT NULL DEFAULT 1,"featured" BOOLEAN NOT NULL DEFAULT 0,"sortOrder" INTEGER NOT NULL DEFAULT 0,"longDescription" TEXT,"benefits" TEXT,"features" TEXT,"useCases" TEXT,"coverImage" TEXT,"metaDescription" TEXT,"ctaText" TEXT,"ctaUrl" TEXT,"notes" TEXT,"createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
  db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS "Integration_slug_key" ON "Integration"("slug")`);
  db.exec(`CREATE TABLE IF NOT EXISTS "Plugin" ("id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,"name" TEXT NOT NULL,"slug" TEXT NOT NULL,"description" TEXT NOT NULL DEFAULT '',"module" TEXT NOT NULL DEFAULT '',"icon" TEXT,"videoUrl" TEXT,"active" BOOLEAN NOT NULL DEFAULT 1,"featured" BOOLEAN NOT NULL DEFAULT 0,"sortOrder" INTEGER NOT NULL DEFAULT 0,"longDescription" TEXT,"benefits" TEXT,"features" TEXT,"useCases" TEXT,"coverImage" TEXT,"metaDescription" TEXT,"ctaText" TEXT,"ctaUrl" TEXT,"notes" TEXT,"createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
  db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS "Plugin_slug_key" ON "Plugin"("slug")`);
  db.exec(`CREATE TABLE IF NOT EXISTS "Lead" ("id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,"name" TEXT NOT NULL,"email" TEXT NOT NULL,"phone" TEXT,"company" TEXT,"segment" TEXT,"message" TEXT,"page" TEXT,"createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
  console.log("✓ Tabelas verificadas (node:sqlite)");

  // Seed admin user (hash pré-computado de Mm22051100!)
  const adminHash = "$2a$10$eee69gE7j88lwTa3/JUYu.r9ANE0APasR5tSP9sL33a3fs/2Xdyem";
  db.prepare(`INSERT OR IGNORE INTO "User" (name, email, password, role) VALUES (?, ?, ?, ?)`)
    .run("Administrador", "marcelo.oliveira@unosolucoes.com.br", adminHash, "admin");
  // Garante que a senha está atualizada mesmo se o user já existe
  db.prepare(`UPDATE "User" SET password = ? WHERE email = ?`)
    .run(adminHash, "marcelo.oliveira@unosolucoes.com.br");
  console.log("✓ Admin user verificado");

  const now = new Date().toISOString();

  // Seed blog posts
  const blogJsonPath = path.resolve(rootDir, "prisma", "blog-posts.json");
  if (fs.existsSync(blogJsonPath)) {
    const posts = JSON.parse(fs.readFileSync(blogJsonPath, "utf8"));
    const stmt = db.prepare(`INSERT OR IGNORE INTO "BlogPost" (title, slug, excerpt, content, tag, coverImage, published, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    let inserted = 0;
    for (const p of posts) { const r = stmt.run(p.title, p.slug, p.excerpt||"", p.content||"", p.tag||"Blog", p.coverImage||null, p.published?1:0, now, now); if (r.changes) inserted++; }
    if (inserted > 0) console.log(`✓ Blog seed: ${inserted} posts inseridos`);
  }

  // Seed integrations
  const intJsonPath = path.resolve(rootDir, "prisma", "integrations.json");
  if (fs.existsSync(intJsonPath)) {
    const items = JSON.parse(fs.readFileSync(intJsonPath, "utf8"));
    const stmt = db.prepare(`INSERT OR IGNORE INTO "Integration" (name, slug, description, category, website, featured, active, sortOrder, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    let inserted = 0;
    for (const i of items) { const r = stmt.run(i.name, i.slug, i.description||"", i.category||"", i.website||"", i.featured?1:0, i.active?1:0, i.sortOrder||0, now, now); if (r.changes) inserted++; }
    if (inserted > 0) console.log(`✓ Integrations seed: ${inserted} inseridas`);
  }

  // Seed plugins
  const plugJsonPath = path.resolve(rootDir, "prisma", "plugins.json");
  if (fs.existsSync(plugJsonPath)) {
    const items = JSON.parse(fs.readFileSync(plugJsonPath, "utf8"));
    const stmt = db.prepare(`INSERT OR IGNORE INTO "Plugin" (name, slug, description, module, featured, active, sortOrder, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    let inserted = 0;
    for (const i of items) { const r = stmt.run(i.name, i.slug, i.description||"", i.module||"", i.featured?1:0, i.active?1:0, i.sortOrder||0, now, now); if (r.changes) inserted++; }
    if (inserted > 0) console.log(`✓ Plugins seed: ${inserted} inseridos`);
  }

  db.close();
} catch (e) {
  console.warn("⚠️  node:sqlite init:", e.message);
  // Fallback: scripts externos
  try { execSync(`node "${initDbScript}"`, opts); } catch (e2) { console.warn("⚠️  init-db:", e2.message); }
}

// 2. Gera Prisma Client
try { execSync(`node "${prismaEntry}" generate`, opts); console.log("✓ prisma generate OK"); } catch (e) { console.warn("⚠️  prisma generate:", e.message); }

// 3. Migra schema (best-effort)
try {
  execSync(`node "${prismaEntry}" migrate deploy`, opts);
  console.log("✓ migrate deploy OK");
} catch {
  try { execSync(`node "${prismaEntry}" db push --accept-data-loss`, opts); console.log("✓ db push OK"); } catch {}
}

// 4. Seed restante (user admin, integrations, plugins)
try { execSync(`node "${seedScript}"`, opts); console.log("✓ Seed OK"); } catch (e) { console.warn("⚠️  Seed:", e.message.split("\n")[0]); }
console.log("✓ DB pronto\n");

const express = require("express");
const cors    = require("cors");
const fs      = require("fs");
const { PrismaClient } = require("@prisma/client");

const authRoutes        = require("./routes/auth");
const blogRoutes        = require("./routes/blog");
const integrationRoutes = require("./routes/integrations");
const pluginRoutes      = require("./routes/plugins");
const leadRoutes        = require("./routes/leads");

const prisma = new PrismaClient();
const app    = express();
const PORT   = process.env.PORT || 3000;

const distDir  = path.join(__dirname, "..", "dist", "public");
const srcDir   = path.join(__dirname, "..", "public");
const publicDir = fs.existsSync(distDir) ? distDir : srcDir;

const blogTpl     = fs.existsSync(path.join(srcDir, "blog.html"))      ? path.join(srcDir, "blog.html")      : path.join(distDir, "blog.html");
const blogPostTpl = fs.existsSync(path.join(srcDir, "blog-post.html")) ? path.join(srcDir, "blog-post.html") : path.join(distDir, "blog-post.html");

app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// ── Diagnóstico ───────────────────────────────────────────────────────────────
app.get("/version", (_, res) => res.json({ version: BUILD_VERSION, distExists: fs.existsSync(distDir), publicDir, node: process.version }));

app.get("/api/debug", async (_, res) => {
  try {
    const dbFile = process.env.DATABASE_URL.replace(/^file:/, "");
    const dbExists = fs.existsSync(dbFile);
    const blogJsonPath = path.resolve(rootDir, "prisma", "blog-posts.json");
    const blogJsonExists = fs.existsSync(blogJsonPath);
    let blogJsonCount = 0;
    if (blogJsonExists) {
      try { blogJsonCount = JSON.parse(fs.readFileSync(blogJsonPath, "utf8")).length; } catch {}
    }
    const postCount = await prisma.blogPost.count();
    const userCount = await prisma.user.count();
    res.json({ version: BUILD_VERSION, dbFile, dbExists, blogJsonExists, blogJsonCount, postCount, userCount, DATABASE_URL: process.env.DATABASE_URL });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Seed manual endpoint ──────────────────────────────────────────────────────
app.get("/api/seed-now", async (_, res) => {
  const log = [];
  try {
    const dbFile = process.env.DATABASE_URL.replace(/^file:/, "");
    log.push(`dbFile: ${dbFile}`);
    log.push(`dbExists: ${fs.existsSync(dbFile)}`);

    // 1. Criar tabelas via node:sqlite
    try {
      const { DatabaseSync } = require("node:sqlite");
      const db = new DatabaseSync(dbFile);
      db.exec(`CREATE TABLE IF NOT EXISTS "User" ("id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,"name" TEXT NOT NULL,"email" TEXT NOT NULL,"password" TEXT NOT NULL,"role" TEXT NOT NULL DEFAULT 'admin',"createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
      db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS "User_email_key" ON "User"("email")`);
      db.exec(`CREATE TABLE IF NOT EXISTS "BlogPost" ("id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,"title" TEXT NOT NULL,"slug" TEXT NOT NULL,"excerpt" TEXT NOT NULL DEFAULT '',"content" TEXT NOT NULL DEFAULT '',"tag" TEXT NOT NULL DEFAULT 'Blog',"coverImage" TEXT,"published" BOOLEAN NOT NULL DEFAULT 0,"createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
      db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS "BlogPost_slug_key" ON "BlogPost"("slug")`);

      // 2. Inserir posts via SQL batch
      const blogJsonPath = path.resolve(rootDir, "prisma", "blog-posts.json");
      log.push(`blogJson: ${fs.existsSync(blogJsonPath)}`);
      if (!fs.existsSync(blogJsonPath)) { db.close(); return res.status(404).json({ error: "blog-posts.json not found", log }); }
      const posts = JSON.parse(fs.readFileSync(blogJsonPath, "utf8"));
      log.push(`posts in json: ${posts.length}`);
      const stmt = db.prepare(`INSERT OR IGNORE INTO "BlogPost" (title, slug, excerpt, content, tag, coverImage, published, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
      const now = new Date().toISOString();
      let inserted = 0;
      for (const p of posts) {
        const r = stmt.run(p.title, p.slug, p.excerpt||"", p.content||"", p.tag||"Blog", p.coverImage||null, p.published?1:0, now, now);
        if (r.changes) inserted++;
      }
      const countRow = db.prepare(`SELECT COUNT(*) as c FROM "BlogPost"`).get();
      db.close();
      log.push(`inserted: ${inserted}`);
      return res.json({ ok: true, method: "node:sqlite", inserted, totalInDb: countRow.c, log });
    } catch (sqliteErr) {
      log.push(`node:sqlite error: ${sqliteErr.message}`);
    }

    // 3. Fallback: Prisma upsert
    const blogJsonPath = path.resolve(rootDir, "prisma", "blog-posts.json");
    if (!fs.existsSync(blogJsonPath)) return res.status(404).json({ error: "blog-posts.json not found", log });
    const posts = JSON.parse(fs.readFileSync(blogJsonPath, "utf8"));
    let inserted = 0, skipped = 0, errors = [];
    for (const p of posts) {
      try {
        const existing = await prisma.blogPost.findUnique({ where: { slug: p.slug } });
        if (existing) { skipped++; continue; }
        await prisma.blogPost.create({ data: { title: p.title, slug: p.slug, excerpt: p.excerpt||"", content: p.content||"", tag: p.tag||"Blog", coverImage: p.coverImage||null, published: p.published||false } });
        inserted++;
      } catch (e) { errors.push(p.slug + ": " + e.message); }
    }
    const total = await prisma.blogPost.count();
    res.json({ ok: true, method: "prisma", inserted, skipped, errors: errors.slice(0,5), totalInDb: total, log });
  } catch (e) {
    res.status(500).json({ error: e.message, log });
  }
});

// ── API routes (antes do static) ─────────────────────────────────────────────
app.use("/api/auth",         authRoutes);
app.use("/api/blog",         blogRoutes);
app.use("/api/integrations", integrationRoutes);
app.use("/api/plugins",      pluginRoutes);
app.use("/api/leads",        leadRoutes);

// ── Blog — servido como estático, sem SSR ────────────────────────────────────
app.get("/blog",      (_, res) => res.sendFile(blogTpl));
app.get("/blog.html", (_, res) => res.redirect(301, "/blog"));
app.get("/blog/:slug",(_, res) => res.sendFile(blogPostTpl));

// ── Static files (depois das rotas dinâmicas) ─────────────────────────────────
app.use(express.static(publicDir, { index: "index.html", maxAge: "1d" }));
if (publicDir !== srcDir) app.use(express.static(srcDir, { index: false }));
app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));

// ── Admin ─────────────────────────────────────────────────────────────────────
app.get("/admin*", (_, res) => res.sendFile(path.join(__dirname, "..", "admin", "index.html")));

// ── Páginas HTML explícitas ───────────────────────────────────────────────────
const htmlPages = [
  "crm","planos","iau","bi-google","app-uno-erp","m-commerce","wms-para-pme",
  "site-b2b","integracoes-b2c","integracoes-e-plugins","industria",
  "distribuicao-revenda","servicos","desenvolvimento","dashboards",
  "sistema-de-gestao","suporte-tecnico","parcerias",
];
htmlPages.forEach(page => {
  const file = () => {
    const d = path.join(distDir, `${page}.html`);
    const s = path.join(srcDir,  `${page}.html`);
    return fs.existsSync(d) ? d : s;
  };
  app.get(`/${page}`,      (_, res) => res.sendFile(file()));
  app.get(`/${page}.html`, (_, res) => res.sendFile(file()));
});

// ── Detail pages ──────────────────────────────────────────────────────────────
const detailTpl = (name) => {
  const d = path.join(distDir, `${name}.html`);
  const s = path.join(srcDir,  `${name}.html`);
  return fs.existsSync(d) ? d : s;
};
app.get("/integracoes/:slug", (_, res) => res.sendFile(detailTpl("integracao-detalhe")));
app.get("/plugins/:slug",     (_, res) => res.sendFile(detailTpl("plugin-detalhe")));

// ── Sitemap dinâmico ──────────────────────────────────────────────────────────
app.get("/sitemap.xml", async (_, res) => {
  try {
    const posts = await prisma.blogPost.findMany({ where: { published: true }, select: { slug: true, updatedAt: true }, orderBy: { updatedAt: "desc" } });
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
app.get("*", (_, res) => res.sendFile(path.join(publicDir, "index.html")));

app.listen(PORT, () => {
  console.log(`\n🚀 UNO ERP rodando em http://localhost:${PORT}`);
  console.log(`📋 Admin: http://localhost:${PORT}/admin`);
  console.log(`📡 API:   http://localhost:${PORT}/api\n`);
});
