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

  // 1. Background — gradiente radial centralizado (escuro -> laranja no centro)
  const bgSvg = `
    <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%"   stop-color="${ORANGE_DARK}"/>
          <stop offset="100%" stop-color="#1a0d04"/>
        </linearGradient>
        <radialGradient id="glow" cx="50%" cy="55%" r="50%">
          <stop offset="0%" stop-color="rgba(255,95,0,0.45)"/>
          <stop offset="100%" stop-color="rgba(255,95,0,0)"/>
        </radialGradient>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#g)"/>
      <rect width="${W}" height="${H}" fill="url(#glow)"/>
    </svg>`;

  // 2. UNIA centralizada — altura 600px (dentro do canvas 630)
  const uniaBuf = await sharp(uniaPath)
    .resize({ height: 600, withoutEnlargement: false })
    .toBuffer();
  const uniaMeta = await sharp(uniaBuf).metadata();

  // 3. Compor — só UNIA centralizada horizontalmente, alinhada no rodape
  const left = Math.round((W - uniaMeta.width) / 2);
  const top  = H - uniaMeta.height;
  await sharp(Buffer.from(bgSvg))
    .composite([
      { input: uniaBuf, top, left },
    ])
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(outPath);

  const stats = fs.statSync(outPath);
  console.log(`✓ Gerado: ${outPath} (${Math.round(stats.size/1024)} KB, ${W}x${H})`);
})().catch(err => { console.error(err); process.exit(1); });
