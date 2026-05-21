const path = require("path");
const fs   = require("fs");

const BUILD_VERSION = "2026-05-21-v5-mysql";
console.log(`\n⚙️  BUILD ${BUILD_VERSION}`);
console.log(`⚙️  DATABASE_URL → ${(process.env.DATABASE_URL||"").replace(/:([^:@]+)@/, ":***@")}`);

const express = require("express");
const cors    = require("cors");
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
  try {
    const rootDir = path.resolve(__dirname, "..");
    const bcrypt = require("bcryptjs");

    // Admin user
    const hash = await bcrypt.hash("Mm22051100!", 10);
    await prisma.user.upsert({
      where: { email: "marcelo.oliveira@unosolucoes.com.br" },
      update: { password: hash },
      create: { name: "Administrador", email: "marcelo.oliveira@unosolucoes.com.br", password: hash, role: "admin" },
    });

    // Blog posts
    const blogJsonPath = path.resolve(rootDir, "prisma", "blog-posts.json");
    let postsInserted = 0;
    if (fs.existsSync(blogJsonPath)) {
      const posts = JSON.parse(fs.readFileSync(blogJsonPath, "utf8"));
      const result = await prisma.blogPost.createMany({
        data: posts.map(p => ({ title: p.title, slug: p.slug, excerpt: p.excerpt||"", content: p.content||"", tag: p.tag||"Blog", coverImage: p.coverImage||null, published: p.published||false })),
        skipDuplicates: true,
      });
      postsInserted = result.count;
    }

    // Integrations
    const intJsonPath = path.resolve(rootDir, "prisma", "integrations.json");
    let intInserted = 0;
    if (fs.existsSync(intJsonPath)) {
      const items = JSON.parse(fs.readFileSync(intJsonPath, "utf8"));
      const result = await prisma.integration.createMany({
        data: items.map(i => ({ name: i.name, slug: i.slug, description: i.description||"", category: i.category||"", website: i.website||null, featured: i.featured||false, active: i.active!==false, sortOrder: i.sortOrder||0 })),
        skipDuplicates: true,
      });
      intInserted = result.count;
    }

    // Plugins
    const plugJsonPath = path.resolve(rootDir, "prisma", "plugins.json");
    let plugInserted = 0;
    if (fs.existsSync(plugJsonPath)) {
      const items = JSON.parse(fs.readFileSync(plugJsonPath, "utf8"));
      const result = await prisma.plugin.createMany({
        data: items.map(i => ({ name: i.name, slug: i.slug, description: i.description||"", module: i.module||"", featured: i.featured||false, active: i.active!==false, sortOrder: i.sortOrder||0 })),
        skipDuplicates: true,
      });
      plugInserted = result.count;
    }

    const totalPosts = await prisma.blogPost.count();
    const totalInt   = await prisma.integration.count();
    const totalPlug  = await prisma.plugin.count();

    res.json({ ok: true, postsInserted, intInserted, plugInserted, totalPosts, totalInt, totalPlug });
  } catch (e) {
    res.status(500).json({ error: e.message });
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
