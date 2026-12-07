#!/usr/bin/env node
// tests/roblox-cta-consistency.js (A3259)
// Guard against CTA drift on the Roblox workshop pages. Each page must carry
// exactly one top "Two ways to follow along" card and exactly one bottom
// "Now make it your own" Studio CTA, link its own canvas and create.roblox.com,
// and not re-introduce the old duplicate reference-pack / build-canvas callouts.
const fs = require('fs');
const path = require('path');

const DIR = path.resolve(__dirname, '..', 'workshops');
const files = fs.readdirSync(DIR).filter((f) => /^roblox-.*-workshop\.html$/.test(f)).sort();

let failures = 0;
function check(file, name, ok, detail) {
  if (!ok) { failures++; console.log('FAIL ' + file + ' :: ' + name + (detail ? ' (' + detail + ')' : '')); }
}

if (files.length !== 13) { failures++; console.log('FAIL expected 13 roblox workshop pages, found ' + files.length); }

for (const file of files) {
  const src = fs.readFileSync(path.join(DIR, file), 'utf8');
  const base = file.replace(/-workshop\.html$/, '');
  const canvas = '/workshops/' + base + '-canvas.html';
  const count = (s) => (src.match(new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;

  check(file, 'one "Two ways to follow along"', count('Two ways to follow along') === 1, String(count('Two ways to follow along')));
  check(file, 'one "Now make it your own"', count('Now make it your own') === 1, String(count('Now make it your own')));
  check(file, 'links its canvas', src.includes(canvas), canvas);
  check(file, 'links create.roblox.com', src.includes('https://create.roblox.com/'));
  check(file, 'no old reference-pack callout', !src.includes('Workshop reference pack:'));
  check(file, 'no old build-canvas-first callout', !src.includes('Build it in the browser first'));
  check(file, 'Roblox Studio install meta', /<meta name="jvds-needs" content="install">/.test(src));
  check(file, 'canvas alternative meta', src.includes('<meta name="jvds-alternative" content="' + canvas + '">'));
  check(file, 'hero play button', new RegExp('class="btn-outline btn-hero-play"[^>]*href="' + canvas.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"|href="' + canvas.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"[^>]*class="btn-outline btn-hero-play"').test(src), canvas);
  check(file, 'honest free-account copy', !src.includes('free; a free Roblox account is all you need'));
  check(file, 'publish CTA', src.includes('tool-callout-head">Publish your game'));
  check(file, 'choice guidance', src.includes('On a school laptop? Start with Play'));
}

// Canvas demo pages must send learners back to the full workshop and into Studio.
const canvasFiles = fs.readdirSync(DIR).filter((f) => /^roblox-.*-canvas\.html$/.test(f)).sort();
if (canvasFiles.length !== 13) { failures++; console.log('FAIL expected 13 roblox canvas pages, found ' + canvasFiles.length); }
for (const file of canvasFiles) {
  const src = fs.readFileSync(path.join(DIR, file), 'utf8');
  const base = file.replace(/-canvas\.html$/, '');
  const workshopHref = '/workshops/' + base + '-workshop.html';
  check(file, 'canvas back-to-workshop bar', src.includes('cw-workshop-link') && src.includes('href="' + workshopHref + '"'));
  check(file, 'canvas Studio link', src.includes('https://create.roblox.com/'));
}

// The series index is linked from every episode, so it carries the pattern too.
const seriesIndex = path.join(DIR, 'my-first-roblox-studio-game.html');
if (fs.existsSync(seriesIndex)) {
  const s = fs.readFileSync(seriesIndex, 'utf8');
  check('my-first-roblox-studio-game.html', 'series index two-path', (s.match(/Two ways to follow along/g) || []).length === 1);
  check('my-first-roblox-studio-game.html', 'series index setup card', s.includes('Building in Roblox Studio? You need two free things'));
  check('my-first-roblox-studio-game.html', 'series index play strip', s.includes('Every episode has a browser demo'));
}

// Series navigation: every "Up next" link inside the workshop set must be
// matched by a "Previous episode" link back from the target page.
const workshopSet = new Set(files);
for (const file of files) {
  const src = fs.readFileSync(path.join(DIR, file), 'utf8');
  const m = src.match(/class="next-route-inner"[^>]*href="([^"]+)"/) || src.match(/href="([^"]+)"[^>]*class="next-route-inner"/);
  check(file, 'bottom nav has All Roblox workshops', src.includes('All Roblox workshops'));
  if (m && workshopSet.has(m[1])) {
    const nextSrc = fs.readFileSync(path.join(DIR, m[1]), 'utf8');
    check(m[1], 'Previous episode links back to ' + file, nextSrc.includes('href="' + file + '"') && nextSrc.includes('Previous episode'));
  }
}

if (failures) { console.log('\n' + failures + ' CTA consistency failure(s)'); process.exit(1); }
console.log('PASS roblox-cta-consistency: ' + files.length + ' workshop pages + ' + canvasFiles.length + ' canvas pages + series index + series nav consistent');
