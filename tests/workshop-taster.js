#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert/strict');
const puppeteer = require('puppeteer');

(async () => {
  const root = path.resolve(__dirname, '..');
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
  const server = http.createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    fs.readFile(file, (err, data) => {
      res.writeHead(err ? 404 : 200, { 'Content-Type': mime[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      res.end(err ? '' : data);
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    const base = 'http://127.0.0.1:' + server.address().port;
    const page = await browser.newPage();
    await page.setBypassServiceWorker(true);
    await page.setRequestInterception(true);
    page.on('request', (r) => (r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort()));
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/i.test(m.text())) errors.push(m.text());
    });
    await page.goto(base + '/pages/workshop.html', { waitUntil: 'load', timeout: 30000 });
    await page.setViewport({ width: 1440, height: 1000 });
    if (await page.$('#cookie-decline')) await page.click('#cookie-decline');
    await page.evaluate(() => { try { localStorage.removeItem('jvds_pit_pass'); } catch (e) {} });
    await page.reload({ waitUntil: 'load' });
    if (await page.$('#cookie-decline')) await page.click('#cookie-decline');
    await page.waitForSelector('[data-tray="jump"] .ws-taster-slot');

    const initial = await page.evaluate(() => ({
      stamps: document.querySelectorAll('#wsTasterPass .ws-taster-stamp').length,
      jump: document.querySelectorAll('[data-tray="jump"] .ws-taster-slot').length,
      loop: document.querySelectorAll('[data-tray="loop"] .ws-taster-slot').length,
      runDisabled: document.getElementById('wsTasterRun').disabled,
      nextHidden: document.getElementById('wsTasterNext').hidden
    }));
    assert.equal(initial.stamps, 3, 'three pass stamps');
    assert.equal(initial.jump, 2, 'jump script has two slots');
    assert.equal(initial.loop, 3, 'gravity loop has three slots');
    assert.equal(initial.runDisabled, true, 'run starts disabled');
    assert.equal(initial.nextHidden, true, 'next link starts hidden');

    const place = async (block, tray, slot) => {
      await page.evaluate((selector) => document.querySelector(selector).click(), '[data-block="' + block + '"]');
      await page.evaluate((selector) => document.querySelector(selector).click(), '[data-tray="' + tray + '"] [data-slot="' + slot + '"]');
    };

    await place('when', 'jump', 0);
    await place('jump', 'jump', 1);
    await place('forever', 'loop', 0);
    await place('move', 'loop', 1);
    await place('gravity', 'loop', 2);
    await page.waitForSelector('#wsTasterPredict:not([hidden])');
    await page.evaluate(() => document.querySelector('[data-predict="0"]').click());
    await page.evaluate(() => document.getElementById('wsTasterRun').click());
    let state = await page.evaluate(() => ({
      status: document.getElementById('wsTasterStatus').textContent,
      nextStopHidden: document.getElementById('wsTasterNextStop').hidden,
      stampDone: document.querySelector('[data-stop="jump"]').classList.contains('is-done'),
      stepHref: document.getElementById('wsTasterStep').getAttribute('href')
    }));
    assert.match(state.status, /exact jump|Both scripts/i, 'stop 1 success explains the jump');
    assert.match(state.status, /you predicted it/i, 'stop 1 honours the prediction');
    assert.equal(state.nextStopHidden, false, 'stop 1 reveals the next stop');
    assert.equal(state.stampDone, true, 'stop 1 stamps the pass');
    assert.match(state.stepHref, /scratch-platformer-workshop\.html\?step=4$/);

    await page.evaluate(() => document.getElementById('wsTasterNextStop').click());
    await page.waitForSelector('[data-tray="coin"] .ws-taster-slot');
    assert.match(await page.$eval('#ws-taster-title', (e) => e.textContent), /Catch the coin/i, 'stop 2 title');
    await place('score', 'coin', 0);
    await place('forever', 'coin', 1);
    await place('ifCoin', 'coin', 2);
    await place('hideCoin', 'coin', 3);
    await page.evaluate(() => document.getElementById('wsTasterRun').click());
    state = await page.evaluate(() => ({
      status: document.getElementById('wsTasterStatus').textContent,
      stampDone: document.querySelector('[data-stop="coin"]').classList.contains('is-done')
    }));
    assert.match(state.status, /silly crash/i, 'stop 2 wrong order gives playful feedback');
    assert.equal(state.stampDone, false, 'stop 2 is not stamped on a crash');

    await page.evaluate(() => document.getElementById('wsTasterReset').click());
    await place('forever', 'coin', 0);
    await place('ifCoin', 'coin', 1);
    await place('hideCoin', 'coin', 2);
    await place('score', 'coin', 3);
    await page.waitForSelector('#wsTasterPredict:not([hidden])');
    await page.evaluate(() => document.querySelector('[data-predict="1"]').click());
    await page.evaluate(() => document.getElementById('wsTasterRun').click());
    state = await page.evaluate(() => ({
      status: document.getElementById('wsTasterStatus').textContent,
      stampDone: document.querySelector('[data-stop="coin"]').classList.contains('is-done'),
      nextStopHidden: document.getElementById('wsTasterNextStop').hidden,
      stepHref: document.getElementById('wsTasterStep').getAttribute('href')
    }));
    assert.match(state.status, /condition/i, 'stop 2 success explains the condition');
    assert.match(state.status, /prediction was different/i, 'stop 2 explains a wrong prediction');
    assert.equal(state.stampDone, true, 'stop 2 stamps the pass');
    assert.equal(state.nextStopHidden, false, 'stop 2 reveals the next stop');
    assert.match(state.stepHref, /scratch-platformer-workshop\.html\?step=5$/);

    await page.evaluate(() => document.getElementById('wsTasterNextStop').click());
    await page.waitForSelector('[data-tray="finish"] .ws-taster-slot');
    assert.match(await page.$eval('#ws-taster-title', (e) => e.textContent), /Cross the finish/i, 'stop 3 title');
    await place('stopAll', 'finish', 0);
    await place('whenScore', 'finish', 1);
    await place('setWin', 'finish', 2);
    await place('say', 'finish', 3);
    await page.evaluate(() => document.getElementById('wsTasterRun').click());
    state = await page.evaluate(() => ({
      status: document.getElementById('wsTasterStatus').textContent,
      stampDone: document.querySelector('[data-stop="finish"]').classList.contains('is-done')
    }));
    assert.match(state.status, /silly crash/i, 'stop 3 wrong order gives playful feedback');
    assert.equal(state.stampDone, false, 'stop 3 is not stamped on a crash');

    await page.evaluate(() => document.getElementById('wsTasterReset').click());
    await place('whenScore', 'finish', 0);
    await place('setWin', 'finish', 1);
    await place('say', 'finish', 2);
    await place('stopAll', 'finish', 3);
    await page.waitForSelector('#wsTasterPredict:not([hidden])');
    await page.evaluate(() => document.querySelector('[data-predict="0"]').click());
    await page.evaluate(() => document.getElementById('wsTasterRun').click());
    state = await page.evaluate(() => ({
      status: document.getElementById('wsTasterStatus').textContent,
      nextHidden: document.getElementById('wsTasterNext').hidden,
      rallyHidden: document.getElementById('wsTasterRally').hidden,
      stepHref: document.getElementById('wsTasterStep').getAttribute('href'),
      stamps: [...document.querySelectorAll('#wsTasterPass .ws-taster-stamp')].map((b) => b.classList.contains('is-done'))
    }));
    assert.match(state.status, /finish|Pass complete/i, 'stop 3 success explains the finish');
    assert.equal(state.nextHidden, false, 'pass completion reveals the Scratch workshop');
    assert.equal(state.rallyHidden, false, 'pass completion reveals the 3D rally workshop');
    assert.match(state.stepHref, /scratch-platformer-workshop\.html\?step=6$/);
    assert.deepEqual(state.stamps, [true, true, true], 'all three stamps are earned');

    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('jvds_pit_pass')));
    assert.deepEqual(saved, { jump: true, coin: true, finish: true }, 'pass saves locally');

    await page.reload({ waitUntil: 'load' });
    if (await page.$('#cookie-decline')) await page.click('#cookie-decline');
    await page.waitForSelector('[data-tray="jump"] .ws-taster-slot');
    const restored = await page.evaluate(() => ({
      stamps: [...document.querySelectorAll('#wsTasterPass .ws-taster-stamp')].map((b) => b.classList.contains('is-done')),
      nextHidden: document.getElementById('wsTasterNext').hidden,
      stepHidden: document.getElementById('wsTasterStep').hidden,
      keepHidden: document.getElementById('wsTasterKeep').hidden,
      studioHidden: document.getElementById('wsTasterStudio').hidden
    }));
    assert.deepEqual(restored.stamps, [true, true, true], 'stamps restore after reload');
    assert.equal(restored.nextHidden, false, 'completed pass keeps the workshop link visible');
    assert.equal(restored.stepHidden, true, 'per-stop step link waits for a fresh stamp');
    assert.equal(restored.keepHidden, false, 'completed pass reveals the keepsake');
    assert.equal(restored.studioHidden, false, 'completed pass links My Studio');
    assert.equal(await page.$eval('#wsTasterLabOpen', (e) => e.hidden), false, 'completed pass reveals the tuning lab');

    await page.evaluate(() => document.getElementById('wsTasterLabOpen').click());
    assert.equal(await page.$eval('#wsTasterLab', (e) => e.hidden), false, 'lab opens');
    assert.equal(await page.$eval('#wsTasterActions', (e) => e.hidden), true, 'pass actions hide in the lab');
    await page.evaluate(() => {
      const jump = document.getElementById('wsLabJump');
      jump.value = '16';
      jump.dispatchEvent(new Event('input', { bubbles: true }));
      const gravity = document.getElementById('wsLabGravity');
      gravity.value = '-0.5';
      gravity.dispatchEvent(new Event('input', { bubbles: true }));
    });
    assert.match(await page.$eval('#wsLabReadout', (e) => e.textContent), /moon shot/i, 'lab preview reacts to silly numbers');
    await page.evaluate(() => document.getElementById('wsLabRun').click());
    await page.waitForFunction(() => {
      const line = document.querySelector('#wsTasterGhost polyline');
      const points = line ? line.getAttribute('points').split(' ').filter(Boolean).length : 0;
      return /peak about/i.test(document.getElementById('wsLabReadout').textContent) && points > 5;
    }, { timeout: 5000 });
    assert.match(await page.$eval('#wsLabReadout', (e) => e.textContent), /peak about|air 1/i, 'lab reports the finished run');
    const ghost = await page.evaluate(() => ({
      has: !!document.querySelector('#wsTasterGhost polyline'),
      points: (document.querySelector('#wsTasterGhost polyline') || { getAttribute: () => '' }).getAttribute('points').split(' ').filter(Boolean).length,
      readout: document.getElementById('wsLabReadout').textContent,
      jump: document.getElementById('wsLabJump').value,
      gravity: document.getElementById('wsLabGravity').value
    }));
    assert.ok(ghost.has && ghost.points > 5, 'lab leaves a ghost trail of the jump :: ' + JSON.stringify(ghost));
    const best = await page.evaluate(() => JSON.parse(localStorage.getItem('jvds_pit_pass')).best);
    assert.ok(best && best.peak > 0, 'lab remembers the best jump');
    await page.evaluate(() => document.getElementById('wsTasterKeep').click());
    await page.waitForFunction(() => document.getElementById('wsTasterKeep').dataset.saved === '1', { timeout: 5000 });
    assert.equal(await page.$eval('#wsTasterStudio', (e) => e.hidden), false, 'keepsake links My Studio');
    const cardData = await page.evaluate(() => window.__pitPassCard || '');
    assert.ok(cardData.startsWith('data:image/png') && cardData.length > 1000, 'keepsake card is rendered');
    await page.evaluate(() => document.getElementById('wsLabReset').click());
    assert.match(await page.$eval('#wsLabReadout', (e) => e.textContent), /nice pop/i, 'lab reset restores the workshop numbers');

    for (const width of [1440, 390, 320]) {
      await page.setViewport({ width, height: 950 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow <= 2, width + 'px lab no overflow (' + overflow + ')');
    }
    await page.evaluate(() => document.getElementById('wsLabBack').click());
    assert.equal(await page.$eval('#wsTasterLab', (e) => e.hidden), true, 'back returns to the pass');
    assert.equal(await page.$eval('#wsTasterActions', (e) => e.hidden), false, 'pass actions return');

    for (const width of [1440, 390, 320]) {
      await page.setViewport({ width, height: 950 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow <= 2, width + 'px no overflow (' + overflow + ')');
    }
    assert.deepEqual(errors, []);
    console.log('PASS workshop-taster: three-stop Pit Pass, silly-crash hints, saved stamps, tuning lab, 1440/390/320 no overflow');
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
})().catch((error) => {
  console.error('FAIL workshop-taster: ' + error.message);
  process.exit(1);
});
