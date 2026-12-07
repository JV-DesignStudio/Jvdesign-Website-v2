#!/usr/bin/env node
// tests/java-workshop-cta.js (A3260 Java follow-up)
// Guards the Java two-path CTA pattern. Java has no browser studio, so each
// workshop offers "Play the finished game" (the generated demo) plus
// "Code along" (the in-page steps, with the hub set-up path for the real JDK or
// a free browser IDE). The hub must give both set-up options.
//
// Run: node tests/java-workshop-cta.js
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WORKSHOPS = path.join(ROOT, 'workshops');
const PAGES = [
  'java-pong-workshop.html',
  'java-platformer-workshop.html',
  'java-breakout-workshop.html',
  'java-space-workshop.html',
  'java-rpg-part1-workshop.html',
  'java-rpg-part2-workshop.html',
  'java-rpg-part3-workshop.html',
];

let failures = 0;
const ok = (name, cond, extra) => {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond || !extra ? '' : ' :: ' + extra));
  if (!cond) failures++;
};

for (const page of PAGES) {
  const src = fs.readFileSync(path.join(WORKSHOPS, page), 'utf8');
  const id = page.replace(/\.html$/, '');
  const top = (src.match(/<!-- JAVA-CONSOLIDATED-CTA:two-path -->([\s\S]*?)<\/section>/) || [])[1] || '';
  const bottom = (src.match(/<!-- JAVA-CONSOLIDATED-CTA:build-your-own -->([\s\S]*?)<\/section>/) || [])[1] || '';

  ok(page + ': has the two-path CTA', top.length > 0);
  ok(page + ': two paths are named', /Two ways to follow along/.test(top) && /Play the finished game/.test(top) && /Code along with the steps/.test(top));
  ok(page + ': links the finished demo', top.includes('href="demos/' + id + '.html"') && fs.existsSync(path.join(WORKSHOPS, 'demos', id + '.html')));
  ok(page + ': links the coding set-up path', top.includes('href="engine-java.html#setup"') && top.includes('href="/downloads/' + id + '-reference.zip"'));
  ok(page + ': has the build-your-own CTA', /Now build your own version/.test(bottom) && bottom.includes('/tools/pixel-studio.html'));
  ok(page + ': removed duplicate top callouts', !/How to run:/.test(src) && !/Starter reference project:/.test(src) && !/Reference project:/.test(src));
  ok(page + ': CTA copy has no em or en dashes', !/[\u2013\u2014]/.test(top + bottom));
}

const hub = fs.readFileSync(path.join(WORKSHOPS, 'engine-java.html'), 'utf8');
const setup = (hub.match(/<!-- JAVA-SETUP:START -->([\s\S]*?)<!-- JAVA-SETUP:END -->/) || [])[1] || '';
ok('engine-java: has the setup section', /id="setup"/.test(setup) && /Two ways to run your Java code/.test(setup));
ok('engine-java: recommends a browser IDE first', /School computer: free browser IDE/.test(setup) && /jdoodle\.com|replit\.com/.test(setup));
ok('engine-java: lists a few more browser IDEs', /programiz\.com/.test(setup) && /onlinegdb\.com/.test(setup) && (setup.match(/<li>/g) || []).length >= 4);
ok('engine-java: marks a start-here IDE', /class="is-start"/.test(setup) && /Start here<\/span>/.test(setup));
ok('engine-java: marks new-tab links', /JDoodle ↗/.test(setup) && (setup.match(/↗/g) || []).length >= 4);
ok('engine-java: new-tab links have sr text', /\(opens in a new tab\)/.test(setup));
ok('engine-java: collapses extra options', /hub-setup-more/.test(setup) && /More browser IDEs \(3\)/.test(setup));
ok('engine-java: has a starter snippet with copy', /id="java-try-code"/.test(setup) && /data-copy-target="#java-try-code"/.test(setup));
ok('engine-java: offers the JDK at home', /Home computer: install the JDK/.test(setup) && /adoptium\.net/.test(setup) && /openjdk/.test(setup));
ok('engine-java: says the canvases need no install', /nothing installed/i.test(setup) && /no setup at all/i.test(setup));
ok('engine-java: setup copy has no em or en dashes', !/[\u2013\u2014]/.test(setup));

if (failures) {
  console.log('\nFAIL java-workshop-cta: ' + failures + ' check(s) failed');
  process.exit(1);
}
console.log('\nPASS java-workshop-cta: ' + PAGES.length + ' workshops use the two-path CTA and the hub gives both set-up paths');
