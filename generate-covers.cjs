// Generate cover images for the 4 workshops missing them
// Output: og/<id>.webp + og/<id>.png at 1200x630
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const SITE = 'F:/Website/Jvdesign-Website-v2';
const W = 1200, H = 630;

const covers = [
  {
    id: 'godot-my-first-fighter',
    title: 'My First Fighter',
    subtitle: 'Godot 4',
    engineColor: '#478cbf',
    bgGrad: ['#1a2a3a', '#0f1922'],
    icon: `<g transform="translate(600,260) scale(2.5)">
      <!-- Sword -->
      <rect x="-6" y="-60" width="12" height="80" rx="3" fill="#c0c8d0"/>
      <rect x="-18" y="16" width="36" height="10" rx="3" fill="#d4a855"/>
      <rect x="-4" y="20" width="8" height="22" rx="2" fill="#8b6914"/>
      <!-- Shield -->
      <path d="M50,-30 L50,20 Q50,55 25,70 Q0,55 0,20 L0,-30 Z" fill="#478cbf" stroke="#5aa0d4" stroke-width="2" opacity="0.9"/>
      <path d="M25,-20 L25,50" stroke="#fff" stroke-width="2" opacity="0.3"/>
      <path d="M10,10 L40,10" stroke="#fff" stroke-width="2" opacity="0.3"/>
      <!-- Spark -->
      <circle cx="-30" cy="-40" r="4" fill="#FFD700" opacity="0.8"/>
      <circle cx="-25" cy="-50" r="2.5" fill="#FFD700" opacity="0.5"/>
      <circle cx="60" cy="-20" r="3" fill="#FFD700" opacity="0.6"/>
    </g>`
  },
  {
    id: 'scratch-unplugged-planning-sheets',
    title: 'Planning Sheets',
    subtitle: 'Scratch Unplugged',
    engineColor: '#FF7700',
    bgGrad: ['#3a2410', '#251508'],
    icon: `<g transform="translate(600,260) scale(2.2)">
      <!-- Paper sheet 1 -->
      <rect x="-45" y="-50" width="70" height="90" rx="4" fill="#f5f0e0" transform="rotate(-8)"/>
      <line x1="-35" y1="-30" x2="15" y2="-30" stroke="#ddd" stroke-width="2" transform="rotate(-8)"/>
      <line x1="-35" y1="-18" x2="10" y2="-18" stroke="#ddd" stroke-width="2" transform="rotate(-8)"/>
      <line x1="-35" y1="-6" x2="12" y2="-6" stroke="#ddd" stroke-width="2" transform="rotate(-8)"/>
      <!-- Paper sheet 2 -->
      <rect x="-25" y="-45" width="70" height="90" rx="4" fill="#faf6ea" transform="rotate(5)"/>
      <line x1="-15" y1="-25" x2="35" y2="-25" stroke="#ddd" stroke-width="2" transform="rotate(5)"/>
      <line x1="-15" y1="-13" x2="30" y2="-13" stroke="#ddd" stroke-width="2" transform="rotate(5)"/>
      <line x1="-15" y1="-1" x2="32" y2="-1" stroke="#ddd" stroke-width="2" transform="rotate(5)"/>
      <!-- Pencil -->
      <g transform="translate(40,-40) rotate(30)">
        <rect x="-4" y="-40" width="8" height="50" rx="1" fill="#FF7700"/>
        <polygon points="-4,10 4,10 0,20" fill="#f5deb3"/>
        <rect x="-4" y="-40" width="8" height="6" rx="1" fill="#e85d00"/>
      </g>
      <!-- Checkmark -->
      <g transform="translate(-30, 15)">
        <circle r="12" fill="#4CAF50" opacity="0.9"/>
        <polyline points="-5,0 -1,5 7,-5" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
    </g>`
  },
  {
    id: 'tinkercad-maker-track',
    title: 'Maker Track',
    subtitle: '3D Print Projects',
    engineColor: '#f2637a',
    bgGrad: ['#2a1520', '#1a0a12'],
    icon: `<g transform="translate(600,260) scale(2.5)">
      <!-- 3D Printer outline -->
      <rect x="-40" y="-30" width="80" height="65" rx="6" fill="none" stroke="#f2637a" stroke-width="2.5" opacity="0.7"/>
      <rect x="-35" y="-25" width="70" height="40" rx="3" fill="#f2637a" opacity="0.15"/>
      <!-- Print bed -->
      <rect x="-30" y="20" width="60" height="6" rx="2" fill="#f2637a" opacity="0.5"/>
      <!-- Printed object: keyring -->
      <circle cx="-15" cy="8" r="10" fill="none" stroke="#FFD700" stroke-width="2.5"/>
      <circle cx="-15" cy="-2" r="3" fill="none" stroke="#FFD700" stroke-width="1.5"/>
      <!-- Printed object: fidget -->
      <rect x="5" y="0" width="16" height="16" rx="8" fill="#4FC3F7" opacity="0.8"/>
      <circle cx="13" cy="8" r="4" fill="#2a1520"/>
      <!-- Nozzle -->
      <rect x="-3" y="-28" width="6" height="12" rx="2" fill="#c0c0c0"/>
      <circle cx="0" cy="-16" r="2" fill="#f2637a"/>
    </g>`
  },
  {
    id: 'tinkercad-desk-organiser',
    title: 'Desk Organiser',
    subtitle: '3D Print in TinkerCAD',
    engineColor: '#f2637a',
    bgGrad: ['#1a1528', '#0f0a18'],
    icon: `<g transform="translate(600,260) scale(2.5)">
      <!-- Main container -->
      <path d="M-40,30 L-40,-20 Q-40,-30 -30,-30 L30,-30 Q40,-30 40,-20 L40,30 Z" fill="#f2637a" opacity="0.25" stroke="#f2637a" stroke-width="2"/>
      <!-- Divider -->
      <line x1="0" y1="-30" x2="0" y2="30" stroke="#f2637a" stroke-width="1.5" opacity="0.5"/>
      <!-- Pencil -->
      <rect x="-25" y="-55" width="6" height="40" rx="1" fill="#FFD700"/>
      <polygon points="-25,-15 -19,-15 -22,-22" fill="#f5deb3"/>
      <!-- Ruler -->
      <rect x="-12" y="-50" width="5" height="35" rx="1" fill="#4FC3F7"/>
      <line x1="-12" y1="-40" x2="-9" y2="-40" stroke="#fff" stroke-width="0.8"/>
      <line x1="-12" y1="-35" x2="-9" y2="-35" stroke="#fff" stroke-width="0.8"/>
      <!-- Scissors -->
      <g transform="translate(18,-35) rotate(10)">
        <ellipse cx="-5" cy="12" rx="4" ry="6" fill="none" stroke="#e0e0e0" stroke-width="1.5"/>
        <ellipse cx="5" cy="12" rx="4" ry="6" fill="none" stroke="#e0e0e0" stroke-width="1.5"/>
        <line x1="-3" y1="6" x2="0" y2="-15" stroke="#e0e0e0" stroke-width="1.5"/>
        <line x1="3" y1="6" x2="0" y2="-15" stroke="#e0e0e0" stroke-width="1.5"/>
      </g>
      <!-- Tape roll -->
      <circle cx="22" cy="5" r="8" fill="none" stroke="#4CAF50" stroke-width="3" opacity="0.7"/>
      <circle cx="22" cy="5" r="3" fill="#1a1528"/>
    </g>`
  }
];

function makeSvg(c) {
  // Decorative grid dots
  let dots = '';
  for (let x = 60; x < W; x += 80) {
    for (let y = 40; y < H; y += 80) {
      dots += `<circle cx="${x}" cy="${y}" r="1.2" fill="${c.engineColor}" opacity="0.08"/>`;
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${c.bgGrad[0]}"/>
      <stop offset="100%" stop-color="${c.bgGrad[1]}"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="45%" r="50%">
      <stop offset="0%" stop-color="${c.engineColor}" stop-opacity="0.15"/>
      <stop offset="100%" stop-color="${c.engineColor}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  ${dots}
  ${c.icon}
  <!-- Title -->
  <text x="600" y="460" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-weight="800" font-size="42" fill="#fff" letter-spacing="-0.5">${escXml(c.title)}</text>
  <text x="600" y="500" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-weight="600" font-size="22" fill="${c.engineColor}" opacity="0.9">${escXml(c.subtitle)}</text>
  <!-- Bottom accent line -->
  <rect x="480" y="530" width="240" height="3" rx="1.5" fill="${c.engineColor}" opacity="0.4"/>
  <!-- JVDS watermark -->
  <text x="600" y="600" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-weight="700" font-size="13" fill="#fff" opacity="0.2" letter-spacing="3">JVDESIGNSTUDIO</text>
</svg>`;
}

function escXml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

async function main() {
  for (const c of covers) {
    const svg = makeSvg(c);
    const svgPath = path.join(SITE, 'og', c.id + '.svg');
    const webpPath = path.join(SITE, 'og', c.id + '.webp');
    const pngPath = path.join(SITE, 'og', c.id + '.png');

    fs.writeFileSync(svgPath, svg);
    console.log('wrote SVG:', svgPath);

    await sharp(Buffer.from(svg))
      .resize(W, H)
      .webp({ quality: 85 })
      .toFile(webpPath);
    console.log('wrote WebP:', webpPath);

    await sharp(Buffer.from(svg))
      .resize(W, H)
      .png()
      .toFile(pngPath);
    console.log('wrote PNG:', pngPath);

    // Remove temporary SVG
    fs.unlinkSync(svgPath);

    const stats = fs.statSync(webpPath);
    console.log(`  ${c.id}: ${(stats.size / 1024).toFixed(1)} KB`);
  }
  console.log('\nDone!');
}

main().catch(e => { console.error(e); process.exit(1); });
