// Gera uploads/og-image.jpg (1200x630) com fundo laranja UNO + UNIA + texto.
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const W = 1200, H = 630;
const ORANGE = '#FF5F00';
const ORANGE_DARK = '#0d0905';
const WHITE = '#FFFFFF';

(async () => {
  const uniaPath = path.join(__dirname, '..', 'uploads', 'unia.img.png');
  const outPath  = path.join(__dirname, '..', 'uploads', 'og-image.jpg');

  // 1. Background — gradiente diagonal escuro → laranja
  const bgSvg = `
    <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%"   stop-color="${ORANGE_DARK}"/>
          <stop offset="55%"  stop-color="#1a0d04"/>
          <stop offset="100%" stop-color="${ORANGE}"/>
        </linearGradient>
        <radialGradient id="glow" cx="78%" cy="50%" r="55%">
          <stop offset="0%" stop-color="rgba(255,138,0,0.35)"/>
          <stop offset="100%" stop-color="rgba(255,138,0,0)"/>
        </radialGradient>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#g)"/>
      <rect width="${W}" height="${H}" fill="url(#glow)"/>
    </svg>`;

  // 2. UNIA — altura 600px (dentro do canvas 630)
  const uniaBuf = await sharp(uniaPath)
    .resize({ height: 600, withoutEnlargement: false })
    .toBuffer();
  const uniaMeta = await sharp(uniaBuf).metadata();

  // 3. Texto SVG (lado esquerdo)
  const textSvg = `
    <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <style>
        .h  { font: 800 64px 'Segoe UI', 'Inter', sans-serif; fill: ${WHITE}; }
        .h2 { font: 800 64px 'Segoe UI', 'Inter', sans-serif; fill: ${ORANGE}; }
        .sub{ font: 500 26px 'Segoe UI', 'Inter', sans-serif; fill: rgba(255,255,255,.78); }
        .pill{ font: 700 18px 'Segoe UI', 'Inter', sans-serif; fill: ${ORANGE}; letter-spacing: 2px; }
        .url{ font: 700 22px 'Segoe UI', 'Inter', sans-serif; fill: rgba(255,255,255,.6); }
      </style>

      <!-- Pill superior -->
      <rect x="60" y="70" width="220" height="38" rx="19" fill="rgba(255,95,0,0.14)" stroke="${ORANGE}" stroke-width="1.5"/>
      <text x="170" y="95" text-anchor="middle" class="pill">UNO ERP · IA-FIRST</text>

      <!-- Título -->
      <text x="60" y="220" class="h">UNO ERP</text>
      <text x="60" y="300" class="h2">ERP com IA.</text>
      <text x="60" y="375" class="h">Sua empresa um</text>
      <text x="60" y="450" class="h">passo à frente.</text>

      <!-- Subtitle -->
      <text x="60" y="510" class="sub">Sistema de gestão com IA nativa</text>
      <text x="60" y="545" class="sub">para PMEs brasileiras.</text>

      <!-- URL no rodapé -->
      <text x="60" y="600" class="url">unoerp.com.br</text>
    </svg>`;

  // 4. Compor
  // UNIA posicionada do lado direito; texto à esquerda.
  await sharp(Buffer.from(bgSvg))
    .composite([
      { input: uniaBuf, top: H - uniaMeta.height, left: W - uniaMeta.width - 30 },
      { input: Buffer.from(textSvg), top: 0, left: 0 },
    ])
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(outPath);

  const stats = fs.statSync(outPath);
  console.log(`✓ Gerado: ${outPath} (${Math.round(stats.size/1024)} KB, ${W}x${H})`);
})().catch(err => { console.error(err); process.exit(1); });
