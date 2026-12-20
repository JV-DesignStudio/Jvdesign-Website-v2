#!/usr/bin/env node
/*
 * scripts/apply-tool-episode1-links.js (A3925)
 * Embeds a deep link to each related tool on the Episode 1 workshop page,
 * and a matching Episode 1 link on the tool page where a companion workshop
 * exists. Source: content/tool-workshop-links.json.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function stripExisting(html, id) {
  const re = new RegExp(`\\n?<div id="${id}"[\\s\\S]*?<\\/div>\\n?`, 'g');
  return html.replace(re, '');
}

function injectAfterBody(html, block) {
  const m = html.match(/<body[^>]*>/i);
  if (!m) return html;
  const idx = m.index + m[0].length;
  return html.slice(0, idx) + '\n' + block + html.slice(idx);
}

function apply() {
  const links = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'tool-workshop-links.json'), 'utf8')).links || [];
  const workshops = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'workshops.json'), 'utf8'));
  const tools = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'tools.json'), 'utf8'));
  const wsById = new Map(workshops.map(w => [w.id, w]));
  const toolById = new Map(tools.map(t => [t.id, t]));
  const byWorkshop = new Map();
  const byTool = new Map();
  for (const link of links) {
    const ws = wsById.get(link.workshop);
    const tool = toolById.get(link.tool);
    if (!ws || !tool) continue;
    if (!byWorkshop.has(ws.id)) byWorkshop.set(ws.id, []);
    byWorkshop.get(ws.id).push({ tool, label: link.label });
    if (!byTool.has(tool.id)) byTool.set(tool.id, { ws, label: link.label, tool });
  }

  let wsPages = 0, toolPages = 0;
  const style = 'max-width:1120px;margin:10px auto 0;padding:8px 14px;border:1px solid var(--border,rgba(64,59,51,.16));background:var(--teal-lt,#e8f2f3);color:var(--charcoal,#1a1208);border-radius:10px;font:14px/1.5 Inter,system-ui,sans-serif';
  const astyle = 'color:var(--teal-dk,#457175);font-weight:700';
  for (const [wsId, list] of byWorkshop) {
    const ws = wsById.get(wsId);
    const file = path.join(ROOT, ws.url.replace(/^\//, '').split('#')[0]);
    if (!fs.existsSync(file)) continue;
    let html = fs.readFileSync(file, 'utf8');
    html = stripExisting(html, 'jvds-episode1-tools');
    const items = list.map(x => `<a href="${esc(x.tool.url)}" style="${astyle}">${esc(x.tool.title)}</a>`).join(' · ');
    const block = `<div id="jvds-episode1-tools" class="ws-tool-deeplink" role="note" style="${style}"><strong>Tools for this episode:</strong> ${items}</div>`;
    html = injectAfterBody(html, block);
    fs.writeFileSync(file, html);
    wsPages++;
  }
  for (const [, info] of byTool) {
    const tool = info.tool;
    if (String(tool.url).includes('?')) continue; // grouped 3D builders share one page
    const file = path.join(ROOT, tool.url.replace(/^\//, '').split('#')[0]);
    if (!fs.existsSync(file)) continue;
    let html = fs.readFileSync(file, 'utf8');
    html = stripExisting(html, 'jvds-tool-episode1');
    const block = `<div id="jvds-tool-episode1" class="ws-tool-episode1" role="note" style="${style}"><a href="${esc(info.ws.url)}" style="${astyle}">Use this tool in ${esc(info.ws.title)} (Episode 1) →</a></div>`;
    html = injectAfterBody(html, block);
    fs.writeFileSync(file, html);
    toolPages++;
  }
  return { links: links.length, workshops: wsPages, tools: toolPages };
}

if (require.main === module) {
  const r = apply();
  console.log(`tool episode links: ${r.links} links, ${r.workshops} workshop pages, ${r.tools} tool pages`);
}
module.exports = { apply };
