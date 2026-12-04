'use strict';
// One place to turn a dev log post into the platform variants. Edit the post
// (title / excerpt / content) once and every variant follows.
const TAG_HASHTAGS = {
  games: ['GameDev', 'IndieGame', 'KidsCoding', 'JVDesignStudio'],
  workshops: ['LearnToCode', 'KidsCoding', 'GameDev', 'JVDesignStudio', 'FreeWorkshop'],
  tools: ['CreativeCoding', 'WebDev', 'KidsCoding', 'JVDesignStudio'],
  books: ['KidsBooks', 'Reading', 'JVDesignStudio'],
  life: ['JVDesignStudio'],
  process: ['IndieGameDev', 'GameDev', 'JVDesignStudio'],
  update: ['JVDesignStudio', 'Update'],
  site: ['JVDesignStudio'],
  apps: ['MobileGames', 'IndieGame', 'JVDesignStudio'],
  brand: ['JVDesignStudio'],
};

function truncate(str, max) {
  const s = String(str || '');
  if (s.length <= max) return s;
  return s.slice(0, max - 1).replace(/\s+\S*$/, '') + '\u2026';
}

function buildXCopy(post) {
  const tags = (TAG_HASHTAGS[post.tag] || TAG_HASHTAGS.site).map((t) => `#${t}`).join(' ');
  const url = post.url;
  const budget = 280 - (tags.length + 1) - 24 - 4;
  const body = truncate(post.excerpt, Math.max(60, budget));
  return `${post.emoji || ''} ${body} ${url} ${tags}`.replace(/\s+/g, ' ').trim();
}

function buildInstagram(post) {
  const tags = (TAG_HASHTAGS[post.tag] || TAG_HASHTAGS.site)
    .concat(['LearnToCode', 'GameMaker', 'FreeResources'])
    .filter((v, i, a) => a.indexOf(v) === i)
    .map((t) => `#${t}`)
    .join(' ');
  const hook = post.content ? post.content.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ') : post.excerpt;
  return [`${post.emoji || ''} ${post.title}`.trim(), '', hook, '', `Read the full note: ${post.url}`, '', tags].join('\n');
}

function buildNewsletter(post) {
  return `**${post.emoji || ''} ${post.title}** - ${post.date} - ${post.excerpt} [Read more](${post.url})`.replace(/\s+/g, ' ').trim();
}

function deriveCopy(post) {
  return {
    body: post.content || post.excerpt || '',
    x: buildXCopy(post),
    instagram: buildInstagram(post),
    newsletter: buildNewsletter(post),
    short: truncate(post.excerpt, 120),
  };
}

module.exports = { TAG_HASHTAGS, truncate, buildXCopy, buildInstagram, buildNewsletter, deriveCopy };
