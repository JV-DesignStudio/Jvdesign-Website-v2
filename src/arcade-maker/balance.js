/* src/arcade-maker/balance.js
   Balance/difficulty config, extracted from tools/arcade-game-maker.html.
   Loaded as a classic script after templates.js and before the app so
   _templateDifficulty can read _TEMPLATES synchronously. */
(function(){
'use strict';
const _DIFFICULTY = {
    easy:   { speedMul: 0.80, diffMul: 0.6, spawnMul: 1.30, label: 'Easy' },
    normal: { speedMul: 1.00, diffMul: 1.0, spawnMul: 1.00, label: 'Normal' },
    hard:   { speedMul: 1.28, diffMul: 1.6, spawnMul: 0.78, label: 'Hard' },
    chaos:  { speedMul: 1.60, diffMul: 2.2, spawnMul: 0.60, label: 'Chaos' },
};
const _BALANCE = {
  SHOOTER:      { lives:[2,5], diff:[0.5,2], note:'3 lives, ramps with waves' },
  PLATFORMER:   { lives:[3,5], diff:[0.5,2], note:'3+ lives, forgiving jumps' },
  DODGE:        { lives:[2,5], diff:[0.5,2], note:'endless with a 45s goal' },
  BREAKER:      { lives:[2,5], diff:[0.5,2], note:'clear the board, 3 balls' },
  RUNNER:       { lives:[1,3], diff:[0.5,2], note:'one-life run, speed ramps' },
  FLAPPY:       { lives:[1,3], diff:[0.5,2], note:'one-life flap, gap shrinks' },
  INVADERS:     { lives:[2,5], diff:[0.5,2], note:'3 lives, grid tightens' },
  PONG:         { lives:[1,3], diff:[0.5,2], note:'first to 5, no life gate' },
  SNAKE:        { lives:[1,3], diff:[0.5,2], note:'one life, speeds up with food' },
  ASTEROIDS:    { lives:[2,5], diff:[0.5,2], note:'3 lives, rocks split' },
  ROGUELIKE:    { lives:[3,5], diff:[0.5,2], note:'5 hp, room by room' },
  RACING:       { lives:[2,5], diff:[0.5,2], note:'3 lives, 60s race' },
  HOPPER:       { lives:[2,5], diff:[0.5,2], note:'3 lives, steady climb' },
  BEAT:         { lives:[1,5], diff:[0,1],   note:'best of 3 rounds' },
  PUZZLE:       { lives:[1,5], diff:[0,1],   note:'resets are free' },
  RHYTHM:       { lives:[1,5], diff:[0,1],   note:'25 misses, score 2000' },
  DEFENSE:      { lives:[3,5], diff:[0.5,2], note:'gate hp, hold 90s' },
  PINBALL:      { lives:[2,5], diff:[0.5,2], note:'3 balls, score 5000' },
  CLICKER:      { lives:[1,5], diff:[0,1],   note:'no fail state' },
  MEMORY:       { lives:[1,5], diff:[0,1],   note:'timer based, no death' },
  WAVESURVIVAL: { lives:[2,4], diff:[0.5,2.5], note:'2 lives, waves scale' },
  PAPERTOSS:    { lives:[1,3], diff:[0,1],   note:'5 misses allowed' },
  CUSTOM:       { lives:[1,5], diff:[0.5,2], note:'collect a star target, chasers on' },
};
const _STARTERS = {
  SHOOTER:      'ocean_shooter',
  PLATFORMER:   'forest_platform',
  DODGE:        'star_dodge',
  BREAKER:      'brick_blitz',
  RUNNER:       'dino_runner',
  FLAPPY:       'sky_flap',
  INVADERS:     'cyber_invaders',
  PONG:         'pong_duel',
  SNAKE:        'glow_serpent',
  ASTEROIDS:    'rock_blaster',
  ROGUELIKE:    'ghost_maze',
  RACING:       'neon_grand_prix',
  HOPPER:       'sky_hopper',
  BEAT:         'street_dojo',
  PUZZLE:       'crate_shift',
  RHYTHM:       'rhythm_pop',
  DEFENSE:      'tower_guard',
  PINBALL:      'pinball_classic',
  CLICKER:      'tap_empire',
  MEMORY:       'candy_memory',
  WAVESURVIVAL: 'neon_wave',
  PAPERTOSS:    'wind_shots',
  CUSTOM:       'custom_sandbox',
};
function _templateDifficulty(key, level) {
    const base = _TEMPLATES[key];
    if (!base) return null;
    const d = _DIFFICULTY[level] || _DIFFICULTY.normal;
    const out = Object.assign({}, base);
    out.speed = Math.round((base.speed || 200) * d.speedMul);
    out.difficultyScale = +((((base.difficultyScale != null) ? base.difficultyScale : 1) * d.diffMul)).toFixed(2);
    if (base.enemySpeed) out.enemySpeed = Math.round(base.enemySpeed * d.speedMul);
    if (base.spawnDelay) out.spawnDelay = Math.round(base.spawnDelay * d.spawnMul);
    return out;
}
window._DIFFICULTY = _DIFFICULTY;
window._BALANCE = _BALANCE;
window._STARTERS = _STARTERS;
window._templateDifficulty = _templateDifficulty;
})();
