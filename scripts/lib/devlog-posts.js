'use strict';
// Shared dev log loader: parse devlog-data.js once, normalise it, sort newest
// first. Every comms tool reads the same shape from here.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { SITE, siteUrl, primaryHref, postLinks } = require('./devlog-links');

const ROOT = path.resolve(__dirname, '..', '..');
const DEVLOG = path.join(ROOT, 'devlog-data.js');

const MONTHS = {
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
  july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
};

function cleanText(v) {
  if (v && typeof v === 'object') {
    v = v.text || v.excerpt || v.content || v.summary || (Array.isArray(v) ? v.join(' ') : '');
  }
  return String(v == null ? '' : v)
    .replace(/\[object Object\]/g, '')
    .replace(/[\u2013\u2014]/g, '-')
    .trim();
}

function parseDate(str) {
  const s = String(str || '').trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (m) return new Date(+m[3], MONTHS[m[2].toLowerCase()] ?? 0, +m[1]);
  return null;
}

function isoDate(d) {
  return d ? d.toISOString().slice(0, 10) : '';
}

function mondayKey(d) {
  const c = new Date(d);
  const day = (c.getDay() + 6) % 7;
  c.setDate(c.getDate() - day);
  c.setHours(0, 0, 0, 0);
  return isoDate(c);
}

function loadPosts(file) {
  const src = fs.readFileSync(file || DEVLOG, 'utf8');
  const sandbox = { console: { log() {}, warn() {} }, window: {} };
  vm.createContext(sandbox);
  const raw = vm.runInContext(`(function(){${src};return POSTS;})()`, sandbox, { timeout: 5000 }) || [];
  const seen = new Map();
  for (const p of raw) {
    if (p && p.id != null) seen.set(String(p.id), p);
  }
  return [...seen.values()]
    .map((p) => {
      const primary = primaryHref(p);
      const d = parseDate(p.date);
      return {
        id: String(p.id),
        date: cleanText(p.date),
        iso: isoDate(d),
        timestamp: d ? d.getTime() : 0,
        week: d ? mondayKey(d) : '',
        tag: cleanText(p.tag || ''),
        emoji: cleanText(p.emoji || ''),
        title: cleanText(p.title || ''),
        excerpt: cleanText(p.excerpt || ''),
        content: cleanText(p.content || ''),
        image: cleanText(p.image || ''),
        links: postLinks(p),
        url: primary ? siteUrl(primary) : `${SITE}/devlog#post-${p.id}`,
      };
    })
    .filter((p) => p.timestamp)
    .sort((a, b) => b.timestamp - a.timestamp || parseInt(b.id, 10) - parseInt(a.id, 10));
}

function postsInWeek(posts, weekKey) {
  return posts.filter((p) => p.week === weekKey).sort((a, b) => b.timestamp - a.timestamp);
}

module.exports = { ROOT, DEVLOG, loadPosts, parseDate, isoDate, mondayKey, postsInWeek, cleanText };
