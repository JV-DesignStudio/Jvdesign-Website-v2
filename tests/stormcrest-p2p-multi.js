#!/usr/bin/env node
// Browser test for the 4-player Stormcrest P2P host-star: one host invites three
// guests with separate invite/reply pairs, broadcasts and targeted sends work,
// and host messages carry the guest slot as __peer.
// Run: node tests/stormcrest-p2p-multi.js
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const MODULE = path.join(ROOT, 'workshop-starters', 'stormcrest-royale', 'tools', 'stormcrest-p2p.js');

let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' , ' + detail : ''));
  if (!ok) failures++;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x').pathname;
    if (url === '/harness.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><html><head><meta charset="utf-8"><script src="/stormcrest-p2p.js"></script></head><body>Multi P2P harness</body></html>');
      return;
    }
    if (url === '/stormcrest-p2p.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
      fs.createReadStream(MODULE).pipe(res);
      return;
    }
    res.writeHead(404);
    res.end('missing');
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    const pages = new Map();
    const inboxes = new Map();
    const opened = new Map();
    const errors = [];
    async function openPage(label) {
      const page = await browser.newPage();
      page.on('pageerror', (e) => errors.push(label + ': ' + e.message));
      await page.goto(base + '/harness.html', { waitUntil: 'load', timeout: 20000 });
      pages.set(label, page);
      inboxes.set(label, []);
      opened.set(label, []);
      return page;
    }
    async function pollPage(label) {
      const page = pages.get(label);
      const data = await page.evaluate(() => JSON.parse(StormcrestP2P.poll()));
      if (data.messages && data.messages.length) inboxes.get(label).push(...data.messages);
      if (data.opened && data.opened.length) opened.get(label).push(...data.opened);
      return data;
    }
    async function waitState(label, wanted, timeout = 15000) {
      const started = Date.now();
      let last = null;
      while (Date.now() - started < timeout) {
        last = await pollPage(label);
        if (last.state === wanted) return last;
        if (last.state === 'error') throw new Error(label + ' error: ' + last.error);
        await sleep(80);
      }
      throw new Error('timeout ' + label + ' ' + wanted + ': ' + JSON.stringify(last));
    }
    async function waitMessage(label, predicate, name, timeout = 8000) {
      const started = Date.now();
      while (Date.now() - started < timeout) {
        const box = inboxes.get(label);
        const idx = box.findIndex(predicate);
        if (idx >= 0) return box.splice(idx, 1)[0];
        await pollPage(label);
        const idx2 = inboxes.get(label).findIndex(predicate);
        if (idx2 >= 0) return inboxes.get(label).splice(idx2, 1)[0];
        await sleep(50);
      }
      throw new Error('timeout waiting for ' + name + ' on ' + label);
    }

    const host = await openPage('host');
    await openPage('guest1');
    await openPage('guest2');
    await openPage('guest3');
    await host.evaluate(() => StormcrestP2P.host());
    let lastOffer = '';
    const guests = ['guest1', 'guest2', 'guest3'];
    for (let i = 0; i < guests.length; i++) {
      const name = guests[i];
      const slot = i + 1;
      const offerPoll = i === 0 ? await waitState('host', 'offer-ready') : null;
      if (i === 0) lastOffer = offerPoll.code;
      if (i > 0) {
        const ok = await host.evaluate(() => StormcrestP2P.invite());
        if (!ok) throw new Error('invite failed for slot ' + slot);
        const offer = await waitState('host', 'offer-ready');
        if (offer.code === lastOffer) throw new Error('invite code did not refresh for slot ' + slot);
        lastOffer = offer.code;
      }
      check('host creates invite code for slot ' + slot, !!lastOffer && lastOffer.length > 40, String(lastOffer && lastOffer.length));
      await pages.get(name).evaluate((code) => StormcrestP2P.join(code), lastOffer);
      const answer = (await waitState(name, 'answer-ready')).code;
      await host.evaluate((code) => StormcrestP2P.acceptAnswer(code), answer);
      await pollPage('host');
      await waitState(name, 'open');
      await waitState('host', 'open');
      const started = Date.now();
      while (Date.now() - started < 8000 && !opened.get('host').includes(slot)) {
        await pollPage('host');
        await sleep(60);
      }
      const peers = (await pollPage('host')).peers || [];
      const peerState = peers.find((p) => p.slot === slot);
      check('guest slot ' + slot + ' opens and is announced', !!peerState && peerState.state === 'open' && opened.get('host').includes(slot), JSON.stringify(peers));
    }
    check('host holds all three guest channels', (await pollPage('host')).peers.length === 3);

    await host.evaluate(() => StormcrestP2P.send(JSON.stringify({ type: 'arena', n: 4 })));
    for (const name of guests) {
      const msg = await waitMessage(name, (m) => m.type === 'arena', 'broadcast');
      check('broadcast reaches ' + name, msg.n === 4);
    }
    await host.evaluate(() => StormcrestP2P.sendTo(2, JSON.stringify({ type: 'targeted', slot: 2 })));
    const only = await waitMessage('guest2', (m) => m.type === 'targeted', 'targeted');
    await sleep(250);
    await pollPage('guest1');
    await pollPage('guest3');
    const leaked = inboxes.get('guest1').some((m) => m.type === 'targeted') || inboxes.get('guest3').some((m) => m.type === 'targeted');
    check('sendTo reaches only its guest slot', only.slot === 2 && !leaked);

    await pages.get('guest1').evaluate(() => StormcrestP2P.send(JSON.stringify({ type: 'from_guest', who: 1 })));
    const fromG1 = await waitMessage('host', (m) => m.type === 'from_guest' && m.who === 1, 'guest1 message');
    await pages.get('guest3').evaluate(() => StormcrestP2P.send(JSON.stringify({ type: 'from_guest', who: 3 })));
    const fromG3 = await waitMessage('host', (m) => m.type === 'from_guest' && m.who === 3, 'guest3 message');
    check('host tags guest messages with their peer slot', fromG1.__peer === 1 && fromG3.__peer === 3, JSON.stringify({ g1: fromG1.__peer, g3: fromG3.__peer }));
    check('guest messages have no extra peer tag', !Object.prototype.hasOwnProperty.call(only, '__peer'));
    check('no guest page errors', errors.length === 0, errors.slice(0, 3).join(' | '));

    for (const label of ['host', ...guests]) await pages.get(label).evaluate(() => StormcrestP2P.close());
    check('all four pages close cleanly', (await pages.get('host').evaluate(() => JSON.parse(StormcrestP2P.poll()))).state === 'idle');
  } finally {
    await browser.close().catch(() => {});
    await new Promise((r) => server.close(r));
  }
  if (failures) {
    console.log('\n' + failures + ' FAILED for Stormcrest 4-player P2P');
    process.exit(1);
  }
  console.log('\nPASS: Stormcrest 4-player host-star P2P transport');
})().catch((e) => { console.error(e); process.exit(1); });
