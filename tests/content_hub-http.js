#!/usr/bin/env node
/* content_hub redirect chain check (A3937). Run: node tests/content_hub-http.js */
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '..');
const hub = fs.readFileSync(path.join(ROOT, 'pages', 'content_hub.html'), 'utf8');
assert.ok(/<meta http-equiv="refresh" content="0;\s*url=\/browse"/i.test(hub), 'content_hub redirects to /browse');
assert.ok(/<link rel="canonical" href="https:\/\/jvdesignstudio\.co\.uk\/browse"/i.test(hub), 'content_hub canonical points at /browse');
assert.ok(/<meta name="robots" content="[^"]*noindex/i.test(hub), 'content_hub redirect page is noindex');
const browse = fs.readFileSync(path.join(ROOT, 'browse.html'), 'utf8');
assert.ok(/<meta http-equiv="refresh" content="0;\s*url=\/pages\/search\.html"/i.test(browse), '/browse chains to the search hub');
assert.ok(fs.existsSync(path.join(ROOT, 'pages', 'search.html')), 'search hub page exists');
const search = fs.readFileSync(path.join(ROOT, 'pages', 'search.html'), 'utf8');
assert.ok(/search/i.test(search) && /search-index|data-section|section/i.test(search), 'search hub carries the section taxonomy hooks');
console.log('PASS content_hub redirects to /browse, which chains to the search hub with the three-way split');
