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

  // 2. Logo UNO (marca d'agua atras) - simbolo do favicon em branco
  // Renderizamos o anel duplo do favicon em SVG branco, grande e centralizado.
  const logoSize = 520;
  const logoSvg = `
    <svg width="${logoSize}" height="${logoSize}" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
      <g opacity="0.16">
        <path d="M63.02,16.48l2.7,8.2c31-16.3,67.7-13.7,90.8,9.5,29.5,29.5,26,80.7-7.8,114.4-33.8,33.8-84.9,37.2-114.4,7.8-23.8-23.8-26.1-61.9-8.2-93.4l-8.1-2.7c-26.1,42.3-24.2,94.5,8,126.8,38.6,38.6,105.9,33.8,150.4-10.6,44.5-44.4,49.2-111.8,10.6-150.4C155.62-5.52,104.82-8.02,63.02,16.48Z" fill="#FFFFFF" transform="translate(10,10) scale(0.9)"/>
        <path d="M40.82,145.58c25,25,68.8,21.9,97.8-7.1,29-29,32.2-72.8,7.2-97.8-19.6-19.6-50.6-21.8-77.1-8l2.8,8.5c15.9-6.3,33.5-4,45,7.5,16.2,16.2,14.2,44.5-4.5,63.2s-47,20.7-63.2,4.5c-12.2-12.2-14.1-31.1-6.4-47.7l-8.3-2.7c-15.3,27-13.5,59.5,6.7,79.7h0v-.1h0Z" fill="#FFFFFF" transform="translate(10,10) scale(0.9)"/>
      </g>
    </svg>`;
  const logoBuf = await sharp(Buffer.from(logoSvg))
    .resize(logoSize, logoSize)
    .png()
    .toBuffer();

  // 3. UNIA centralizada — altura 600px (dentro do canvas 630)
  const uniaBuf = await sharp(uniaPath)
    .resize({ height: 600, withoutEnlargement: false })
    .toBuffer();
  const uniaMeta = await sharp(uniaBuf).metadata();

  // 4. Compor — BG → LOGO (atras) → UNIA (frente, centralizada)
  const uniaLeft = Math.round((W - uniaMeta.width) / 2);
  const uniaTop  = H - uniaMeta.height;
  const logoLeft = Math.round((W - logoSize) / 2);
  const logoTop  = Math.round((H - logoSize) / 2) - 20;

  await sharp(Buffer.from(bgSvg))
    .composite([
      { input: logoBuf, top: logoTop, left: logoLeft },
      { input: uniaBuf, top: uniaTop, left: uniaLeft },
    ])
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(outPath);

  const stats = fs.statSync(outPath);
  console.log(`✓ Gerado: ${outPath} (${Math.round(stats.size/1024)} KB, ${W}x${H})`);
})().catch(err => { console.error(err); process.exit(1); });
