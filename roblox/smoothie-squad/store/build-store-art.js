#!/usr/bin/env node
// Build the Roblox experience icon and thumbnail from hand-composed SVG.
// These are richer than the first flat placeholders, but still easy to replace
// with painted character art later.
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..', '..');
const sharp = require(path.join(root, 'node_modules', 'sharp'));
const outDir = __dirname;

const defs = `
	<defs>
		<linearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1">
			<stop offset="0" stop-color="#2b2721"/>
			<stop offset="0.55" stop-color="#1b1714"/>
			<stop offset="1" stop-color="#120f0d"/>
		</linearGradient>
		<radialGradient id="glow" cx="0.5" cy="0.45" r="0.6">
			<stop offset="0" stop-color="#9be8c8" stop-opacity="0.26"/>
			<stop offset="0.6" stop-color="#70a3a7" stop-opacity="0.10"/>
			<stop offset="1" stop-color="#70a3a7" stop-opacity="0"/>
		</radialGradient>
		<linearGradient id="glass" x1="0" y1="0" x2="1" y2="0">
			<stop offset="0" stop-color="#dfe9ec" stop-opacity="0.35"/>
			<stop offset="0.16" stop-color="#ffffff" stop-opacity="0.82"/>
			<stop offset="0.5" stop-color="#cfe0e4" stop-opacity="0.55"/>
			<stop offset="0.85" stop-color="#ffffff" stop-opacity="0.78"/>
			<stop offset="1" stop-color="#b9cdd2" stop-opacity="0.3"/>
		</linearGradient>
		<linearGradient id="berry" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#f0606f"/>
			<stop offset="1" stop-color="#c62c3f"/>
		</linearGradient>
		<linearGradient id="mango" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#ffc65c"/>
			<stop offset="1" stop-color="#f28a22"/>
		</linearGradient>
		<linearGradient id="kiwi" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#b6e37a"/>
			<stop offset="1" stop-color="#6aa83f"/>
		</linearGradient>
		<linearGradient id="straw" x1="0" y1="0" x2="1" y2="1">
			<stop offset="0" stop-color="#ff9ad4"/>
			<stop offset="1" stop-color="#e062a6"/>
		</linearGradient>
		<linearGradient id="ribbon" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#ffd67a"/>
			<stop offset="1" stop-color="#d6a040"/>
		</linearGradient>
	</defs>`;

// A chunky smoothie cup with a domed lid, layered drink and fruit on the rim.
const cup = `
	<g>
		<path d="M150 168 L370 168 Q384 168 382 184 L356 418 Q353 442 330 442 L190 442 Q167 442 164 418 L138 184 Q136 168 150 168 Z" fill="url(#glass)" stroke="#eef6f7" stroke-opacity="0.5" stroke-width="3"/>
		<path d="M166 214 L354 214 L344 416 Q342 430 328 430 L192 430 Q178 430 176 416 Z" fill="#fdfaf2" opacity="0.55"/>
		<path d="M169 226 L351 226 L344 300 Q260 318 176 300 Z" fill="url(#berry)"/>
		<path d="M176 300 Q260 318 344 300 L340 352 Q258 370 180 352 Z" fill="url(#mango)"/>
		<path d="M180 352 Q258 370 340 352 L336 402 Q258 418 184 402 Z" fill="url(#kiwi)"/>
		<rect x="132" y="156" width="236" height="22" rx="11" fill="#f2f7f8"/>
		<rect x="132" y="164" width="236" height="8" fill="#c4d3d6" opacity="0.5"/>
		<path d="M196 150 Q212 118 258 118 Q304 118 320 150 Z" fill="#f5efe0" opacity="0.92"/>
		<rect x="300" y="60" width="22" height="150" rx="11" transform="rotate(18 311 135)" fill="url(#straw)"/>
		<path d="M172 214 L196 214 L190 412 L176 412 Z" fill="#ffffff" opacity="0.5"/>
		<circle cx="150" cy="150" r="34" fill="url(#berry)"/>
		<path d="M150 116 Q170 100 184 112 Q168 138 150 138 Z" fill="url(#kiwi)"/>
		<circle cx="386" cy="176" r="30" fill="url(#mango)"/>
		<path d="M386 146 Q398 130 414 138 Q402 162 386 162 Z" fill="url(#kiwi)"/>
		<circle cx="364" cy="98" r="20" fill="url(#kiwi)"/>
		<circle cx="364" cy="98" r="10" fill="#f5efe0" opacity="0.55"/>
		<circle cx="406" cy="120" r="13" fill="#fdfaf2" opacity="0.9"/>
	</g>`;

const sparkles = `
	<g fill="#f7e6ad">
		<path d="M120 96 l7 18 18 7 -18 7 -7 18 -7 -18 -18 -7 18 -7 Z" opacity="0.9"/>
		<path d="M430 300 l5 13 13 5 -13 5 -5 13 -5 -13 -13 -5 13 -5 Z" opacity="0.75"/>
		<path d="M96 330 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4 Z" opacity="0.6"/>
		<path d="M420 210 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4 Z" opacity="0.65"/>
	</g>`;

const icon = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
	${defs}
	<rect width="512" height="512" rx="104" fill="url(#bg)"/>
	<rect x="8" y="8" width="496" height="496" rx="98" fill="none" stroke="#3a332c" stroke-width="2"/>
	<circle cx="256" cy="268" r="196" fill="url(#glow)"/>
	<g transform="translate(76 60) scale(0.72)">
		${cup}
	</g>
	${sparkles}
</svg>`;

const thumbnail = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
	${defs}
	<rect width="1920" height="1080" fill="url(#bg)"/>
	<circle cx="1420" cy="470" r="560" fill="url(#glow)"/>
	<circle cx="1420" cy="470" r="330" fill="#9be8c8" opacity="0.05"/>
	<circle cx="270" cy="900" r="300" fill="#d6a040" opacity="0.06"/>
	<path d="M0 880 Q480 790 960 860 T1920 830 L1920 1080 L0 1080 Z" fill="#241f1a"/>
	<g transform="translate(118 250)">
		<rect x="0" y="0" width="212" height="52" rx="26" fill="url(#ribbon)"/>
		<text x="106" y="35" font-family="Arial, sans-serif" font-size="28" font-weight="900" fill="#3a2a10" text-anchor="middle">FREE TO PLAY</text>
	</g>
	<text x="118" y="430" font-family="Arial, sans-serif" font-size="132" font-weight="900" fill="#f5efe0" letter-spacing="3">SMOOTHIE</text>
	<text x="118" y="566" font-family="Arial, sans-serif" font-size="132" font-weight="900" fill="#f5efe0" letter-spacing="3">SQUAD</text>
	<rect x="122" y="602" width="420" height="9" rx="4" fill="url(#ribbon)"/>
	<text x="120" y="690" font-family="Arial, sans-serif" font-size="46" font-weight="700" fill="#9be8c8">Mix. Blend. Serve the rush.</text>
	<text x="120" y="750" font-family="Arial, sans-serif" font-size="30" fill="#c4baa8">Take orders, build combos and grow your shop.</text>
	<g transform="translate(120 806)">
		<g fill="#ffd67a">
			<path d="M0 0 l9 22 24 2 -18 15 6 23 -21 -13 -21 13 6 -23 -18 -15 24 -2 Z"/>
			<path d="M62 0 l9 22 24 2 -18 15 6 23 -21 -13 -21 13 6 -23 -18 -15 24 -2 Z"/>
			<path d="M124 0 l9 22 24 2 -18 15 6 23 -21 -13 -21 13 6 -23 -18 -15 24 -2 Z"/>
		</g>
		<text x="196" y="30" font-family="Arial, sans-serif" font-size="30" font-weight="700" fill="#c4baa8">Starter-friendly shift game</text>
	</g>
	<g transform="translate(1000 40) scale(2.12)">
		${cup}
	</g>
	${sparkles}
	<g fill="#9be8c8" opacity="0.85">
		<circle cx="760" cy="200" r="16"/>
		<circle cx="1680" cy="250" r="12"/>
		<circle cx="880" cy="920" r="10"/>
	</g>
</svg>`;

async function main() {
	fs.mkdirSync(outDir, { recursive: true });
	await sharp(Buffer.from(icon)).png().toFile(path.join(outDir, 'icon-512.png'));
	await sharp(Buffer.from(thumbnail)).png().toFile(path.join(outDir, 'thumbnail-1920x1080.png'));
	console.log('Built roblox/smoothie-squad/store/icon-512.png');
	console.log('Built roblox/smoothie-squad/store/thumbnail-1920x1080.png');
}

main().catch(function (error) {
	console.error(error);
	process.exit(1);
});
