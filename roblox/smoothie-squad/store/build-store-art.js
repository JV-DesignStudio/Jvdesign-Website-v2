#!/usr/bin/env node
// Build simple flat store art for the Roblox experience page.
// Replace these with hand-drawn art when the final icon and thumbnail are ready.
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..', '..');
const sharp = require(path.join(root, 'node_modules', 'sharp'));
const outDir = __dirname;

const cup = `
	<path d="M156 176 L356 176 L330 424 Q328 444 308 444 L204 444 Q184 444 182 424 Z" fill="#f5efe0"/>
	<path d="M172 210 L340 210 L330 424 Q328 444 308 444 L204 444 Q184 444 182 424 Z" fill="#fdfaf2"/>
	<path d="M170 300 L342 300 L336 360 L176 360 Z" fill="#e84855"/>
	<path d="M174 360 L338 360 L332 410 L180 410 Z" fill="#f7a834"/>
	<path d="M180 410 L332 410 L328 424 Q326 444 306 444 L206 444 Q186 444 184 424 Z" fill="#7ec45c"/>
	<rect x="150" y="168" width="212" height="18" rx="9" fill="#d6a040"/>
	<rect x="300" y="96" width="22" height="150" rx="11" transform="rotate(16 311 171)" fill="#e860a6"/>
	<circle cx="150" cy="150" r="30" fill="#e84855"/>
	<path d="M150 120 Q166 104 178 116 Q164 138 150 138 Z" fill="#7ec45c"/>
	<circle cx="386" cy="180" r="26" fill="#f7a834"/>
	<circle cx="372" cy="134" r="18" fill="#7ec45c"/>
	<circle cx="404" cy="128" r="12" fill="#f5efe0"/>
`;

const icon = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
	<defs>
		<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#2a2420"/>
			<stop offset="1" stop-color="#151210"/>
		</linearGradient>
	</defs>
	<rect width="512" height="512" rx="96" fill="url(#bg)"/>
	<circle cx="256" cy="250" r="178" fill="#70a3a7" opacity="0.18"/>
	<circle cx="256" cy="250" r="132" fill="#9be8c8" opacity="0.08"/>
	${cup}
</svg>`;

const thumbnail = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
	<defs>
		<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
			<stop offset="0" stop-color="#2a2420"/>
			<stop offset="1" stop-color="#14110f"/>
		</linearGradient>
	</defs>
	<rect width="1920" height="1080" fill="url(#bg)"/>
	<circle cx="1520" cy="500" r="520" fill="#70a3a7" opacity="0.14"/>
	<circle cx="1520" cy="500" r="360" fill="#9be8c8" opacity="0.07"/>
	<circle cx="340" cy="860" r="220" fill="#d6a040" opacity="0.08"/>
	<text x="120" y="380" font-family="Arial, sans-serif" font-size="104" font-weight="900" fill="#f5efe0" letter-spacing="4">SMOOTHIE</text>
	<text x="120" y="494" font-family="Arial, sans-serif" font-size="104" font-weight="900" fill="#f5efe0" letter-spacing="4">SQUAD</text>
	<text x="126" y="584" font-family="Arial, sans-serif" font-size="44" font-weight="700" fill="#9be8c8">Mix. Blend. Earn.</text>
	<text x="126" y="650" font-family="Arial, sans-serif" font-size="30" fill="#c4baa8">A free Roblox shop game</text>
	<rect x="126" y="724" width="360" height="8" rx="4" fill="#70a3a7"/>
	<g transform="translate(1060 160) scale(2.0)">
		${cup}
	</g>
	<circle cx="480" cy="230" r="26" fill="#e84855" opacity="0.9"/>
	<circle cx="600" cy="180" r="18" fill="#f7a834" opacity="0.9"/>
	<circle cx="720" cy="260" r="14" fill="#7ec45c" opacity="0.9"/>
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
