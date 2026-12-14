const path = require("path");
const ExcelJS = require("exceljs");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
const BASE_URL = "https://peru-grouse-243852.hostingersite.com/blog";
const OUTPUT = path.join(__dirname, "..", "blog-artigos-revisao.xlsx");

const BRAND_BLUE = "FF003087";
const BRAND_LIGHT = "FFE8EEF8";
const ROW_ALT = "FFF5F7FB";

async function main() {
  const posts = await prisma.blogPost.findMany({
    orderBy: { createdAt: "desc" },
    select: { title: true, slug: true, tag: true, published: true, createdAt: true },
  });

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "UNO ERP";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Artigos do Blog", {
    views: [{ state: "frozen", ySplit: 2 }],
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1 },
  });

  // ── Título principal ──────────────────────────────────────────────
  sheet.mergeCells("A1:F1");
  const titleCell = sheet.getCell("A1");
  titleCell.value = `Artigos do Blog — UNO ERP (${posts.length} artigos exportados em ${new Date().toLocaleDateString("pt-BR")})`;
  titleCell.font = { name: "Calibri", size: 13, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRAND_BLUE } };
  titleCell.alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(1).height = 28;

  // ── Cabeçalhos ───────────────────────────────────────────────────
  const headers = ["#", "Título do Artigo", "Categoria", "Data", "Status", "URL"];
  const headerRow = sheet.addRow(headers);
  headerRow.eachCell((cell) => {
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1A5299" } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: false };
    cell.border = {
      bottom: { style: "medium", color: { argb: BRAND_BLUE } },
    };
  });
  sheet.getRow(2).height = 22;

  // ── Dados ────────────────────────────────────────────────────────
  posts.forEach((p, i) => {
    const link = `${BASE_URL}/${p.slug}`;
    const date = new Date(p.createdAt).toLocaleDateString("pt-BR");
    const status = p.published ? "✔ Publicado" : "✎ Rascunho";
    const isAlt = i % 2 === 1;

    const row = sheet.addRow([i + 1, p.title, p.tag, date, status, link]);
    row.height = 18;

    row.eachCell((cell, colNumber) => {
      cell.font = { name: "Calibri", size: 10 };
      cell.alignment = { vertical: "middle", horizontal: colNumber === 2 ? "left" : "center", wrapText: false };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: isAlt ? ROW_ALT : "FFFFFFFF" } };
      cell.border = {
        bottom: { style: "thin", color: { argb: "FFD9E1F0" } },
      };
    });

    // URL como hyperlink clicável
    const urlCell = row.getCell(6);
    urlCell.value = { text: "Abrir artigo →", hyperlink: link };
    urlCell.font = { name: "Calibri", size: 10, color: { argb: "FF1A5299" }, underline: true };
    urlCell.alignment = { vertical: "middle", horizontal: "center" };

    // Status colorido
    const statusCell = row.getCell(5);
    statusCell.font = {
      name: "Calibri", size: 10, bold: true,
      color: { argb: p.published ? "FF217346" : "FFB8860B" },
    };
  });

  // ── Largura das colunas ──────────────────────────────────────────
  sheet.getColumn(1).width = 6;   // #
  sheet.getColumn(2).width = 55;  // Título
  sheet.getColumn(3).width = 18;  // Categoria
  sheet.getColumn(4).width = 13;  // Data
  sheet.getColumn(5).width = 14;  // Status
  sheet.getColumn(6).width = 22;  // URL

  // ── Auto-filtro no cabeçalho ─────────────────────────────────────
  sheet.autoFilter = { from: "A2", to: "F2" };

  await workbook.xlsx.writeFile(OUTPUT);
  console.log(`Exportados ${posts.length} artigos para:`);
  console.log(OUTPUT);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
