const fs = require("fs");
const path = require("path");
const babel = require("@babel/core");

const SITE_URL = process.env.SITE_URL || "https://unoerp.com.br";

const publicDir = path.join(__dirname, "..", "public");
const distDir = path.join(__dirname, "..", "dist", "public");

// SEO metadata per page
const SEO = {
  "index.html": {
    description: "Plataforma sob medida. Site, WMS, CRM, B2C, B2B, BI e ERP JUNTOS, conforto e experiência com múltiplas interfaces.",
    canonical: "/",
    keywords: "ERP, sistema de gestão, ERP com IA, ERP para PME, WMS, CRM, B2C, B2B, BI, software ERP Brasil",
    // Preload da imagem LCP (mockup do hero, visível no mobile). Torna o recurso
    // detectável no HTML inicial mesmo com a página renderizada via JS → LCP mais rápido.
    preload: [{ href: "/uploads/mockup-pc-e-mobile-uno.webp", as: "image", fetchpriority: "high" }],
    jsonld: [
      {
        "@context": "https://schema.org",
        "@type": "Organization",
        name: "UNO ERP",
        url: SITE_URL,
        logo: `${SITE_URL}/favicon.svg`,
        description: "Sistema ERP com IA para PMEs brasileiras.",
        sameAs: ["https://www.linkedin.com/company/unoerp"],
      },
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "UNO ERP",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web, Android, iOS",
        description: "ERP completo com IA integrada para PMEs: vendas, estoque, financeiro, CRM e atendimento em uma única plataforma.",
        offers: { "@type": "Offer", availability: "https://schema.org/InStock" },
        url: SITE_URL,
      },
    ],
  },
  "crm.html": {
    description: "CRM integrado ao ERP com funil de vendas, automação de follow-up e gestão de leads. Venda mais com o CRM do UNO ERP.",
    canonical: "/crm",
    keywords: "CRM, sistema CRM, funil de vendas, gestão de leads, CRM integrado ERP",
  },
  "app-uno-erp.html": {
    description: "App mobile do UNO ERP para força de vendas, ordens de serviço e inventário. Funciona offline e sincroniza em tempo real.",
    canonical: "/app-uno-erp",
    keywords: "app ERP, força de vendas mobile, app gestão, ERP mobile",
  },
  "bi.html": {
    description: "Conecte seu ERP ao BigQuery e Looker Studio. Dashboards inteligentes com dados em tempo real para decisões estratégicas.",
    canonical: "/bi",
    keywords: "BI, Business Intelligence, BigQuery, Looker Studio, dashboard ERP",
  },
  "desenvolvimento.html": {
    description: "Desenvolvimento e customização sob medida para o UNO ERP. APIs, integrações e módulos personalizados para sua empresa.",
    canonical: "/desenvolvimento",
    keywords: "customização ERP, desenvolvimento sob medida, API ERP, integração personalizada",
  },
  "iau.html": {
    description: "Monitore +50 KPIs com alertas preditivos e IA nativa integrada ao seu ERP. Antecipe problemas e tome decisões baseadas em dados reais com o IAU.",
    canonical: "/iau",
    keywords: "IAU KPI, gestão de KPIs, alertas preditivos, Health Score, ruptura de estoque, IA preditiva, ERP com IA",
  },
  "integracoes-b2c.html": {
    description: "Integre seu ERP aos principais marketplaces: Mercado Livre, Shopee, Amazon e e-commerce. Pedidos sincronizados automaticamente.",
    canonical: "/integracoes-b2c",
    keywords: "integração marketplace, Mercado Livre ERP, Shopee ERP, e-commerce integrado",
  },
  "integracoes-e-plugins.html": {
    description: "Conecte o UNO ERP às ferramentas que você usa: WhatsApp, Correios, iFood, gateways de pagamento e mais de 50 integrações.",
    canonical: "/integracoes-e-plugins",
    keywords: "plugins ERP, integrações ERP, WhatsApp ERP, conectores ERP",
  },
  "m-commerce.html": {
    description: "App B2B de catálogo e pedidos para revendas. Seus representantes vendem pelo celular com catálogo digital atualizado em tempo real.",
    canonical: "/m-commerce",
    keywords: "m-commerce, catálogo digital B2B, pedidos mobile, app representante comercial",
  },
  "sistema-de-gestao.html": {
    description: "Sistema de gestão ERP completo: financeiro, estoque, vendas, compras e fiscal integrados em uma solução para PMEs brasileiras.",
    canonical: "/sistema-de-gestao",
    keywords: "sistema de gestão, ERP completo, software gestão empresarial, ERP PME",
  },
  "site-b2b.html": {
    description: "Portal de pedidos online integrado ao ERP para atacadistas. Seus clientes compram 24/7 com preços e estoque em tempo real.",
    canonical: "/site-b2b",
    keywords: "site B2B, portal de pedidos, e-commerce atacado, loja virtual B2B",
  },
  "wms-para-pme.html": {
    description: "WMS integrado ao ERP para PMEs: endereçamento, picking, packing e inventário. Controle total do seu armazém.",
    canonical: "/wms-para-pme",
    keywords: "WMS, gestão de armazém, picking, packing, controle de estoque",
  },
  "sites.html": {
    description: "Criação de sites profissionais: institucionais, landing pages e lojas. Design sob medida, performance, SEO e integração com o UNO ERP.",
    canonical: "/sites",
    keywords: "criação de sites, site institucional, landing page, desenvolvimento de sites, agência de sites",
  },
  "ia.html": {
    description: "Adote IA na sua PME de forma progressiva e mensurável. A UNO descomplica a inteligência artificial com implantação acompanhada e resultados desde a primeira fase.",
    canonical: "/ia",
    keywords: "jornada de IA, IA para PME, descomplicando IA, inteligência artificial PME, IAU, MCP, automações, n8n, UNO ERP",
  },
  "trabalhe-conosco.html": {
    description: "Trabalhe na UNO ERP. Conheça nossa cultura, benefícios e áreas de atuação. Envie seu currículo para tecnologia, atendimento, comercial e marketing.",
    canonical: "/trabalhe-conosco",
    keywords: "trabalhe conosco UNO ERP, vagas UNO ERP, carreira UNO ERP, recrutamento, banco de talentos",
  },
  "iau-studio.html": {
    description: "Converse com seu ERP em linguagem natural. Consulte dados, crie telas e dashboards com IAU - Studio, banco de dados exclusivo e MCP nativo.",
    canonical: "/iau-studio",
    keywords: "IAU Studio, MCP nativo, linguagem natural, ERP conversacional, NoCode, Lovable, banco de dados exclusivo, Supabase, UNO ERP",
  },
  "unia.html": {
    description: "Centralize WhatsApp, Instagram, Telegram, Mercado Livre, Shopify e site em um só lugar, integrado ao ERP. Atendimento 24/7 humanizado com o Chatvolt + UNO.",
    canonical: "/unia",
    keywords: "atendimento omnichannel, atendimento multicanal, WhatsApp ERP, Instagram, Telegram, Mercado Livre, Shopify, Chatvolt, UNO ERP",
  },
  "desenvolvimento-nocode.html": {
    description: "Você cria, a UNO mantém. Arquitetura headless e open source para você inovar sem código — Lovable, Bubble, Webflow ou n8n conectados ao UNO ERP via API + MCP nativo.",
    canonical: "/desenvolvimento-nocode",
    keywords: "desenvolvimento NoCode, headless ERP, open source, Lovable, Bubble, Webflow, n8n, API REST, MCP nativo, sem aprisionamento, UNO ERP",
  },
  "mcp-nativo.html": {
    description: "Segurança de consulta e ações por agentes de IA. MCP nativo no UNO ERP: agentes acessam dados e executam tarefas com permissionamento, auditoria e contexto do negócio.",
    canonical: "/mcp-nativo",
    keywords: "MCP, Model Context Protocol, MCP nativo, agentes de IA, segurança IA, permissionamento, auditoria, contexto, UNO ERP",
  },
  // Página estática autocontida (head próprio): vai para dist sem processamento — ver PASSTHROUGH.
  "reforma-tributaria.html": {
    description: "Central da Reforma Tributária do UNO ERP: cadastro fiscal, formação de preço com IBS, CBS e IS, novo DANFE, notas de crédito e débito, cancelamento de notas e serviços.",
    canonical: "/reforma-tributaria",
  },
  "automacoes.html": {
    description: "Execução automática de tarefas repetitivas com IA e regras de negócio. Automatize processos do UNO ERP com gatilhos, fluxos e integrações orquestradas.",
    canonical: "/automacoes",
    keywords: "automações ERP, RPA, fluxos automáticos, gatilhos, integração, n8n, automação inteligente, UNO ERP",
  },
};

// ── CDN replacements: dev → production ──────────────────────────────────────
const CDN_REPLACEMENTS = [
  [
    /https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/react\/18\.2\.0\/umd\/react\.development\.js/g,
    "https://cdnjs.cloudflare.com/ajax/libs/react/18.2.0/umd/react.production.min.js",
  ],
  [
    /https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/react-dom\/18\.2\.0\/umd\/react-dom\.development\.js/g,
    "https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.2.0/umd/react-dom.production.min.js",
  ],
];

// ── Compile JSX via Babel ────────────────────────────────────────────────────
function compileJSX(code) {
  const result = babel.transformSync(code, {
    presets: [["@babel/preset-react", { runtime: "classic" }]],
    compact: true,
    comments: false,
  });
  return result.code;
}

// ── Process one HTML file ────────────────────────────────────────────────────
function processHtml(content, filename) {
  const seo = SEO[filename] || {};
  const canonicalUrl = seo.canonical ? `${SITE_URL}${seo.canonical}` : SITE_URL;

  // 1. Remove babel-standalone script tag
  content = content.replace(/<script[^>]*babel-standalone[^>]*><\/script>\n?/g, "");

  // 2. Swap dev React CDN → production
  for (const [from, to] of CDN_REPLACEMENTS) {
    content = content.replace(from, to);
  }

  // 3. Add defer to GSAP
  content = content.replace(
    /(<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/gsap[^"]*")(>)/g,
    "$1 defer$2"
  );

  // 3b. Add defer to local widget scripts (não bloqueiam a renderização)
  //     Regex tolera query string (?v=...) — antes o whatsapp-widget.js?v=...
  //     não batia e ficava bloqueando a renderização.
  content = content.replace(
    /<script src="(\/(?:whatsapp-widget|lgpd|rdstation-tracker)\.js(?:\?[^"]*)?)"(?![^>]*\bdefer\b)([^>]*)>/g,
    '<script src="$1" defer$2>'
  );

  // 3c. Lazy-load dos widgets de CHAT (whatsapp + chatvolt).
  //     São bolhas de atendimento, não fazem parte do conteúdo above-the-fold.
  //     Carregá-los só na primeira interação (ou após idle) tira peso enorme
  //     da main-thread no mobile (reduz TBT) sem perder funcionalidade.
  const lazyChatSrcs = [];
  content = content.replace(
    /<script src="(\/(?:whatsapp-widget|chatvolt-widget)\.js(?:\?[^"]*)?)"[^>]*><\/script>\s*/g,
    (_, src) => { lazyChatSrcs.push(src); return ""; }
  );
  if (lazyChatSrcs.length) {
    const loader =
      `<script>(function(){var s=${JSON.stringify(lazyChatSrcs)},done=false;` +
      `function load(){if(done)return;done=true;` +
      `s.forEach(function(u){var e=document.createElement("script");e.src=u;e.defer=true;document.body.appendChild(e);});` +
      `evs.forEach(function(ev){window.removeEventListener(ev,load,{passive:true});});}` +
      `var evs=["scroll","pointerdown","keydown","touchstart","mousemove"];` +
      `evs.forEach(function(ev){window.addEventListener(ev,load,{passive:true,once:true});});` +
      `if("requestIdleCallback"in window){requestIdleCallback(load,{timeout:6000});}else{setTimeout(load,5000);}` +
      `})();</script>`;
    content = content.replace(/<\/body>/, `${loader}\n</body>`);
  }

  // 3d. Diferir GTM + analytics/trackers até 1a interação/idle (aprovado pelo dono).
  //     É o maior ganho de TBT restante — GTM/analytics são o grosso do trabalho
  //     de main-thread no carregamento. dataLayer já existe (head) p/ enfileirar.
  const deferredAnalytics = [{ src: "/analytics.js" }];
  content = content.replace(
    /<script src="(\/rdstation-tracker\.js(?:\?[^"]*)?)"[^>]*><\/script>\s*/g,
    (_, src) => { deferredAnalytics.push({ src }); return ""; }
  );
  content = content.replace(
    /<script src="(https:\/\/marketing\.unoerp\.com\.br\/uno-tracker\.js)"([^>]*)><\/script>\s*/g,
    (_, src, attrs) => {
      const m = attrs.match(/data-site="([^"]*)"/);
      deferredAnalytics.push(m ? { src, site: m[1] } : { src });
      return "";
    }
  );
  const analyticsLoader =
    `<script>(function(){var items=${JSON.stringify(deferredAnalytics)},done=false;` +
    `function boot(){if(done)return;done=true;` +
    `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});` +
    `var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;` +
    `j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);` +
    `})(window,document,'script','dataLayer','GTM-NTB934');` +
    `items.forEach(function(it){var e=document.createElement('script');e.src=it.src;e.async=true;` +
    `if(it.site){e.setAttribute('data-site',it.site);}document.body.appendChild(e);});}` +
    `var evs=['scroll','pointerdown','keydown','touchstart','mousemove'];` +
    `evs.forEach(function(ev){window.addEventListener(ev,boot,{passive:true,once:true});});` +
    // Piso de 5s antes do disparo automatico. O requestIdleCallback sozinho
    // disparava 1-2s apos o load, jogando ~744KiB de tags de terceiros
    // (GTM 506 + Facebook 175 + CAPI 63) dentro da janela que o Lighthouse
    // mede — eram 1.066ms de Script Evaluation + 293ms de parsing no TBT.
    // Interacao (scroll/toque/clique/tecla) continua disparando na hora, e o
    // dataLayer do <head> enfileira conversoes ate o GTM subir, entao nenhuma
    // conversao se perde. So nao sao contadas visitas de menos de 5s sem
    // nenhuma interacao.
    `setTimeout(function(){if('requestIdleCallback'in window){requestIdleCallback(boot,{timeout:2000});}else{boot();}},5000);` +
    `})();</script>`;
  content = content.replace(/<\/body>/, `${analyticsLoader}\n</body>`);

  // 4. Compile JSX inline
  // React/ReactDOM/GSAP usam `defer`, então o código da página precisa
  // esperar o DOM + esses scripts. Scripts `defer` rodam, em ordem, antes
  // do evento DOMContentLoaded — então envolver o código nele garante que
  // React já está disponível quando a página tenta renderizar.
  content = content.replace(
    /<script type="text\/babel">([\s\S]*?)<\/script>/g,
    (_, code) => {
      try {
        const compiled = compileJSX(code);
        return `<script>(function(){function __run(){${compiled}}if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",__run)}else{__run()}})();</script>`;
      } catch (e) {
        console.error(`  ✗ Babel error in ${filename}:`, e.message);
        return `<script type="text/babel">${code}</script>`;
      }
    }
  );

  // 5. Remove duplicate preconnect for gstatic added by sed (keep only one)
  content = content.replace(
    /(<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com"[^>]*>\n?)(?=[\s\S]*<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com")/,
    ""
  );

  // 6. Extract <title> text for OG tags
  const titleMatch = content.match(/<title>(.*?)<\/title>/);
  const pageTitle = titleMatch ? titleMatch[1] : "UNO ERP";

  // 7. Build SEO meta block
  const jsonldTags = (seo.jsonld || [])
    .map(s => `  <script type="application/ld+json">${JSON.stringify(s)}</script>`)
    .join("\n");

  const seoBlock = [
    `  <meta name="description" content="${seo.description || "UNO ERP — Sistema ERP com IA para PMEs brasileiras."}">`,
    seo.keywords ? `  <meta name="keywords" content="${seo.keywords}">` : "",
    `  <meta name="robots" content="index, follow">`,
    `  <link rel="canonical" href="${canonicalUrl}">`,
    `  <meta property="og:type" content="website">`,
    `  <meta property="og:title" content="${pageTitle}">`,
    `  <meta property="og:url" content="${canonicalUrl}">`,
    `  <meta property="og:description" content="${seo.description || ""}">`,
    `  <meta property="og:image" content="${SITE_URL}/og-image.jpg">`,
    `  <meta property="og:image:width" content="1200">`,
    `  <meta property="og:image:height" content="630">`,
    `  <meta property="og:image:alt" content="UNO ERP — ERP com IA. Sua empresa um passo à frente.">`,
    `  <meta property="og:site_name" content="UNO ERP">`,
    `  <meta property="og:locale" content="pt_BR">`,
    `  <meta name="twitter:card" content="summary_large_image">`,
    `  <meta name="twitter:title" content="${pageTitle}">`,
    `  <meta name="twitter:description" content="${seo.description || ""}">`,
    `  <meta name="twitter:image" content="${SITE_URL}/og-image.jpg">`,
    jsonldTags,
  ].filter(Boolean).join("\n");

  // 7b. Preloads de recursos LCP (por página, via SEO[].preload)
  const imgPreloadBlock = (seo.preload || [])
    .map(p => `  <link rel="preload" href="${p.href}" as="${p.as || "image"}"${p.type ? ` type="${p.type}"` : ""}${p.fetchpriority ? ` fetchpriority="${p.fetchpriority}"` : ""}${p.as === "font" ? " crossorigin" : ""}>`)
    .join("\n");

  // 8. Rebuild <head> in correct order: charset first, then everything else
  content = content.replace(
    /<head>[\s\S]*?(<style[\s\S]*)/,
    (_, styleAndRest) => {
      // Extract existing <title>
      const titleTag = titleMatch ? `  <title>${pageTitle}</title>` : "";
      // Determine if it's the lang attribute already on <html>
      return `<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <!-- GTM + analytics carregam diferidos (1a interação, ou 5s de piso) — loader antes de </body>. dataLayer criado já pra enfileirar eventos. -->
  <script>window.dataLayer=window.dataLayer||[];</script>
  ${titleTag}
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="preconnect" href="https://cdnjs.cloudflare.com">
  <link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500&display=swap" onload="this.onload=null;this.rel='stylesheet'">
  <noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500&display=swap"></noscript>
  <style>
    /* Fonte fallback ajustada às métricas da Inter — elimina reflow (CLS) na troca de fonte */
    @font-face{font-family:"Inter-fallback";src:local("Arial");size-adjust:107%;ascent-override:90%;descent-override:22%;line-gap-override:0%}
    body{font-family:"Inter","Inter-fallback",Arial,sans-serif}
  </style>
${seoBlock}
${imgPreloadBlock ? imgPreloadBlock + "\n" : ""}  <link rel="preload" as="script" href="https://cdnjs.cloudflare.com/ajax/libs/react/18.2.0/umd/react.production.min.js" crossorigin>
  <link rel="preload" as="script" href="https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.2.0/umd/react-dom.production.min.js" crossorigin>
  <script defer crossorigin src="https://cdnjs.cloudflare.com/ajax/libs/react/18.2.0/umd/react.production.min.js"></script>
  <script defer crossorigin src="https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.2.0/umd/react-dom.production.min.js"></script>
  <!-- GSAP/ScrollTrigger só no desktop: parallax não roda no mobile (guard >900px).
       Evita ~110KB de JS não usado + reflow do ScrollTrigger no mobile. document.write
       é síncrono aqui (durante o parse do <head>), então mantém defer/ordem no desktop. -->
  <script>if(window.innerWidth>900){document.write('<scr'+'ipt defer src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"><\\/scr'+'ipt><scr'+'ipt defer src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js"><\\/scr'+'ipt>');}</script>
  ${styleAndRest}`;
    }
  );

  // Inject GTM noscript fallback right after <body>
  content = content.replace(
    /<body([^>]*)>/,
    `<body$1>
  <!-- Google Tag Manager (noscript) -->
  <noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-NTB934" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
  <!-- End Google Tag Manager (noscript) -->`
  );

  return content;
}

// Páginas HTML estáticas e autocontidas (já trazem head, SEO e conteúdo no HTML).
// Não passam por processHtml nem pela pré-renderização.
const PASSTHROUGH = new Set(["reforma-tributaria.html"]);

// ── Main ─────────────────────────────────────────────────────────────────────
function build() {
  // Setup dist dir
  if (fs.existsSync(distDir)) {
    fs.rmSync(distDir, { recursive: true });
  }
  fs.mkdirSync(distDir, { recursive: true });

  const files = fs.readdirSync(publicDir);
  let htmlCount = 0;
  let copyCount = 0;

  for (const file of files) {
    const srcPath = path.join(publicDir, file);
    const destPath = path.join(distDir, file);

    // blog.html e blog-post.html são servidos via SSR pelo Express — nunca vão para dist/
    const ssrFiles = ["blog.html", "blog-post.html"];
    if (ssrFiles.includes(file)) {
      // ignorar — Express serve direto de public/ com SSR
    } else if (PASSTHROUGH.has(file)) {
      // HTML estático com <head> próprio: copia sem mexer (processHtml trocaria o head e as fontes)
      fs.copyFileSync(srcPath, destPath);
      console.log(`  Copiando ${file} (estático, sem processar) ✓`);
      htmlCount++;
    } else if (file.endsWith(".html")) {
      process.stdout.write(`  Building ${file}...`);
      const content = fs.readFileSync(srcPath, "utf8");
      const processed = processHtml(content, file);
      fs.writeFileSync(destPath, processed, "utf8");
      console.log(" ✓");
      htmlCount++;
    } else {
      fs.copyFileSync(srcPath, destPath);
      copyCount++;
    }
  }

  // Generate sitemap.xml
  const sitemapPages = Object.entries(SEO).map(([file, meta]) => {
    const slug = meta.canonical || `/${file.replace(".html", "")}`;
    const url = slug === "/" ? SITE_URL : `${SITE_URL}${slug}`;
    return `  <url>\n    <loc>${url}</loc>\n    <changefreq>monthly</changefreq>\n    <priority>${slug === "/" ? "1.0" : "0.8"}</priority>\n  </url>`;
  });

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapPages.join("\n")}\n</urlset>`;
  fs.writeFileSync(path.join(distDir, "sitemap.xml"), sitemap);
  console.log("  Building sitemap.xml... ✓");

  console.log(`\n✅ Build concluído: ${htmlCount} HTML compilados, ${copyCount} arquivos copiados`);
  console.log(`📁 Saída: dist/public/`);
}

build();
