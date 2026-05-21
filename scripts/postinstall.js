// Postinstall tolerante a falhas — nunca quebra o npm install
const { execSync } = require("child_process");

function run(label, cmd) {
  try {
    execSync(cmd, { stdio: "inherit" });
    console.log(`✓ ${label} OK`);
  } catch (e) {
    console.warn(`⚠️  ${label} falhou (ignorado):`, e.message.split("\n")[0]);
  }
}

run("prisma generate", "npx prisma generate");
run("build", "node scripts/build.js");

// Sempre sai com sucesso para não bloquear o npm install
process.exit(0);
