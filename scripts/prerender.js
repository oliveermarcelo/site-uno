/**
 * Pré-renderização do HTML estático.
 *
 * Sobe um servidor local servindo dist/public, abre cada página num Chrome
 * headless (Puppeteer), espera o React renderizar e injeta o HTML resultante
 * dentro de <div id="root">. O usuário passa a ver o conteúdo instantaneamente;
 * o React continua carregando e reassume a página normalmente.
 *
 * Páginas com conteúdo vindo de API (blog, detalhes) são ignoradas — o
 * snapshot ficaria desatualizado.
 */
const fs = require("fs");
const path = require("path");
const http = require("http");

const distDir = path.join(__dirname, "..", "dist", "public");

// Páginas que NÃO devem ser pré-renderizadas:
// - blog/detalhes: conteúdo vem de API em runtime
// - politica/termos: HTML estático puro, já são rápidas (sem React)
const SKIP = new Set([
  "blog.html", "blog-post.html",
  "integracao-detalhe.html", "plugin-detalhe.html",
  "politica-de-privacidade.html", "termos-de-uso.html",
  // estática e autocontida (conteúdo já no HTML, sem React)
  "reforma-tributaria.html",
]);

// Servidor estático mínimo para o Puppeteer consumir
function startServer(port) {
  const mime = {
    ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
    ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
    ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
    ".woff2": "font/woff2", ".ico": "image/x-icon",
  };
  const roots = [distDir, path.join(__dirname, "..", "uploads"), path.join(__dirname, "..", "public")];
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let urlPath = decodeURIComponent(req.url.split("?")[0]);
      if (urlPath === "/") urlPath = "/index.html";
      // /uploads/* → pasta uploads
      const candidates = urlPath.startsWith("/uploads/")
        ? [path.join(__dirname, "..", urlPath)]
        : roots.map(r => path.join(r, urlPath));
      for (const file of candidates) {
        if (fs.existsSync(file) && fs.statSync(file).isFile()) {
          res.writeHead(200, { "Content-Type": mime[path.extname(file)] || "application/octet-stream" });
          return fs.createReadStream(file).pipe(res);
        }
      }
      res.writeHead(404); res.end("not found");
    });
    server.listen(port, () => resolve(server));
  });
}

async function prerender() {
  let puppeteer;
  try { puppeteer = require("puppeteer"); }
  catch { console.log("⚠️  puppeteer não instalado — pré-renderização ignorada"); return; }

  const PORT = 4747;
  const server = await startServer(PORT);
  const browser = await puppeteer.launch({ headless: "new", args: ["--no-sandbox", "--disable-setuid-sandbox"] });

  const files = fs.readdirSync(distDir).filter(f => f.endsWith(".html") && !SKIP.has(f));
  let ok = 0;

  // Tenta pré-renderizar uma página, com até 2 tentativas
  async function tryRender(file, attempt = 1) {
    const page = await browser.newPage();
    try {
      await page.setViewport({ width: 1280, height: 900 });
      await page.goto(`http://localhost:${PORT}/${file}`, { waitUntil: "networkidle0", timeout: 45000 });
      await page.waitForFunction(() => {
        const r = document.getElementById("root");
        return r && r.children.length > 0;
      }, { timeout: 25000 });

      const rootHtml = await page.evaluate(() => document.getElementById("root").innerHTML);
      if (!rootHtml || rootHtml.length < 200) throw new Error("root vazio");

      const filePath = path.join(distDir, file);
      let html = fs.readFileSync(filePath, "utf8");
      html = html.replace(/<div id="root">\s*<\/div>/, `<div id="root">${rootHtml}</div>`);
      fs.writeFileSync(filePath, html);
      return true;
    } catch (e) {
      if (attempt < 2) { await page.close(); return tryRender(file, attempt + 1); }
      console.warn(`  ✗ ${file}: ${e.message}`);
      return false;
    } finally {
      if (!page.isClosed()) await page.close();
    }
  }

  for (const file of files) {
    if (await tryRender(file)) { ok++; process.stdout.write(`  ✓ ${file}\n`); }
  }

  await browser.close();
  server.close();
  console.log(`\n✅ Pré-renderização: ${ok}/${files.length} páginas`);
}

prerender().catch(e => { console.warn("⚠️  prerender:", e.message); process.exit(0); });
