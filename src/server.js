const path = require("path");
const { execSync } = require("child_process");

const rootDir = path.resolve(__dirname, "..");
const dbPath = path.resolve(rootDir, "prisma", "dev.db");
process.env.DATABASE_URL = `file:${dbPath}`;

const prismaEntry = path.resolve(rootDir, "node_modules", "prisma", "build", "index.js");
const seedScript = path.resolve(rootDir, "prisma", "seed.js");
const opts = { stdio: "inherit", cwd: rootDir, env: process.env };

console.log(`\n⚙️  DATABASE_URL → ${process.env.DATABASE_URL}`);

let migrated = false;
try {
  execSync(`node "${prismaEntry}" migrate deploy`, opts);
  console.log("✓ migrate deploy OK");
  migrated = true;
} catch (e1) {
  console.warn("⚠️  migrate deploy falhou, tentando db push...");
  try {
    execSync(`node "${prismaEntry}" db push --skip-generate --accept-data-loss`, opts);
    console.log("✓ db push OK");
    migrated = true;
  } catch (e2) {
    console.error("❌ db push também falhou:", e2.message);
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

const authRoutes = require("./routes/auth");
const blogRoutes = require("./routes/blog");
const integrationRoutes = require("./routes/integrations");
const pluginRoutes = require("./routes/plugins");
const leadRoutes = require("./routes/leads");

const fs = require("fs");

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

// Fallback — home page for everything else
app.get("*", (req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

app.listen(PORT, () => {
  console.log(`\n🚀 UNO ERP Site rodando em http://localhost:${PORT}`);
  console.log(`📋 Admin panel: http://localhost:${PORT}/admin`);
  console.log(`📡 API: http://localhost:${PORT}/api\n`);
});
