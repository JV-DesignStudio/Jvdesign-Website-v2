#!/usr/bin/env node
// tests/cpp-workshop-cta.js (C++ follow-up to A3260)
// Guards the C++ two-path CTA pattern. C++ has no browser studio, so each
// workshop offers "Play the finished game" (the generated demo) plus
// "Code along with the steps" (the in-page steps), with the hub set-up path
// and the reference project alongside. The hub must give both set-up options.
//
// Run: node tests/cpp-workshop-cta.js
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WORKSHOPS = path.join(ROOT, 'workshops');
const PAGES = [
  'cpp-pong-workshop.html',
  'cpp-snake-workshop.html',
  'cpp-breakout-workshop.html',
  'cpp-platformer-workshop.html',
  'cpp-platformer-part2-workshop.html',
  'cpp-tower-part1-workshop.html',
  'cpp-tower-part2-workshop.html',
];

let failures = 0;
const ok = (name, cond, extra) => {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond || !extra ? '' : ' :: ' + extra));
  if (!cond) failures++;
};

for (const page of PAGES) {
  const src = fs.readFileSync(path.join(WORKSHOPS, page), 'utf8');
  const id = page.replace(/\.html$/, '');

  ok(page + ': has one two-path CTA', (src.match(/Two ways to follow along/g) || []).length === 1);
  ok(page + ': two paths are named', /Two ways to follow along/.test(src) && /Play the finished game/.test(src) && /Code along with the steps/.test(src));
  const demoPath = path.join(WORKSHOPS, 'demos', id + '.html');
  const demo = fs.existsSync(demoPath) ? fs.readFileSync(demoPath, 'utf8') : '';
  ok(page + ': links the finished demo', src.includes('href="demos/' + id + '.html"') && demo.length > 0);
  ok(page + ': demo link marks a new tab', src.includes('Play the finished game ↗'));
  ok(page + ': demo has a way back', demo.includes('class="demo-back"') && demo.includes('href="/workshops/' + id + '.html"'));
  ok(page + ': links the coding set-up path', src.includes('href="engine-cpp.html#setup"') && src.includes('href="/downloads/' + id + '-reference.zip"'));
  ok(page + ': has the build-your-own CTA', /Now build your own version/.test(src) && src.indexOf('Now build your own version') < src.indexOf('</main>') && src.includes('/tools/pixel-studio.html'));
  ok(page + ': removed duplicate top callouts', !/How it works:/.test(src) && !/Need the game/.test(src) && !/Reference project:/.test(src));
  ok(page + ': CTA copy has no em or en dashes', !/[\u2013\u2014]/.test(src));
}

{
  const page = 'cpp-world-workshop.html';
  const src = fs.readFileSync(path.join(WORKSHOPS, page), 'utf8');
  ok(page + ': has one two-path CTA', (src.match(/Two ways to follow along/g) || []).length === 1);
  ok(page + ': links a finished demo', src.includes('href="demos/cpp-pong-workshop.html"') && fs.existsSync(path.join(WORKSHOPS, 'demos', 'cpp-pong-workshop.html')));
  ok(page + ': demo link marks a new tab', src.includes('Play the finished game ↗'));
  const worldDemo = fs.readFileSync(path.join(WORKSHOPS, 'demos', 'cpp-pong-workshop.html'), 'utf8');
  ok(page + ': demo has a way back', worldDemo.includes('class="demo-back"'));
  ok(page + ': links the coding set-up path', src.includes('href="engine-cpp.html#setup"'));
  ok(page + ': has the build-your-own CTA', /Now build your own version/.test(src) && src.indexOf('Now build your own version') < src.indexOf('</main>') && src.includes('/tools/pixel-studio.html'));
  ok(page + ': CTA copy has no em or en dashes', !/[\u2013\u2014]/.test(src));
}

const hub = fs.readFileSync(path.join(WORKSHOPS, 'engine-cpp.html'), 'utf8');
const setup = (hub.match(/<!-- CPP-SETUP:START -->([\s\S]*?)<!-- CPP-SETUP:END -->/) || [])[1] || '';
ok('engine-cpp: has the setup section', /id="setup"/.test(setup) && /Two ways to run your C\+\+ code/.test(setup));
ok('engine-cpp: recommends a browser compiler first', /School computer: free browser compiler/.test(setup) && /programiz\.com/.test(setup));
ok('engine-cpp: marks a start-here compiler', /class="is-start"/.test(setup) && /Start here<\/span>/.test(setup));
ok('engine-cpp: lists a few more browser compilers', /jdoodle\.com/.test(setup) && /onlinegdb\.com/.test(setup) && /onecompiler\.com|cpp\.sh|godbolt\.org/.test(setup) && (setup.match(/<li/g) || []).length >= 6);
ok('engine-cpp: marks new-tab links', /Programiz ↗/.test(setup) && (setup.match(/↗/g) || []).length >= 6);
ok('engine-cpp: new-tab links have sr text', /\(opens in a new tab\)/.test(setup));
ok('engine-cpp: collapses extra options', /hub-setup-more/.test(setup) && /More browser compilers \(5\)/.test(setup));
ok('engine-cpp: has a starter snippet with copy', /id="cpp-try-code"/.test(setup) && /data-copy-target="#cpp-try-code"/.test(setup));
ok('engine-cpp: explains the SFML error', /SFML\/Graphics\.hpp/.test(setup));
ok('engine-cpp: offers the local toolchain at home', /Home computer: install a compiler and SFML/.test(setup) && /sfml-dev\.org/.test(setup) && /msys2\.org|cpp-pong-workshop\.html/.test(setup));
ok('engine-cpp: says the canvases need no install', /nothing installed/i.test(setup) && /needs no setup at all/i.test(setup));
ok('engine-cpp: setup copy has no em or en dashes', !/[\u2013\u2014]/.test(setup));

if (failures) {
  console.log('\nFAIL cpp-workshop-cta: ' + failures + ' check(s) failed');
  process.exit(1);
}
console.log('\nPASS cpp-workshop-cta: ' + PAGES.length + ' workshops use the two-path CTA and the hub gives both set-up paths');
