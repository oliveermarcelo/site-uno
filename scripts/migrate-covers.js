#!/usr/bin/env node
/**
 * Migra as capas do blog de data: URI dentro do banco para arquivos em
 * uploads/blog/, redimensionadas.
 *
 * Motivo: as capas estavam gravadas em base64 na coluna coverImage (LongText),
 * ~100KB cada. Com 351 posts isso e ~35MB no banco, servidos pelo Node a cada
 * requisicao. Como arquivo, quem serve e o LiteSpeed, direto do disco.
 *
 * Roda NO SERVIDOR (precisa do DATABASE_URL do ambiente do app) e usa o
 * GraphicsMagick (/usr/bin/gm), que ja existe la — sem dependencia nova.
 *
 * Uso, de dentro de hbuilds/current/nodejs:
 *   node scripts/migrate-covers.js                      # simulacao, nao altera nada
 *   node scripts/migrate-covers.js --executar           # aplica
 *   node scripts/migrate-covers.js --reverter <backup>  # desfaz, do .jsonl
 *
 * Seguranca: antes de qualquer UPDATE grava um backup .jsonl com id e o
 * base64 original de cada linha tocada, entao da para reverter.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

// Rodando pelo shell nao existe DATABASE_URL: as variaveis vem do vhost do
// Passenger, nao do ambiente do terminal. Carrega hbuilds/config/.env, que fica
// tres niveis acima do app (versions/<release>/nodejs -> hbuilds/config).
if (!process.env.DATABASE_URL) {
  const envPath = path.resolve(__dirname, "..", "..", "..", "..", "config", ".env");
  if (fs.existsSync(envPath)) {
    for (const linha of fs.readFileSync(envPath, "utf8").split("\n")) {
      const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(linha);
      if (!m) continue;
      let v = m[2].trim().replace(/\s+#.*$/, "");
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      if (!(m[1] in process.env)) process.env[m[1]] = v;
    }
    console.log(`env carregado de ${envPath}`);
  } else {
    console.error(`DATABASE_URL ausente e ${envPath} nao encontrado.`);
    console.error("Rode a partir de hbuilds/current/nodejs, ou exporte DATABASE_URL na mao.");
    process.exit(1);
  }
}

const { query, queryOne } = require("../src/db");

const APLICAR   = process.argv.includes("--executar");
const LARGURA   = parseInt(process.env.LARGURA || "800", 10);
const QUALIDADE = parseInt(process.env.QUALIDADE || "82", 10);

const appDir    = path.join(__dirname, "..");
const destDir   = path.join(appDir, "uploads", "blog");   // uploads/ e symlink p/ shared/
const backupDir = process.env.BACKUP_DIR || os.homedir();
const backupFile = path.join(backupDir, `capas-backup-${new Date().toISOString().replace(/[:T]/g,"-").slice(0,16)}.jsonl`);

const kb = (n) => (n / 1024).toFixed(0) + "KB";

// ── GraphicsMagick ───────────────────────────────────────────────────────────
function gmDisponivel() {
  try { execFileSync("gm", ["version"], { stdio: "ignore" }); return true; }
  catch { return false; }
}

function gmSuportaWebp() {
  const alvo = path.join(os.tmpdir(), `probe-${process.pid}.webp`);
  try {
    execFileSync("gm", ["convert", "-size", "8x8", "xc:red", alvo], { stdio: "ignore" });
    const ok = fs.existsSync(alvo) && fs.statSync(alvo).size > 0;
    fs.rmSync(alvo, { force: true });
    return ok;
  } catch { return false; }
}

// Redimensiona so para baixo (o ">" evita ampliar capa menor que LARGURA)
function redimensionar(entrada, saida) {
  execFileSync("gm", ["convert", entrada, "-resize", `${LARGURA}x>`, "-strip",
                      "-quality", String(QUALIDADE), saida], { stdio: "pipe" });
}

const extDoMime = (mime) => ({
  "image/webp": "webp", "image/jpeg": "jpg", "image/jpg": "jpg",
  "image/png": "png", "image/gif": "gif", "image/avif": "avif",
}[String(mime).toLowerCase()] || "img");

const nomeSeguro = (s) => String(s || "capa").normalize("NFD").replace(/[̀-ͯ]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "capa";

// ── reversao ─────────────────────────────────────────────────────────────────
async function reverter(arquivo) {
  if (!fs.existsSync(arquivo)) {
    console.error(`backup nao encontrado: ${arquivo}`);
    process.exit(1);
  }
  const linhas = fs.readFileSync(arquivo, "utf8").split("\n").filter(Boolean);
  console.log(`revertendo ${linhas.length} capas a partir de ${arquivo}\n`);
  let ok = 0, erros = 0;
  for (const linha of linhas) {
    try {
      const { id, coverImage } = JSON.parse(linha);
      await query("UPDATE BlogPost SET coverImage = ? WHERE id = ?", [coverImage, id]);
      ok++;
      if (ok % 50 === 0) console.log(`  ${ok}/${linhas.length}`);
    } catch (e) {
      console.log(`  ! ${String(e.message).split("\n")[0]}`);
      erros++;
    }
  }
  console.log(`\nrevertidas: ${ok}   erros: ${erros}`);
  console.log("os arquivos em uploads/blog/ ficaram no disco — apague na mao se quiser.");
  process.exit(erros ? 1 : 0);
}

// ── principal ────────────────────────────────────────────────────────────────
(async () => {
  const iRev = process.argv.indexOf("--reverter");
  if (iRev !== -1) return reverter(process.argv[iRev + 1]);

  if (!gmDisponivel()) {
    console.error("GraphicsMagick (gm) nao encontrado — abortando.");
    process.exit(1);
  }
  const webp = gmSuportaWebp();
  console.log(`modo: ${APLICAR ? "APLICANDO" : "simulacao (nada sera alterado)"}`);
  console.log(`gm com webp: ${webp ? "sim" : "nao (mantem o formato original)"}`);
  console.log(`destino: ${destDir}`);
  console.log(`largura maxima: ${LARGURA}px  qualidade: ${QUALIDADE}\n`);

  const alvos = await query(
    "SELECT id FROM BlogPost WHERE coverImage LIKE 'data:image/%' ORDER BY id"
  );
  console.log(`posts com capa embutida: ${alvos.length}\n`);
  if (!alvos.length) return;

  if (APLICAR) {
    fs.mkdirSync(destDir, { recursive: true });
    fs.writeFileSync(backupFile, "");
    console.log(`backup: ${backupFile}\n`);
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "capas-"));
  let ok = 0, pulados = 0, erros = 0, antes = 0, depois = 0;

  for (const { id } of alvos) {
    const post = await queryOne("SELECT id, slug, coverImage FROM BlogPost WHERE id = ?", [id]);
    const img = post && post.coverImage;
    if (!img || !img.startsWith("data:image/")) { pulados++; continue; }

    const m = /^data:([^;,]+);base64,([\s\S]*)$/.exec(img);
    if (!m) { console.log(`  ! ${id} data: URI ilegivel`); erros++; continue; }

    try {
      const bruto = Buffer.from(m[2], "base64");
      const extOrig = extDoMime(m[1]);
      const entrada = path.join(tmpDir, `${id}.${extOrig}`);
      fs.writeFileSync(entrada, bruto);

      const extFinal = webp ? "webp" : extOrig;
      const nome = `${nomeSeguro(post.slug)}-${id}.${extFinal}`;
      const saidaTmp = path.join(tmpDir, nome);
      redimensionar(entrada, saidaTmp);

      const tamNovo = fs.statSync(saidaTmp).size;
      antes += bruto.length;
      depois += tamNovo;

      if (APLICAR) {
        fs.appendFileSync(backupFile, JSON.stringify({ id, coverImage: img }) + "\n");
        fs.copyFileSync(saidaTmp, path.join(destDir, nome));
        await query("UPDATE BlogPost SET coverImage = ? WHERE id = ?", [`/uploads/blog/${nome}`, id]);
      }

      ok++;
      if (ok % 25 === 0 || ok === 1) {
        console.log(`  ${String(ok).padStart(3)}/${alvos.length}  ${nome}  ${kb(bruto.length)} -> ${kb(tamNovo)}`);
      }
      fs.rmSync(entrada, { force: true });
      fs.rmSync(saidaTmp, { force: true });
    } catch (e) {
      console.log(`  ! ${id} falhou: ${String(e.message).split("\n")[0]}`);
      erros++;
    }
  }

  fs.rmSync(tmpDir, { recursive: true, force: true });

  console.log(`\nconvertidas: ${ok}   puladas: ${pulados}   erros: ${erros}`);
  console.log(`tamanho: ${(antes/1048576).toFixed(1)}MB -> ${(depois/1048576).toFixed(1)}MB` +
              (antes ? `  (${(100 - depois/antes*100).toFixed(0)}% menor)` : ""));
  if (!APLICAR) console.log("\nsimulacao — rode de novo com --executar para aplicar.");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
