const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const sharp = require(path.join(root, 'node_modules', 'sharp'));

let fail = 0;
const check = (name, ok, detail = '') => {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) fail++;
};

async function main() {
  const targets = [
    { file: 'roblox/smoothie-squad/store/icon-512.png', width: 512, height: 512 },
    { file: 'roblox/smoothie-squad/store/thumbnail-1920x1080.png', width: 1920, height: 1080 },
  ];
  for (const target of targets) {
    const full = path.join(root, target.file);
    check('store art exists: ' + target.file, fs.existsSync(full));
    if (!fs.existsSync(full)) continue;
    const meta = await sharp(full).metadata();
    check(target.file + ' is PNG', meta.format === 'png', meta.format);
    check(target.file + ' is ' + target.width + 'x' + target.height, meta.width === target.width && meta.height === target.height, meta.width + 'x' + meta.height);
    const bytes = fs.statSync(full).size;
    check(target.file + ' is not empty', bytes > 5000, bytes + ' bytes');
  }

  if (fail) {
    console.log('\n' + fail + ' FAILED for Smoothie Squad store art');
    process.exit(1);
  }
  console.log('\nPASS: Smoothie Squad store art is ready');
}

main().catch(function (error) {
  console.error(error);
  process.exit(1);
});
