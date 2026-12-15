/* ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
   JVDS Game System, Progression, Achievements, Leaderboard
   --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- */

(function () {
  try {
    if (navigator.vibrate) {
      var vibrate = navigator.vibrate.bind(navigator);
      navigator.vibrate = function (pattern) {
        try { if (localStorage.getItem('jvds_arc_haptics') === '0') return false; } catch (e) {}
        return vibrate(pattern);
      };
    }
  } catch (e) {}
})();

class GameSystem {
  constructor(gameId, gameName, gameCharacter = 'squirt') {
    this.gameId = gameId;
    this.gameName = gameName;
    this.gameCharacter = gameCharacter;
    this.storageKey = `jvds_game_${gameId}`;
    this.leaderboardKey = `jvds_lb_${gameId}`;

    // Fallback run timer: most games pass Date.now() (a timestamp, not a
    // duration) to recordGamePlay, so the engine times runs itself.
    this._runStart = Date.now();

    // Lets AudioEffects (audio-effects.js) find the active game's sound
    // settings without every game having to pass its instance around.
    GameSystem.lastInstance = this;
    if (typeof window !== 'undefined') {
      // The engine stamps window.JVDSArcade = {} at load time (before any
      // instance exists), so `register` has to be installed even when the
      // object is already present - otherwise games that call
      // JVDSArcade.register() straight after construction throw.
      window.JVDSArcade = window.JVDSArcade || {};
      if (!window.JVDSArcade.register) {
        window.JVDSArcade.register = actions => GameSystem.lastInstance && GameSystem.lastInstance.registerArcadeActions(actions);
      }
    }

    this.state = this.loadState() || {
      score: 0,
      highScore: 0,
      gamesPlayed: 0,
      totalTime: 0,
      level: 1,
      xp: 0,
      coins: 0,
      achievements: [],
      lastPlayed: null,
      dailyPlayStreak: 0,
      settings: {
        soundEnabled: true,
        musicEnabled: true,
        sfxVolume: 0.8,
        musicVolume: 0.5,
      }
    };

    // Persisted so cross-game achievements (collector) can count distinct
    // characters by scanning jvds_game_* keys.
    this.state.gameCharacter = gameCharacter;

    this.achievements = this.defineAchievements();
    this.arcadeActions = {};
  }

  // Games can opt into the shared Arcade shell without exposing their
  // internal state or forcing the shell to guess function names.
  registerArcadeActions(actions) {
    if (!actions || typeof actions !== 'object') return this.arcadeActions;
    Object.keys(actions).forEach(name => {
      if (typeof actions[name] === 'function') this.arcadeActions[name] = actions[name];
    });
    return this.arcadeActions;
  }

  /* ── STATE MANAGEMENT ── */
  loadState() {
    // A672: delegate to the save module when present, else inline fallback.
    if (typeof window !== 'undefined' && window.JVDSEngine && window.JVDSEngine.save) {
      return window.JVDSEngine.save.load(this.storageKey);
    }
    try {
      const stored = localStorage.getItem(this.storageKey);
      const state = stored ? JSON.parse(stored) : null;
      // Repair totalTime corrupted by older pages that recorded timestamps
      // as durations (anything over ~1 year of play is not real).
      if (state && !(state.totalTime >= 0 && state.totalTime < 3.15e10)) {
        state.totalTime = 0;
      }
      return state;
    } catch (e) {
      console.error('Failed to load game state:', e);
      return null;
    }
  }

  saveState() {
    // A1991: a failed save must never be silent. Full or blocked storage is
    // common on school computers, so warn the learner and point at the backpack.
    let ok = true;
    if (typeof window !== 'undefined' && window.JVDSEngine && window.JVDSEngine.save) {
      ok = window.JVDSEngine.save.persist(this.storageKey, this.state) !== false;
    } else {
      try {
        localStorage.setItem(this.storageKey, JSON.stringify(this.state));
      } catch (e) {
        console.error('Failed to save game state:', e);
        ok = false;
      }
    }
    if (!ok) this.warnSaveFailed();
    return ok;
  }

  // A1991: one visible, non-blocking notice per game, in plain language.
  warnSaveFailed() {
    this.saveFailed = true;
    GameSystem.storageFailed = true;
    if (typeof document === 'undefined' || this._saveFailedShown) return;
    this._saveFailedShown = true;
    try {
      if (document.getElementById('jvds-save-failed')) return;
      const el = document.createElement('div');
      el.id = 'jvds-save-failed';
      el.setAttribute('role', 'alert');
      el.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:9500;max-width:520px;margin:0 auto;' +
        'background:#3a2420;color:#fff3e8;border:1px solid #BC4749;border-radius:12px;padding:12px 14px;' +
        'font:600 .85rem/1.45 Inter,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.4);';
      el.innerHTML = '\u26a0\ufe0f <strong>This computer is not saving your game progress.</strong> ' +
        'Browser storage may be full or blocked. Your score still works, but it will be lost when you close this tab. ' +
        '<a href="/me.html" style="color:#ffd9d4;text-decoration:underline">Open My Studio</a> and download your backpack to keep your work.';
      document.body.appendChild(el);
    } catch (e) {}
  }

  resetState() {
    this.state = {
      score: 0,
      totalScore: this.state.totalScore || 0,
      gameCharacter: this.state.gameCharacter,
      highScore: this.state.highScore,
      gamesPlayed: this.state.gamesPlayed,
      totalTime: this.state.totalTime,
      level: 1,
      xp: 0,
      coins: 0,
      achievements: this.state.achievements,
      lastPlayed: new Date().toISOString(),
      dailyPlayStreak: this.state.dailyPlayStreak,
      settings: this.state.settings
    };
    this.saveState();
  }

  // Reset the current run without erasing lifetime progress or personal bests.
  beginRun() {
    this.state.score = 0;
    this._runStart = Date.now();
    this._lastRecordAt = 0;
  }

  /* ── SCORE & PROGRESSION ── */
  addScore(points) {
    if (typeof window !== 'undefined' && window.JVDSEngine && window.JVDSEngine.score) {
      const r = window.JVDSEngine.score.add(this.state, points);
      if (r.newBest) this.checkHighScoreAchievement();
      this.saveState();
      return r.score;
    }
    this.state.score += points;
    this.state.totalScore = (this.state.totalScore || 0) + points;
    if (this.state.score > this.state.highScore) {
      this.state.highScore = this.state.score;
      this.checkHighScoreAchievement();
    }
    this.saveState();
    return this.state.score;
  }

  // Unlocks a "new personal best" achievement when the game defines one.
  // Safe no-op otherwise. (Previously called but never defined, which threw
  // mid-game-over in every game that uses addScore.)
  checkHighScoreAchievement() {
    const ids = ['highScore', 'newBest', 'personalBest'];
    for (const id of ids) {
      if (this.achievements && this.achievements[id]) { this.unlockAchievement(id); break; }
    }
  }

  addXP(amount) {
    if (typeof window !== 'undefined' && window.JVDSEngine && window.JVDSEngine.score) {
      const r = window.JVDSEngine.score.addXP(this.state, amount);
      this.saveState();
      return r;
    }
    this.state.xp += amount;
    const xpPerLevel = 100;
    const newLevel = Math.floor(this.state.xp / xpPerLevel) + 1;

    if (newLevel > this.state.level) {
      this.state.level = newLevel;
      this.saveState();
      return { levelUp: true, level: newLevel };
    }

    this.saveState();
    return { levelUp: false, xp: this.state.xp };
  }

  addCoins(amount) {
    if (typeof window !== 'undefined' && window.JVDSEngine && window.JVDSEngine.score) {
      const coins = window.JVDSEngine.score.addCoins(this.state, amount);
      this.saveState();
      return coins;
    }
    this.state.coins += amount;
    this.saveState();
    return this.state.coins;
  }

  /* --------- SCORE TRACKING ---------
     Replaces the two setInterval pollers every game used to copy-paste:
     one converting window.__gsScore deltas into XP, one checking
     window.__gsBestRun against score-tier achievements. This watches both
     globals reactively (property setters), so XP and achievements land the
     instant the game writes a score instead of up to 5s later, and no idle
     timers run. Behavior matches the old pollers exactly (same divisor math,
     same "advance to current on any XP gain" remainder handling).

       gameSystem.trackScore({
         xpDivisor: 10,                       // score points per 1 XP
         tiers: [ [1, 'firstJump'], [100, 'score100'], [500, 'score500'] ]
       });
  */
  trackScore(opts) {
    opts = opts || {};
    const divisor = opts.xpDivisor > 0 ? opts.xpDivisor : 1;
    const tiers = opts.tiers || [];
    const self = this;
    let lastScore = 0;
    let scoreVal = (typeof window !== 'undefined' && window.__gsScore) || 0;
    let bestVal = (typeof window !== 'undefined' && window.__gsBestRun) || 0;

    const onScore = v => {
      const cur = Math.floor(v || 0);
      if (cur > lastScore) {
        const xp = Math.floor((cur - lastScore) / divisor);
        if (xp > 0) { self.addXP(xp); lastScore = cur; }
      }
    };
    const onBest = v => {
      const score = Math.floor(v || 0);
      tiers.forEach(t => { if (score >= t[0]) self.unlockAchievement(t[1]); });
      self.checkAchievements();
    };

    if (typeof window === 'undefined') return;
    try {
      Object.defineProperty(window, '__gsScore', {
        configurable: true,
        get() { return scoreVal; },
        set(v) { scoreVal = v; onScore(v); }
      });
      Object.defineProperty(window, '__gsBestRun', {
        configurable: true,
        get() { return bestVal; },
        set(v) { bestVal = v; onBest(v); }
      });
    } catch (e) {
      // Fallback to polling if the globals can't be redefined.
      setInterval(() => { onScore(window.__gsScore); }, 500);
      setInterval(() => { onBest(window.__gsBestRun); }, 5000);
      return;
    }
    // Honor any score already written before tracking started.
    if (scoreVal) onScore(scoreVal);
    if (bestVal) onBest(bestVal);
  }

  getXPProgress() {
    try {
      if (typeof playerProfile !== 'undefined' && playerProfile.getXPProgress) {
        var p = playerProfile.getXPProgress();
        return { current: p.current, max: p.max, percentage: p.percentage };
      }
    } catch (e) { /* fall back to per-game xp */ }
    const xpPerLevel = 100;
    const currentXP = this.state.xp % xpPerLevel;
    return {
      current: currentXP,
      max: xpPerLevel,
      percentage: (currentXP / xpPerLevel) * 100
    };
  }

  recordGamePlay(duration) {
    // Most games call this from their real game-over AND unconditionally
    // again from a beforeunload handler as a mobile-safety-net (beforeunload
    // is unreliable on mobile). Without a guard, a normal finish-then-close
    // session double-counts gamesPlayed/totalTime and fires this method's
    // XP/analytics side effects twice. A call arriving moments after a prior
    // one is that same safety-net firing on the same run, not a new run, so
    // it's ignored rather than recorded again.
    const now = Date.now();
    if (this._lastRecordAt && (now - this._lastRecordAt) < 4000) {
      return false;
    }
    this._lastRecordAt = now;

    // Most games pass Date.now() here (a timestamp, not a duration), so
    // anything implausible falls back to the engine's own run timer.
    const MAX_RUN = 6 * 60 * 60 * 1000;
    let ms = duration;
    if (!(typeof ms === 'number' && ms > 0 && ms < MAX_RUN)) {
      ms = Math.min(Math.max(now - this._runStart, 0), MAX_RUN);
    } else if (ms < 3600) {
      // Legacy titles passed elapsed seconds while newer titles pass ms.
      // Treat short numeric durations as seconds at this shared boundary.
      ms *= 1000;
    }
    this._runStart = now;

    this.state.gamesPlayed += 1;
    this.state.totalTime += ms;
    this.updatePlayStreak();
    this.state.lastPlayed = new Date().toISOString();
    this.saveState();
    return true;
  }

  // Must run before lastPlayed is overwritten with "now".
  updatePlayStreak() {
    const prev = this.state.lastPlayed ? new Date(this.state.lastPlayed) : null;
    if (!prev || isNaN(prev.getTime())) {
      this.state.dailyPlayStreak = Math.max(this.state.dailyPlayStreak, 1);
      return;
    }

    // Compare calendar days, not elapsed hours, so a run just after
    // midnight still counts as the next day.
    const dayStart = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const daysDiff = Math.round((dayStart(new Date()) - dayStart(prev)) / 86400000);

    if (daysDiff === 0) {
      this.state.dailyPlayStreak = Math.max(this.state.dailyPlayStreak, 1);
    } else if (daysDiff === 1) {
      this.state.dailyPlayStreak += 1;
    } else {
      this.state.dailyPlayStreak = 1;
    }
  }

  /* ── ACHIEVEMENTS ── */
  defineAchievements() {
    return {
      firstPlay: {
        id: 'firstPlay',
        name: '🎮 Getting Started',
        description: 'Play your first game',
        icon: '🎮',
        unlocked: false
      },
      firstClick: {
        id: 'firstClick',
        name: '🍪 First Bake',
        description: 'Bake your very first biscuit',
        icon: '🍪',
        unlocked: false
      },
      clicks100: {
        id: 'clicks100',
        name: '👋 Eager Baker',
        description: 'Tap the tin 100 times',
        icon: '👋',
        unlocked: false
      },
      clicks1000: {
        id: 'clicks1000',
        name: '🔥 Baking Frenzy',
        description: 'Tap the tin 1,000 times',
        icon: '🔥',
        unlocked: false
      },
      clicks10000: {
        id: 'clicks10000',
        name: '⚡ Tireless Tapper',
        description: 'Tap the tin 10,000 times',
        icon: '⚡',
        unlocked: false
      },
      tenGames: {
        id: 'tenGames',
        name: '🌟 Dedicated Player',
        description: 'Play 10 games',
        icon: '🌟',
        unlocked: false
      },
      fiftyGames: {
        id: 'fiftyGames',
        name: '👑 Pro Player',
        description: 'Play 50 games',
        icon: '👑',
        unlocked: false
      },
      streak7: {
        id: 'streak7',
        name: '🔥 On Fire',
        description: 'Maintain a 7-day play streak',
        icon: '🔥',
        unlocked: false
      },
      streak30: {
        id: 'streak30',
        name: '⭐ Legendary',
        description: 'Maintain a 30-day play streak',
        icon: '⭐',
        unlocked: false
      },
      level10: {
        id: 'level10',
        name: '📈 Rising Star',
        description: 'Reach level 10',
        icon: '📈',
        unlocked: false
      },
      // Global cross-game achievements
      collector: {
        id: 'collector',
        name: '🎁 Collector',
        description: 'Unlock 5 different characters',
        icon: '🎁',
        unlocked: false
      },
      masterGamer: {
        id: 'masterGamer',
        name: '🏆 Master Gamer',
        description: 'Reach level 10 in 3 different games',
        icon: '🏆',
        unlocked: false
      },
      speedRunner: {
        id: 'speedRunner',
        name: '⚡ Speed Runner',
        description: 'Play 100 games',
        icon: '⚡',
        unlocked: false
      },
      completionist: {
        id: 'completionist',
        name: '✅ Completionist',
        description: 'Earn all single-game achievements',
        icon: '✅',
        unlocked: false
      },
      billionaire: {
        id: 'billionaire',
        name: '💰 Billionaire',
        description: 'Earn 1 billion total points',
        icon: '💰',
        unlocked: false
      }
    };
  }

  unlockAchievement(achievementId) {
    if (!this.state.achievements.includes(achievementId)) {
      this.state.achievements.push(achievementId);
      this.saveState();
      return true;
    }
    return false;
  }

  checkAchievements() {
    const toUnlock = [];

    if (this.state.gamesPlayed === 1 && !this.state.achievements.includes('firstPlay')) {
      toUnlock.push('firstPlay');
    }

    if (this.state.gamesPlayed >= 10 && !this.state.achievements.includes('tenGames')) {
      toUnlock.push('tenGames');
    }

    if (this.state.gamesPlayed >= 50 && !this.state.achievements.includes('fiftyGames')) {
      toUnlock.push('fiftyGames');
    }

    if (this.state.dailyPlayStreak >= 7 && !this.state.achievements.includes('streak7')) {
      toUnlock.push('streak7');
    }

    if (this.state.dailyPlayStreak >= 30 && !this.state.achievements.includes('streak30')) {
      toUnlock.push('streak30');
    }

    if (this.state.level >= 10 && !this.state.achievements.includes('level10')) {
      toUnlock.push('level10');
    }

    // Global cross-game achievements
    if (this.state.gamesPlayed >= 100 && !this.state.achievements.includes('speedRunner')) {
      toUnlock.push('speedRunner');
    }

    if ((this.state.totalScore || 0) >= 1000000000 && !this.state.achievements.includes('billionaire')) {
      toUnlock.push('billionaire');
    }

    if (!this.state.achievements.includes('collector') || !this.state.achievements.includes('masterGamer')) {
      const allStates = this.getAllGameStates();
      const characters = {};
      let level10Games = 0;
      allStates.forEach(s => {
        if (s.gamesPlayed > 0 && s.gameCharacter) characters[s.gameCharacter] = true;
        if (s.level >= 10) level10Games++;
      });

      if (Object.keys(characters).length >= 5 && !this.state.achievements.includes('collector')) {
        toUnlock.push('collector');
      }
      if (level10Games >= 3 && !this.state.achievements.includes('masterGamer')) {
        toUnlock.push('masterGamer');
      }
    }

    const perGameIds = ['firstPlay', 'tenGames', 'fiftyGames', 'streak7', 'streak30', 'level10'];
    if (!this.state.achievements.includes('completionist') &&
        perGameIds.every(id => this.state.achievements.includes(id) || toUnlock.includes(id))) {
      toUnlock.push('completionist');
    }

    toUnlock.forEach(id => this.unlockAchievement(id));
    return toUnlock;
  }

  // Every game's saved state (this one included), for cross-game achievements.
  getAllGameStates() {
    const states = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.indexOf('jvds_game_') === 0) {
          try {
            const s = JSON.parse(localStorage.getItem(key));
            if (s) states.push(key === this.storageKey ? this.state : s);
          } catch (e) { /* skip unparseable entries */ }
        }
      }
    } catch (e) { /* storage blocked */ }
    return states;
  }

  getAchievements() {
    return Object.values(this.achievements).map(ach => ({
      ...ach,
      unlocked: this.state.achievements.includes(ach.id)
    }));
  }

  /* ── LEADERBOARD ── */
  addToLeaderboard(playerName, score) {
    try {
      let leaderboard = this.getLeaderboard();

      leaderboard.push({
        name: playerName || 'Player',
        score: score,
        timestamp: new Date().toISOString(),
        gameCharacter: this.gameCharacter
      });

      leaderboard.sort((a, b) => b.score - a.score);
      leaderboard = leaderboard.slice(0, 50);

      localStorage.setItem(this.leaderboardKey, JSON.stringify(leaderboard));
      return leaderboard;
    } catch (e) {
      console.error('Failed to update leaderboard:', e);
      return [];
    }
  }

  getLeaderboard() {
    try {
      const stored = localStorage.getItem(this.leaderboardKey);
      return stored ? JSON.parse(stored) : [];
    } catch (e) {
      console.error('Failed to load leaderboard:', e);
      return [];
    }
  }

  /* ── SETTINGS ── */
  updateSetting(key, value) {
    this.state.settings[key] = value;
    this.saveState();
  }

  getSetting(key) {
    return this.state.settings[key];
  }

  /* ── UTILITY ── */
  // The displayed player level is the SITE-WIDE unified level from
  // player-profile.js (workshops + games + challenges, 100 XP/level).
  // this.state.level remains the per-game progression stat used by
  // per-game achievements (level10, masterGamer).
  unifiedLevel() {
    try {
      if (typeof playerProfile !== 'undefined' && playerProfile.getStats) {
        return playerProfile.getStats().level;
      }
    } catch (e) { /* fall back to per-game level */ }
    return this.state.level;
  }

  getStats() {
    return {
      score: this.state.score,
      highScore: this.state.highScore,
      level: this.unifiedLevel(),
      xp: this.state.xp,
      coins: this.state.coins,
      gamesPlayed: this.state.gamesPlayed,
      achievements: this.state.achievements.length,
      dailyPlayStreak: this.state.dailyPlayStreak,
      totalTime: this.formatTime(this.state.totalTime)
    };
  }

  formatTime(milliseconds) {
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) return `${hours}h ${minutes % 60}m`;
    if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
    return `${seconds}s`;
  }

  clearAllData() {
    localStorage.removeItem(this.storageKey);
    localStorage.removeItem(this.leaderboardKey);
    this.state = this.loadState() || {
      score: 0,
      highScore: 0,
      gamesPlayed: 0,
      totalTime: 0,
      level: 1,
      xp: 0,
      coins: 0,
      achievements: [],
      lastPlayed: null,
      dailyPlayStreak: 0,
      settings: {
        soundEnabled: true,
        musicEnabled: true,
        sfxVolume: 0.8,
        musicVolume: 0.5,
      }
    };
  }
}

/* ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
   UI COMPONENTS, Modal, Achievement Notifications, etc
   --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- */

class GameUI {
  static showAchievementNotification(achievement) {
    const notification = document.createElement('div');
    notification.className = 'achievement-notification';
    notification.innerHTML = `
      <div class="achievement-notification-content">
        <div class="achievement-notification-icon">${achievement.icon}</div>
        <div class="achievement-notification-text">
          <div class="achievement-notification-title">Achievement Unlocked!</div>
          <div class="achievement-notification-name">${achievement.name}</div>
        </div>
      </div>
    `;

    document.body.appendChild(notification);

    setTimeout(() => {
      notification.classList.add('show');
    }, 10);

    setTimeout(() => {
      notification.classList.remove('show');
      setTimeout(() => notification.remove(), 300);
    }, 3000);
  }

  static showScorePopup(score, x, y) {
    const popup = document.createElement('div');
    popup.className = 'score-popup';
    popup.textContent = `+${score}`;
    popup.style.left = x + 'px';
    popup.style.top = y + 'px';

    document.body.appendChild(popup);

    setTimeout(() => popup.remove(), 1000);
  }

  /* ── Game-over juice (shared by every game that opts in) ── */

  // Animate a final-score element counting from 0 to `to`. Respects
  // prefers-reduced-motion by snapping straight to the value.
  static countUp(el, to, duration = 750) {
    if (!el) return;
    to = Math.floor(to || 0);
    let reduced = false;
    try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    if (reduced || to <= 0) { el.textContent = to.toLocaleString(); return; }
    const start = performance.now();
    const frame = (t) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.floor(to * eased).toLocaleString();
      if (p < 1) requestAnimationFrame(frame);
      else el.textContent = to.toLocaleString();
    };
    el.textContent = '0';
    requestAnimationFrame(frame);
  }

  // Stamp a tiered rating under `afterEl`. tiers is ascending:
  // [[300, '🥉', 'Bronze'], [600, '🥈', 'Silver'], [900, '🥇', 'Gold']]
  static showMedal(afterEl, score, tiers) {
    try {
      if (!afterEl || !afterEl.parentNode) return;
      afterEl.parentNode.querySelectorAll('.gs-medal').forEach(m => m.remove());
      let got = null;
      (tiers || []).forEach(t => { if ((score || 0) >= t[0]) got = t; });
      if (!got) return;
      const d = document.createElement('div');
      d.className = 'gs-medal';
      d.innerHTML = '<span class="gs-medal-ic">' + got[1] + '</span> ' + got[2];
      afterEl.parentNode.insertBefore(d, afterEl.nextSibling);
    } catch (e) { /* decoration must never break game-over */ }
  }

  /* ── Auto-pause ──
     Endless/arcade games lose the run the moment the player context-switches.
     Register pause/resume and the engine handles the rest: fires on
     visibilitychange→hidden and shows a standard full-screen "tap to resume"
     overlay so there is always an explicit way back in. */
  static autoPause(handlers) {
    if (GameUI._autoPauseController) GameUI._autoPauseController.destroy();
    let overlay = null;
    let paused = false;
    function showResume() {
      if (overlay || typeof document === 'undefined' || !document.body) return;
      overlay = document.createElement('div');
      overlay.className = 'gs-resume';
      overlay.setAttribute('role', 'button');
      overlay.setAttribute('aria-label', 'Resume game');
      overlay.tabIndex = 0;
      overlay.innerHTML = '<div class="gs-resume-card"><b>⏸ Paused</b><span>Tap anywhere to resume</span></div>';
      overlay.addEventListener('click', resume);
      overlay.addEventListener('keydown', e => {
        if (['Enter', ' ', 'Escape'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); resume(); }
      });
      document.body.appendChild(overlay);
    }
    function pause() {
      if (paused) return true;
      let hid = false;
      try { hid = typeof handlers.pause === 'function' ? handlers.pause() : true; } catch (e) {}
      if (hid !== false) {
        paused = true;
        showResume();
        syncChrome();
      }
      return paused;
    }
    function resume() {
      if (!paused) return;
      if (overlay) { overlay.remove(); overlay = null; }
      try { if (typeof handlers.resume === 'function') handlers.resume(); } catch (e) {}
      paused = false;
      syncChrome();
    }
    // Keep the injected Arcade pause button honest when the game resumes from
    // its own overlay, not just from the shared control.
    function syncChrome() {
      if (typeof GameUI !== 'undefined' && GameUI.syncPauseChrome) GameUI.syncPauseChrome(paused);
    }
    function onVisibility() { if (document.visibilityState === 'hidden') pause(); }
    const controller = { pause, resume, toggle: () => paused ? resume() : pause(),
      get paused() { return paused; },
      destroy: () => { document.removeEventListener('visibilitychange', onVisibility); if (overlay) overlay.remove(); overlay = null; paused = false; document.documentElement.classList.remove('gs-paused'); }
    };
    GameUI._autoPauseController = controller;
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
      if (!GameUI._autoPauseEventBound) {
        document.addEventListener('gs-toggle-pause', function () {
          if (GameUI._autoPauseController) {
            GameUI._autoPauseController.toggle();
            return;
          }
          // Keep older standalone games compatible while they migrate to autoPause.
          const legacyToggle = window.togglePause || window.pauseGame || window.toggleLumoPause;
          if (typeof legacyToggle === 'function') legacyToggle();
        });
        GameUI._autoPauseEventBound = true;
      }
    }
    return controller;
  }

  /* Find a pause control the game already ships. The shared Arcade pause
     button delegates to it so every game pauses, even the ones that never
     registered autoPause. */
  static nativePauseControl() {
    if (typeof document === 'undefined') return null;
    return document.querySelector(
      '#pauseBtn,#pause,#pause-btn,.hud-pause-btn,[data-on="openPause"],' +
      '#btnPause,#gamePauseBtn'
    );
  }

  /* One pause path for the whole arcade:
       1. a registered autoPause controller (best: shows the resume overlay)
       2. an action the game registered with JVDSArcade.register({ pause })
       3. the game's own pause button (click it so its menu appears)
       4. a legacy global pause function
       5. a gs-toggle-pause event for any last listeners
     Returns true when paused, false when resumed, or null when the result
     cannot be known (native button / legacy function). */
  static togglePause() {
    const controller = GameUI._autoPauseController;
    if (controller) {
      controller.toggle();
      return controller.paused;
    }
    const instance = (typeof GameSystem !== 'undefined') ? GameSystem.lastInstance : null;
    const action = instance && instance.arcadeActions && instance.arcadeActions.pause;
    if (typeof action === 'function') {
      try { action(); } catch (e) {}
      return null;
    }
    // Explicit toggle functions the game exposes beat clicking its button,
    // because some buttons only open the menu and never close it.
    const legacy = (typeof window !== 'undefined') &&
      (window.togglePause || window.toggleLumoPause || window.__citadelTogglePause ||
       window.__rustfallTogglePause);
    if (typeof legacy === 'function') {
      try { legacy(); } catch (e) {}
      return null;
    }
    const native = GameUI.nativePauseControl();
    if (native) {
      try { native.click(); } catch (e) {}
      return null;
    }
    if (typeof document !== 'undefined') {
      document.dispatchEvent(new CustomEvent('gs-toggle-pause'));
    }
    return null;
  }

  /* Paint the shared pause control to match the real state. Called by
     autoPause and whenever a game's own Resume/Keep playing button is used. */
  static syncPauseChrome(paused) {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('gs-paused', !!paused);
    const b = document.getElementById('gs-pause-btn');
    if (!b) return;
    b.textContent = paused ? '▶' : '⏸';
    b.setAttribute('aria-label', paused ? 'Resume game' : 'Pause game');
    b.title = paused ? 'Resume' : 'Pause';
    b.setAttribute('aria-pressed', paused ? 'true' : 'false');
  }

  static updateHUD(stats) {
    const scoreEl = document.querySelector('[data-stat="score"]');
    if (scoreEl) scoreEl.textContent = stats.score;

    const coinsEl = document.querySelector('[data-stat="coins"]');
    if (coinsEl) coinsEl.textContent = stats.coins;

    const levelEl = document.querySelector('[data-stat="level"]');
    if (levelEl) levelEl.textContent = stats.level;
  }

  static showModal(title, content, buttons = []) {
    const modal = document.createElement('div');
    modal.className = 'modal-overlay open';

    let buttonsHTML = '';
    buttons.forEach(btn => {
      buttonsHTML += `<button class="btn btn-${btn.type || 'primary'}" data-action="${btn.action}">${btn.label}</button>`;
    });

    modal.innerHTML = `
      <div class="modal-content">
        <div class="modal-header">
          <div class="modal-title">${title}</div>
        </div>
        <div class="modal-body">${content}</div>
        <div class="modal-footer">${buttonsHTML}</div>
      </div>
    `;

    document.body.appendChild(modal);

    modal.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.action;
        modal.remove();
        if (window.onModalAction) {
          window.onModalAction(action);
        }
      });
    });

    return modal;
  }
}

/* ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
   SOUND MANAGER, Audio effects and music
   --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- */

class SoundManager {
  constructor(gameSystem) {
    this.gameSystem = gameSystem;
    this.audioContext = null;
  }

  playSound(frequency = 400, duration = 100, type = 'sine') {
    try { if (localStorage.getItem('jvds_sound') === '0') return; } catch (e) {}
    if (!this.gameSystem.getSetting('soundEnabled')) return;

    let sfxVolume = this.gameSystem.getSetting('sfxVolume');
    if (typeof sfxVolume !== 'number') sfxVolume = 0.8;
    if (sfxVolume <= 0) return;

    try {
      const audioContext = this.audioContext || new (window.AudioContext || window.webkitAudioContext)();
      this.audioContext = audioContext;

      // Browsers create contexts suspended until a user gesture; play calls
      // usually come from input handlers, so resuming here unblocks audio.
      if (audioContext.state === 'suspended') audioContext.resume();

      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.frequency.value = frequency;
      oscillator.type = type;

      gainNode.gain.setValueAtTime(0.3 * sfxVolume, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration / 1000);

      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + duration / 1000);
    } catch (e) {
      console.warn('Audio playback not available:', e);
    }
  }

  playSuccessSound() {
    this.playSound(800, 100);
    setTimeout(() => this.playSound(1000, 100), 100);
  }

  playErrorSound() {
    this.playSound(300, 100);
    setTimeout(() => this.playSound(200, 100), 100);
  }

  playPointSound() {
    this.playSound(600, 50);
  }
}

/* ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
   CSS STYLES FOR UI COMPONENTS
   --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- */

const GAME_UI_STYLES = `
.achievement-notification {
  position: fixed;
  top: 80px;
  left: 50%;
  transform: translateX(-50%);
  background: linear-gradient(135deg, rgba(52, 211, 153, 0.2), rgba(129, 140, 248, 0.2));
  border: 1px solid rgba(52, 211, 153, 0.4);
  border-radius: 12px;
  padding: 16px 20px;
  backdrop-filter: blur(8px);
  z-index: 300;
  opacity: 0;
  transform: translateX(-50%) translateY(-20px);
  transition: all 300ms cubic-bezier(0.4, 0, 0.2, 1);
  pointer-events: none;
  display: flex;
  gap: 12px;
  align-items: center;
}

.achievement-notification.show {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

.achievement-notification-icon {
  font-size: 2rem;
}

.achievement-notification-text {
  color: #fff;
}

.achievement-notification-title {
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  opacity: 0.7;
}

.achievement-notification-name {
  font-size: 1rem;
  font-weight: 700;
}

.score-popup {
  position: fixed;
  font-size: 1.5rem;
  font-weight: 800;
  color: #34D399;
  text-shadow: 0 0 10px rgba(52, 211, 153, 0.5);
  pointer-events: none;
  z-index: 200;
  animation: scorePopupFloat 1s ease-out forwards;
  font-family: 'Fredoka', cursive;
}

@keyframes scorePopupFloat {
  0% {
    opacity: 1;
    transform: translateY(0);
  }
  100% {
    opacity: 0;
    transform: translateY(-40px);
  }
}

.gs-medal {
  margin: 12px auto 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: linear-gradient(135deg, rgba(255,210,74,.16), rgba(255,160,0,.30));
  border: 1px solid rgba(255,210,74,.55);
  color: #ffd24a;
  font-weight: 800;
  font-size: .85rem;
  padding: 6px 15px;
  border-radius: 999px;
  animation: gsMedalIn .45s cubic-bezier(.2, 1.4, .4, 1);
}
.gs-medal-ic { font-size: 1.05rem; }

@keyframes gsMedalIn {
  from { transform: scale(.5); opacity: 0; }
  to   { transform: scale(1); opacity: 1; }
}

.gs-resume {
  position: fixed;
  inset: 0;
  z-index: 400;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(8, 10, 16, .82);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  cursor: pointer;
}
.gs-resume-card {
  text-align: center;
  color: #fff;
  font-family: 'Fredoka', 'Inter', sans-serif;
}
.gs-resume-card b {
  display: block;
  font-size: 2rem;
  margin-bottom: 8px;
}
.gs-resume-card span {
  font-family: 'Inter', sans-serif;
  font-size: .9rem;
  font-weight: 700;
  opacity: .75;
}
`;

// Inject styles on page load
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = GAME_UI_STYLES;
    document.head.appendChild(style);
  });
}

/* ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
   GLOBAL PROFILE BRIDGE, feeds gameplay into the unified
   player profile (player-profile.js) so every game counts
   toward global XP and quests.

   Awards (per game, capped per day so they can't be farmed):
   - session   +10 XP  once/day, spent 30s+ in a game
   - run       +15x/day, finished a run (recordGamePlay)
   - milestone +10 XP  5x/day, every 100 in-game XP earned
   - achievement +20 XP each, unlocked a per-game achievement

   player-profile.js is loaded automatically if the page didn't
   include it; awards earned before it loads are queued.
   --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- */
(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (typeof GameSystem === 'undefined') return;

  var scriptSrc = document.currentScript && document.currentScript.src;
  var profileSrc = scriptSrc
    ? scriptSrc.replace(/game-system\.js.*$/, 'player-profile.js')
    : '../player-profile.js';

  /* ------ Installed-app mode ------
     Marks <html> as soon as this script runs (still mid-<head>, before
     FOUC can happen) so CSS can drop marketing chrome that only makes
     sense when a game is reached by scrolling a search result, not when
     it's opened from inside the installed Arcade app. Scoped in
     game-system.css to the iframe-wrapper game pages (.game-frame-wrap);
     the other games never render .site-header/.guide-wrap, so this is a
     no-op there.

     window.__JVDS_APP is stamped into every page by sync-arcade.mjs's
     injectAppFlag() at bundle time -- the packaged app has no manifest
     (stripSiteChrome strips it, and Capacitor isn't a browser-installed
     PWA to begin with), so matchMedia('display-mode: standalone') can
     never come back true there; that check only covers the separate case
     of someone installing the *website itself* to their home screen. */
  var isStandaloneApp = window.__JVDS_APP === true ||
    window.matchMedia('(display-mode: standalone)').matches ||
    navigator.standalone === true;
  if (isStandaloneApp) document.documentElement.classList.add('arc-appmode');

  function profile() {
    // player-profile.js declares a top-level `const playerProfile`
    // (a global lexical binding, not a window property).
    try { return typeof playerProfile !== 'undefined' ? playerProfile : (window.playerProfile || null); }
    catch (e) { return window.playerProfile || null; }
  }

  /* ------ Daily caps (shared shape with tool-xp.js) ------ */
  /* ── Daily caps (shared shape with tool-xp.js) ── */
  // Sweep away the old phantom "global leaderboard" key (it was never real).
  try { localStorage.removeItem('jvds_global_leaderboard'); } catch (e) {}
  var CAP_PREFIX = 'jvds_gamexp_';
  function capKey() { return CAP_PREFIX + new Date().toDateString(); }
  function capData() {
    try { return JSON.parse(localStorage.getItem(capKey()) || '{}'); }
    catch (e) { return {}; }
  }
  function capCount(k) { return capData()[k] || 0; }
  function bumpCap(k) {
    var d = capData();
    d[k] = (d[k] || 0) + 1;
    try {
      // Prune cap records from previous days
      for (var i = localStorage.length - 1; i >= 0; i--) {
        var key = localStorage.key(i);
        if (key && key.indexOf(CAP_PREFIX) === 0 && key !== capKey()) localStorage.removeItem(key);
      }
      localStorage.setItem(capKey(), JSON.stringify(d));
    } catch (e) { /* storage full/blocked, XP still awarded */ }
  }

  /* ------ GA4 events ------
     Games never loaded ga4-analytics.js, so game_start/game_end/
     game_achievement had never once fired. Emitting from here covers all
     ~34 games with no per-game edits. Consent is handled centrally by
     analytics-loader.js (Consent Mode v2), so these are safe to call
     unconditionally. Param shapes mirror ga4-analytics.js. */
  function track(name, params) {
    if (typeof gtag !== 'function') return;
    try { gtag('event', name, params || {}); } catch (e) { /* never break gameplay */ }
    try {
      if (window.JVDSFunnel) {
        if (name === 'game_end') window.JVDSFunnel.complete({ surface: 'game', trigger: 'game_end' });
        else if (name === 'share_create') window.JVDSFunnel.share({ surface: 'game', trigger: 'share_create' });
      }
    } catch (e) { /* never break gameplay */ }
  }

  /* ------ XP toast ------ */
  var _xpToastQueue = [], _xpToastBusy = false;
  function _showXPToastVisual(text){
    if (!document.body) return;
    var t = document.createElement('div');
    t.className = 'jvds-xp-toast';
    t.setAttribute('role', 'status');
    t.setAttribute('aria-live', 'polite');
    t.setAttribute('aria-atomic', 'true');
    t.textContent = text;
    t.style.cssText =
      'position:fixed;top:calc(env(safe-area-inset-top,0px) + 10px);left:50%;transform:translateX(-50%) translateY(-12px);' +
      'background:rgba(20,16,40,.92);color:#fff;border:1px solid rgba(167,131,206,.5);' +
      'padding:7px 16px;border-radius:999px;font:700 .74rem/1.2 Inter,sans-serif;' +
      'box-shadow:0 6px 18px rgba(0,0,0,.35);z-index:99998;pointer-events:none;' +
      'opacity:0;transition:opacity .3s,transform .3s;max-width:92vw;text-align:center;';
    document.body.appendChild(t);
    requestAnimationFrame(function () {
      t.style.opacity = '1';
      t.style.transform = 'translateX(-50%) translateY(0)';
    });
    setTimeout(function () {
      t.style.opacity = '0';
      t.style.transform = 'translateX(-50%) translateY(-12px)';
      setTimeout(function () { t.remove(); _xpToastBusy = false; _drainXPToast(); }, 350);
    }, 3000);
  }
  function _drainXPToast(){
    if (_xpToastBusy || !_xpToastQueue.length) return;
    _xpToastBusy = true;
    var msg = _xpToastQueue.shift();
    try { if (window.JVDS && window.JVDS.announce) window.JVDS.announce(msg); } catch(e){}
    _showXPToastVisual(msg);
  }
  function showXPToast(text) {
    if (!text) return;
    _xpToastQueue.push(String(text));
    _drainXPToast();
  }

  /* ------ Score sharing (viral loop) ------
     When a player sets a new personal best during a session, offer a
     dismissible chip that shares their score. Uses the native share sheet
     on mobile (navigator.share) and falls back to clipboard copy. The
     shared link points at the game's own page, which has a real OG card,
     so every share becomes a preview-rich invitation back to the game.
     One global hook on recordGamePlay; no per-game code needed. */
  var sessionPeak = {}; // gameId -> best score at/of this session (baseline = pre-session high)
  var chipUp = false;

  function gameShareUrl() {
    var c = document.querySelector('link[rel="canonical"]');
    if (c && c.href) return c.href.split('#')[0];
    return location.origin + location.pathname;
  }

  function fmtScore(n) {
    n = Math.floor(n || 0);
    try { return n.toLocaleString(); } catch (e) { return '' + n; }
  }

  function shareScore(gameName, score, url) {
    var text = '🏆 I scored ' + fmtScore(score) + ' in ' + gameName +
               ' on JVDesignStudio! Think you can beat it?';
    if (navigator.share) {
      navigator.share({ title: gameName + ' | JVDesignStudio', text: text, url: url })
        .catch(function () { /* user cancelled or share unavailable */ });
      return;
    }
    var payload = text + ' ' + url;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(payload)
        .then(function () { showXPToast('📋 Score copied, paste it anywhere!'); })
        .catch(function () { showXPToast(payload); });
    } else {
      showXPToast(payload);
    }
  }

  // Public: a game can call window.jvdsShareScore() from its own game-over
  // UI. Optional scoreOverride shares that exact number; otherwise the best
  // known score for the active game is used.
  window.jvdsShareScore = function (scoreOverride) {
    var inst = (typeof GameSystem !== 'undefined') ? GameSystem.lastInstance : null;
    var name = (inst && inst.gameName) || document.title.replace(/\s*[|\-\u2013\u2014].*$/, '').trim() || 'this game';
    var best = scoreOverride;
    if (best == null) {
      var s = inst ? inst.state : null;
      best = Math.max((s && s.highScore) || 0, window.__gsBestRun || 0, (s && s.score) || 0);
    }
    shareScore(name, best, gameShareUrl());
  };

  var chipStylesReady = false;
  function ensureChipStyles() {
    if (chipStylesReady || !document.head) return;
    chipStylesReady = true;
    var st = document.createElement('style');
    // Resting state is fully visible with NO entrance animation. CSS
    // animations/transitions freeze at frame 0 in backgrounded tabs, which
    // would hold the chip invisible; a static style is reliable everywhere.
    st.textContent =
      '.jvds-share-chip{position:fixed;bottom:76px;left:50%;transform:translateX(-50%);' +
      'display:flex;align-items:center;gap:12px;z-index:99999;opacity:1;' +
      'background:linear-gradient(135deg,#f5c842,#e6a817);color:#2a1e05;' +
      'padding:12px 14px 12px 18px;border-radius:16px;font:700 .9rem/1.2 Nunito,Inter,sans-serif;' +
      'box-shadow:0 12px 34px rgba(0,0,0,.4);max-width:92vw}' +
      '.jvds-share-chip button{font-family:Nunito,Inter,sans-serif}';
    document.head.appendChild(st);
  }

  function showShareChip(gameName, score, url) {
    if (!document.body || chipUp) return;
    chipUp = true;
    ensureChipStyles();
    // Resting state is visible; entrance is a CSS animation. This avoids any
    // deferred JS style toggle (rAF/setTimeout are throttled in backgrounded
    // tabs), so the chip can never get stuck invisible.
    var chip = document.createElement('div');
    chip.className = 'jvds-share-chip';
    chip.setAttribute('role', 'dialog');
    chip.setAttribute('aria-label', 'Share your score');
    var label = document.createElement('span');
    label.innerHTML = '🏆 New best: ' + fmtScore(score) +
      '<br><span style="font-weight:600;opacity:.75;font-size:.78rem">Share your score</span>';
    var shareBtn = document.createElement('button');
    shareBtn.textContent = navigator.share ? 'Share' : 'Copy';
    shareBtn.style.cssText =
      'background:#2a1e05;color:#f5c842;border:none;padding:9px 16px;border-radius:10px;' +
      'font-weight:700;font-size:.85rem;cursor:pointer;flex:none;';
    var closeBtn = document.createElement('button');
    closeBtn.setAttribute('aria-label', 'Dismiss');
    closeBtn.textContent = '✕';
    closeBtn.style.cssText =
      'background:transparent;border:none;color:#2a1e05;font-size:1rem;cursor:pointer;opacity:.6;flex:none;padding:4px;';
    var hide = function () {
      if (!chipUp) return;
      // Inline style change (not a deferred callback) so hide is reliable too.
      chip.style.transition = 'opacity .28s,transform .28s';
      chip.style.opacity = '0';
      chip.style.transform = 'translateX(-50%) translateY(22px)';
      setTimeout(function () { chip.remove(); chipUp = false; }, 300);
      chipUp = false;
    };
    shareBtn.onclick = function () { shareScore(gameName, score, url); hide(); };
    closeBtn.onclick = hide;
    chip.appendChild(label);
    chip.appendChild(shareBtn);
    chip.appendChild(closeBtn);
    document.body.appendChild(chip);
    setTimeout(hide, 9000);
  }

  // Public: for games with no discrete "run" to hook recordGamePlay into
  // (idle/incremental games, where recordGamePlay only fires on tab-close
  // and would be too late for this chip to ever be seen), the game itself
  // decides when a share-worthy moment happened and calls this directly.
  // No XP/analytics side effects, unlike recordGamePlay, so it's safe to
  // call as often as the game likes; showShareChip's own chipUp guard and
  // maybePromptShare's sessionPeak check keep it from spamming.
  window.jvdsCheckNewBest = function () {
    var inst = (typeof GameSystem !== 'undefined') ? GameSystem.lastInstance : null;
    maybePromptShare(inst);
  };

  // Called on run-finish. Shows the chip only when the finished run beat the
  // best score seen since the page opened (a real new record, not the stored
  // all-time high loaded at startup), so it never nags on ordinary runs.
  function maybePromptShare(inst) {
    try {
      if (!inst || !inst.gameId) return;
      var s = inst.state || {};
      var best = Math.max(s.highScore || 0, window.__gsBestRun || 0, s.score || 0);
      if (best <= 0) return;
      var prev = sessionPeak[inst.gameId];
      if (prev == null) prev = 0;
      if (best > prev) {
        sessionPeak[inst.gameId] = best;
        setTimeout(function () { showShareChip(inst.gameName, best, gameShareUrl()); }, 2500); // delay: let game-over celebrations land first
      }
    } catch (e) { /* sharing must never break game-over */ }
  }

  /* ------ Award queue (flushed once the profile is available) ------ */
  /* ── Challenge progress suffix (daily + weekly) ──
     The hub's retention loop, echoed at the moment a run ends: every
     game-over toast now carries "Today 2/3 - Week 8/15" so players can
     see their challenges filling up without leaving the game. Reads via the
     DailyChallenge/WeeklyChallenge helpers when present (auto-loaded below);
     silently empty otherwise. */
  function challengeSuffix() {
    var bits = [];
    try {
      if (window.DailyChallenge) {
        var d = window.DailyChallenge.progress();
        bits.push('Today ' + Math.min(d.current, d.goal) + '/' + d.goal + (d.done ? ' ok' : ''));
      }
    } catch (e) { /* optional */ }
    try {
      if (window.WeeklyChallenge) {
        var w = window.WeeklyChallenge.progress();
        bits.push('Week ' + Math.min(w.current, w.goal) + '/' + w.goal + (w.done ? ' ok' : ''));
      }
    } catch (e) { /* optional */ }
    return bits.length ? '  \u2022 ' + bits.join(' \u00B7 ') : '';
  }

  var pending = [];
  var syncers = {}; // gameId -> GameSystem instance (session XP, flush-on-hide)

  function grant(xp, source, label) {
    var p = profile();
    if (!p) return;
    var result = p.addXP(xp, source);
    showXPToast('+' + xp + ' XP, ' + label);
    if (result && result.levelUp) {
      setTimeout(function () { showXPToast('🎉 Level ' + result.newLevel + '!'); }, 1200);
    }
  }

  function award(gameId, action, xp, maxPerDay, label) {
    var k = gameId + ':' + action;
    if (maxPerDay && capCount(k) >= maxPerDay) return;
    var run = function () { grant(xp, 'game:' + gameId + ':' + action, label); };
    if (profile()) {
      bumpCap(k);
      run();
    } else {
      pending.push({ key: k, maxPerDay: maxPerDay, run: run });
    }
  }

  function flushPending() {
    if (!profile()) return;
    var jobs = pending.splice(0);
    jobs.forEach(function (job) {
      if (job.maxPerDay && capCount(job.key) >= job.maxPerDay) return;
      bumpCap(job.key);
      job.run();
    });
  }

  /* ------ Load player-profile.js if the page didn't include it ------ */
  // Load daily-challenge.js / weekly-challenge.js if the page didn't include
  // them , same directory as this engine , so run-end toasts can surface
  // challenge progress inside every game with no per-game script tags.
  function ensureChallengeScripts() {
    if (!scriptSrc) return;
    ['daily-challenge', 'weekly-challenge'].forEach(function (name) {
      if (document.querySelector('script[src*="' + name + '"]')) return;
      var s = document.createElement('script');
      s.src = scriptSrc.replace(/game-system\.js.*$/, name + '.js');
      s.onerror = function () { /* challenges are optional sugar */ };
      (document.head || document.documentElement).appendChild(s);
    });
  }

  function ensureProfileLoaded() {
    if (profile()) { flushPending(); return; }
    if (document.querySelector('script[src*="player-profile"]')) {
      // Included but not executed yet, flush when the page finishes loading
      window.addEventListener('load', flushPending);
      return;
    }
    var s = document.createElement('script');
    s.src = profileSrc;
    s.onload = flushPending;
    (document.head || document.documentElement).appendChild(s);
  }
  // Play -> Create bridge: show the game's "Learn how" link on the game page.
  function ensureLearnScript() {
    if (window.__JVDS_GAME_LEARN__) return;
    if (document.querySelector('script[src*="game-learn"]')) return;
    var base = scriptSrc ? scriptSrc.replace(/game-system\.js.*$/, 'game-learn.js') : '/game-learn.js';
    var s = document.createElement('script');
    s.src = base;
    s.onerror = function () { /* the bridge is optional */ };
    (document.head || document.documentElement).appendChild(s);
  }
  ensureChallengeScripts();
  ensureLearnScript();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ensureProfileLoaded);
  } else {
    ensureProfileLoaded();
  }

  /* ------ Hook GameSystem ------ */

  // Session XP: loadState runs inside the constructor, after gameId is set
  var sessionTimers = {};
  var origLoadState = GameSystem.prototype.loadState;
  GameSystem.prototype.loadState = function () {
    if (this.gameId && !syncers[this.gameId]) {
      syncers[this.gameId] = this;
      var gameId = this.gameId, gameName = this.gameName;
      sessionTimers[gameId] = setTimeout(function () {
        award(gameId, 'session', 10, 1, 'Playing ' + gameName);
      }, 30000);
    }
    var st = origLoadState.apply(this, arguments);
    // Baseline the share prompt at the pre-session high, so only records
    // beaten during this visit trigger the "new best" chip.
    if (this.gameId && sessionPeak[this.gameId] == null) {
      sessionPeak[this.gameId] = (st && st.highScore) || 0;
      track('game_start', {
        game_id: this.gameId,
        game_name: this.gameName,
        returning_player: !!(st && st.gamesPlayed > 0),
        high_score: (st && st.highScore) || 0
      });
    }
    return st;
  };

  // Run finished
  var origRecord = GameSystem.prototype.recordGamePlay;
  GameSystem.prototype.recordGamePlay = function () {
    // Capture before origRecord resets _runStart, so we can report run length.
    var startedAt = this._runStart;
    var r = origRecord.apply(this, arguments);
    if (!r) return r; // debounced duplicate (see recordGamePlay's own guard) --- no XP/analytics
    award(this.gameId, 'run', 15, 5,
      this.gameName + ', run finished' + challengeSuffix());

    // Best-run bridge: a large group of games report their best via
    // window.__gsBestRun instead of calling addScore(), which left
    // state.highScore , and the Arcade hub's best-scores list , stuck at
    // zero for all of them. Mirror an all-time-best through here so every
    // game shows up in the hub regardless of how it reports scores.
    try {
      var bestRun = Math.floor(window.__gsBestRun || 0);
      if (bestRun > (this.state.highScore || 0)) {
        this.state.highScore = bestRun;
        this.checkHighScoreAchievement();
        this.saveState();
      }
    } catch (e) { /* never block run recording */ }

    var secs = 0;
    if (typeof startedAt === 'number') {
      secs = Math.round((Date.now() - startedAt) / 1000);
      if (!(secs >= 0 && secs < 21600)) secs = 0; // ignore implausible runs
    }
    var best = Math.max((this.state && this.state.highScore) || 0, window.__gsBestRun || 0);
    track('game_end', {
      game_id: this.gameId,
      game_name: this.gameName,
      score: Math.floor((this.state && this.state.score) || 0),
      high_score: Math.floor(best),
      games_played: (this.state && this.state.gamesPlayed) || 0,
      time_spent_seconds: secs
    });
    // Defer briefly so games that write __gsBestRun right after recordGamePlay
    // are reflected before we decide whether it's a new best.
    var self = this;
    setTimeout(function () { maybePromptShare(self); }, 60);
    return r;
  };

  // Per-game achievement ids that were never registered via defineAchievements()
  // (e.g. custom trackScore() tiers like 'score100') still deserve a real toast
  // instead of the generic "Achievement unlocked!" --- turn the id itself into
  // a readable label: 'firstQuestion' -> 'First Question', 'score100' -> 'Score 100'.
  function prettifyAchievementId(id) {
    var s = String(id || '')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/([a-zA-Z])(\d)/g, '$1 $2')
      .replace(/(\d)([a-zA-Z])/g, '$1 $2');
    s = s.charAt(0).toUpperCase() + s.slice(1);
    return s + '!';
  }

  // Per-game achievements mirror to global XP
  var origUnlock = GameSystem.prototype.unlockAchievement;
  GameSystem.prototype.unlockAchievement = function (achievementId) {
    var unlocked = origUnlock.apply(this, arguments);
    if (unlocked) {
      var ach = this.achievements && this.achievements[achievementId];
      var name = (ach && ach.name) || prettifyAchievementId(achievementId);
      award(this.gameId, 'ach:' + achievementId, 20, 1, name);
      track('game_achievement', {
        game_id: this.gameId,
        game_name: this.gameName,
        achievement_id: achievementId,
        achievement_name: name
      });
    }
    return unlocked;
  };

  // In-game XP milestones: every 100 per-game XP --- +10 global XP
  var origAddXP = GameSystem.prototype.addXP;
  GameSystem.prototype.addXP = function (amount) {
    var r = origAddXP.apply(this, arguments);
    if (amount > 0) {
      this._bridgeXPAcc = (this._bridgeXPAcc || 0) + amount;
      while (this._bridgeXPAcc >= 100) {
        this._bridgeXPAcc -= 100;
        award(this.gameId, 'milestone', 10, 5, this.gameName + ', score milestone!');
      }
    }
    return r;
  };

  /* ------ Reliable persistence ------
     beforeunload (used by ~29 games) is unreliable on mobile: browsers
     discard backgrounded tabs and fire it inconsistently on app-switch.
     Flush every active GameSystem when the page is hidden or unloaded so
     score/high-score/XP/achievements survive. saveState is idempotent, so
     firing on both events (and repeatedly) is harmless. All games benefit
     without any per-game changes. */
  function flushAllState() {
    for (var id in syncers) {
      try { syncers[id].saveState(); } catch (e) {}
    }
    var p = profile();
    if (p) { try { p.saveProfile(); } catch (e) {} }
  }
  // pagehide is the reliable "leaving" signal (incl. bfcache); visibilitychange
  // ---hidden is the one mobile actually delivers on app-switch/tab-discard.
  window.addEventListener('pagehide', flushAllState);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') flushAllState();
  });

  /* ------ Auto fullscreen toggle ------
     Most games never wired the Fullscreen API, so tapping into them from the
     Arcade just opened a normal page instead of filling the screen. Inject a
     floating toggle for every page that loads this engine, unless the page
     already ships its own (dungeon-delve, echo_fruit_catch). */
  function initFullscreenToggle() {
    // dungeon-delve.html and echo_fruit_catch.html ship their own toggle
    // under different ids/fn names --- don't double up on those two.
    if (document.getElementById('btn-fullscreen') || document.getElementById('fsToggleBtn') ||
        window.toggleFullscreen || window.toggleFS) return;
    // Iframe-wrapper game pages (e.g. critter-whack-page.html) embed the
    // actual game in a `.game-frame-wrap` box below a marketing header ---
    // fullscreening the whole document there would just blow up the hero
    // text and footer around a small iframe, so fullscreen that box instead.
    var target = document.querySelector('.game-frame-wrap') || document.documentElement;
    var request = target.requestFullscreen || target.webkitRequestFullscreen || target.msRequestFullscreen;
    if (!request) return;

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'gs-fullscreen-btn';
    btn.setAttribute('aria-label', 'Enter fullscreen');
    btn.textContent = '⛶';
    btn.addEventListener('click', function () {
      var isFs = document.fullscreenElement || document.webkitFullscreenElement;
      if (!isFs) {
        (target.requestFullscreen || target.webkitRequestFullscreen || target.msRequestFullscreen).call(target);
      } else {
        (document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen).call(document);
      }
    });
    ['fullscreenchange', 'webkitfullscreenchange', 'msfullscreenchange'].forEach(function (ev) {
      document.addEventListener(ev, function () {
        var isFs = document.fullscreenElement || document.webkitFullscreenElement;
        btn.textContent = isFs ? '✕' : '⛶';
        btn.setAttribute('aria-label', isFs ? 'Exit fullscreen' : 'Enter fullscreen');
      });
    });
    (target === document.documentElement ? document.body : target).appendChild(btn);
  }
  // Universal mute + pause chrome (audit §09/13 , only 10/34 had mute, 13/34 pause). Injected once via game-system.js which loads on 43 pages, so 24 games get fixed at once without per-game edits. Uses existing SoundManager + GameUI.autoPause.
  function initMutePauseChrome(){
    if(document.getElementById('gs-mute-btn') || document.getElementById('gs-pause-btn')) return;
    var bar=document.createElement('div');
    bar.id='gs-controls';
    bar.style.cssText='position:fixed;top:72px;right:12px;z-index:9998;display:flex;gap:6px';
    var mkBtn=function(id, label, title){
      var b=document.createElement('button');
      b.type='button'; b.id=id; b.setAttribute('aria-label',title); b.title=title;
      b.textContent=label;
      b.style.cssText='width:44px;height:44px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.55);backdrop-filter:blur(8px);color:white;font-size:1.1rem;cursor:pointer;display:grid;place-items:center';
      b.addEventListener('click',function(){
        if(id==='gs-mute-btn'){
          var muted=localStorage.getItem('jvds_sound')==='0';
          localStorage.setItem('jvds_sound', muted?'1':'0');
          b.textContent=muted?'🔊':'🔇';
          b.setAttribute('aria-label', muted?'Mute':'Unmute');
          try{ if(window.GameSystem&&GameSystem.lastInstance) GameSystem.lastInstance.updateSetting('soundEnabled', muted); }catch(e){}
          if(window.JVDS) JVDS.announce(muted?'Sound on':'Sound off');
        } else {
          // Pause everything through the one shared path: autoPause, a
          // registered action, or the game's own pause button.
          var wasPaused = document.documentElement.classList.contains('gs-paused');
          var nowPaused = GameUI.togglePause();
          if (nowPaused === null) nowPaused = !wasPaused;
          GameUI.syncPauseChrome(!!nowPaused);
          if(window.JVDS) JVDS.announce(nowPaused ? 'Game paused' : 'Game resumed');
        }
      });
      return b;
    };
    var muted=localStorage.getItem('jvds_sound')==='0';
    var mute=mkBtn('gs-mute-btn', muted?'🔇':'🔊', muted?'Unmute':'Mute');
    var pause=mkBtn('gs-pause-btn', '⏸', 'Pause');
    pause.setAttribute('aria-pressed', 'false');
    // Haptics toggle if supported
    var canHaptic='vibrate' in navigator;
    var hapticBtn=null;
    if(canHaptic){
      hapticBtn=mkBtn('gs-haptic-btn','📳','Toggle haptics');
      var arcHaptic=localStorage.getItem('jvds_arc_haptics');
      var hOn=arcHaptic!=null?arcHaptic!=='0':localStorage.getItem('jvds_haptic')!=='0';
      hapticBtn.textContent=hOn?'📳':'📴';
      hapticBtn.addEventListener('click',function(){
        var on=arcHaptic!=null?localStorage.getItem('jvds_arc_haptics')!=='0':localStorage.getItem('jvds_haptic')!=='0';
        arcHaptic=on?'0':'1';
        localStorage.setItem('jvds_arc_haptics', on?'0':'1');
        localStorage.setItem('jvds_haptic', on?'0':'1');
        hapticBtn.textContent=on?'📴':'📳';
        if(window.JVDS) JVDS.announce(on?'Haptics off':'Haptics on');
        if(on&&navigator.vibrate) navigator.vibrate(20);
      });
    }
    bar.appendChild(mute); bar.appendChild(pause); if(hapticBtn) bar.appendChild(hapticBtn);
    document.body.appendChild(bar);
    // Games resume from their own overlay ("Resume", "Keep playing"). When
    // they do, keep the shared button from staying stuck on "Resume".
    document.addEventListener('click', function(e){
      var t=e.target;
      if(!t||typeof t.closest!=='function') return;
      var surface=t.closest('#pauseOverlay,#pauseScreen,#pause-overlay,#citadel-pause-overlay,.pause-overlay,.pause-screen,.gs-resume');
      if(!surface) return;
      var resumeControl=t.closest('[data-on="closePause"],[data-on="resumeFromPause"],[data-on="HG.resumeFromPause"],.pause-resume,#citadel-resume,#resumeBtn,#pauseResume,#pauseResumeBtn,#pause-resume');
      if(resumeControl){ GameUI.syncPauseChrome(false); return; }
      var label=(t.textContent||'').replace(/\s+/g,' ').trim();
      if(t.matches('button,[role="button"],a') && /\b(resume|keep playing|continue|back|got it|close)\b/i.test(label)){
        GameUI.syncPauseChrome(false);
      }
    }, true);
    // The bar is fixed at top-right; on phones that overlapped the lifecycle
    // (intro / game over) title. Hide it while a lifecycle screen is showing
    // and bring it back once gameplay is on screen.
    var queued=false;
    var syncChrome=function(){
      var screens=document.querySelectorAll('.arcade-lifecycle-screen');
      var showing=false;
      for(var i=0;i<screens.length;i++){
        var el=screens[i];
        if(el.classList.contains('hidden')||el.hasAttribute('hidden')) continue;
        if(getComputedStyle(el).display!=='none'){ showing=true; break; }
      }
      bar.style.display=showing?'none':'flex';
    };
    if(window.MutationObserver){
      var obs=new MutationObserver(function(){
        if(queued) return; queued=true;
        requestAnimationFrame(function(){ queued=false; syncChrome(); });
      });
      setTimeout(function(){ obs.observe(document.body,{subtree:true,attributes:true,attributeFilter:['class','style','hidden']}); syncChrome(); },0);
    } else { setTimeout(syncChrome,0); }
    // Hide on tiny learners pages where controls would confuse? Keep visible but respect reduced-motion
    try{ if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) bar.style.opacity='.9'; }catch(e){}
  }
  function initArcadeMenu(){
    if(document.getElementById('arcade-menu')) return;
    var game=GameSystem.lastInstance;
    document.body.classList.add('arcade-game-page');
    // Give common legacy lifecycle screens one shared styling hook. Their
    // contents remain game-specific, but their presentation is now unified.
    ['#startModal','#startScreen','#menu','#screen-start','#screen-gameover','#gameover','#overModal','#endScreen','#screen-dead'].forEach(function(selector){
      document.querySelectorAll(selector).forEach(function(el){ el.classList.add('arcade-lifecycle-screen'); });
    });
    function button(selectors){
      for(var i=0;i<selectors.length;i++){
        var el=document.querySelector(selectors[i]);
        if(el) return el;
      }
      return null;
    }
    // Register existing game controls behind the shared contract while older
    // games are migrated. New games should call JVDSArcade.register directly.
    var legacy={};
    var restart=button(['#againBtn','#btnAgain','#btnRetry','#retry-btn','#play-again','#go-restart','#sc-continue']);
    var start=button(['#startBtn','#btnStart','#play-btn','#modalBtn','#start-game']);
    var sound=button(['#muteBtn','#sndBtn','#sound-toggle','#audio-toggle','#sfx-btn']);
    var help=button(['#helpBtn','#btnHelp','#howto-btn','#howToHeader']);
    if(restart) legacy.restart=function(){ restart.click(); };
    if(start) legacy.start=function(){ start.click(); };
    if(sound) legacy.sound=function(){ sound.click(); };
    if(help) legacy.help=function(){ help.click(); };
    if(game) Object.keys(legacy).forEach(function(name){
      if(!game.arcadeActions[name]) game.registerArcadeActions({[name]:legacy[name]});
    });
    var root=document.createElement('div');
    root.id='arcade-menu'; root.className='arcade-menu';
    root.innerHTML='<a class="arcade-menu-brand" href="../arcade.html">JVDS <span>ARCADE</span></a>'+
      '<button class="arcade-menu-trigger" type="button" aria-expanded="false" aria-controls="arcade-menu-panel">☰ Menu</button>'+
      '<div class="arcade-menu-panel" id="arcade-menu-panel" hidden role="menu">'+
        '<div class="arcade-menu-title">'+(game ? game.gameName : document.title.split('|')[0].trim())+'</div>'+
        '<button type="button" data-arcade-action="pause" role="menuitem">⏸ Pause / Resume</button>'+
        '<button type="button" data-arcade-action="restart" role="menuitem">↻ Restart run</button>'+ 
        '<button type="button" data-arcade-action="sound" role="menuitem">🔊 Sound</button>'+ 
        '<button type="button" data-arcade-action="help" role="menuitem">? How to play</button>'+ 
        '<button type="button" data-arcade-action="fullscreen" role="menuitem">⛶ Fullscreen</button>'+ 
        '<button type="button" data-arcade-action="share" role="menuitem">↗ Share game</button>'+
        '<a href="../me.html" role="menuitem">★ My Studio</a>'+
        '<a href="../arcade.html" role="menuitem">← Back to Arcade</a>'+ 
      '</div>';
    document.body.appendChild(root);
    var trigger=root.querySelector('.arcade-menu-trigger'), panel=root.querySelector('.arcade-menu-panel');
    if(!game) root.querySelectorAll('[data-arcade-action="pause"],[data-arcade-action="restart"],[data-arcade-action="sound"],[data-arcade-action="help"]').forEach(function(item){ item.hidden=true; });
    function close(){ trigger.setAttribute('aria-expanded','false'); panel.hidden=true; }
    trigger.addEventListener('click',function(){ var open=trigger.getAttribute('aria-expanded')==='true'; trigger.setAttribute('aria-expanded',String(!open)); panel.hidden=open; });
    document.addEventListener('keydown',function(e){
      if(e.key==='Escape') close();
      if((e.key==='m'||e.key==='M') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement && document.activeElement.tagName)){
        var open=trigger.getAttribute('aria-expanded')==='true'; trigger.setAttribute('aria-expanded',String(!open)); panel.hidden=open;
      }
    });
    root.addEventListener('click',function(e){
      var action=e.target.closest('[data-arcade-action]'); if(!action) return;
      var game=GameSystem.lastInstance, custom=game && game.arcadeActions && game.arcadeActions[action.dataset.arcadeAction];
      if(typeof custom==='function') { custom(); close(); return; }
      if(action.dataset.arcadeAction==='pause') GameUI.togglePause();
      if(action.dataset.arcadeAction==='sound') { var sound=document.getElementById('gs-mute-btn')||document.getElementById('muteBtn'); if(sound) sound.click(); }
      if(action.dataset.arcadeAction==='fullscreen') { var fs=document.getElementById('btn-fullscreen')||document.getElementById('fsToggleBtn'); if(fs) fs.click(); else if(document.documentElement.requestFullscreen) document.documentElement.requestFullscreen(); }
      if(action.dataset.arcadeAction==='share') {
        var shareData={title:document.title, text:'Play '+(game ? game.gameName : document.title.split('|')[0].trim())+' on JVDS Arcade', url:window.location.href};
        if(navigator.share) navigator.share(shareData).catch(function(){});
        else if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(window.location.href).then(function(){
           if(window.JVDS && window.JVDS.announce) window.JVDS.announce('Game link copied to clipboard.');
           else { var announce=document.getElementById('jvds-announce'); if(announce) announce.textContent='Game link copied to clipboard.'; }
         }).catch(function(){});
        else window.prompt('Copy this game link:',window.location.href);
      }
      if(action.dataset.arcadeAction==='restart') {
        var restart=window.restartGame||window.startGame2||window.startGame;
        if(typeof restart==='function') restart();
        else { var again=document.getElementById('againBtn')||document.getElementById('retry-btn')||document.getElementById('btnRetry'); if(again) again.click(); }
      }
      close();
    });
    document.addEventListener('click',function(e){ if(!root.contains(e.target)) close(); });
  }
  /* ------ Error boundary (A346) ------
     Every game (inline + iframe-wrapper) must never leave a blank screen or
     forever spinner if the game fails to initialise. A shared 10s timeout
     + global error hook covers both cases with one friendly fallback. */
  function initErrorBoundary(){
    if(document.getElementById('gs-error-boundary')) return;
    var triggered=false;
    var overlay=document.createElement('div');
    overlay.id='gs-error-boundary';
    overlay.setAttribute('role','alert');
    overlay.setAttribute('aria-live','assertive');
    overlay.hidden=true;
    overlay.innerHTML='<div class="gs-error-card"><div class="gs-error-icon">⚠️</div><h2 class="gs-error-title">Game failed to load</h2><p class="gs-error-text">Something went wrong. Check your connection and try again.</p><button type="button" class="gs-error-retry" onclick="location.reload()">↻ Reload game</button><a href="/arcade.html" class="gs-error-link">← Back to Arcade</a></div>';
    function show(){
      if(!triggered) return;
      if(!overlay.hidden) return;
      overlay.hidden=false;
      overlay.style.display='flex';
    }
    function trigger(reason){
      triggered=true;
      try{ console.warn('[GS error-boundary]',reason); }catch(e){}
      show();
    }
    window.addEventListener('error', function(e){ trigger(e && e.message || 'window error'); });
    window.addEventListener('unhandledrejection', function(e){
      var r = e && e.reason;
      var msg = (r && (r.message || String(r))) || '';
      if(msg.indexOf('ServiceWorker') !== -1 || msg.indexOf('service worker') !== -1 || msg.indexOf('sw.js') !== -1) return;
      trigger(r || 'unhandled rejection');
    });
    // iframe load failure
    document.addEventListener('error', function(e){
      var t=e.target;
      if(t && t.tagName==='IFRAME') trigger('iframe load error');
    }, true);
    // 10s timeout: if error flag set OR game never signalled ready, show
    var ready=false;
    function markReady(){ ready=true; }
    window.addEventListener('load', function(){ setTimeout(markReady, 500); });
    // Games that use GameSystem signal ready when instance created
    var checkReady = setInterval(function(){
      if(GameSystem && GameSystem.lastInstance) ready=true;
      var hasBoard = !!document.querySelector('#board, #game, canvas, .board-wrap, .game-frame-wrap iframe, #gameCanvas, #boardEl');
      if(hasBoard) {
        var el=document.querySelector('#board, #game, canvas, .board-wrap, .game-frame-wrap iframe, #gameCanvas, #boardEl');
        if(el && (el.children.length>0 || el.tagName==='CANVAS' || el.tagName==='IFRAME')) ready=true;
      }
    }, 800);
    setTimeout(function(){
      clearInterval(checkReady);
      if(!ready) trigger('timeout 10s no ready signal');
      else if(triggered) show();
    }, 10000);
    // expose for per-game manual dismiss/signal
    window.JVDSGameReady = markReady;
    window.JVDSErrorBoundary = { trigger: trigger, overlay: overlay };
    document.body.appendChild(overlay);
  }
  /* ------ Offline indicator ------
     Shows a slim banner at the top of every game page when the device
     goes offline, so players on school WiFi know their progress is
     local-only until reconnection. Auto-dismisses when back online. */
  function initOfflineIndicator() {
    if (typeof navigator === 'undefined' || document.getElementById('gs-offline')) return;
    var bar = null;
    function show() {
      if (bar) return;
      bar = document.createElement('div');
      bar.id = 'gs-offline';
      bar.className = 'gs-offline';
      bar.setAttribute('role', 'status');
      bar.setAttribute('aria-live', 'polite');
      bar.textContent = '⚠️ Playing offline - progress saves locally';
      document.body.appendChild(bar);
    }
    function hide() {
      if (!bar) return;
      bar.setAttribute('data-removing', '');
      var el = bar; bar = null;
      setTimeout(function () { el.remove(); }, 350);
    }
    window.addEventListener('offline', show);
    window.addEventListener('online', hide);
    if (!navigator.onLine) show();
  }

  /* ------ Shared loading screen ------
     Lightweight CSS spinner injected when a game page has no visible
     loading UI of its own. Covers the blank-canvas gap on slow school
     connections. Removes itself once the page has had a chance to paint. */
  function initLoadingScreen() {
    if (!document.body) return;
    var existing = document.querySelector('#loading,.loading,#loadScreen,.load-screen,[data-loading]');
    if (existing) return;
    var canvas = document.querySelector('canvas');
    if (!canvas) return;
    var overlay = document.createElement('div');
    overlay.className = 'gs-loader';
    overlay.setAttribute('role', 'status');
    overlay.setAttribute('aria-label', 'Loading game');
    overlay.innerHTML = '<div class="gs-loader-spin"></div><span>Loading…</span>';
    document.body.appendChild(overlay);
    function remove() {
      if (!overlay.parentNode) return;
      overlay.setAttribute('data-removing', '');
      setTimeout(function () { overlay.remove(); }, 350);
    }
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        setTimeout(remove, 200);
      });
    });
    setTimeout(remove, 4000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function(){ initFullscreenToggle(); initMutePauseChrome(); initArcadeMenu(); initErrorBoundary(); initOfflineIndicator(); initLoadingScreen(); });
  } else {
    initFullscreenToggle(); initMutePauseChrome(); initArcadeMenu(); initErrorBoundary(); initOfflineIndicator(); initLoadingScreen();
  }
})();

/* ═══════════════════════════════════════════════════════════════════
   NARRATIVE METAGAME , "The Void is Spreading"
   An overarching story that unfolds as you play different games.
   Each game is a chapter. Progress in any game reveals story fragments.
   Complete all 25 games to unlock the secret 26th game.
   ═══════════════════════════════════════════════════════════════════ */
const VoidStory = {
  STORAGE_KEY: 'jvds_void_story',
  
  // Story fragments , unlocked by game milestones
  FRAGMENTS: [
    // Chapter 1: The Awakening (first game played)
    { id: 'ch1_1', game: '*', milestone: 'firstPlay', title: 'The First Stirring', text: 'In the depths between worlds, something stirs. A darkness older than the stars begins to wake.', chapter: 1 },
    { id: 'ch1_2', game: '*', milestone: 'tenGames', title: 'Whispers in the Dark', text: 'The darkness spreads. Players everywhere feel it , a chill in the code, a flicker in the light.', chapter: 1 },
    
    // Chapter 2: The Void Approaches (specific game milestones)
    { id: 'ch2_1', game: 'void-rush', milestone: 'score100', title: 'First Contact', text: 'The Void Entity appears in deep space, chasing your ship through neon corridors.', chapter: 2 },
    { id: 'ch2_2', game: 'dungeon-delve', milestone: 'floor5', title: 'Corrupted Depths', text: 'The dungeon floors begin to shift. Walls crack. Darkness seeps through.', chapter: 2 },
    { id: 'ch2_3', game: 'gem-match', milestone: 'score500', title: 'Dark Gems', text: 'Obsidian gems appear in the board, spreading corruption with each match.', chapter: 2 },
    
    // Chapter 3: The Defense (mid-game milestones)
    { id: 'ch3_1', game: 'garden-defense', milestone: 'wave10', title: 'Garden Under Siege', text: 'Void pests invade the garden. Lumo must defend the last bastion of light.', chapter: 3 },
    { id: 'ch3_2', game: 'arcane-citadel', milestone: 'wave20', title: 'The Citadel Falls', text: 'Dark crystals hunger for the Citadel. The mages prepare their final stand.', chapter: 3 },
    { id: 'ch3_3', game: 'crypt-crawlers', milestone: 'floor15', title: 'Crypt of Shadows', text: 'The crypt floors darken. Monsters grow stronger. The exit seems further away.', chapter: 3 },
    
    // Chapter 4: The Turning Point (late-game milestones)
    { id: 'ch4_1', game: 'lumo-dash', milestone: 'score300', title: 'Lumo\'s Dash', text: 'Lumo dashes through corrupted terrain, carrying the last hope.', chapter: 4 },
    { id: 'ch4_2', game: 'critter-whack', milestone: 'wave50', title: 'Whack the Darkness', text: 'The critters fight back. Each whack pushes the void further.', chapter: 4 },
    { id: 'ch4_3', game: 'gem-match', milestone: 'score2000', title: 'Light Gems Return', text: 'Golden gems glow brighter. The board begins to clear.', chapter: 4 },
    
    // Chapter 5: The Secret (all games completed)
    { id: 'ch5_1', game: '*', milestone: 'allComplete', title: 'The Void Revealed', text: 'With all games mastered, the Void Entity\'s true form is revealed. It was never a monster , it was a test.', chapter: 5 },
    { id: 'ch5_2', game: '*', milestone: 'allComplete', title: 'The 26th Game', text: 'A new door opens. Behind it lies a game that was always there, waiting for the worthy.', chapter: 5 },
  ],
  
  // Game corruption levels , visual elements added to games as story progresses
  CORRUPTION: {
    'void-rush': { level: 3, visual: 'void-trail' },
    'dungeon-delve': { level: 2, visual: 'dark-tiles' },
    'gem-match': { level: 2, visual: 'dark-gems' },
    'garden-defense': { level: 1, visual: 'void-pests' },
    'arcane-citadel': { level: 2, visual: 'dark-crystals' },
    'crypt-crawlers': { level: 1, visual: 'shadow-floors' },
    'lumo-dash': { level: 1, visual: 'corrupted-terrain' },
    'critter-whack': { level: 1, visual: 'void-critters' },
  },
  
  // Load story state
  load() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (!raw) return { fragments: [], corruption: 0, gamesPlayed: new Set() };
      const data = JSON.parse(raw);
      // Convert gamesPlayed array back to Set
      if (Array.isArray(data.gamesPlayed)) data.gamesPlayed = new Set(data.gamesPlayed);
      else data.gamesPlayed = new Set();
      return data;
    } catch (e) { return { fragments: [], corruption: 0, gamesPlayed: new Set() }; }
  },
  
  // Save story state
  save(state) {
    try {
      const data = { ...state, gamesPlayed: Array.from(state.gamesPlayed) };
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(data));
    } catch (e) {}
  },
  
  // Record game play , check for new fragments
  recordGamePlay(gameId, score, level) {
    const state = this.load();
    state.gamesPlayed.add(gameId);
    
    // Calculate corruption level (0-100)
    let corruption = 0;
    for (const [gId, config] of Object.entries(this.CORRUPTION)) {
      if (state.gamesPlayed.has(gId)) {
        corruption += config.level * 10;
      }
    }
    state.corruption = Math.min(100, corruption);
    
    // Check for new fragments
    const newFragments = [];
    for (const frag of this.FRAGMENTS) {
      if (state.fragments.includes(frag.id)) continue;
      
      let unlocked = false;
      if (frag.game === '*') {
        // Global milestones
        if (frag.milestone === 'firstPlay' && state.gamesPlayed.size >= 1) unlocked = true;
        if (frag.milestone === 'tenGames' && state.gamesPlayed.size >= 10) unlocked = true;
        if (frag.milestone === 'allComplete' && state.gamesPlayed.size >= 25) unlocked = true;
      } else if (frag.game === gameId) {
        // Game-specific milestones
        if (frag.milestone === 'firstPlay' && score > 0) unlocked = true;
        if (frag.milestone === 'score100' && score >= 100) unlocked = true;
        if (frag.milestone === 'score500' && score >= 500) unlocked = true;
        if (frag.milestone === 'score2000' && score >= 2000) unlocked = true;
        if (frag.milestone === 'score300' && score >= 300) unlocked = true;
        if (frag.milestone === 'floor5' && level >= 5) unlocked = true;
        if (frag.milestone === 'floor15' && level >= 15) unlocked = true;
        if (frag.milestone === 'wave10' && level >= 10) unlocked = true;
        if (frag.milestone === 'wave20' && level >= 20) unlocked = true;
        if (frag.milestone === 'wave50' && level >= 50) unlocked = true;
      }
      
      if (unlocked) {
        state.fragments.push(frag.id);
        newFragments.push(frag);
      }
    }
    
    this.save(state);
    return { newFragments, corruption: state.corruption };
  },
  
  // Get current story chapter
  getCurrentChapter() {
    const state = this.load();
    const fragmentCount = state.fragments.length;
    if (fragmentCount >= 10) return 5;
    if (fragmentCount >= 6) return 4;
    if (fragmentCount >= 3) return 3;
    if (fragmentCount >= 1) return 2;
    return 1;
  },
  
  // Get all unlocked fragments
  getFragments() {
    const state = this.load();
    return this.FRAGMENTS.filter(f => state.fragments.includes(f.id));
  },
  
  // Check if secret 26th game is unlocked
  isSecretUnlocked() {
    const state = this.load();
    return state.fragments.length >= 10;
  },
  
  // Get corruption level for a specific game
  getCorruption(gameId) {
    const config = this.CORRUPTION[gameId];
    if (!config) return 0;
    const state = this.load();
    return state.gamesPlayed.has(gameId) ? config.level : 0;
  },
  
  // Show story toast
  showStoryToast(fragment) {
    if (!document.body) return;
    const t = document.createElement('div');
    t.style.cssText = 'position:fixed;bottom:90px;left:50%;transform:translateX(-50%);background:rgba(20,10,40,.95);border:1px solid rgba(155,111,209,.5);border-radius:12px;padding:12px 20px;z-index:99999;pointer-events:none;max-width:320px;text-align:center;font-family:Inter,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.5);opacity:0;transition:opacity .4s';
    t.innerHTML = '<div style="font-size:.6rem;color:rgba(192,132,252,.7);letter-spacing:.1em;margin-bottom:4px">📖 STORY UNLOCKED</div><div style="font-size:.95rem;font-weight:700;color:#c084fc;margin-bottom:4px">' + fragment.title + '</div><div style="font-size:.78rem;color:rgba(240,234,214,.7);line-height:1.5">' + fragment.text + '</div>';
    document.body.appendChild(t);
    requestAnimationFrame(() => t.style.opacity = '1');
    setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 400); }, 6000);
  }
};

// A672: versioned engine identity. The score/save modules (game-system-score.js,
// game-system-save.js) load before this file and register on window.JVDSEngine;
// here we stamp the version and expose the API surface for tools and tests.
GameSystem.VERSION = '2.4.0';

/* Unified score schema (see game-score.js).
   One documented key per game - jvds_game_<gameId> - is what the Arcade hub and
   me.html read. Light games get the same API from game-score.js; engine games
   use these statics. Delegates to game-score.js when it is present so the
   legacy-key migration happens in one place. */
var _GS_LEGACY_KEYS = {
  'gem-match': ['gmBest'], 'garden-defense': ['gdBest'], 'cozy-cafe': ['cc_shift_best'],
  'arcane-citadel': ['ac_scores'], 'echo-fruit': ['echo_picnic_best'],
  'critter-whack': ['critter_ranger_best'], 'dough-dash': ['doughDashBest'],
  'pastry-match': ['pastryMatchBest'], 'stack-attack': ['stackBest'],
  'void-rush': ['voidrush-best'], 'stardust_collection': ['stardust_constellation_best_v1']
};
function _gsLegacyBest(gameId) {
  var best = 0;
  var keys = (_GS_LEGACY_KEYS[gameId] || []).concat(['jvds-best-' + gameId]);
  keys.forEach(function (k) {
    var v;
    try { v = JSON.parse(localStorage.getItem(k)); } catch (e) { return; }
    if (v == null) return;
    if (v && typeof v === 'object') {
      if (Array.isArray(v)) v.forEach(function (o) { best = Math.max(best, Math.floor((o && o.score) || 0)); });
      else best = Math.max(best, Math.floor(v.highScore) || 0, Math.floor(v.score) || 0, Math.floor(v.best) || 0);
    } else {
      best = Math.max(best, Math.floor(Number(v)) || 0);
    }
  });
  return best;
}
GameSystem.saveScore = function (gameId, score, meta) {
  if (typeof window !== 'undefined' && window.JVDSGameScore) {
    return window.JVDSGameScore.saveScore(gameId, score, meta);
  }
  if (!gameId || typeof score !== 'number' || !isFinite(score)) return 0;
  score = Math.max(0, Math.floor(score));
  try {
    var k = 'jvds_game_' + gameId;
    var s = JSON.parse(localStorage.getItem(k) || 'null') || {};
    s.score = score;
    s.highScore = Math.max(Number(s.highScore) || 0, _gsLegacyBest(gameId), score);
    if (typeof s.gamesPlayed !== 'number') s.gamesPlayed = 0;
    if (meta && typeof meta === 'object') {
      if (meta.newPlay) s.gamesPlayed += 1;
      if (typeof meta.level === 'number' && meta.level > 0) s.level = Math.max(Number(s.level) || 1, Math.floor(meta.level));
      if (meta.extra && typeof meta.extra === 'object' && !Array.isArray(meta.extra)) s.extra = Object.assign({}, s.extra, meta.extra);
    }
    s.lastPlayed = new Date().toISOString();
    localStorage.setItem(k, JSON.stringify(s));
    return s.highScore;
  } catch (e) { return 0; }
};
GameSystem.getBestScore = function (gameId) {
  if (typeof window !== 'undefined' && window.JVDSGameScore) {
    return window.JVDSGameScore.getBestScore(gameId);
  }
  try {
    var s = JSON.parse(localStorage.getItem('jvds_game_' + gameId) || 'null');
    return Math.max(Math.floor((s && Number(s.highScore)) || 0), _gsLegacyBest(gameId));
  } catch (e) { return _gsLegacyBest(gameId); }
};
GameSystem.getScoreState = function (gameId) {
  if (typeof window !== 'undefined' && window.JVDSGameScore) {
    return window.JVDSGameScore.getScoreState(gameId);
  }
  var s = {};
  try { s = JSON.parse(localStorage.getItem('jvds_game_' + gameId) || 'null') || {}; } catch (e) {}
  if (s.highScore == null) s.highScore = _gsLegacyBest(gameId);
  return s;
};
if (typeof window !== 'undefined') {
  window.GameSystem = GameSystem;
  window.JVDSEngine = window.JVDSEngine || {};
  window.JVDSEngine.version = GameSystem.VERSION;
  if (!window.JVDSArcade) window.JVDSArcade = {};
  window.JVDSArcade.engine = window.JVDSEngine;
}

// Hook into GameSystem.recordGamePlay
const _origRecord = GameSystem.prototype.recordGamePlay;
GameSystem.prototype.recordGamePlay = function() {
  const r = _origRecord.apply(this, arguments);
  if (r && this.gameId) {
    const score = this.state.score || 0;
    const level = this.state.level || 1;
    const result = VoidStory.recordGamePlay(this.gameId, score, level);
    if (result.newFragments.length > 0) {
      result.newFragments.forEach(f => {
        setTimeout(() => VoidStory.showStoryToast(f), 2000);
      });
    }
  }
  return r;
};

// Export for hub
if (typeof window !== 'undefined') window.VoidStory = VoidStory;
