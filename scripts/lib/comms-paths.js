'use strict';
// Shared, private-first paths for the comms pipeline.
// The real hand-picked newsletter queue lives outside the public site repo
// (studio-workspace/site-internal), so scripts must not assume the site root.
const fs = require('fs');
const path = require('path');

function resolveNewsletterQueue(root) {
  const candidates = [];
  if (process.env.JVDS_NEWSLETTER_QUEUE) {
    candidates.push(path.resolve(process.env.JVDS_NEWSLETTER_QUEUE));
  }
  candidates.push(path.join(root, 'newsletter-queue.json'));
  candidates.push(path.join(root, '..', 'studio-workspace', 'site-internal', 'newsletter-queue.json'));

  const found = candidates.find((file) => {
    try {
      return fs.existsSync(file);
    } catch (_) {
      return false;
    }
  });
  return { found: found || null, candidates };
}

module.exports = { resolveNewsletterQueue };
