#!/usr/bin/env node
// Browser test for the Stormcrest Royale direct P2P transport.
// Two real browser pages exchange a manual WebRTC invite/reply pair locally,
// connect over a data channel with no relay, send messages both ways and close.
// Run: node tests/stormcrest-p2p.js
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
      res.end('<!doctype html><html><head><meta charset="utf-8"><script src="/stormcrest-p2p.js"></script></head><body>P2P harness</body></html>');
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
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  try {
    const errors = [];
    async function openPage(label) {
      const page = await browser.newPage();
      page.on('pageerror', (e) => errors.push(label + ': ' + e.message));
      await page.goto(base + '/harness.html', { waitUntil: 'load', timeout: 20000 });
      const supported = await page.evaluate(() => StormcrestP2P.supported());
      check(label + ': WebRTC is supported', supported === true);
      return page;
    }
    async function poll(page) {
      return page.evaluate(() => JSON.parse(StormcrestP2P.poll()));
    }
    async function waitState(page, wanted, label, timeout = 15000) {
      const started = Date.now();
      let last = null;
      while (Date.now() - started < timeout) {
        last = await poll(page);
        if (last.state === wanted) return last;
        if (last.state === 'error') throw new Error(label + ' error: ' + last.error);
        await sleep(100);
      }
      throw new Error('timeout waiting for ' + label + ' (' + wanted + '), last=' + JSON.stringify(last));
    }

    const host = await openPage('host');
    const guest = await openPage('guest');

    await host.evaluate(() => StormcrestP2P.host());
    const offerPoll = await waitState(host, 'offer-ready', 'host offer');
    const offer = offerPoll.code;
    check('host creates an invite code', !!offer && offer.length > 40, String(offer && offer.length));

    const badJoin = await guest.evaluate(() => StormcrestP2P.join('not-a-code'));
    const badPoll = await poll(guest);
    check('a bad invite code reports a clear error', badJoin === false && badPoll.state === 'error' && /invite code/i.test(badPoll.error), JSON.stringify(badPoll));

    await guest.evaluate((code) => StormcrestP2P.join(code), offer);
    const answerPoll = await waitState(guest, 'answer-ready', 'guest answer');
    const answer = answerPoll.code;
    check('guest creates a reply code', !!answer && answer.length > 40, String(answer && answer.length));

    await host.evaluate((code) => StormcrestP2P.acceptAnswer(code), answer);
    await waitState(host, 'open', 'host open');
    await waitState(guest, 'open', 'guest open');
    check('both browsers open the direct channel', true);

    await host.evaluate(() => StormcrestP2P.send(JSON.stringify({ type: 'join', name: 'Host' })));
    let received = [];
    for (let i = 0; i < 50 && !received.length; i++) { received = (await poll(guest)).messages; await sleep(50); }
    check('host message reaches the guest', received.length === 1 && received[0].type === 'join' && received[0].name === 'Host', JSON.stringify(received));

    await guest.evaluate(() => StormcrestP2P.send(JSON.stringify({ type: 'result', placement: 2, kills: 3 })));
    received = [];
    for (let i = 0; i < 50 && !received.length; i++) { received = (await poll(host)).messages; await sleep(50); }
    check('guest message reaches the host', received.length === 1 && received[0].type === 'result' && received[0].placement === 2, JSON.stringify(received));

    await guest.evaluate(() => StormcrestP2P.close());
    const guestAfter = await poll(guest);
    check('closing clears the guest session', guestAfter.state === 'idle' && guestAfter.messages.length === 0, JSON.stringify(guestAfter));
    let hostClosed = null;
    for (let i = 0; i < 80; i++) {
      hostClosed = await poll(host);
      if (hostClosed.state === 'closed') break;
      await sleep(100);
    }
    check('the host sees the channel close', hostClosed && hostClosed.state === 'closed', JSON.stringify(hostClosed));
    await host.evaluate(() => StormcrestP2P.close());
    check('no page errors during the P2P exchange', errors.length === 0, errors.slice(0, 3).join(' | '));
  } finally {
    await browser.close().catch(() => {});
    await new Promise((r) => server.close(r));
  }
  if (failures) {
    console.log('\n' + failures + ' FAILED for Stormcrest P2P transport');
    process.exit(1);
  }
  console.log('\nPASS: Stormcrest direct P2P transport (WebRTC data channel)');
})().catch((e) => { console.error(e); process.exit(1); });
