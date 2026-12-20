const { build: buildGuidesHub } = require('../build-guides-hub');
const { apply: applyEpisodeLinks } = require('../apply-tool-episode1-links');

function runGuides() {
  const hub = buildGuidesHub();
  const links = applyEpisodeLinks();
  console.log(`  guides: ${hub.count} guide cards at /guides/, ${links.workshops} Episode 1 pages and ${links.tools} tool pages cross-linked`);
  return { hub, links };
}
if (require.main === module) runGuides();
module.exports = { runGuides };
