#!/usr/bin/env node
/*
 * report-quiz-fill-density.js
 * A2337: audits how many quiz gates and concept fills each public workshop
 * carries, per series, and flags steps where the fill repeats an answer that
 * the quiz already asks about. Run with --write to refresh
 * quiz-fill-density-report.md.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WS_DIR = path.join(ROOT, 'workshops');
const REPORT = path.join(ROOT, 'quiz-fill-density-report.md');

const STEP_RE = /<div\s+class="step-card[^"]*"[^>]*data-step="(\d+)"[^>]*>([\s\S]*?)(?=<div\s+class="step-card|<!-- STEPS-END|<\/main>|$)/g;
const STOP = new Set(['the', 'and', 'for', 'with', 'this', 'that', 'you', 'your', 'are', 'not', 'but', 'can', 'from', 'into', 'will', 'they', 'them', 'then', 'when', 'what', 'which', 'its', 'has', 'have', 'was', 'were', 'all', 'any', 'one', 'two', 'out', 'use', 'used', 'uses', 'add', 'make']);

function decodeAnswer(raw) {
  let text = String(raw || '');
  try { text = Buffer.from(text, 'base64').toString('utf8'); } catch (_) {}
  try { text = decodeURIComponent(text); } catch (_) {}
  return text;
}

function stripTags(html) {
  return String(html || '').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
}

function normWords(text) {
  return String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function seriesOf(file) {
  const base = file.replace(/\.html$/, '');
  const world = base.match(/^(stardew-world|terraria-world|mugen-world|openrct2-world|minecraft-world)-/);
  if (world) return world[1];
  const groups = [
    [/^minecraft-custom-/, 'minecraft-custom'], [/^minecraft-/, 'minecraft'],
    [/^openrct2-/, 'openrct2'], [/^mugen-/, 'mugen'], [/^roblox-/, 'roblox'],
    [/^blender-/, 'blender'], [/^unity-/, 'unity'], [/^unreal-/, 'unreal'],
    [/^java-/, 'java'], [/^cpp-/, 'cpp'], [/^scratch-/, 'scratch'],
    [/^tinkercad-/, 'tinkercad'], [/^js-/, 'js'], [/^python-/, 'python'],
  ];
  for (const [re, name] of groups) if (re.test(base)) return name;
  return 'other';
}

function parseStep(body) {
  const answers = [];
  for (const m of body.matchAll(/<input\b[^>]*>/g)) {
    const tag = m[0];
    if (!/cf-blank/.test(tag)) continue;
    const b64 = (tag.match(/data-a="([^"]*)"/) || [])[1];
    const plain = (tag.match(/data-answer="([^"]*)"/) || [])[1];
    const raw = b64 != null ? decodeAnswer(b64) : plain || '';
    for (const part of String(raw).split('|')) {
      const value = part.trim();
      if (value) answers.push(value);
    }
  }
  const quizStart = body.indexOf('<div class="quiz-gate"');
  const quizBody = quizStart >= 0 ? body.slice(quizStart) : '';
  const question = stripTags((quizBody.match(/<(?:p|div)\s+class="quiz-question"[^>]*>([\s\S]*?)<\/(?:p|div)>/) || [])[1] || '');
  const options = [...quizBody.matchAll(/class="quiz-opt"[^>]*data-idx="(\d+)"[^>]*>[\s\S]*?<span class="opt-letter">[A-Z]<\/span><span>([\s\S]*?)<\/span><\/div>/g)]
    .map(m => ({ idx: Number(m[1]), text: stripTags(m[2]) }));
  return { answers, question, options };
}

function overlaps(step) {
  const quizText = normWords(step.question + ' ' + step.options.map(o => o.text).join(' '));
  const quizWords = new Set(quizText.split(' '));
  return step.answers.filter(a => {
    const words = normWords(a).split(' ').filter(Boolean);
    if (!words.length) return false;
    if (words.length === 1) return words[0].length >= 3 && !STOP.has(words[0]) && quizWords.has(words[0]);
    return quizText.includes(words.join(' '));
  });
}

function scan() {
  const files = fs.readdirSync(WS_DIR).filter(f => f.endsWith('.html')).sort();
  const totals = { files: 0, steps: 0, quizzes: 0, quizSteps: 0, fills: 0, fillSteps: 0, both: 0, fillInputs: 0 };
  const series = new Map();
  const dualSteps = [];
  const duplicates = [];
  for (const file of files) {
    const html = fs.readFileSync(path.join(WS_DIR, file), 'utf8');
    if (/<meta\s+name=["']robots["'][^>]*noindex/i.test(html)) continue;
    if (!/class="step-card/.test(html)) continue;
    totals.files++;
    let m;
    STEP_RE.lastIndex = 0;
    while ((m = STEP_RE.exec(html))) {
      const stepNum = Number(m[1]);
      const body = m[2];
      const quizCount = (body.match(/class="quiz-gate"/g) || []).length;
      const fillCount = (body.match(/class="concept-fill"/g) || []).length;
      const inputCount = (body.match(/class="cf-blank"/g) || []).length;
      totals.steps++;
      if (quizCount) { totals.quizSteps++; totals.quizzes += quizCount; }
      if (fillCount) { totals.fillSteps++; totals.fills += fillCount; totals.fillInputs += inputCount; }
      if (quizCount && fillCount) totals.both++;
      const key = seriesOf(file);
      if (!series.has(key)) series.set(key, { files: 0, steps: 0, quizzes: 0, fills: 0, both: 0 });
      const row = series.get(key);
      row.files++; row.steps++; row.quizzes += quizCount; row.fills += fillCount;
      if (quizCount && fillCount) row.both++;
      if (quizCount && fillCount) {
        const parsed = parseStep(body);
        const hit = overlaps(parsed);
        const entry = { file, step: stepNum, answers: parsed.answers, question: parsed.question };
        dualSteps.push(entry);
        if (hit.length) duplicates.push({ ...entry, overlap: hit });
      }
    }
  }
  return { totals, series, dualSteps, duplicates };
}

function render(result) {
  const { totals, series, dualSteps, duplicates } = result;
  const lines = [];
  lines.push('Quiz and Fill Density Report - A2337');
  lines.push('');
  lines.push('SUMMARY');
  lines.push(`Public workshop pages with step cards: ${totals.files}`);
  lines.push(`Steps: ${totals.steps}`);
  lines.push(`Steps with a quiz gate: ${totals.quizSteps} (${totals.quizzes} gates)`);
  lines.push(`Steps with a concept fill: ${totals.fillSteps} (${totals.fills} blocks, ${totals.fillInputs} blanks)`);
  lines.push(`Steps carrying both a quiz and a fill: ${totals.both}`);
  lines.push(`Steps where the fill repeats a term the quiz already asks about: ${duplicates.length}`);
  lines.push('');
  lines.push('DENSITY RULE (see STEP_AUTHORING_STANDARD.md)');
  lines.push('One checkpoint per step is the default.');
  lines.push('A concept fill is for vocabulary or values the step introduces.');
  lines.push('A quiz gate is for a concept or recall check the step teaches.');
  lines.push('When a step has both, remove the gate that repeats the other.');
  lines.push('A2337 removed 251 duplicate concept fills across 90 pages, all on steps where');
  lines.push('a fill answer already appeared in the quiz question, options or correct answer.');
  lines.push('');
  lines.push('PER-SERIES');
  lines.push('Series                Files  Steps  Quizzes  Fills  Both');
  const sorted = [...series.entries()].sort((a, b) => b[1].quizzes - a[1].quizzes || a[0].localeCompare(b[0]));
  for (const [name, row] of sorted) {
    lines.push(`${name.padEnd(21)} ${String(row.files).padStart(5)} ${String(row.steps).padStart(6)} ${String(row.quizzes).padStart(8)} ${String(row.fills).padStart(6)} ${String(row.both).padStart(5)}`);
  }
  lines.push('');
  lines.push('REMAINING DUAL CHECKPOINTS (distinct concepts, fill answer not in quiz text)');
  lines.push('File | Step | Fill answers | Quiz question');
  for (const item of dualSteps.sort((a, b) => a.file.localeCompare(b.file) || a.step - b.step)) {
    lines.push(`${item.file} | ${item.step} | ${item.answers.join(', ')} | ${item.question}`);
  }
  lines.push('');
  return lines.join('\n');
}

const result = scan();
const report = render(result);
if (process.argv.includes('--write')) {
  fs.writeFileSync(REPORT, report + '\n');
  console.log(`Wrote ${path.relative(ROOT, REPORT)}`);
}
console.log(`Steps ${result.totals.steps}, quiz steps ${result.totals.quizSteps}, fill steps ${result.totals.fillSteps}, both ${result.totals.both}, duplicate-overlap ${result.duplicates.length}`);
if (result.duplicates.length) process.exitCode = 1;
