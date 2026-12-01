// create-hero-copy.js - A3170 regression guard.
//
// The /create/ hero splits its heading with a <br>. Without a real space before
// the break the plain text (screen readers, link previews, copy-paste) reads
// "Free tools formaking games". This checks the text literally.
//
// Run: node tests/create-hero-copy.js
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'create', 'index.html'), 'utf8');
const m = html.match(/<h1 class="hero-title">([\s\S]*?)<\/h1>/);

// Simulate textContent: drop tags (a <br> adds no space) then tidy whitespace.
const text = m ? m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() : '';

if (text !== 'Free tools for making games') {
  console.log('FAIL create h1 plain text is: "' + text + '" (expected "Free tools for making games")');
  process.exit(1);
}
console.log('PASS create h1 plain text reads "Free tools for making games"');
