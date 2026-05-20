const fs = require("fs");
const path = require("path");

const SITE_URL   = "https://unoerp.com.br";
const SITE_NAME  = "UNO ERP";
const DEFAULT_IMG = `${SITE_URL}/uploads/og-default.png`;

function esc(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function stripHtml(str) {
  return (str || "").replace(/<[^>]+>/g, " ").replace(/\s{2,}/g, " ").trim();
}

function truncate(str, len) {
  const s = stripHtml(str);
  return s.length > len ? s.slice(0, len - 1) + "…" : s;
}

// ── Gera o bloco de meta tags para a listagem do blog ──────────────────────
function blogListMeta({ baseUrl } = {}) {
  const url = `${baseUrl || SITE_URL}/blog`;
  const title = `Blog — ${SITE_NAME} | Gestão Empresarial, ERP e IA`;
  const description = "Artigos, tendências e boas práticas sobre gestão empresarial, ERP, inteligência artificial, distribuição, indústria e finanças para PMEs brasileiras.";

  return buildMeta({ title, description, url, type: "website", image: DEFAULT_IMG, isIndex: true });
}

// ── Gera o bloco de meta tags para um post individual ─────────────────────
function blogPostMeta(post, { baseUrl } = {}) {
  const url     = `${baseUrl || SITE_URL}/blog/${post.slug}`;
  const title   = buildTitle(post.title, post.tag);
  const description = truncate(post.excerpt || post.content, 160);
  const image   = post.coverImage || DEFAULT_IMG;
  const published = post.createdAt ? new Date(post.createdAt).toISOString() : undefined;
  const modified  = post.updatedAt ? new Date(post.updatedAt).toISOString() : published;

  const schema = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "headline": post.title,
    "description": description,
    "image": image,
    "url": url,
    "datePublished": published,
    "dateModified": modified,
    "author": { "@type": "Organization", "name": SITE_NAME, "url": SITE_URL },
    "publisher": {
      "@type": "Organization",
      "name": SITE_NAME,
      "url": SITE_URL,
      "logo": { "@type": "ImageObject", "url": `${SITE_URL}/uploads/logo-uni-28.png` }
    },
    "mainEntityOfPage": { "@type": "WebPage", "@id": url },
    "keywords": buildKeywords(post),
    "articleSection": post.tag || "Blog",
    "inLanguage": "pt-BR"
  });

  const breadcrumb = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Início", "item": SITE_URL },
      { "@type": "ListItem", "position": 2, "name": "Blog", "item": `${SITE_URL}/blog` },
      { "@type": "ListItem", "position": 3, "name": post.title, "item": url }
    ]
  });

  return buildMeta({ title, description, url, type: "article", image, published, modified, isIndex: true }) +
    `\n  <script type="application/ld+json">${schema}</script>` +
    `\n  <script type="application/ld+json">${breadcrumb}</script>`;
}

// ── Título otimizado para cauda longa ────────────────────────────────────
function buildTitle(postTitle, tag) {
  const tagMap = {
    "IA": "Inteligência Artificial para Empresas",
    "Gestão": "Gestão Empresarial",
    "Indústria": "ERP para Indústria",
    "Distribuição": "ERP para Distribuição",
    "Serviços": "ERP para Serviços",
    "Financeiro": "Gestão Financeira",
    "Fiscal": "Gestão Fiscal e Tributária",
    "Contabilidade": "Contabilidade Empresarial",
    "Logística": "Logística e Supply Chain",
    "Vendas": "Gestão de Vendas",
    "CRM": "CRM e Relacionamento com Clientes",
    "Estoque": "Gestão de Estoque",
    "Produção": "Gestão de Produção",
    "RH": "Gestão de RH e Pessoas",
    "Blog": "Blog UNO ERP",
  };
  const suffix = tagMap[tag] || SITE_NAME;
  const t = postTitle.length > 55 ? postTitle.slice(0, 54) + "…" : postTitle;
  return `${t} | ${suffix}`;
}

// ── Extrai keywords do post ──────────────────────────────────────────────
function buildKeywords(post) {
  const base = ["ERP", "gestão empresarial", "sistema ERP", "UNO ERP", "PME"];
  if (post.tag && !base.includes(post.tag)) base.push(post.tag);
  const words = stripHtml(post.title)
    .toLowerCase()
    .split(/\s+/)
    .filter(w => w.length > 4 && !["para", "como", "sobre", "mais", "seus", "suas", "isso", "este", "essa", "nossa", "nosso"].includes(w))
    .slice(0, 6);
  return [...new Set([...base, ...words])].join(", ");
}

// ── Bloco de meta tags HTML ───────────────────────────────────────────────
function buildMeta({ title, description, url, type, image, published, modified, isIndex }) {
  const robots = isIndex ? "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" : "noindex, follow";
  return [
    `  <title>${esc(title)}</title>`,
    `  <meta name="description" content="${esc(description)}">`,
    `  <meta name="robots" content="${robots}">`,
    `  <link rel="canonical" href="${esc(url)}">`,
    // Open Graph
    `  <meta property="og:type" content="${type}">`,
    `  <meta property="og:site_name" content="${esc(SITE_NAME)}">`,
    `  <meta property="og:title" content="${esc(title)}">`,
    `  <meta property="og:description" content="${esc(description)}">`,
    `  <meta property="og:url" content="${esc(url)}">`,
    `  <meta property="og:image" content="${esc(image)}">`,
    `  <meta property="og:image:width" content="1200">`,
    `  <meta property="og:image:height" content="630">`,
    `  <meta property="og:locale" content="pt_BR">`,
    published ? `  <meta property="article:published_time" content="${published}">` : "",
    modified  ? `  <meta property="article:modified_time"  content="${modified}">` : "",
    // Twitter Card
    `  <meta name="twitter:card" content="summary_large_image">`,
    `  <meta name="twitter:title" content="${esc(title)}">`,
    `  <meta name="twitter:description" content="${esc(description)}">`,
    `  <meta name="twitter:image" content="${esc(image)}">`,
  ].filter(Boolean).join("\n");
}

// ── Lê um template HTML e injeta as meta tags ────────────────────────────
function injectMeta(templatePath, metaBlock) {
  const html = fs.readFileSync(templatePath, "utf8");
  // Remove title genérico (o metaBlock já inclui o <title> correto)
  const stripped = html.replace(/<title>[^<]*<\/title>/, "");
  // Tenta substituir o placeholder; se não existir, injeta depois de <head>
  if (stripped.includes("<!-- SSO_META_PLACEHOLDER -->")) {
    return stripped.replace("<!-- SSO_META_PLACEHOLDER -->", metaBlock);
  }
  return stripped.replace("<head>", "<head>\n" + metaBlock);
}

module.exports = { blogListMeta, blogPostMeta, injectMeta };
