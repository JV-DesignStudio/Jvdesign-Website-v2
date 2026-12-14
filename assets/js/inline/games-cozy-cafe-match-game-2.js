// -- GAME SYSTEM INTEGRATION --
const gameSystem = (typeof GameSystem !== 'undefined') ? new GameSystem('cozy-cafe', 'Cozy Cafe Match', 'pip') : null;
const audioEffects = (typeof AudioEffects !== 'undefined') ? new AudioEffects(0.7) : null;

// -- STORY RUN: one morning rush with a visible finish --
const storyRun = window.__storyRun = new StoryRun({
  id: 'cozy-cafe-match',
  title: 'One Morning Rush',
  character: 'Pip',
  open: "Pip's cafe opens for one morning rush and 5 guests are already at the door.",
  objective: 'Match the pastries, fill the cravings and serve all 5 guests.',
  beats: [
    { at: 0, text: 'The first guest steps up to the counter.' },
    { at: 0.4, text: 'The orders stack up and the trays fill fast.' },
    { at: 0.8, text: 'The fifth guest is nearly served and the shutters are close.' }
  ],
  cap: 300,
  result: {
    success: 'The fifth guest leaves, the tip jar is counted and Pip closes the shutters.',
    partial: 'The morning rush winds down with most guests happy and Pip ready for the next one.',
    fail: 'The cafe quiets before the rush is done, but Pip keeps the oven warm for another morning.'
  },
  onFinish: function(){ busy = true; },
  onRestart: function(){ resetShift(); }
});
if (storyRun && !storyRun.running) storyRun.begin();

// Track score as XP (10 points = 1 XP), and mirror it into the shared
// score/highScore fields leaderboards.html reads (was never synced before).
let lastScore = 0;
let lastBoardScore = 0;
setInterval(() => {
  // the game accumulates session coins in window.__gsScore as they are earned
  const currentScore = Math.floor(window.__gsScore || 0);
  if (currentScore > lastScore) {
    const xpGained = Math.floor((currentScore - lastScore) / 10);
    if (xpGained > 0) {
      gameSystem?.addXP(xpGained);
      lastScore = currentScore;
    }
  }
  if (currentScore > lastBoardScore) {
    gameSystem?.addScore(currentScore - lastBoardScore);
    lastBoardScore = currentScore;
  }
}, 500);

// Check achievements
function checkGameSystemAchievements() {
  const score = Math.floor(window.__gsBestRun || 0);
  if (score > 0) gameSystem?.unlockAchievement('firstMatch');
  if (score >= 500) gameSystem?.unlockAchievement('score500');
  if (score >= 1000) gameSystem?.unlockAchievement('score1000');
  gameSystem?.checkAchievements();
}

setInterval(checkGameSystemAchievements, 5000);

// Save on page unload
window.addEventListener('beforeunload', () => {
  gameSystem?.recordGamePlay(Date.now());
  gameSystem?.saveState();
});
