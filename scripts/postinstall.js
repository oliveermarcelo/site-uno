// Postinstall tolerante a falhas — nunca quebra o npm install.
//
// NÃO roda o build aqui: o dist/ já vem pronto e PRÉ-RENDERIZADO do git
// (gerado localmente com `npm run build:full`). Rodar build.js aqui
// recriaria o dist/ do zero e apagaria a pré-renderização — o Hostinger
// não tem Puppeteer para regerá-la.
const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

function run(label, cmd) {
  try {
    execSync(cmd, { stdio: "inherit" });
    console.log(`✓ ${label} OK`);
  } catch (e) {
    console.warn(`⚠️  ${label} falhou (ignorado):`, e.message.split("\n")[0]);
  }
}

run("prisma generate", "npx prisma generate");

// Fallback: se o dist/ não veio no git por algum motivo, gera (sem pré-render)
const distIndex = path.join(__dirname, "..", "dist", "public", "index.html");
if (!fs.existsSync(distIndex)) {
  console.log("dist/ ausente — gerando build de emergência (sem pré-render)");
  run("build", "node scripts/build.js");
} else {
  console.log("✓ dist/ pré-renderizado já presente — build ignorado");
}

// Sempre sai com sucesso para não bloquear o npm install
process.exit(0);
