'use strict';
/*
 * Long "World Workshop" series (Minecraft, MUGEN, OpenRCT2, Stardew, Terraria)
 * are shown as one series card on the workshop hub instead of one card per
 * episode, which flooded the catalogue with near-identical entries. The series
 * card links to the course hub, which lists every episode.
 *
 * Shared by scripts/generate-workshop-catalogue.js and the hub tests so the
 * collapse rule never drifts.
 */
const fs = require('fs');

const WORLD_SERIES = /World Workshop$/;

function collapsedSeries(coursesPath) {
  const stepIds = new Set();
  const byHubId = new Map();
  let data;
  try {
    data = JSON.parse(fs.readFileSync(coursesPath, 'utf8'));
  } catch {
    return { stepIds, byHubId };
  }
  for (const course of data.courses || []) {
    if (!WORLD_SERIES.test(course.name || '')) continue;
    const hubId = String(course.hub || '').split('/').pop().replace(/\.html$/, '');
    const steps = (course.steps || []).filter((s) => s && s.slug);
    if (!hubId || !steps.length) continue;
    for (const step of steps) stepIds.add(step.slug);
    byHubId.set(hubId, {
      name: course.name,
      total: steps.length,
      firstSlug: steps[0].slug,
      firstTitle: steps[0].title || course.name
    });
  }
  return { stepIds, byHubId };
}

module.exports = { collapsedSeries };
