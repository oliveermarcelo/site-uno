const path = require("path");
const { execSync } = require("child_process");

const rootDir = path.resolve(__dirname, "..");
const dbPath = path.resolve(rootDir, "prisma", "dev.db");
process.env.DATABASE_URL = `file:${dbPath}`;

const prismaEntry = path.resolve(rootDir, "node_modules", "prisma", "build", "index.js");
const seedScript  = path.resolve(rootDir, "prisma", "seed.js");
const initDbScript = path.resolve(rootDir, "scripts", "init-db.js");
const opts = { stdio: "inherit", cwd: rootDir, env: process.env };

console.log(`\n⚙️  DATABASE_URL → ${process.env.DATABASE_URL}`);

// 1. Cria tabelas via SQL puro (garante banco inicializado mesmo sem migrações)
try {
  execSync(`node "${initDbScript}"`, opts);
} catch (e) {
  console.warn("⚠️  init-db falhou:", e.message);
}

// 2. Garante que o Prisma Client está gerado
try {
  execSync(`node "${prismaEntry}" generate`, opts);
  console.log("✓ prisma generate OK");
} catch (e) {
  console.warn("⚠️  prisma generate falhou:", e.message);
}

let migrated = false;

// Tenta migrate deploy primeiro (respeita histórico de migrações)
try {
  execSync(`node "${prismaEntry}" migrate deploy`, opts);
  console.log("✓ migrate deploy OK");
  migrated = true;
} catch (e1) {
  console.warn("⚠️  migrate deploy falhou:", e1.message.split("\n")[0]);
}

// Se falhou, usa db push (cria tabelas do zero ou sincroniza schema)
if (!migrated) {
  try {
    execSync(`node "${prismaEntry}" db push --accept-data-loss`, opts);
    console.log("✓ db push OK");
    migrated = true;
  } catch (e2) {
    console.error("❌ db push também falhou:", e2.message.split("\n")[0]);
  }
}

if (migrated) {
  try {
    execSync(`node "${seedScript}"`, opts);
    console.log("✓ Seed OK");
  } catch (e) {
    console.warn("⚠️  Seed falhou (pode ser normal se dados já existem):", e.message);
  }
  console.log("✓ DB pronto\n");
} else {
  console.error("❌ Falha ao configurar banco — a aplicação pode não funcionar corretamente\n");
}

const express = require("express");
const cors = require("cors");
const { PrismaClient } = require("@prisma/client");

const authRoutes = require("./routes/auth");
const blogRoutes = require("./routes/blog");
const integrationRoutes = require("./routes/integrations");
const pluginRoutes = require("./routes/plugins");
const leadRoutes = require("./routes/leads");
const { blogListMeta, blogPostMeta, injectMeta } = require("./seo");

const fs = require("fs");
const prisma = new PrismaClient();

const app = express();
const PORT = process.env.PORT || 3000;
const isProd = process.env.NODE_ENV === "production";

const distDir = path.join(__dirname, "..", "dist", "public");
const srcDir  = path.join(__dirname, "..", "public");

// Usa dist/ se existir (pós-build), senão serve direto de public/
const publicDir = (isProd && fs.existsSync(distDir)) ? distDir : srcDir;

// Middleware
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

const staticOptions = {
  index: "index.html",
  ...(publicDir === distDir ? { maxAge: "7d", etag: true, lastModified: true } : {}),
};

// Static files — dist first (optimized build), then src as fallback
app.use(express.static(publicDir, staticOptions));
if (publicDir !== srcDir) {
  app.use(express.static(srcDir, { index: false }));
}
app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/blog", blogRoutes);
app.use("/api/integrations", integrationRoutes);
app.use("/api/plugins", pluginRoutes);
app.use("/api/leads", leadRoutes);

// Admin panel
app.get("/admin*", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "admin", "index.html"));
});

// Page routes — explicit handlers so any .html page is always reachable
const htmlPages = [
  "crm", "planos", "iau", "bi-google", "app-uno-erp", "m-commerce",
  "wms-para-pme", "site-b2b", "integracoes-b2c", "integracoes-e-plugins",
  "industria", "distribuicao-revenda", "servicos", "desenvolvimento",
  "dashboards", "sistema-de-gestao", "suporte-tecnico", "parcerias",
];
htmlPages.forEach(page => {
  const file = () => {
    const dist = path.join(distDir, `${page}.html`);
    const src  = path.join(srcDir,  `${page}.html`);
    return fs.existsSync(dist) ? dist : src;
  };
  app.get(`/${page}`,      (_, res) => res.sendFile(file()));
  app.get(`/${page}.html`, (_, res) => res.sendFile(file()));
});

// Detail pages — served by slug, template fetches data via API
const detailTemplate = (name) => {
  const dist = path.join(distDir, `${name}.html`);
  const src  = path.join(srcDir,  `${name}.html`);
  return fs.existsSync(dist) ? dist : src;
};
app.get("/integracoes/:slug", (_, res) => res.sendFile(detailTemplate("integracao-detalhe")));
app.get("/plugins/:slug",     (_, res) => res.sendFile(detailTemplate("plugin-detalhe")));

// ── Blog pages — SSR meta tags ───────────────────────────────────────────
const baseUrl = process.env.SITE_URL || "https://unoerp.com.br";

app.get("/blog.html", (_, res) => res.redirect(301, "/blog"));

app.get("/blog", (_, res) => {
  try {
    const tpl = detailTemplate("blog");
    const meta = blogListMeta({ baseUrl });
    res.send(injectMeta(tpl, meta));
  } catch (err) {
    console.error("[blog] SSR error:", err.message);
    res.sendFile(detailTemplate("blog"));
  }
});

app.get("/blog/:slug", async (req, res) => {
  try {
    const post = await prisma.blogPost.findUnique({ where: { slug: req.params.slug } });
    const tpl  = detailTemplate("blog-post");
    if (!post || !post.published) {
      res.status(404).send(injectMeta(tpl, blogPostMeta({ title: "Post não encontrado", slug: req.params.slug, tag: "" }, { baseUrl })));
      return;
    }
    const meta = blogPostMeta(post, { baseUrl });
    res.send(injectMeta(tpl, meta));
  } catch (err) {
    console.error("[blog/:slug] SSR error:", err.message);
    res.sendFile(detailTemplate("blog-post"));
  }
});

// Sitemap dinâmico
app.get("/sitemap.xml", async (_, res) => {
  try {
    const posts = await prisma.blogPost.findMany({
      where: { published: true },
      select: { slug: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    });
    const staticUrls = [
      { loc: baseUrl, priority: "1.0", changefreq: "weekly" },
      { loc: `${baseUrl}/blog`, priority: "0.9", changefreq: "daily" },
      { loc: `${baseUrl}/integracoes-e-plugins`, priority: "0.8", changefreq: "weekly" },
      { loc: `${baseUrl}/planos`, priority: "0.8", changefreq: "monthly" },
      { loc: `${baseUrl}/sistema-de-gestao`, priority: "0.8", changefreq: "monthly" },
    ];
    const postUrls = posts.map(p => ({
      loc: `${baseUrl}/blog/${p.slug}`,
      lastmod: new Date(p.updatedAt).toISOString().split("T")[0],
      priority: "0.7",
      changefreq: "monthly",
    }));
    const allUrls = [...staticUrls, ...postUrls];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls.map(u => `  <url>
    <loc>${u.loc}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ""}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`).join("\n")}
</urlset>`;
    res.header("Content-Type", "application/xml").send(xml);
  } catch (err) {
    res.status(500).send("Sitemap error");
  }
});

// Fallback — home page for everything else
app.get("*", (req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

app.listen(PORT, () => {
  console.log(`\n🚀 UNO ERP Site rodando em http://localhost:${PORT}`);
  console.log(`📋 Admin panel: http://localhost:${PORT}/admin`);
  console.log(`📡 API: http://localhost:${PORT}/api\n`);
});
