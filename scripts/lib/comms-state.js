'use strict';
// Unified comms read model. One record per item, with a single stage derived
// from the dev log, the queue files, the social-cards state, the candidate
// queue and the board tasks. This is a derived cache: the sources stay the
// same, but every tool can now read one consistent shape.
const fs = require('fs');
const path = require('path');
const { loadPosts, mondayKey } = require('./devlog-posts');

const ROOT = path.resolve(__dirname, '..', '..');
const WORKSPACE = path.resolve(ROOT, '..', 'studio-workspace');
const STATE_FILE = process.env.JVDS_COMMS_STATE || path.join(WORKSPACE, 'comms-state.json');

const STAGES = ['missing', 'draft', 'copy', 'image', 'approved', 'posted', 'archived', 'skipped'];

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (_) {
    return fallback;
  }
}

function loadTasks(workspace) {
  const dir = path.join(workspace, 'tasks');
  try {
    if (fs.existsSync(dir)) {
      const files = fs.readdirSync(dir).filter((f) => /^A\d+\.json$/.test(f));
      if (files.length) {
        return files
          .map((f) => readJson(path.join(dir, f), null))
          .filter(Boolean);
      }
    }
  } catch (_) {}
  return readJson(path.join(workspace, 'tasks.json'), []);
}

function scanQueue(queueDir) {
  const out = new Map();
  let files = [];
  try {
    files = fs.readdirSync(queueDir);
  } catch (_) {
    return out;
  }
  for (const file of files) {
    const m = file.match(/^(\d{4}-\d{2}-\d{2})-(\d+)-/);
    if (!m) continue;
    const id = m[2];
    if (!out.has(id)) out.set(id, { drafts: [], images: [], square: null, wide: null, portrait: null });
    const entry = out.get(id);
    if (file.endsWith('.md')) entry.drafts.push(file);
    else if (/\.(png|jpe?g|webp)$/i.test(file)) {
      entry.images.push(file);
      if (/-1200x630\./.test(file)) entry.wide = file;
      else if (/-1080x1350\./.test(file)) entry.portrait = file;
      else entry.square = file;
    }
  }
  return out;
}

function socialState(workspace) {
  const st = readJson(path.join(workspace, 'social-cards-state.json'), { used: {}, archived: {} });
  return { used: st.used || {}, archived: st.archived || {} };
}

function stateForId(state, id, files) {
  const keys = ['post:' + id, ...files.map((f) => 'file:' + f)];
  return {
    used: keys.some((k) => state.used[k]),
    archived: keys.some((k) => state.archived[k]),
    usedAt: keys.map((k) => state.used[k] && state.used[k].at).find(Boolean) || null,
  };
}

function findTask(tasks, post) {
  return (
    tasks.find((t) => String(t.devlogPost) === post.id) ||
    tasks.find((t) => t.commsPack && t.commsPack.devlog && String(t.commsPack.devlog.id) === post.id) ||
    tasks.find((t) => new RegExp('devlog id=' + post.id + '\\b').test((t.desc || '') + ' ' + (t.evidence || ''))) ||
    null
  );
}

function stageFor({ posted, archived, skipped, approved, hasImage, hasCopy }) {
  if (posted) return 'posted';
  if (archived) return 'archived';
  if (skipped) return 'skipped';
  if (approved) return 'approved';
  if (hasImage) return 'image';
  if (hasCopy) return 'copy';
  return 'missing';
}

function derive(options = {}) {
  const workspace = options.workspace || WORKSPACE;
  const queueDir = options.queueDir || path.join(ROOT, 'social-posts', 'queue');
  const posts = options.posts || loadPosts();
  const queue = scanQueue(queueDir);
  const social = socialState(workspace);
  const tasks = options.tasks || loadTasks(workspace);
  const candidates = readJson(path.join(workspace, 'devlog-candidates.json'), { groups: [] });

  // Review drafts prove a candidate has copy (and often an image) even before it
  // is published to the dev log.
  const draftByTask = new Map();
  try {
    const draftsDir = path.join(workspace, 'verification');
    for (const file of fs.readdirSync(draftsDir)) {
      const m = file.match(/^devlog-draft-(A\d+)-\d+\.json$/);
      if (!m) continue;
      try { draftByTask.set(m[1], JSON.parse(fs.readFileSync(path.join(draftsDir, file), 'utf8'))); } catch (_) {}
    }
  } catch (_) {}
  const taskById = new Map(tasks.map((t) => [t.id, t]));

  const items = [];
  for (const post of posts) {
    const q = queue.get(post.id) || { drafts: [], images: [], square: null, wide: null, portrait: null };
    const files = [...q.drafts, ...q.images];
    const st = stateForId(social, post.id, files);
    const task = findTask(tasks, post);
    const pack = (task && task.commsPack) || null;
    const approved = !!((pack && pack.status === 'approved') || (task && task.commsStatus === 'approved'));
    const skipped = !!(task && task.devlog === 'skip') || !!((pack && pack.status === 'rejected'));
    const posted = st.used || !!(pack && pack.posted && (pack.posted.social || pack.posted.newsletter));
    const hasImage = !!(q.square || q.wide || q.portrait);
    const hasCopy = q.drafts.length > 0;
    items.push({
      key: 'devlog:' + post.id,
      kind: 'devlog',
      id: post.id,
      devlogId: post.id,
      title: post.title,
      date: post.date,
      iso: post.iso,
      week: post.week,
      tag: post.tag,
      page: (post.links[0] && post.links[0].href) || '',
      url: post.url,
      stage: stageFor({ posted, archived: st.archived, skipped, approved, hasImage, hasCopy }),
      completeness: { copy: hasCopy, image: hasImage, link: !!post.url, approved, posted },
      artifacts: { drafts: q.drafts, images: q.images, square: q.square, wide: q.wide, portrait: q.portrait },
      board: task ? { id: task.id, status: task.status } : null,
      postedAt: st.usedAt,
    });
  }

  // Candidate groups that have not been written into the dev log yet. A review
  // draft on any of its cards upgrades the candidate, and a group whose cards
  // are all devlog:skip is dropped from the working queue.
  for (const g of candidates.groups || []) {
    if (!/^needs-/.test(g.status)) continue;
    const cards = Array.isArray(g.cards) ? g.cards : [];
    if (cards.length && cards.every((c) => taskById.get(c) && taskById.get(c).devlog === 'skip')) continue;
    const draft = cards.map((c) => draftByTask.get(c)).find(Boolean) || null;
    const hasImage = !!(g.image || (draft && draft.image));
    const hasCopy = !!(draft || g.status !== 'needs-copy');
    const stage = hasImage ? 'image' : hasCopy ? 'copy' : 'draft';
    items.push({
      key: 'candidate:' + g.id,
      kind: 'candidate',
      id: g.id,
      devlogId: draft ? draft.devlogId : null,
      title: g.title,
      date: g.dateLabel || g.date,
      iso: g.date || '',
      week: g.date ? mondayKey(new Date(g.date)) : '',
      tag: g.tag || '',
      page: g.page || '',
      url: '',
      stage,
      completeness: { copy: hasCopy, image: hasImage, link: !!g.page, approved: false, posted: false },
      artifacts: { image: g.image || (draft && draft.image) || '' },
      board: null,
      postedAt: null,
    });
  }

  items.sort((a, b) => String(b.iso).localeCompare(String(a.iso)) || String(b.id).localeCompare(String(a.id)));
  const counts = {};
  for (const s of STAGES) counts[s] = 0;
  for (const it of items) counts[it.stage] = (counts[it.stage] || 0) + 1;

  return { version: 2, updatedAt: new Date().toISOString(), counts, items };
}

function save(state, file) {
  const target = file || STATE_FILE;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const tmp = target + '.tmp.' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, target);
  return target;
}

function load(file) {
  return readJson(file || STATE_FILE, null);
}

function weekItems(state, weekKey) {
  return (state.items || []).filter((it) => it.week === weekKey);
}

module.exports = {
  ROOT, WORKSPACE, STATE_FILE, STAGES,
  readJson, loadTasks, scanQueue, socialState, derive, save, load, weekItems, findTask,
};
