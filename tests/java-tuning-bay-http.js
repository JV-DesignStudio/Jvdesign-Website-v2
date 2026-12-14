// Behaviour test for the shared Java Tuning Bay + Java Lab (A3540, A3541).
// Loads every Java episode that carries the bay, edits the Java values, runs
// them, plays the canvas mini-game and checks the copy bridges and layout.
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };

const CASES = [
  {
    page: 'java-pong-workshop.html', game: 'pong', file: 'GamePanel.java', classMark: 'public class GamePanel',
    move: 'ArrowUp',
    fields: [
      { java: 'paddleSpeed', constName: 'PADDLE_SPEED', def: 5, tuned: 8 },
      { java: 'ballSpeed', constName: 'BALL_SPEED', def: 4, tuned: 7 },
      { java: 'aiSpeed', constName: 'AI_SPEED', def: 4, tuned: 2 },
      { java: 'winScore', constName: 'WIN_SCORE', def: 7, tuned: 5 },
      { java: 'paddleHeight', constName: 'PADDLE_HEIGHT', def: 70, tuned: 90 }
    ],
    hud: [{ id: 'jtb-speed', val: '7' }, { id: 'jtb-ai', val: '2' }, { id: 'jtb-win', val: '5' }],
    presetNote: 'Turbo ball'
  },
  {
    page: 'java-platformer-workshop.html', game: 'platformer', file: 'GamePanel.java', classMark: 'public class GamePanel',
    move: 'ArrowUp',
    fields: [
      { java: 'gravity', constName: 'GRAVITY', def: 2, tuned: 4 },
      { java: 'jumpPower', constName: 'JUMP_POWER', def: 14, tuned: 20 },
      { java: 'moveSpeed', constName: 'MOVE_SPEED', def: 4, tuned: 7 }
    ]
  },
  {
    page: 'java-breakout-workshop.html', game: 'breakout', file: 'GamePanel.java', classMark: 'public class GamePanel',
    move: 'ArrowLeft',
    fields: [
      { java: 'paddleSpeed', constName: 'PADDLE_SPEED', def: 6, tuned: 9 },
      { java: 'ballSpeed', constName: 'BALL_SPEED', def: 4, tuned: 6 },
      { java: 'brickRows', constName: 'BRICK_ROWS', def: 4, tuned: 5 },
      { java: 'lives', constName: 'LIVES', def: 3, tuned: 4 }
    ]
  },
  {
    page: 'java-space-workshop.html', game: 'space', file: 'GamePanel.java', classMark: 'public class GamePanel',
    move: 'ArrowLeft',
    fields: [
      { java: 'playerSpeed', constName: 'PLAYER_SPEED', def: 5, tuned: 8 },
      { java: 'bulletSpeed', constName: 'BULLET_SPEED', def: 8, tuned: 12 },
      { java: 'enemySpeed', constName: 'ENEMY_SPEED', def: 2, tuned: 4 },
      { java: 'fireDelay', constName: 'FIRE_DELAY', def: 18, tuned: 12 }
    ]
  },
  {
    page: 'java-rpg-part1-workshop.html', game: 'rpg1', file: 'RPG.java', classMark: 'public class RPG',
    move: 'ArrowDown',
    fields: [
      { java: 'startHealth', constName: 'START_HEALTH', def: 100, tuned: 150 },
      { java: 'startAttack', constName: 'START_ATTACK', def: 12, tuned: 22 },
      { java: 'moveSpeed', constName: 'MOVE_SPEED', def: 3, tuned: 6 }
    ]
  },
  {
    page: 'java-rpg-part2-workshop.html', game: 'rpg2', file: 'RPG.java', classMark: 'public class RPG',
    fields: [
      { java: 'playerHealth', constName: 'PLAYER_HEALTH', def: 100, tuned: 140 },
      { java: 'playerAttack', constName: 'PLAYER_ATTACK', def: 12, tuned: 20 },
      { java: 'monsterHealth', constName: 'MONSTER_HEALTH', def: 60, tuned: 120 },
      { java: 'monsterAttack', constName: 'MONSTER_ATTACK', def: 8, tuned: 12 }
    ]
  },
  {
    page: 'java-rpg-part3-workshop.html', game: 'rpg3', file: 'RPG.java', classMark: 'public class RPG',
    fields: [
      { java: 'heroAttack', constName: 'HERO_ATTACK', def: 20, tuned: 35 },
      { java: 'bossHealth', constName: 'BOSS_HEALTH', def: 250, tuned: 320 },
      { java: 'bossAttack', constName: 'BOSS_ATTACK', def: 18, tuned: 30 },
      { java: 'healAmount', constName: 'HEAL_AMOUNT', def: 30, tuned: 45 },
      { java: 'potionCount', constName: 'POTION_COUNT', def: 3, tuned: 4 }
    ]
  }
];

function hasConst(text, name, val) {
  return new RegExp(name + '\\s*= ' + val + '\\b').test(text);
}

async function main() {
  let failures = 0;
  function check(name, ok, detail) {
    console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
    if (!ok) failures++;
  }

  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); return res.end('missing');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  server.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;

  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });

  for (const c of CASES) {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setRequestInterception(true);
    page.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') || r.url().startsWith('blob:')) ? r.continue() : r.abort());
    await page.setViewport({ width: 1280, height: 900 });
    await page.goto(base + '/workshops/' + c.page, { waitUntil: 'domcontentloaded', timeout: 30000 });

    const label = c.game;
    await page.waitForFunction(() => {
      const c = document.getElementById('jtb-canvas');
      return c && c.getAttribute('data-ready') === '1';
    }, { timeout: 10000 }).catch(() => null);

    const ready = await page.$eval('#jtb-canvas', (el) => el.getAttribute('data-ready')).catch(() => null);
    check(label + ' bay boots', ready === '1', String(ready));

    const mountGame = await page.$eval('#java-tuning-bay', (el) => el.getAttribute('data-jtb-game')).catch(() => null);
    check(label + ' mount names the episode', mountGame === c.game, String(mountGame));

    const stock = await page.$eval('#jtb-snippet', (el) => el.textContent).catch(() => '');
    const stockOk = c.fields.every((f) => hasConst(stock, f.constName, f.def));
    check(label + ' stock snippet has the constants', stockOk, stock.replace(/\n/g, ' | '));

    if (c.move) {
      await page.evaluate(() => document.getElementById('jtb-canvas').scrollIntoView({ block: 'center' }));
      await new Promise((r) => setTimeout(r, 200));
      const before = await page.$eval('#jtb-canvas', (el) => parseInt(el.getAttribute('data-p1y'), 10));
      await page.focus('#jtb-canvas');
      await page.keyboard.down(c.move);
      await new Promise((r) => setTimeout(r, 150));
      await page.keyboard.up(c.move);
      const after = await page.$eval('#jtb-canvas', (el) => parseInt(el.getAttribute('data-p1y'), 10));
      check(label + ' mini-game moves from the keyboard', Number.isFinite(before) && Number.isFinite(after) && after !== before, before + ' -> ' + after);
    }

    const tunedSrc = c.fields.map((f) => 'int ' + f.java + ' = ' + f.tuned + ';').join('\n');
    await page.$eval('#jtb-source', (el, val) => { el.value = val; }, tunedSrc);
    await page.$eval('#jtb-run', (el) => el.click());
    await new Promise((r) => setTimeout(r, 200));
    const status = await page.$eval('#jtb-status', (el) => el.textContent);
    const tuned = await page.$eval('#jtb-snippet', (el) => el.textContent);
    const tunedOk = c.fields.every((f) => hasConst(tuned, f.constName, f.tuned));
    check(label + ' run accepts tuned values', /Updated/i.test(status), status.trim());
    check(label + ' snippet carries tuned values', tunedOk, tuned.replace(/\n/g, ' | '));

    if (c.hud) {
      const hud = await page.evaluate((ids) => {
        const out = {};
        ids.forEach((id) => { const el = document.getElementById(id); out[id] = el ? el.textContent : null; });
        return out;
      }, c.hud.map((h) => h.id));
      const hudOk = c.hud.every((h) => hud[h.id] === h.val);
      check(label + ' hud updates from values', hudOk, JSON.stringify(hud));
    }

    const badSrc = c.fields.map((f, i) => 'int ' + f.java + ' = ' + (i === 0 ? 999 : f.tuned) + ';').join('\n');
    await page.$eval('#jtb-source', (el, val) => { el.value = val; }, badSrc);
    await page.$eval('#jtb-run', (el) => el.click());
    await new Promise((r) => setTimeout(r, 150));
    const badStatus = await page.$eval('#jtb-status', (el) => el.textContent);
    check(label + ' out of range is rejected', /between/i.test(badStatus), badStatus.trim());

    const full = await page.$eval('#jtb-full', (el) => el.textContent);
    const fullOk = full.indexOf(c.classMark) !== -1 && c.fields.every((f) => full.indexOf('static final int ' + f.constName + ' = ' + f.tuned) !== -1);
    check(label + ' full ' + c.file + ' is assembled', fullOk, c.file);

    await page.$eval('#jtb-copy', (el) => el.click());
    await new Promise((r) => setTimeout(r, 120));
    const copyStatus = await page.$eval('#jtb-status', (el) => el.textContent);
    check(label + ' copy reports what it copied', /Copied the constants/i.test(copyStatus), copyStatus.trim());

    await page.$eval('#jtb-lab-copy', (el) => el.click());
    await new Promise((r) => setTimeout(r, 120));
    const labStatus = await page.$eval('#jtb-lab-status', (el) => el.textContent);
    check(label + ' Java Lab copies Main.java', /Copied Main\.java/i.test(labStatus), labStatus.trim());

    const downloadHref = await page.$eval('#java-lab a[download]', (el) => el.getAttribute('href')).catch(() => '');
    const downloadPath = downloadHref ? path.join(ROOT, new URL(downloadHref, base).pathname) : '';
    check(label + ' reference download exists', !!downloadPath && fs.existsSync(downloadPath), downloadHref);

    const beforePreset = await page.$eval('#jtb-source', (el) => el.value);
    await page.evaluate(() => { const b = document.querySelectorAll('.jtb-preset')[1]; if (b) b.click(); });
    await new Promise((r) => setTimeout(r, 150));
    const presetSrc = await page.$eval('#jtb-source', (el) => el.value);
    const presetStatus = await page.$eval('#jtb-status', (el) => el.textContent);
    const presetOk = presetSrc !== beforePreset && /Press Run to keep it/i.test(presetStatus) && (!c.presetNote || presetStatus.indexOf(c.presetNote) !== -1);
    check(label + ' silly preset loads its values', presetOk, presetStatus.trim());

    await page.setViewport({ width: 390, height: 840 });
    await new Promise((r) => setTimeout(r, 200));
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(label + ' mobile has no horizontal overflow', mobileOverflow <= 2, mobileOverflow + 'px');

    await page.setViewport({ width: 1440, height: 900 });
    await new Promise((r) => setTimeout(r, 200));
    const desktopOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(label + ' desktop has no horizontal overflow', desktopOverflow <= 2, desktopOverflow + 'px');

    check(label + ' no page errors', errors.length === 0, errors.join(' | '));

    await context.close();
  }

  await browser.close();
  server.close();
  if (failures) process.exit(1);
  console.log('\nPASS: java tuning bay across ' + CASES.length + ' episodes');
}

main().catch((e) => { console.error(e); process.exit(1); });
