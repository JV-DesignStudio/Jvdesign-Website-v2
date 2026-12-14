// ============================================================
// AUDIO ENGINE, procedural Web Audio for music + SFX
// ============================================================
const Audio = (() => {
  let ctx = null;
  let masterGain = null;
  let musicGain = null;
  let sfxGain = null;
  let musicPlaying = false;
  let musicNodes = [];
  let musicTimer = null;
  let fileMusic = null;     // <audio> element if galaxy.mp3 loads
  let fileMusicReady = false;

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.6;
    masterGain.connect(ctx.destination);

    musicGain = ctx.createGain();
    musicGain.gain.value = 0.0;
    musicGain.connect(masterGain);

    sfxGain = ctx.createGain();
    sfxGain.gain.value = 0.5;
    sfxGain.connect(masterGain);

    // Try to load galaxy.mp3 from the same folder. If it works, we use it
    // instead of procedural music. If not, procedural is the fallback.
    fileMusic = new window.Audio('galaxy.mp3');
    fileMusic.loop = true;
    fileMusic.volume = 0.5;
    fileMusic.addEventListener('canplaythrough', () => { fileMusicReady = true; }, { once: true });
    fileMusic.addEventListener('error', () => { fileMusic = null; });
  }

  // ----- SOUND EFFECTS -----
  function playTone({ freq = 440, duration = 0.15, type = 'sine', volume = 0.3, attack = 0.01, decay = 0.1 }) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start();
    osc.stop(ctx.currentTime + duration + 0.05);
  }

  function playNoise({ duration = 0.2, volume = 0.3, filterFreq = 2000 }) {
    if (!ctx) return;
    const bufferSize = ctx.sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(sfxGain);
    src.start();
  }

  function sfxMatch() {
    if (!ctx) return;
    playTone({ freq: 600, duration: 0.12, type: 'sine', volume: 0.18, attack: 0.005 });
    playTone({ freq: 900, duration: 0.10, type: 'triangle', volume: 0.12, attack: 0.005 });
  }

  function sfxCombo(level) {
    if (!ctx) return;
    // Pentatonic ascending notes
    const notes = [523, 587, 659, 784, 880, 987, 1175, 1318];
    const note = notes[Math.min(level - 1, notes.length - 1)];
    playTone({ freq: note, duration: 0.25, type: 'sine', volume: 0.22, attack: 0.005, decay: 0.2 });
    playTone({ freq: note * 1.5, duration: 0.25, type: 'triangle', volume: 0.14, attack: 0.005 });
  }

  function sfxBomb() {
    if (!ctx) return;
    playNoise({ duration: 0.35, volume: 0.35, filterFreq: 600 });
    playTone({ freq: 80, duration: 0.3, type: 'sine', volume: 0.4, attack: 0.005 });
  }

  function sfxRainbow() {
    if (!ctx) return;
    // Whoosh + ascending arpeggio
    playNoise({ duration: 0.5, volume: 0.2, filterFreq: 4000 });
    const notes = [523, 659, 784, 987, 1175, 1318];
    notes.forEach((n, i) => {
      setTimeout(() => playTone({ freq: n, duration: 0.18, type: 'triangle', volume: 0.18 }), i * 60);
    });
  }

  function sfxStriped() {
    if (!ctx) return;
    playNoise({ duration: 0.25, volume: 0.18, filterFreq: 3000 });
    playTone({ freq: 1200, duration: 0.15, type: 'sawtooth', volume: 0.1 });
  }

  function sfxGuestHappy() {
    if (!ctx) return;
    // Soft bell, major triad
    [523, 659, 784].forEach((n, i) => {
      setTimeout(() => playTone({ freq: n, duration: 0.6, type: 'sine', volume: 0.2, attack: 0.01, decay: 0.5 }), i * 80);
    });
  }

  function sfxBadSwap() {
    if (!ctx) return;
    playTone({ freq: 200, duration: 0.1, type: 'square', volume: 0.08 });
  }

  function sfxAchievement() {
    if (!ctx) return;
    [659, 784, 987, 1175].forEach((n, i) => {
      setTimeout(() => playTone({ freq: n, duration: 0.3, type: 'triangle', volume: 0.22 }), i * 90);
    });
  }

  // ----- LOFI MUSIC LOOP -----
  // A gentle 4-chord progression with soft pad + sparse arpeggio
  // Built procedurally so it works with no external files.
  function startMusic() {
    if (!ctx || musicPlaying) return;
    musicPlaying = true;

    // Prefer the real file if it loaded
    if (fileMusic && fileMusicReady) {
      fileMusic.play().catch(() => {
        // If file playback fails, fall through to procedural
        startProceduralMusic();
      });
      return;
    }
    // If file is still loading, give it a brief chance
    if (fileMusic && !fileMusicReady) {
      fileMusic.play().catch(() => startProceduralMusic());
      return;
    }
    startProceduralMusic();
  }

  function startProceduralMusic() {
    if (!musicPlaying) return;
    musicGain.gain.cancelScheduledValues(ctx.currentTime);
    musicGain.gain.setValueAtTime(musicGain.gain.value, ctx.currentTime);
    musicGain.gain.linearRampToValueAtTime(0.35, ctx.currentTime + 1.5);

    const progressions = [
      [261.63, 329.63, 392.00, 493.88], // Cmaj7
      [220.00, 261.63, 329.63, 392.00], // Am7
      [174.61, 220.00, 261.63, 329.63], // Fmaj7
      [196.00, 246.94, 293.66, 349.23]  // G7
    ];

    let chordIdx = 0;
    const beatLen = 2.4;

    function playChord() {
      if (!musicPlaying) return;
      const chord = progressions[chordIdx];
      const startT = ctx.currentTime;

      chord.forEach(freq => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        osc.type = 'sine';
        osc.frequency.value = freq;
        filter.type = 'lowpass';
        filter.frequency.value = 1500;
        gain.gain.setValueAtTime(0, startT);
        gain.gain.linearRampToValueAtTime(0.06, startT + 0.4);
        gain.gain.linearRampToValueAtTime(0.04, startT + beatLen - 0.3);
        gain.gain.linearRampToValueAtTime(0, startT + beatLen);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(musicGain);
        osc.start(startT);
        osc.stop(startT + beatLen + 0.1);
      });

      chord.forEach((freq, i) => {
        const t = startT + i * (beatLen / 8) + Math.random() * 0.05;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq * 2;
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.04, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
        osc.connect(gain);
        gain.connect(musicGain);
        osc.start(t);
        osc.stop(t + 0.6);
      });

      if (chordIdx % 2 === 0) {
        const kick = ctx.createOscillator();
        const kickGain = ctx.createGain();
        kick.frequency.setValueAtTime(80, startT);
        kick.frequency.exponentialRampToValueAtTime(40, startT + 0.1);
        kickGain.gain.setValueAtTime(0.15, startT);
        kickGain.gain.exponentialRampToValueAtTime(0.001, startT + 0.15);
        kick.connect(kickGain);
        kickGain.connect(musicGain);
        kick.start(startT);
        kick.stop(startT + 0.2);
      }

      chordIdx = (chordIdx + 1) % progressions.length;
      musicTimer = setTimeout(playChord, beatLen * 1000);
    }

    playChord();
  }

  function stopMusic() {
    if (!ctx || !musicPlaying) return;
    musicPlaying = false;
    if (fileMusic && !fileMusic.paused) {
      fileMusic.pause();
      fileMusic.currentTime = 0;
    }
    musicGain.gain.cancelScheduledValues(ctx.currentTime);
    musicGain.gain.setValueAtTime(musicGain.gain.value, ctx.currentTime);
    musicGain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.8);
    if (musicTimer) clearTimeout(musicTimer);
  }

  function isMusicPlaying() { return musicPlaying; }

  return {
    init,
    sfxMatch, sfxCombo, sfxBomb, sfxRainbow, sfxStriped,
    sfxGuestHappy, sfxBadSwap, sfxAchievement,
    startMusic, stopMusic, isMusicPlaying
  };
})();

const GRID_SIZE = 8;
const TILE_TYPES = ['berry', 'strawb', 'algae', 'mush', 'marsh', 'honey'];

const TILE_DATA = {
  berry:  { color: '#9B6BC4', shape: 'circle',  label: 'blueberries' },
  strawb: { color: '#E8617A', shape: 'heart',   label: 'strawberry tarts' },
  algae:  { color: '#6FB89A', shape: 'square',  label: 'algae crackers' },
  mush:   { color: '#D49B6F', shape: 'dome',    label: 'mushrooms' },
  marsh:  { color: '#F5C76A', shape: 'diamond', label: 'marshmallows' },
  /* Nobody's favourite or most-hated - a neutral shared treat everyone
     is happy to see, just doesn't move anyone's craving meter. */
  honey:  { color: '#E8A93C', shape: 'hex',     label: 'honey drops' }
};

const GUESTS = [
  { id: 'fox',      name: 'Lumo',     emoji: '⭐', favourite: 'berry',  hated: 'algae',
    facts: ['Likes to read by the window with a cup of tea.', 'Secretly writes poetry in a little notebook.', 'Always the last to leave the cafe.', 'Favourite colour is deep purple, like blueberries.'] },
  { id: 'tiger',    name: 'Ember',   emoji: '⭐', favourite: 'strawb', hated: 'mush',
    facts: ['Always asks for seconds. Always.', 'Gives the best hugs in the whole cafe.', 'Once ate seven strawberry tarts in one sitting.', 'Hums while waiting for their order.'] },
  { id: 'axo',      name: 'Echo', emoji: '⭐', favourite: 'mush',   hated: 'algae',
    facts: ['Draws little pictures on the napkins.', 'Believes mushrooms taste like clouds.', 'Wants sparkles on absolutely everything.', 'Falls asleep in the cafe sometimes. It\'s adorable.'] },
  { id: 'turtle',   name: 'Pip',  emoji: '⭐', favourite: 'algae',  hated: 'strawb',
    facts: ['Knows the name of every plant in the garden cafe.', 'Brings a magnifying glass everywhere. Just in case.', 'Thinks algae crackers are very underrated.', 'Once found a tiny frog in the cafe and made friends with it.'] },
  { id: 'stardust', name: 'Stardust',    emoji: '?',  favourite: 'marsh',  hated: 'algae',
    facts: ['Still looking for where they belong.', 'Glows a little brighter when someone smiles at them.', 'Too small to be a star, too scattered for a comet\'s scar.', 'Loves marshmallows because they\'re soft and warm, like belonging.'] }
];

const ACHIEVEMENTS = [
  // ----- Starter -----
  { id: 'first_match', name: 'First Bite',     desc: 'Make your first match',         icon: '⭐', check: v => v.stats.matches >= 1 },
  { id: 'first_serve', name: 'First Order Up', desc: 'Serve your first guest',        icon: '☕', check: v => v.stats.guests_served >= 1 },

  // ----- Serving tiers -----
  { id: 'served_10',   name: 'Cozy Regular',   desc: 'Serve 10 guests',               icon: '⭐', check: v => v.stats.guests_served >= 10 },
  { id: 'served_25',   name: 'Open All Hours', desc: 'Serve 25 guests',               icon: '⏰', check: v => v.stats.guests_served >= 25 },
  { id: 'served_50',   name: 'Cafe Favourite', desc: 'Serve 50 guests',               icon: '⭐', check: v => v.stats.guests_served >= 50 },
  { id: 'served_100',  name: 'Local Legend',   desc: 'Serve 100 guests',              icon: '⭐', check: v => v.stats.guests_served >= 100 },
  { id: 'served_250',  name: 'Cafe Veteran',   desc: 'Serve 250 guests',              icon: '⏰', check: v => v.stats.guests_served >= 250 },

  // ----- Match tiers -----
  { id: 'matches_100', name: 'Snack Master',   desc: 'Match 100 tiles',               icon: '✨', check: v => v.stats.matches >= 100 },
  { id: 'matches_500', name: 'Tile Whisperer', desc: 'Match 500 tiles',               icon: '⭐', check: v => v.stats.matches >= 500 },
  { id: 'matches_1k',  name: 'Snack Sage',     desc: 'Match 1,000 tiles',             icon: '⭐', check: v => v.stats.matches >= 1000 },
  { id: 'matches_5k',  name: 'Tile Titan',     desc: 'Match 5,000 tiles',             icon: '⭐', check: v => v.stats.matches >= 5000 },

  // ----- Combos -----
  { id: 'combo_3',     name: 'Cascade!',       desc: 'Hit a 3x combo',                icon: '⭐', check: v => v.stats.max_combo >= 3 },
  { id: 'combo_5',     name: 'Sparkle Storm',  desc: 'Hit a 5x combo',                icon: '⭐', check: v => v.stats.max_combo >= 5 },
  { id: 'combo_8',     name: 'Cosmic Cascade', desc: 'Hit an 8x combo',               icon: '⭐', check: v => v.stats.max_combo >= 8 },
  { id: 'combo_12',    name: 'Reality Bender', desc: 'Hit a 12x combo',               icon: '⭐', check: v => v.stats.max_combo >= 12, secret: true },

  // ----- Streaks -----
  { id: 'streak_5',    name: 'Soft Streak',    desc: 'Serve 5 guests in a row clean', icon: '⭐', check: v => v.stats.max_streak >= 5 },
  { id: 'streak_10',   name: 'Smooth Operator',desc: 'Serve 10 guests in a row clean',icon: '⭐', check: v => v.stats.max_streak >= 10 },
  { id: 'streak_25',   name: 'Untouchable',    desc: 'Serve 25 guests in a row clean',icon: '⚡', check: v => v.stats.max_streak >= 25 },

  // ----- Family -----
  { id: 'all_guests',  name: 'Full Family',    desc: 'Serve all five friends',        icon: '⭐', check: v => Object.keys(v.stats.guests_each || {}).length >= 5 },
  { id: 'fox_10',      name: 'Foxs Favourite', desc: 'Serve Lumo 10 times',        icon: '⭐', check: v => (v.stats.guests_each.fox || 0) >= 10 },
  { id: 'tiger_10',    name: 'Tiger Tamer',    desc: 'Serve Ember 10 times',      icon: '⭐', check: v => (v.stats.guests_each.tiger || 0) >= 10 },
  { id: 'axo_10',      name: 'Axolotl Adorer', desc: 'Serve Echo 10 times',    icon: '⭐', check: v => (v.stats.guests_each.axo || 0) >= 10 },
  { id: 'turtle_10',   name: 'Turtle Trusted', desc: 'Serve Pip 10 times',     icon: '⭐', check: v => (v.stats.guests_each.turtle || 0) >= 10 },
  { id: 'stardust_10', name: 'Belonging',      desc: 'Serve Stardust 10 times',       icon: '✦',  check: v => (v.stats.guests_each.stardust || 0) >= 10 },
  { id: 'fox_25',      name: 'Fox Confidant',  desc: 'Serve Lumo 25 times',        icon: '⭐', check: v => (v.stats.guests_each.fox || 0) >= 25 },
  { id: 'tiger_25',    name: 'Tigers Pride',   desc: 'Serve Ember 25 times',      icon: '⭐', check: v => (v.stats.guests_each.tiger || 0) >= 25 },

  // ----- Economy -----
  { id: 'coins_500',   name: 'Tip Jar',        desc: 'Earn 500 coins total',          icon: '⭐', check: v => v.stats.lifetime_coins >= 500 },
  { id: 'coins_2000',  name: 'Big Spender',    desc: 'Earn 2,000 coins total',        icon: '⭐', check: v => v.stats.lifetime_coins >= 2000 },
  { id: 'coins_10k',   name: 'Cafe Tycoon',    desc: 'Earn 10,000 coins total',       icon: '⭐', check: v => v.stats.lifetime_coins >= 10000 },

  // ----- Power-ups -----
  { id: 'first_power', name: 'Power Snack',    desc: 'Create your first power-up',    icon: '⚡', check: v => v.stats.powerups_made >= 1 },
  { id: 'rainbow_made',name: 'Over the Rainbow',desc:'Create a rainbow tile',         icon: '⭐', check: v => v.stats.rainbows_made >= 1 },
  { id: 'powers_25',   name: 'Power Hour',     desc: 'Create 25 power-ups',           icon: '✨', check: v => (v.stats.powerups_made || 0) >= 25 },
  { id: 'rainbow_5',   name: 'Prism Master',   desc: 'Create 5 rainbow tiles',        icon: '⭐', check: v => (v.stats.rainbows_made || 0) >= 5 },
  { id: 'bomb_maker',  name: 'Boom!',          desc: 'Make a bomb (match an L or T shape)', icon: '⭐', check: v => (v.stats.bombs_made || 0) >= 1 },
  { id: 'firework_pro',name: 'Fireworks!',     desc: 'Make a firework (a big cross match)', icon: '⭐', check: v => (v.stats.fireworks_made || 0) >= 1 },
  { id: 'bombs_10',    name: 'Demolition',     desc: 'Make 10 bombs',                 icon: '⭐', check: v => (v.stats.bombs_made || 0) >= 10 },

  // ----- Loyalty -----
  { id: 'first_gift',  name: 'On the House',    desc: 'Open a free gift',              icon: '⭐', check: v => (v.stats.gifts_opened || 0) >= 1 },
  { id: 'streak_3',    name: 'Regular',         desc: 'Reach a 3 day visit streak',    icon: '☕', check: v => (v.loginStreak || 0) >= 3 },
  { id: 'streak_7',    name: 'A Week of Cosy',  desc: 'Reach a 7 day visit streak',    icon: '⭐', check: v => (v.loginStreak || 0) >= 7 },

  // ----- Customisation -----
  { id: 'wear_hat',    name: 'Looking Sharp',  desc: 'Equip a hat from the shop',     icon: '⭐', check: v => !!(v.equipped && v.equipped.hat) },
  { id: 'wear_acc',    name: 'Accessorised',   desc: 'Equip an accessory',            icon: '⭐', check: v => !!(v.equipped && v.equipped.accessory) },
  { id: 'all_cosmetic',name: 'Fully Decked',   desc: 'Equip something in every slot', icon: '⭐', check: v => v.equipped && v.equipped.hat && v.equipped.accessory && v.equipped.background && v.equipped.trail && v.equipped.skin },
  { id: 'collector_10',name: 'Collector',      desc: 'Own 10 shop items',             icon: '⭐', check: v => (v.unlocked_items || []).length >= 10 },
  { id: 'collector_20',name: 'Hoarder',        desc: 'Own 20 shop items',             icon: '📦', check: v => (v.unlocked_items || []).length >= 20 },

  // ----- Secret achievements -----
  { id: 'reset_10',    name: 'Indecisive',     desc: 'Buy a fresh board 10 times',    icon: '↻', check: v => (v.stats.boards_bought || 0) >= 10, secret: true },
  { id: 'night_owl',   name: 'Night Owl',      desc: 'Play between midnight and 4am', icon: '⭐', check: v => v.stats.played_at_night, secret: true },
  { id: 'early_bird',  name: 'Early Bird',     desc: 'Play between 5am and 7am',      icon: '⭐', check: v => v.stats.played_at_dawn, secret: true },
  { id: 'cat_petted',  name: 'Purrfect',       desc: 'Pet the wandering cafe cat',    icon: '⭐', check: v => v.stats.cat_petted, secret: true },
  { id: 'anniversary', name: 'One Whole Year', desc: 'Serve 365 guests - one for each day', icon: '⭐', check: v => (v.stats.guests_served || 0) >= 365, secret: true },
  { id: 'fifth_chair', name: 'The Fifth Chair',desc: 'Welcome Stardust into the story', icon: '✦',  check: v => (v.stats.guests_served || 0) >= 50, secret: true },
  { id: 'marathon',    name: 'Marathon',       desc: 'Serve 1,000 guests',            icon: '⭐', check: v => (v.stats.guests_served || 0) >= 1000, secret: true },
  { id: 'coin_hoard',  name: 'Coin Hoard',     desc: 'Earn 25,000 coins in total',    icon: '⭐', check: v => (v.stats.lifetime_coins || 0) >= 25000, secret: true },
  { id: 'daily_devotee',name: 'Regular as Rain',desc: 'Claim 7 daily challenges',     icon: '⭐', check: v => (v.stats.dailies_claimed || 0) >= 7, secret: true },
  { id: 'power_master', name: 'Power Master',    desc: 'Make 100 power-ups',           icon: '⚡', check: v => (v.stats.powerups_made || 0) >= 100, secret: true },
  { id: 'prism_lord',   name: 'Prism Lord',      desc: 'Make 25 rainbow tiles',        icon: '⭐', check: v => (v.stats.rainbows_made || 0) >= 25, secret: true },
  { id: 'sixth_chair_found', name: 'Saving My Place', desc: 'Come back a year to the day since you first opened the cafe', icon: '🏷️', check: v => { const fp = v.stats.first_play; return !!fp && (() => { const f = new Date(fp), n = new Date(); return n.getFullYear() > f.getFullYear() && n.getMonth() === f.getMonth() && n.getDate() === f.getDate(); })(); }, secret: true }
];

const SHOP_CATEGORIES = [
  { id: 'hat',        label: 'Hats',        icon: '⭐' },
  { id: 'accessory',  label: 'Accessories', icon: '⭐' },
  { id: 'background', label: 'Cafe',        icon: '⭐' },
  { id: 'trail',      label: 'Trails',      icon: '✨' },
  { id: 'skin',       label: 'Tiles',       icon: '⭐' }
];

const SHOP_ITEMS = [
  // ----- HATS -----
  { id: 'beanie',      cat: 'hat', name: 'Cosy Beanie',   emoji: '⭐', price: 30   },
  { id: 'sun_hat',     cat: 'hat', name: 'Sun Hat',       emoji: '⭐', price: 60   },
  { id: 'wizard_hat',  cat: 'hat', name: 'Wizard Hat',    emoji: '⭐', price: 80   },
  { id: 'flower',      cat: 'hat', name: 'Flower Crown',  emoji: '⭐', price: 120  },
  { id: 'party',       cat: 'hat', name: 'Party Hat',     emoji: '⭐', price: 150  },
  { id: 'top_hat',     cat: 'hat', name: 'Top Hat',       emoji: '⭐', price: 200  },
  { id: 'crown',       cat: 'hat', name: 'Tiny Crown',    emoji: '⭐', price: 250  },
  { id: 'chef',        cat: 'hat', name: 'Chef Toque',    emoji: '⭐', price: 300  },
  { id: 'graduation',  cat: 'hat', name: 'Graduate Cap',  emoji: '⭐', price: 400  },
  { id: 'witch_hat',   cat: 'hat', name: 'Witchy Hat',    emoji: '⭐', price: 600  },
  { id: 'halo',        cat: 'hat', name: 'Tiny Halo',     emoji: '⭐', price: 1500, secret: true },

  // ----- ACCESSORIES -----
  { id: 'glasses',     cat: 'accessory', name: 'Round Glasses', emoji: '⭐', price: 40  },
  { id: 'star_stick',  cat: 'accessory', name: 'Star Sticker',  emoji: '?', price: 50  },
  { id: 'bow_tie',     cat: 'accessory', name: 'Bow Tie',       emoji: '⭐', price: 100 },
  { id: 'scarf',       cat: 'accessory', name: 'Soft Scarf',    emoji: '⭐', price: 150 },
  { id: 'flower_pin',  cat: 'accessory', name: 'Flower Pin',    emoji: '⭐', price: 200 },
  { id: 'sunglasses',  cat: 'accessory', name: 'Sunglasses',    emoji: '🕶️', price: 300 },
  { id: 'cape',        cat: 'accessory', name: 'Tiny Cape',     emoji: '⭐', price: 450 },
  { id: 'monocle',     cat: 'accessory', name: 'Tiny Monocle',  emoji: '⭐', price: 500 },

  // ----- BACKGROUNDS -----
  { id: 'cafe_default', cat: 'background', name: 'Cosy Cafe',     emoji: '⭐', price: 0    },
  { id: 'cafe_garden',  cat: 'background', name: 'Garden Cafe',   emoji: '⭐', price: 200  },
  { id: 'cafe_beach',   cat: 'background', name: 'Seaside Cafe',  emoji: '🏖️', price: 400 },
  { id: 'cafe_library', cat: 'background', name: 'Library Cafe',  emoji: '⭐', price: 700  },
  { id: 'cafe_space',   cat: 'background', name: 'Space Cafe',    emoji: '⭐', price: 1200 },

  // ----- TRAILS -----
  { id: 'trail_petal', cat: 'trail', name: 'Petal Trail',  emoji: '⭐', price: 0   },
  { id: 'trail_star',  cat: 'trail', name: 'Star Trail',   emoji: '?', price: 100 },
  { id: 'trail_heart', cat: 'trail', name: 'Heart Trail',  emoji: '⭐', price: 200 },
  { id: 'trail_bubble',cat: 'trail', name: 'Bubble Trail', emoji: '⭐', price: 300 },
  { id: 'trail_leaf',  cat: 'trail', name: 'Leaf Trail',   emoji: '⭐', price: 400 },
  { id: 'trail_snow',  cat: 'trail', name: 'Snow Trail',   emoji: '⭐', price: 500 },
  { id: 'trail_fire',  cat: 'trail', name: 'Ember Trail',  emoji: '⭐', price: 800 },

  // ----- TILE SKINS -----
  { id: 'skin_default',cat: 'skin', name: 'Cosy Cream',  emoji: '⭐', price: 0    },
  { id: 'skin_pastel', cat: 'skin', name: 'Pastel Soft', emoji: '⭐', price: 400  },
  { id: 'skin_neon',   cat: 'skin', name: 'Neon Glow',   emoji: '⭐', price: 1000 }
];

const VAULT_KEY = 'jvds_player_vault';
const VAULT_SCHEMA = 3;

function defaultVault() {
  return {
    schema: VAULT_SCHEMA,
    coins: 0,
    happiness: 0,
    haptic: true,
    unlocked_items: ['cafe_default', 'trail_petal', 'skin_default'],
    equipped: { background: 'cafe_default', trail: 'trail_petal', skin: 'skin_default' },
    achievements: [],
    guests_seen: [],
    lastGift: 0,
    lastLogin: '',
    loginStreak: 0,
    stats: {
      matches: 0,
      guests_served: 0,
      max_combo: 0,
      max_streak: 0,
      lifetime_coins: 0,
      powerups_made: 0,
      rainbows_made: 0,
      guests_each: {},
      best_session_coins: 0,
      first_play: Date.now()
    }
  };
}

function loadVault() {
  try {
    const raw = localStorage.getItem(VAULT_KEY);
    if (!raw) return defaultVault();
    const v = JSON.parse(raw);
    if (!v.schema || v.schema < VAULT_SCHEMA) {
      const fresh = defaultVault();
      fresh.coins = v.coins || 0;
      fresh.happiness = v.happiness || 0;
      // Preserve old hat purchases, add starter items
      const oldItems = v.unlocked_items || [];
      fresh.unlocked_items = [...new Set([...fresh.unlocked_items, ...oldItems])];
      // Preserve old equipped hat if any
      if (v.equipped && v.equipped.hat) fresh.equipped.hat = v.equipped.hat;
      if (v.stats) fresh.stats = { ...fresh.stats, ...v.stats };
      if (v.achievements) fresh.achievements = v.achievements;
      return fresh;
    }
    if (typeof v.haptic === 'undefined') v.haptic = true;
    if (typeof v.lastGift !== 'number') v.lastGift = 0;
    if (!Array.isArray(v.guests_seen)) v.guests_seen = [];
    if (typeof v.lastLogin !== 'string') v.lastLogin = '';
    if (typeof v.loginStreak !== 'number') v.loginStreak = 0;
    if (!v.stats) v.stats = defaultVault().stats;
    if (!v.stats.guests_each) v.stats.guests_each = {};
    if (typeof v.stats.best_session_coins !== 'number') v.stats.best_session_coins = 0;
    if (typeof v.stats.first_play !== 'number') v.stats.first_play = Date.now();
    // Ensure starter items exist (in case vault got corrupted)
    if (!v.unlocked_items) v.unlocked_items = [];
    ['cafe_default', 'trail_petal', 'skin_default'].forEach(id => {
      if (!v.unlocked_items.includes(id)) v.unlocked_items.push(id);
    });
    if (!v.equipped) v.equipped = {};
    if (!v.equipped.background) v.equipped.background = 'cafe_default';
    if (!v.equipped.trail) v.equipped.trail = 'trail_petal';
    if (!v.equipped.skin) v.equipped.skin = 'skin_default';
    return v;
  } catch (e) { return defaultVault(); }
}

// Share prompt: idle/session games have no discrete "run" to hook the
// site-wide share chip into (recordGamePlay only fires on tab-close, too
// late to be seen), so this game decides for itself. "Best" = most coins
// earned in one sitting, compared against the best sitting ever recorded
// (persisted), not the raw session total (which only ever grows and would
// re-trigger on every match).
let bestSessionShared = false;
function checkSessionShareMoment() {
  if (bestSessionShared) return;
  const sessionScore = window.__gsScore || 0;
  if (sessionScore <= 0 || sessionScore <= (vault.stats.best_session_coins || 0)) return;
  vault.stats.best_session_coins = sessionScore;
  bestSessionShared = true;
  if (window.jvdsCheckNewBest) window.jvdsCheckNewBest();
}

let _saveTimer = null;
function saveVault() {
  // Debounce: batch rapid saves into one localStorage write
  if (_saveTimer) return;
  _saveTimer = setTimeout(() => {
    _saveTimer = null;
    try { localStorage.setItem(VAULT_KEY, JSON.stringify(vault)); }
    catch (e) {}
  }, 500);
}
function saveVaultNow() {
  // Immediate save, used on critical actions (shop purchase, etc)
  if (_saveTimer) { clearTimeout(_saveTimer); _saveTimer = null; }
  try { localStorage.setItem(VAULT_KEY, JSON.stringify(vault)); }
  catch (e) {}
}

let vault = loadVault();
let board = [];
let selected = null;
let busy = false;
let currentGuest = null;
let guestQueue = [];
let cravingTarget = 0;
let cravingProgress = 0;
let comboCount = 0;
let currentStreak = 0;
let cleanServe = true;
let timeOfDay = 'afternoon';
const SHIFT_TARGET = 5; let shiftServed = 0; let preShiftVault = null;

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const $ = (id) => document.getElementById(id);

// Tile DOM elements are stable per grid position (render() mutates them in
// place, never rebuilds), so a "swap" is really the CONTENT of two fixed
// positions trading places. Slide the two tiles' visuals toward each
// other's spot first; the caller then does the real data swap + render(),
// which lands new content exactly where the animation already put it.
function tileEl(pos) { return boardEl.children[pos.r * GRID_SIZE + pos.c]; }

// Combo tier badge - same visual language as Biscuit Tin's combo-badge,
// scaled to this game's cascade counts (a chain of 5-6 is already a big deal
// on an 8x8 board, vs. Biscuit Tin's rapid-tap combos running much higher).
const COMBO_TIERS = [
  { min: 2, label: 'Combo',   cls: 't2' },
  { min: 3, label: 'Nice!',   cls: 't3' },
  { min: 4, label: 'Sweet!',  cls: 't4' },
  { min: 6, label: 'AMAZING!', cls: 't5' },
];
function comboTierFor(n) {
  let tier = COMBO_TIERS[0];
  for (const t of COMBO_TIERS) if (n >= t.min) tier = t;
  return tier;
}
function showComboBadge(n) {
  const b = $('comboBadge');
  if (!b || n < 2) return;
  const tier = comboTierFor(n);
  b.dataset.tier = tier.cls;
  b.classList.add('show');
  $('comboCount').textContent = '×' + n;
  $('comboTier').textContent = tier.label;
  b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
}
function hideComboBadge() {
  const b = $('comboBadge');
  if (b) b.classList.remove('show');
}
async function animateSwapVisual(a, b) {
  const ta = tileEl(a), tb = tileEl(b);
  if (!ta || !tb) return;
  const ra = ta.getBoundingClientRect(), rb = tb.getBoundingClientRect();
  const dx = rb.left - ra.left, dy = rb.top - ra.top;
  ta.style.transition = tb.style.transition = 'transform .16s ease';
  ta.style.transform = `translate(${dx}px,${dy}px)`;
  tb.style.transform = `translate(${-dx}px,${-dy}px)`;
  await sleep(160);
  ta.style.transition = tb.style.transition = '';
  ta.style.transform = tb.style.transform = '';
}

function buzz(ms = 15) {
  if (!vault.haptic) return;
  if (navigator.vibrate) navigator.vibrate(ms);
}

function randomTileType(exclude = []) {
  const choices = TILE_TYPES.filter(t => !exclude.includes(t));
  return choices[Math.floor(Math.random() * choices.length)];
}

function newCell(type, power = null, frost = false) { return { type, power, frost }; }

// A frosted tile still matches normally by type; frost is just a hazard
// layer that absorbs one clear before the tile actually goes away.
const FROST_CHANCE = 0.06;

function createBoard() {
  board = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    board[r] = [];
    for (let c = 0; c < GRID_SIZE; c++) {
      const exclude = [];
      if (c >= 2 && board[r][c-1].type === board[r][c-2].type) exclude.push(board[r][c-1].type);
      if (r >= 2 && board[r-1][c].type === board[r-2][c].type) exclude.push(board[r-1][c].type);
      board[r][c] = newCell(randomTileType(exclude));
    }
  }
  if (!hasAnyMove()) { createBoard(); return; }
  // Sprinkle a handful of frosted tiles onto the fresh board.
  let seeded = 0;
  while (seeded < 4) {
    const r = Math.floor(Math.random() * GRID_SIZE), c = Math.floor(Math.random() * GRID_SIZE);
    if (!board[r][c].frost) { board[r][c].frost = true; seeded++; }
  }
}

const boardEl = $('board');

function renderTileSVG(type) {
  const data = TILE_DATA[type];
  const c = data.color;
  switch (data.shape) {
    case 'circle':
      return `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="15" fill="${c}"/><circle cx="15" cy="15" r="3" fill="white" opacity="0.6"/></svg>`;
    case 'heart':
      return `<svg viewBox="0 0 40 40"><path d="M20 34 C 6 24, 4 14, 12 10 C 16 8, 19 10, 20 13 C 21 10, 24 8, 28 10 C 36 14, 34 24, 20 34 Z" fill="${c}"/><ellipse cx="15" cy="15" rx="2" ry="3" fill="white" opacity="0.5"/></svg>`;
    case 'square':
      return `<svg viewBox="0 0 40 40"><rect x="7" y="7" width="26" height="26" rx="5" fill="${c}"/><circle cx="14" cy="14" r="2" fill="white" opacity="0.5"/><circle cx="26" cy="20" r="2" fill="white" opacity="0.5"/><circle cx="18" cy="28" r="2" fill="white" opacity="0.5"/></svg>`;
    case 'dome':
      return `<svg viewBox="0 0 40 40"><path d="M8 26 Q 20 6, 32 26 Z" fill="${c}"/><rect x="14" y="26" width="12" height="6" rx="2" fill="${c}" opacity="0.7"/><circle cx="16" cy="18" r="2" fill="white" opacity="0.7"/><circle cx="24" cy="22" r="2" fill="white" opacity="0.7"/></svg>`;
    case 'diamond':
      return `<svg viewBox="0 0 40 40"><path d="M20 6 L 34 20 L 20 34 L 6 20 Z" fill="${c}"/><path d="M20 6 L 34 20 L 20 12 Z" fill="white" opacity="0.3"/></svg>`;
    case 'hex':
      return `<svg viewBox="0 0 40 40"><path d="M20 5 L 33 12.5 L 33 27.5 L 20 35 L 7 27.5 L 7 12.5 Z" fill="${c}"/><circle cx="16" cy="15" r="2" fill="white" opacity="0.6"/></svg>`;
  }
}

function buildBoardOnce() {
  boardEl.innerHTML = '';
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const tile = document.createElement('div');
      tile.className = 'tile';
      tile.dataset.r = r;
      tile.dataset.c = c;
      tile.id = 'tile-' + r + '-' + c;
      tile.setAttribute('role', 'gridcell');
      tile.setAttribute('aria-rowindex', r + 1);
      tile.setAttribute('aria-colindex', c + 1);
      tile.setAttribute('aria-selected', 'false');
      tile.setAttribute('aria-label', 'Tile, row ' + (r + 1) + ', column ' + (c + 1));
      boardEl.appendChild(tile);
    }
  }
}

function render() {
  // Mutate existing tiles in place instead of rebuilding the whole board.
  // This is the fix for the "whole board resets every combo" bug.
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const cell = board[r][c];
      const idx = r * GRID_SIZE + c;
      const tile = boardEl.children[idx];
      if (!tile) continue;

      // Reset only the classes we control, preserve the .tile base class
      const isSelected = selected && selected.r === r && selected.c === c;
      tile.className = 'tile' +
        (cell && cell.power ? ' ' + cell.power : '') +
        (cell && cell.frost ? ' frosted' : '') +
        (isSelected ? ' selected' : '');
      tile.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      tile.setAttribute('aria-label', (cell ? TILE_DATA[cell.type].label : 'Empty') + ', row ' + (r + 1) + ', column ' + (c + 1));

      // Only update innerHTML if the visual content actually changed
      const desiredHTML = (cell && cell.power !== 'rainbow') ? renderTileSVG(cell.type) : '';
      if (tile.dataset.contentKey !== (cell ? cell.type + ':' + (cell.power || '') : 'empty')) {
        tile.innerHTML = desiredHTML;
        tile.dataset.contentKey = cell ? cell.type + ':' + (cell.power || '') : 'empty';
      }
    }
  }
}

let dragStart = null;

boardEl.addEventListener('pointerdown', (e) => {
  if (busy) return;
  Audio.init(); // Wake up audio on first user interaction so SFX work immediately
  const tileEl = e.target.closest('.tile');
  if (!tileEl) return;
  e.preventDefault();
  dragStart = {
    r: parseInt(tileEl.dataset.r),
    c: parseInt(tileEl.dataset.c),
    x: e.clientX, y: e.clientY,
    moved: false
  };
});

boardEl.addEventListener('pointermove', (e) => {
  if (!dragStart || busy) return;
  const dx = e.clientX - dragStart.x;
  const dy = e.clientY - dragStart.y;
  if (Math.hypot(dx, dy) < 18) return;
  dragStart.moved = true;
  let target;
  if (Math.abs(dx) > Math.abs(dy)) {
    target = { r: dragStart.r, c: dragStart.c + (dx > 0 ? 1 : -1) };
  } else {
    target = { r: dragStart.r + (dy > 0 ? 1 : -1), c: dragStart.c };
  }
  if (target.r >= 0 && target.r < GRID_SIZE && target.c >= 0 && target.c < GRID_SIZE) {
    const start = { r: dragStart.r, c: dragStart.c };
    dragStart = null;
    selected = null;
    attemptSwap(start, target);
  }
});

boardEl.addEventListener('pointerup', () => {
  if (!dragStart) return;
  if (!dragStart.moved && !busy) handleTap(dragStart.r, dragStart.c);
  dragStart = null;
});

boardEl.addEventListener('pointercancel', () => { dragStart = null; });

function handleTap(r, c) {
  if (!selected) { selected = { r, c }; render(); return; }
  if (selected.r === r && selected.c === c) { selected = null; render(); return; }
  const dr = Math.abs(selected.r - r);
  const dc = Math.abs(selected.c - c);
  if (dr + dc === 1) {
    const a = selected;
    selected = null;
    attemptSwap(a, { r, c });
  } else {
    selected = { r, c };
    render();
  }
}

async function attemptSwap(a, b) {
  busy = true;
  try {
    await animateSwapVisual(a, b);
    swapCells(a, b);
    render();

    const ca = board[a.r][a.c], cb = board[b.r][b.c];

    // Rainbow activation: swapping rainbow with any tile clears all of that type
    if (ca.power === 'rainbow' || cb.power === 'rainbow') {
      const targetType = ca.power === 'rainbow' ? cb.type : ca.type;
      const matches = activateRainbow(a, b, targetType);
      comboCount = 0;
      Audio.sfxRainbow();
      await resolveMatches(matches);
      return;
    }

    // Two power-ups swapped together: combine them into a super-effect.
    // Striped + striped = clear full row AND column. Striped + bomb = clear 3-wide cross.
    // Bomb + bomb = clear 5x5.
    if (ca.power && cb.power) {
      const cells = [];
      const powA = ca.power, powB = cb.power;
      const bothStriped = (powA === 'striped-h' || powA === 'striped-v') && (powB === 'striped-h' || powB === 'striped-v');
      const oneBomb = powA === 'bomb' || powB === 'bomb';
      const oneCross = powA === 'cross' || powB === 'cross';
      if (oneCross) {
        // Firework combo: clear a 3-wide row AND a 3-wide column.
        for (let rr = Math.max(0, b.r-1); rr <= Math.min(GRID_SIZE-1, b.r+1); rr++) for (let cc = 0; cc < GRID_SIZE; cc++) cells.push({ r: rr, c: cc });
        for (let cc = Math.max(0, b.c-1); cc <= Math.min(GRID_SIZE-1, b.c+1); cc++) for (let rr = 0; rr < GRID_SIZE; rr++) cells.push({ r: rr, c: cc });
        Audio.sfxBomb();
      } else if (bothStriped) {
        // Clear the row AND column of b
        for (let cc = 0; cc < GRID_SIZE; cc++) cells.push({ r: b.r, c: cc });
        for (let rr = 0; rr < GRID_SIZE; rr++) cells.push({ r: rr, c: b.c });
        Audio.sfxStriped(); Audio.sfxStriped();
      } else if (oneBomb && (powA === 'bomb' && powB === 'bomb')) {
        // 5x5 blast
        for (let rr = Math.max(0, b.r-2); rr <= Math.min(GRID_SIZE-1, b.r+2); rr++) {
          for (let cc = Math.max(0, b.c-2); cc <= Math.min(GRID_SIZE-1, b.c+2); cc++) {
            cells.push({ r: rr, c: cc });
          }
        }
        Audio.sfxBomb();
      } else if (oneBomb) {
        // Bomb + striped: 3-wide row AND column
        for (let rr = Math.max(0, b.r-1); rr <= Math.min(GRID_SIZE-1, b.r+1); rr++) {
          for (let cc = 0; cc < GRID_SIZE; cc++) cells.push({ r: rr, c: cc });
        }
        for (let cc = Math.max(0, b.c-1); cc <= Math.min(GRID_SIZE-1, b.c+1); cc++) {
          for (let rr = 0; rr < GRID_SIZE; rr++) cells.push({ r: rr, c: cc });
        }
        Audio.sfxBomb();
      }
      cells.push(a, b);
      // Consume the power-ups so the resolve loop doesn't re-trigger them endlessly
      board[a.r][a.c] = { ...ca, power: null };
      board[b.r][b.c] = { ...cb, power: null };
      comboCount = 0;
      await resolveMatches([{ cells, dir: 'combo', length: cells.length, type: ca.type }]);
      return;
    }

    const matches = findMatches();
    if (matches.length === 0) {
      await animateSwapVisual(a, b);
      swapCells(a, b);
      render();
      buzz(8);
      Audio.sfxBadSwap();
      [tileEl(a), tileEl(b)].forEach(t => {
        if (!t) return;
        t.classList.add('shake');
        setTimeout(() => t.classList.remove('shake'), 300);
      });
      return;
    }
    comboCount = 0;
    await resolveMatches(matches);
  } catch (err) {
    console.error('swap failed:', err);
  } finally {
    busy = false;
  }
}

function swapCells(a, b) {
  const t = board[a.r][a.c];
  board[a.r][a.c] = board[b.r][b.c];
  board[b.r][b.c] = t;
}

function findMatches() {
  const runs = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    let runStart = 0;
    for (let c = 1; c <= GRID_SIZE; c++) {
      if (c === GRID_SIZE || board[r][c].type !== board[r][runStart].type) {
        if (c - runStart >= 3) {
          const cells = [];
          for (let k = runStart; k < c; k++) cells.push({ r, c: k });
          runs.push({ cells, dir: 'h', length: c - runStart, type: board[r][runStart].type });
        }
        runStart = c;
      }
    }
  }
  for (let c = 0; c < GRID_SIZE; c++) {
    let runStart = 0;
    for (let r = 1; r <= GRID_SIZE; r++) {
      if (r === GRID_SIZE || board[r][c].type !== board[runStart][c].type) {
        if (r - runStart >= 3) {
          const cells = [];
          for (let k = runStart; k < r; k++) cells.push({ r: k, c });
          runs.push({ cells, dir: 'v', length: r - runStart, type: board[runStart][c].type });
        }
        runStart = r;
      }
    }
  }
  return runs;
}

function runsToCellSet(runs) {
  const set = new Set();
  for (const run of runs) {
    for (const cell of run.cells) set.add(`${cell.r},${cell.c}`);
  }
  return set;
}

function activateRainbow(a, b, targetType) {
  const cells = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (board[r][c].type === targetType) cells.push({ r, c });
    }
  }
  cells.push(a, b);
  return [{ cells, dir: 'rainbow', length: cells.length, type: targetType }];
}

async function resolveMatches(runs) {
  comboCount++;
  const cellSet = runsToCellSet(runs);
  const triggered = new Set([...cellSet]);
  let added = true;
  while (added) {
    added = false;
    for (const key of [...triggered]) {
      const [r, c] = key.split(',').map(Number);
      const cell = board[r][c];
      if (!cell || !cell.power) continue;
      const power = cell.power;
      board[r][c] = { ...cell, power: null };
      if (power === 'striped-h') {
        Audio.sfxStriped();
        for (let cc = 0; cc < GRID_SIZE; cc++) {
          const k = `${r},${cc}`; if (!triggered.has(k)) { triggered.add(k); added = true; }
        }
      } else if (power === 'striped-v') {
        Audio.sfxStriped();
        for (let rr = 0; rr < GRID_SIZE; rr++) {
          const k = `${rr},${c}`; if (!triggered.has(k)) { triggered.add(k); added = true; }
        }
      } else if (power === 'bomb') {
        Audio.sfxBomb();
        for (let rr = Math.max(0, r-1); rr <= Math.min(GRID_SIZE-1, r+1); rr++) {
          for (let cc = Math.max(0, c-1); cc <= Math.min(GRID_SIZE-1, c+1); cc++) {
            const k = `${rr},${cc}`; if (!triggered.has(k)) { triggered.add(k); added = true; }
          }
        }
      } else if (power === 'cross') {
        // Firework: clears the whole row AND the whole column.
        Audio.sfxBomb();
        for (let cc = 0; cc < GRID_SIZE; cc++) { const k = `${r},${cc}`; if (!triggered.has(k)) { triggered.add(k); added = true; } }
        for (let rr = 0; rr < GRID_SIZE; rr++) { const k = `${rr},${c}`; if (!triggered.has(k)) { triggered.add(k); added = true; } }
      }
    }
  }

  // Frosted tiles absorb one hit instead of clearing: the first time they'd
  // be cleared, they just thaw (no score, tile stays put) and drop out of
  // the triggered set entirely, so everything below only ever scores/clears/
  // refills the cells that are actually going away.
  for (const key of [...triggered]) {
    const [tr, tc] = key.split(',').map(Number);
    const cell = board[tr][tc];
    if (cell && cell.frost) {
      triggered.delete(key);
      board[tr][tc] = { ...cell, frost: false };
      const idx = tr * GRID_SIZE + tc;
      const el = boardEl.children[idx];
      if (el) {
        el.classList.add('thawing');
        setTimeout(() => el.classList.remove('thawing'), 400);
      }
    }
  }

  scoreMatches(triggered);

  const powerSpawns = [];
  const consumed = new Set();
  // L / T / + shapes (a horizontal run crossing a vertical run of the same
  // snack) spawn a Bomb - or a Firework if the shape is really big.
  const hRuns = runs.filter(r => r.dir === 'h');
  const vRuns = runs.filter(r => r.dir === 'v');
  for (const h of hRuns) {
    for (const v of vRuns) {
      if (h.type !== v.type) continue;
      const shared = h.cells.find(hc => v.cells.some(vc => vc.r === hc.r && vc.c === hc.c));
      if (!shared) continue;
      const total = h.length + v.length - 1;
      if (total >= 5) {
        const power = total >= 7 ? 'cross' : 'bomb';
        powerSpawns.push({ r: shared.r, c: shared.c, power, type: h.type });
        vault.stats.powerups_made = (vault.stats.powerups_made || 0) + 1;
        if (power === 'bomb') vault.stats.bombs_made = (vault.stats.bombs_made || 0) + 1;
        else vault.stats.fireworks_made = (vault.stats.fireworks_made || 0) + 1;
        consumed.add(h); consumed.add(v);
      }
    }
  }
  for (const run of runs) {
    if (run.dir === 'rainbow' || run.dir === 'combo' || consumed.has(run)) continue;
    const spawnCell = run.cells[Math.floor(run.cells.length / 2)];
    if (run.length >= 5) {
      powerSpawns.push({ r: spawnCell.r, c: spawnCell.c, power: 'rainbow', type: run.type });
      vault.stats.rainbows_made = (vault.stats.rainbows_made || 0) + 1;
      vault.stats.powerups_made = (vault.stats.powerups_made || 0) + 1;
    } else if (run.length === 4) {
      const power = run.dir === 'h' ? 'striped-h' : 'striped-v';
      powerSpawns.push({ r: spawnCell.r, c: spawnCell.c, power, type: run.type });
      vault.stats.powerups_made = (vault.stats.powerups_made || 0) + 1;
    }
  }

  triggered.forEach(key => {
    const [r, c] = key.split(',').map(Number);
    const idx = r * GRID_SIZE + c;
    const el = boardEl.children[idx];
    if (el) el.classList.add('matching');
  });
  buzz(20);
  if (comboCount === 1) Audio.sfxMatch();
  else Audio.sfxCombo(comboCount);
  await sleep(380);

  triggered.forEach(key => {
    const [r, c] = key.split(',').map(Number);
    board[r][c] = null;
  });

  // Invalidate the render cache for every triggered cell so new content
  // is actually drawn even if the type happens to match the previous one.
  triggered.forEach(key => {
    const [r, c] = key.split(',').map(Number);
    const idx = r * GRID_SIZE + c;
    const el = boardEl.children[idx];
    if (el) {
      el.classList.remove('matching');
      el.dataset.contentKey = '__forced_refresh__';
    }
  });

  for (const spawn of powerSpawns) {
    if (board[spawn.r][spawn.c] === null) {
      board[spawn.r][spawn.c] = newCell(spawn.type, spawn.power);
    }
  }

  // Figure out which columns had any clear - those columns need full refresh
  const dirtyCols = new Set();
  triggered.forEach(key => {
    const [r, c] = key.split(',').map(Number);
    dirtyCols.add(c);
  });

  for (let c = 0; c < GRID_SIZE; c++) {
    const col = [];
    for (let r = GRID_SIZE - 1; r >= 0; r--) {
      if (board[r][c] !== null) col.push(board[r][c]);
    }
    while (col.length < GRID_SIZE) col.push(newCell(randomTileType(), null, Math.random() < FROST_CHANCE));
    for (let r = GRID_SIZE - 1; r >= 0; r--) {
      board[r][c] = col[GRID_SIZE - 1 - r];
    }
  }

  // Force re-render of every tile in dirty columns so dropped tiles always
  // get fresh DOM content even when types happen to repeat.
  dirtyCols.forEach(c => {
    for (let r = 0; r < GRID_SIZE; r++) {
      const idx = r * GRID_SIZE + c;
      const el = boardEl.children[idx];
      if (el) {
        el.classList.remove('matching', 'falling');
        el.dataset.contentKey = '__forced_refresh__';
      }
    }
  });
  render();
  await sleep(340);

  if (comboCount >= 2) {
    showComboBadge(comboCount);
  }

  const next = findMatches();
  if (next.length > 0) {
    await resolveMatches(next);
    return;
  }

  hideComboBadge();
  if (comboCount > vault.stats.max_combo) vault.stats.max_combo = comboCount;
  saveVault();
  checkAchievements();

  if (!hasAnyMove()) {
    showToast('No moves, reshuffling ?');
    await sleep(800);
    do { createBoard(); } while (!hasAnyMove());
    render();
  }
}

function scoreMatches(triggered) {
  vault.stats.matches += triggered.size;

  let coinsEarned = 0;
  let cravingDelta = 0;

  triggered.forEach(key => {
    const [r, c] = key.split(',').map(Number);
    const cell = board[r][c];
    if (!cell) return;
    let coin = 1;
    if (currentGuest) {
      if (cell.type === currentGuest.favourite) {
        coin = 2;
        cravingDelta += 1;
      }
      if (cell.type === currentGuest.hated) {
        cleanServe = false;
        $('guestAvatar').classList.add('sad');
        setTimeout(() => $('guestAvatar').classList.remove('sad'), 500);
      }
    }
    coinsEarned += coin;
  });

  if (comboCount > 1) coinsEarned = Math.round(coinsEarned * (1 + (comboCount - 1) * 0.25));

  vault.coins += coinsEarned;
  vault.stats.lifetime_coins += coinsEarned;
  window.__gsScore = (window.__gsScore||0) + coinsEarned;
  window.__gsBestRun = Math.max(window.__gsBestRun||0, window.__gsScore);
  checkSessionShareMoment();
  cravingProgress += cravingDelta;

  if (triggered.size >= 4) burstSparkles();
  if (currentGuest && cravingProgress >= cravingTarget) fulfilGuest();

  saveVault();
  updateHUD();
}

function fulfilGuest() {
  shiftServed++;
  updateHUD();
  if(shiftServed >= SHIFT_TARGET){
    showShiftResult();
    return;
  }
  vault.happiness += 1;
  vault.stats.guests_served += 1;
  window.__gsScore = (window.__gsScore||0) + 10;
  window.__gsBestRun = Math.max(window.__gsBestRun||0, window.__gsScore);
  checkSessionShareMoment();
  vault.stats.guests_each[currentGuest.id] = (vault.stats.guests_each[currentGuest.id] || 0) + 1;
  vault.coins += 10;
  vault.stats.lifetime_coins += 10;

  if (cleanServe) {
    currentStreak++;
    if (currentStreak > vault.stats.max_streak) vault.stats.max_streak = currentStreak;
    if (currentStreak >= 3) {
      const bonus = currentStreak * 5;
      vault.coins += bonus;
      vault.stats.lifetime_coins += bonus;
      showToast(`${currentGuest.name} happy! Streak ${currentStreak} 🔥 +${10 + bonus} 🪙`);
    } else {
      showToast(`${currentGuest.name} is happy! +10 🪙`);
    }
  } else {
    currentStreak = 0;
    showToast(`${currentGuest.name} is happy! +10 🪙`);
  }
  cleanServe = true;

  $('guestAvatar').classList.add('happy');
  setTimeout(() => $('guestAvatar').classList.remove('happy'), 700);
  burstSparkles();
  Audio.sfxGuestHappy();

  saveVault();
  checkAchievements();
  setTimeout(nextGuest, 1300);
}

function showShiftResult(){
  const coins = vault.coins;
  const best = Math.max(window.__gsBestRun||0, coins);
  if(typeof gameSystem!=='undefined' && gameSystem){ gameSystem.addScore(Math.max(0, coins - (window.__lastShiftCoins||0))); gameSystem.recordGamePlay(Date.now()); window.__lastShiftCoins = coins; }
  $('shiftTitle').textContent = 'Shutters close - morning rush done!';
  $('shiftText').innerHTML = `You served ${SHIFT_TARGET} guests. Tip jar: ${coins} coins. Stardust thanks you for the rush. The counter is clear and the cafe is quiet.`;
  $('shiftResult').classList.add('show');
  try{ if(window.GameSystem&&window.GameSystem.saveScore) window.GameSystem.saveScore('cozy-cafe', coins); }catch(e){}
  if (window.__storyRun) window.__storyRun.finish('success', coins);
}
function resetShift(){
  if (window.__storyRun && !window.__storyRun.running) window.__storyRun.begin();
  shiftServed = 0;
  busy = false;
  preShiftVault = JSON.parse(JSON.stringify(vault));
  $('shiftResult').classList.remove('show');
  createBoard(); buildBoardOnce(); refillQueue(); nextGuest(); render(); updateHUD();
}
window.__cafeTest = {
  serveOne: ()=>fulfilGuest(),
  getShift: ()=>shiftServed,
  isDone: ()=>document.getElementById('shiftResult').classList.contains('show'),
  getTitle: ()=>document.getElementById('shiftTitle').textContent,
  getText: ()=>document.getElementById('shiftText').textContent,
  reset: ()=>resetShift()
};
// ============ AMBIENT SYSTEMS (chill things) ============
function startAmbientSystems() { if (window.__jvdsTest) return;
  // Slow day/night cycle: 90 seconds per phase, 3 phases (4.5 min full cycle)
  // Only runs when the default cafe background is equipped
  function cycleTimeOfDay() {
    if ((vault.equipped.background || 'cafe_default') !== 'cafe_default') return;
    const phases = ['morning', 'afternoon', 'evening'];
    const idx = Math.floor(Date.now() / 90000) % phases.length;
    const newTod = phases[idx];
    if (newTod !== timeOfDay) {
      timeOfDay = newTod;
      $('cafeScene').className = 'cafe-scene ' + timeOfDay;
    }
  }
  cycleTimeOfDay();
  setInterval(cycleTimeOfDay, 5000);

  // Floating petals, drift across every 4-8 seconds
  // Uses the equipped trail cosmetic
  const trailEmojis = {
    trail_petal:  ['🌸','🌺','✨','🍃'],
    trail_star:   ['⭐','✨','🌟','💫'],
    trail_heart:  ['❤️','💗','💖','💕'],
    trail_bubble: ['🫧','💧','✨','○'],
    trail_leaf:   ['🍂','🍁','🍃','🌿'],
    trail_snow:   ['❄️','❅','❆','✧'],
    trail_fire:   ['🔥','✨','🔥','🔥']
  };
  function spawnPetal() {
    const wrap = document.querySelector('.board-wrap');
    if (!wrap) return;
    const trail = vault.equipped.trail || 'trail_petal';
    const emojis = trailEmojis[trail] || trailEmojis.trail_petal;
    const petal = document.createElement('div');
    petal.className = 'petal';
    petal.textContent = emojis[Math.floor(Math.random() * emojis.length)];
    petal.style.left = (Math.random() * 90) + '%';
    petal.style.top = '-20px';
    petal.style.setProperty('--drift-x', (Math.random() * 80 - 40) + 'px');
    petal.style.animation = `petalDrift ${10 + Math.random() * 6}s linear forwards`;
    wrap.appendChild(petal);
    setTimeout(() => petal.remove(), 17000);
  }
  setInterval(spawnPetal, 4000 + Math.random() * 4000);
  spawnPetal();

  // Walking cat, every 25-60 seconds
  const catEl = $('cat');
  function walkCat() {
    catEl.classList.remove('active-right', 'active-left');
    void catEl.offsetWidth;
    catEl.classList.add(Math.random() < 0.5 ? 'active-right' : 'active-left');
  }
  setTimeout(walkCat, 8000);
  setInterval(walkCat, 30000 + Math.random() * 30000);

  // Soft rain, 30% chance every 60 seconds, lasts 20-40 seconds
  const rainLayer = $('rainLayer');
  function buildRain() {
    rainLayer.innerHTML = '';
    for (let i = 0; i < 30; i++) {
      const drop = document.createElement('div');
      drop.className = 'raindrop';
      drop.style.left = (Math.random() * 100) + '%';
      drop.style.height = (12 + Math.random() * 18) + 'px';
      drop.style.animationDuration = (0.6 + Math.random() * 0.6) + 's';
      drop.style.animationDelay = (Math.random() * 1) + 's';
      rainLayer.appendChild(drop);
    }
  }
  function maybeRain() {
    if (Math.random() < 0.3) {
      buildRain();
      rainLayer.classList.add('active');
      setTimeout(() => rainLayer.classList.remove('active'), 20000 + Math.random() * 20000);
    }
  }
  setTimeout(maybeRain, 15000);
  setInterval(maybeRain, 60000);
}

function refillQueue() {
  while (guestQueue.length < 3) {
    const last = guestQueue[guestQueue.length - 1] || currentGuest;
    const others = GUESTS.filter(g => !last || g.id !== last.id);
    guestQueue.push(others[Math.floor(Math.random() * others.length)]);
  }
}

function nextGuest() {
  refillQueue();
  currentGuest = guestQueue.shift();
  cravingTarget = 6 + Math.floor(Math.random() * 6);
  cravingProgress = 0;
  cleanServe = true;
  refillQueue();
  updateHUD();
}

function applyCosmetics() {
  // Background, overrides time-of-day if a custom one is equipped
  const bg = vault.equipped.background || 'cafe_default';
  if (bg === 'cafe_default') {
    // Time-of-day cycle handles it
    $('cafeScene').className = 'cafe-scene ' + timeOfDay;
  } else {
    $('cafeScene').className = 'cafe-scene ' + bg;
  }
  // Tile skin
  const skin = vault.equipped.skin || 'skin_default';
  boardEl.classList.remove('skin_default', 'skin_pastel', 'skin_neon');
  boardEl.classList.add(skin);
}

function updateHUD() {
  if (!currentGuest) return;
  $('guestEmoji').textContent = currentGuest.emoji;
  $('guestName').textContent = currentGuest.name;
  const favLabel = TILE_DATA[currentGuest.favourite].label;
  $('guestCraving').innerHTML = `wants <strong>${cravingProgress} / ${cravingTarget}</strong> ${favLabel}`;
  $('cravingFill').style.width = Math.min(100, (cravingProgress / cravingTarget) * 100) + '%';
  $('cravingIcon').innerHTML = renderTileSVG(currentGuest.favourite);
  $('coinCount').textContent = vault.coins;
  if (window.__storyRun) window.__storyRun.setScore(vault.coins);
  if (window._lastCoins != null && vault.coins > window._lastCoins && window.floatCoins) window.floatCoins(vault.coins - window._lastCoins);
  window._lastCoins = vault.coins;
  $('happyCount').textContent = shiftServed + '/' + SHIFT_TARGET;

  const q = $('orderQueue');
  q.innerHTML = '';
  guestQueue.slice(0, 3).forEach(g => {
    const chip = document.createElement('div');
    chip.className = 'order-chip';
    chip.textContent = g.emoji;
    q.appendChild(chip);
  });

  const sb = $('streakBadge');
  if (currentStreak >= 2) {
    sb.textContent = `🔥 ${currentStreak}`;
    sb.classList.add('active');
  } else {
    sb.classList.remove('active');
  }

  const hatItem = SHOP_ITEMS.find(i => i.id === vault.equipped.hat);
  $('guestHat').textContent = hatItem ? hatItem.emoji : '';

  const accItem = SHOP_ITEMS.find(i => i.id === vault.equipped.accessory);
  $('guestAccessory').textContent = accItem ? accItem.emoji : '';

  // Reset button dims when you can't afford it
  const resetBtn = $('resetBtn');
  if (resetBtn) {
    resetBtn.classList.toggle('cant-afford', vault.coins < 25);
  }
}

function hasAnyMove() {
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (c < GRID_SIZE - 1) {
        swapCells({r,c}, {r, c: c+1});
        if (findMatches().length > 0) { swapCells({r,c}, {r, c: c+1}); return true; }
        swapCells({r,c}, {r, c: c+1});
      }
      if (r < GRID_SIZE - 1) {
        swapCells({r,c}, {r: r+1, c});
        if (findMatches().length > 0) { swapCells({r,c}, {r: r+1, c}); return true; }
        swapCells({r,c}, {r: r+1, c});
      }
    }
  }
  return false;
}

// ============ STORY: A YEAR AT THE CAFE ============
// Set one year after Biscuit Tin's "Opening the Cafe". Chapters unlock as
// you serve guests, paying off that story's teased "fifth chair" with Stardust.
const STORY = [
  { at: 0,   t: 'One Year On',        x: "A whole year since four friends found a golden tin under a loose floorboard and called a dusty little room a cafe. The tin still never empties. There's a bell on the door now, and on good mornings, a queue out in the rain." },
  { at: 5,   t: 'Orders Up',          x: "Ember invented calling the orders across the room loudest voice in town. Lumo writes down each guest's usual in his notebook, so nobody ever has to ask twice." },
  { at: 15,  t: 'The Quiet Corner',   x: "A small guest started sitting in the corner by the window. Orders nothing. Glows a little when someone smiles at them. Lumo leaves a marshmallow on the table anyway, every time." },
  { at: 30,  t: "Pip's Rain",         x: "A grey week. Barely a guest all Tuesday. Pip made tea for the empty chairs regardless. 'The cafe isn't the customers,' he said softly. 'It's us, keeping the light on.' The corner guest was still there." },
  { at: 50,  t: 'The Fifth Chair',    x: "So they set a proper place at their own table and asked the corner guest to join them. It was Stardust too small to be a star, too scattered for a comet. Cold for so long. Finally, finally warm. The fifth chair the tin's old recipe card had always meant." },
  { at: 80,  t: 'Sparkle Lessons',    x: "Echo taught Stardust that everything is better with a little glitter. And it's true Stardust glows a shade brighter every day that someone remembers their name." },
  { at: 120, t: 'Anniversary',        x: "The whole town came for the cafe's first birthday. Someone read the recipe card aloud: 'for whoever keeps the star warm.' Every single one of them turned to look at Stardust. Ember cried right into the cake." },
  { at: 200, t: "A Place That's Yours", x: "The sign outside still has no name. It never needed one. If you're cold, or new, or a little bit lost, you already know where to go. There's always a fifth chair here. And lately a sixth, set quietly by the window. Just in case." },
  { at: 300, t: 'First Snow',          x: "Winter came soft and white. Stardust pressed their face to the glass and said it looked like the sky had finally come down to visit. Echo strung the lights. The whole cafe glowed like a lantern in the drift." },
  { at: 450, t: 'The Sixth Chair',     x: "One snowy evening the bell rang and nobody was there only small footprints leading away. On the sixth chair sat a single warm biscuit and a note in unfamiliar writing: 'Saving my place. Back soon. Keep it warm.' They did. They always would." },
  { at: 650, t: 'The Whole Street',    x: "The bakery two doors down started leaving their lights on later, just to match. The flower stall saved their prettiest blooms for the window seat. A cafe with no name had quietly become the warmest corner of the whole town." },
  { at: 1000,t: 'Keep the Light On',   x: "Years from now, someone small and cold and a little bit lost will push open a door with no name on the sign. There will be a cup of something warm, a friend who knows their usual, and a chair always a chair with their name on it, even before they say it. That's the whole secret. That's the whole story. Thank you for keeping the light on." },
  { when: () => vault.achievements.includes('sixth_chair_found'), t: 'The Sixth Chair, Revealed', x: "A year to the day since the note appeared, the bell rang at closing time and there she was small, snow-dusted, unmistakably real. She sat straight down in the sixth chair like she'd never left it. 'Sorry,' she said. 'Took the long way round.' Nobody asked where. Pip just poured the tea. Some places you don't need a reason to come back to." },
];
// A chapter unlocks either by guest-count threshold (c.at) or, for
// discovery-based chapters, a boolean condition (c.when) - sixth_chair_found
// pays off a mystery hook, so it's gated on finding that secret, not a grind.
function chapterOpen(c) { return c.when ? !!c.when() : (vault.stats.guests_served || 0) >= c.at; }
function storyUnlockedCount() { return STORY.filter(chapterOpen).length; }
function renderStory() {
  const list = $('storyList'); list.innerHTML = '';
  const served = vault.stats.guests_served || 0;
  STORY.forEach((c, i) => {
    const open = chapterOpen(c);
    const card = document.createElement('div');
    card.style.cssText = 'background:var(--milk);border:2px dashed var(--cream-deep);border-radius:14px;padding:13px 15px;margin-bottom:9px' + (open ? '' : ';opacity:.55');
    card.innerHTML = open
      ? `<div style="font-family:Fraunces,serif;font-weight:900;font-size:14px;color:var(--cocoa);margin-bottom:5px">Chapter ${i + 1} , ${c.t}</div><div style="font-family:Fraunces,serif;font-style:italic;font-size:12.5px;color:var(--cocoa-soft);line-height:1.7">${c.x}</div>`
      : `<div style="font-family:Fraunces,serif;font-weight:900;font-size:14px;color:var(--cocoa)">📖 Chapter ${i + 1}</div><div style="font-family:Fraunces,serif;font-style:italic;font-size:12.5px;color:var(--cocoa-soft);margin-top:4px">${c.when ? 'Keep an eye out. Some pages only turn on their own.' : `Serve ${c.at} guests to turn the page... (${served}/${c.at})`}</div>`;
    list.appendChild(card);
  });
}
function checkStory() {
  const now = storyUnlockedCount();
  if (typeof vault.stats.story_seen !== 'number') vault.stats.story_seen = now;
  if (now > vault.stats.story_seen) {
    vault.stats.story_seen = now;
    saveVault();
    showToast('📖 A new page of the cafe story!', 'achievement');
  }
}

function checkAchievements() {
  for (const ach of ACHIEVEMENTS) {
    if (vault.achievements.includes(ach.id)) continue;
    if (ach.check(vault)) {
      vault.achievements.push(ach.id);
      saveVault();
      showToast(`${ach.icon} ${ach.name} unlocked!`, 'achievement');
      buzz(40);
      Audio.sfxAchievement();
    }
  }
  checkStory();
}

function renderAchievements() {
  const list = $('achList');
  list.innerHTML = '';
  let secretLockedCount = 0;
  for (const ach of ACHIEVEMENTS) {
    const unlocked = vault.achievements.includes(ach.id);
    if (ach.secret && !unlocked) {
      secretLockedCount++;
      continue;
    }
    const item = document.createElement('div');
    item.className = 'ach-item ' + (unlocked ? 'unlocked' : 'locked');
    item.innerHTML = `
      <div class="ach-icon">${unlocked ? ach.icon : '🔒'}</div>
      <div class="ach-text">
        <div class="ach-name">${ach.name}</div>
        <div class="ach-desc">${ach.desc}</div>
      </div>
    `;
    list.appendChild(item);
  }
  // Show a "??? secrets remaining" placeholder for hidden ones
  if (secretLockedCount > 0) {
    const item = document.createElement('div');
    item.className = 'ach-item locked secret';
    item.innerHTML = `
      <div class="ach-icon">?</div>
      <div class="ach-text">
        <div class="ach-name">🔒 Secret${secretLockedCount > 1 ? 's' : ''}</div>
        <div class="ach-desc">${secretLockedCount} hidden goal${secretLockedCount > 1 ? 's' : ''} to discover</div>
      </div>
    `;
    list.appendChild(item);
  }
}

let currentShopTab = 'hat';

function renderShop() {
  const list = $('shopList');
  list.innerHTML = '';

  // Tab bar
  const tabs = document.createElement('div');
  tabs.className = 'shop-tabs';
  SHOP_CATEGORIES.forEach(cat => {
    const ownedInCat = SHOP_ITEMS
      .filter(i => i.cat === cat.id && vault.unlocked_items.includes(i.id))
      .length;
    const totalInCat = SHOP_ITEMS.filter(i => i.cat === cat.id).length;
    const tab = document.createElement('button');
    tab.className = 'shop-tab' + (currentShopTab === cat.id ? ' active' : '');
    tab.innerHTML = `<span class="shop-tab-icon">${cat.icon}</span><span class="shop-tab-label">${cat.label}</span><span class="shop-tab-count">${ownedInCat}/${totalInCat}</span>`;
    tab.addEventListener('click', () => { currentShopTab = cat.id; renderShop(); });
    tabs.appendChild(tab);
  });
  list.appendChild(tabs);

  // Items in current category
  const items = SHOP_ITEMS.filter(i => i.cat === currentShopTab);
  let secretCount = 0;
  for (const item of items) {
    const owned = vault.unlocked_items.includes(item.id);
    if (item.secret && !owned) {
      secretCount++;
      continue;
    }
    const equipped = vault.equipped[item.cat] === item.id;
    const canAfford = vault.coins >= item.price;
    const isFree = item.price === 0;
    const row = document.createElement('div');
    row.className = 'shop-item' + (owned ? '' : ' locked-item');
    let btnLabel, btnClass = '', btnDisabled = '';
    if (equipped) { btnLabel = 'Equipped'; btnClass = 'equipped'; }
    else if (owned) { btnLabel = 'Wear'; btnClass = 'owned'; }
    else if (isFree) { btnLabel = 'Free'; }
    else if (canAfford) { btnLabel = `${item.price} 🪙`; }
    else { btnLabel = `${item.price} 🪙`; btnDisabled = 'disabled'; }
    row.innerHTML = `
      <div class="shop-icon">${owned ? item.emoji : '🔒'}</div>
      <div class="ach-text">
        <div class="ach-name">${item.name}</div>
        <div class="ach-desc">${owned ? 'Owned' : item.price >= 500 ? 'Splurge ?' : 'Cosmetic'}</div>
      </div>
      <button class="shop-buy ${btnClass}" data-id="${item.id}" ${btnDisabled}>${btnLabel}</button>
    `;
    list.appendChild(row);
  }
  // Secret placeholder
  if (secretCount > 0) {
    const row = document.createElement('div');
    row.className = 'shop-item locked-item secret';
    row.innerHTML = `
      <div class="shop-icon">?</div>
      <div class="ach-text">
        <div class="ach-name">🔒 Secret</div>
        <div class="ach-desc">${secretCount} mystery item${secretCount > 1 ? 's' : ''}</div>
      </div>
      <button class="shop-buy" disabled>🔒</button>
    `;
    list.appendChild(row);
  }
  list.querySelectorAll('.shop-buy').forEach(btn => {
    btn.addEventListener('click', () => handleShopAction(btn.dataset.id));
  });
}

function handleShopAction(itemId) {
  const item = SHOP_ITEMS.find(i => i.id === itemId);
  if (!item) return;
  const owned = vault.unlocked_items.includes(itemId);
  const equipped = vault.equipped[item.cat] === itemId;

  if (equipped) {
    // Hats and accessories can be unequipped; backgrounds/trails/skins can't (always one active)
    if (item.cat === 'hat' || item.cat === 'accessory') {
      delete vault.equipped[item.cat];
    }
  } else if (owned) {
    vault.equipped[item.cat] = itemId;
  } else if (vault.coins >= item.price) {
    vault.coins -= item.price;
    vault.unlocked_items.push(itemId);
    vault.equipped[item.cat] = itemId;
    showToast(`${item.name} unlocked!`, 'achievement');
    buzz(30);
    Audio.sfxAchievement();
  }
  saveVaultNow();
  renderShop();
  updateHUD();
  applyCosmetics();
  // Visual flash so you can see the change took effect
  const avatar = $('guestAvatar');
  if (avatar) {
    avatar.classList.remove('flash');
    void avatar.offsetWidth;
    avatar.classList.add('flash');
  }
}

function burstSparkles() {
  const layer = $('sparkleLayer');
  for (let i = 0; i < 12; i++) {
    const s = document.createElement('div');
    s.textContent = ['🌸','🌺','✨','🍃'][Math.floor(Math.random()*4)];
    s.style.cssText = `
      position: absolute;
      left: ${20 + Math.random() * 60}%;
      top: ${20 + Math.random() * 60}%;
      font-size: ${16 + Math.random() * 14}px;
      animation: sparkleFloat 1.2s ease-out forwards;
      pointer-events: none;
    `;
    layer.appendChild(s);
    setTimeout(() => s.remove(), 1300);
  }
}

const sparkleStyle = document.createElement('style');
sparkleStyle.textContent = `
  @keyframes sparkleFloat {
    0%   { opacity: 0; transform: translateY(0) scale(0.5) rotate(0deg); }
    20%  { opacity: 1; }
    100% { opacity: 0; transform: translateY(-60px) scale(1.3) rotate(180deg); }
  }
`;
document.head.appendChild(sparkleStyle);

let toastQueue = [];
let toastActive = false;

function showToast(msg, kind = '') {
  // Achievement toasts jump the queue; others append
  if (kind === 'achievement') {
    toastQueue.unshift({ msg, kind });
  } else {
    toastQueue.push({ msg, kind });
  }
  processToastQueue();
}

function processToastQueue() {
  if (toastActive || toastQueue.length === 0) return;
  toastActive = true;
  const { msg, kind } = toastQueue.shift();
  const t = $('toast');
  t.textContent = msg;
  t.className = 'toast show' + (kind ? ' t-' + kind : '');
  // Achievement toasts linger longer so you can actually read them
  const duration = kind === 'achievement' ? 2800 : 1800;
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => {
      toastActive = false;
      processToastQueue();
    }, 400);
  }, duration);
}

$('resetBtn').addEventListener('click', () => {
  if (busy) return;
  const COST = 25;
  if (vault.coins < COST) {
    showToast(`Need ${COST} 🪙 for a fresh board`);
    Audio.sfxBadSwap();
    return;
  }
  vault.coins -= COST;
  vault.stats.boards_bought = (vault.stats.boards_bought || 0) + 1;
  saveVault();
  createBoard();
  [...boardEl.children].forEach(el => {
    el.className = 'tile';
    el.dataset.contentKey = '';
  });
  render();
  updateHUD();
  checkAchievements();
  showToast('Fresh board 🔄 -25 🪙');
});

const audioBtn = $('audioBtn');
audioBtn.addEventListener('click', () => {
  Audio.init();
  if (Audio.isMusicPlaying()) {
    Audio.stopMusic();
    audioBtn.classList.remove('active');
  } else {
    Audio.startMusic();
    audioBtn.classList.add('active');
  }
});

const hapticBtn = $('hapticBtn');
if (vault.haptic) hapticBtn.classList.add('active');
hapticBtn.addEventListener('click', () => {
  vault.haptic = !vault.haptic;
  hapticBtn.classList.toggle('active', vault.haptic);
  saveVault();
  if (vault.haptic) buzz(30);
});

$('shopBtn').addEventListener('click', () => {
  renderShop();
  $('shopModal').classList.add('show');
});
$('achBtn').addEventListener('click', () => {
  renderAchievements();
  $('achModal').classList.add('show');
});
$('storyBtn').addEventListener('click', () => {
  renderStory();
  $('storyModal').classList.add('show');
});
// Hidden: pet the wandering cafe cat.
(function () {
  const catEl = $('cat');
  if (!catEl) return;
  catEl.style.cursor = 'pointer';
  catEl.addEventListener('click', () => {
    if (!vault.stats.cat_petted) { vault.stats.cat_petted = true; saveVault(); checkAchievements(); }
    catEl.textContent = '🐱';
    buzz(15);
    if (window.Audio && Audio.sfxCombo) try { Audio.sfxCombo(2); } catch (e) {}
    setTimeout(() => { catEl.textContent = '🐱'; }, 900);
  });
})();

// ============ SETTINGS + SAVE TRANSFER ============
$('settingsBtn').addEventListener('click', () => $('settingsModal').classList.add('show'));

// ---- Night mode (defaults to the phone's own dark setting on first run) ----
if (typeof vault.nightMode !== 'boolean') {
  vault.nightMode = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  saveVault();
}
function applyNightMode() {
  document.body.classList.toggle('night', !!vault.nightMode);
  const btn = $('nightBtn');
  if (btn) {
    btn.classList.toggle('active', !!vault.nightMode);
    btn.querySelector('.bb-icon').textContent = vault.nightMode ? '🌙' : '☀️';
    btn.lastChild.textContent = vault.nightMode ? 'Day' : 'Night';
  }
  const tc = document.querySelector('meta[name="theme-color"]:last-of-type');
  if (tc) tc.setAttribute('content', vault.nightMode ? '#262023' : '#FBF4E8');
}
$('nightBtn').addEventListener('click', () => {
  vault.nightMode = !vault.nightMode;
  saveVault(); applyNightMode(); buzz(20);
  showToast(vault.nightMode ? '🌙 Night mode on' : '☀️ Day mode on');
});
applyNightMode();
function saveChk(s){ let x = 5381; for (let i = 0; i < s.length; i++) x = ((x * 33) ^ s.charCodeAt(i)) >>> 0; return x.toString(36); }
$('exportSaveBtn').addEventListener('click', () => {
  saveVault();
  const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(vault))));
  const code = 'CC1.' + b64 + '.' + saveChk(b64);
  const ta = $('saveCode'); ta.value = code; ta.focus(); ta.select();
  if (navigator.clipboard && navigator.clipboard.writeText)
    navigator.clipboard.writeText(code).then(() => showToast('💾 Save code copied!')).catch(() => showToast('📋 Copy it from the box'));
  else showToast('📋 Copy it from the box');
});
$('importSaveBtn').addEventListener('click', () => {
  const raw = ($('saveCode').value || '').trim();
  if (!raw) { showToast('Paste a save code first'); return; }
  const p = raw.split('.');
  if (p.length !== 3 || p[0] !== 'CC1' || saveChk(p[1]) !== p[2]) { showToast('❌ That code is not valid'); return; }
  let obj;
  try { obj = JSON.parse(decodeURIComponent(escape(atob(p[1])))); } catch (e) { showToast('❌ That code is not valid'); return; }
  if (!obj || typeof obj !== 'object' || !obj.stats) { showToast('❌ That code is not valid'); return; }
  if (!confirm('Import this save? Progress on THIS device will be replaced by the imported cafe.')) return;
  try { localStorage.setItem(VAULT_KEY, JSON.stringify(obj)); } catch (e) { showToast('❌ Could not write the save'); return; }
  location.reload();
});

// ============ CREW QUESTS (in each friend's voice) ============
const CREW_ORDER = ['fox', 'tiger', 'turtle', 'axo', 'stardust'];
const CHAR_QUESTS = {
  fox: [
    { text: "Lumo glances up from his notebook. 'Could you bring me my blueberries? Five times, if it's no trouble.'", goal: 5, cur: v => v.stats.guests_each.fox || 0, coins: 120, done: "'Noted. In ink.'" },
    { text: "'I do admire a tidy cascade. Reach a 4x combo for me?'", goal: 4, cur: v => v.stats.max_combo || 0, coins: 300, done: "'Elegant. I wrote a line about it.'" },
    { text: "'Serve me twenty times and I'll lend you my reading glasses.'", goal: 20, cur: v => v.stats.guests_each.fox || 0, coins: 600, unlock: 'glasses', done: "'They suit you. Keep them.'" },
  ],
  tiger: [
    { text: "Ember rattles the table. 'STRAWBERRIES! Serve me five! GO GO GO!'", goal: 5, cur: v => v.stats.guests_each.tiger || 0, coins: 120, done: "'AGAIN! ...please?'" },
    { text: "'Match two hundred snacks! I wanna hear that sizzle!'", goal: 200, cur: v => v.stats.matches || 0, coins: 350, done: "'LOUD. I LOVE IT.'" },
    { text: "'Serve me twenty times and it's PARTY HATS for everyone!'", goal: 20, cur: v => v.stats.guests_each.tiger || 0, coins: 600, unlock: 'party', done: "'PARTY! Hug incoming!'" },
  ],
  turtle: [
    { text: "Pip smiles slowly. 'When you have a moment... some algae crackers? Five is plenty.'", goal: 5, cur: v => v.stats.guests_each.turtle || 0, coins: 120, done: "'Lovely. No rush on the rest.'" },
    { text: "'Patience makes a clean run. Serve five guests in a row without a slip?'", goal: 5, cur: v => v.stats.max_streak || 0, coins: 300, done: "'Steady wins. Always.'" },
    { text: "'Sit with me twenty times and I'll show you my favourite garden.'", goal: 20, cur: v => v.stats.guests_each.turtle || 0, coins: 600, unlock: 'cafe_garden', done: "'The plants say hello.'" },
  ],
  axo: [
    { text: "Echo sparkles. 'Serve me mushrooms! Five! With SPARKLES ideally!'", goal: 5, cur: v => v.stats.guests_each.axo || 0, coins: 120, done: "'So shiny!!'" },
    { text: "'Make five power-ups! Everything's better with a little zing!'", goal: 5, cur: v => v.stats.powerups_made || 0, coins: 350, done: "'ZING! Perfect!'" },
    { text: "'Make a rainbow tile and I'll give you my lucky star sticker!'", goal: 1, cur: v => v.stats.rainbows_made || 0, coins: 800, unlock: 'star_stick', done: "'A wish, stuck right on!'" },
  ],
  stardust: [
    { text: "Stardust whispers. 'You'd serve me? A marshmallow? Just three times?'", goal: 3, cur: v => v.stats.guests_each.stardust || 0, coins: 200, done: "'I glowed a little. Did you see?'" },
    { text: "'Ten times? Nobody's ever wanted me around ten whole times.'", goal: 10, cur: v => v.stats.guests_each.stardust || 0, coins: 500, done: "'I think... I think I belong here.'" },
    { text: "'Twenty-five. Enough that it feels like home. Here a halo, because you made me one of the good ones.'", goal: 25, cur: v => v.stats.guests_each.stardust || 0, coins: 1500, unlock: 'halo', done: "'This is my place now. Thank you.'" },
  ],
};
// ============ DAILY + WEEKLY CHALLENGES ============
function todayKey() { return new Date().toISOString().slice(0, 10); }
function weekKey() { const d = new Date(), day = (d.getDay() + 6) % 7, m = new Date(d); m.setDate(d.getDate() - day); return m.toISOString().slice(0, 10); }
const DAILY_POOL = [
  { key: 'guests',   emoji: '?', name: 'Busy Day',     desc: 'Serve {n} guests today',       amounts: [8, 16, 30],  rewards: [80, 160, 320] },
  { key: 'matches',  emoji: '⭐', name: 'Match Day',    desc: 'Match {n} snacks today',       amounts: [50, 100, 180], rewards: [80, 160, 320] },
  { key: 'powerups', emoji: '?', name: 'Power Snacks', desc: 'Make {n} power-ups today',     amounts: [2, 4, 7],    rewards: [120, 240, 420] },
];
const WEEKLY_POOL = [
  { key: 'guests',   emoji: '⭐', name: 'Grand Week',   desc: 'Serve {n} guests this week',       amounts: [70, 140, 280],  rewards: [600, 1300, 2800] },
  { key: 'matches',  emoji: '?', name: 'Snack Week',    desc: 'Match {n} snacks this week',       amounts: [450, 900, 1800], rewards: [600, 1300, 2800] },
  { key: 'powerups', emoji: '?', name: 'Power Week',    desc: 'Make {n} power-ups this week',     amounts: [15, 30, 60],    rewards: [700, 1400, 3000] },
  { key: 'rainbows', emoji: '⭐', name: 'Rainbow Week',  desc: 'Make {n} rainbow tiles this week', amounts: [3, 6, 12],      rewards: [800, 1600, 3200] },
];
function snapMetrics() { return { guests: vault.stats.guests_served || 0, matches: vault.stats.matches || 0, powerups: vault.stats.powerups_made || 0, rainbows: vault.stats.rainbows_made || 0 }; }
function metricNow(key) {
  if (key === 'guests') return vault.stats.guests_served || 0;
  if (key === 'matches') return vault.stats.matches || 0;
  if (key === 'powerups') return vault.stats.powerups_made || 0;
  return vault.stats.rainbows_made || 0;
}
function getChallenge(pool, periodKey, storeKey) {
  const period = periodKey();
  const seed = period.split('-').reduce((a, b) => a * 31 + parseInt(b), 0);
  const p = pool[seed % pool.length], tier = (seed >> 3) % 3;
  let st = vault[storeKey];
  if (!st || st.period !== period) { st = { period, base: snapMetrics(), claimed: false }; vault[storeKey] = st; saveVault(); }
  const cur = metricNow(p.key) - (st.base[p.key] || 0);
  return { ...p, target: p.amounts[tier], reward: p.rewards[tier], progress: Math.max(0, cur), claimed: st.claimed };
}
function getDaily() { return getChallenge(DAILY_POOL, todayKey, 'daily'); }
function getWeekly() { return getChallenge(WEEKLY_POOL, weekKey, 'weekly'); }
function claimChallenge(storeKey) {
  const c = storeKey === 'daily' ? getDaily() : getWeekly();
  if (c.claimed || c.progress < c.target) return;
  vault[storeKey].claimed = true;
  vault.coins += c.reward; vault.stats.lifetime_coins += c.reward;
  if (storeKey === 'daily') vault.stats.dailies_claimed = (vault.stats.dailies_claimed || 0) + 1;
  showToast('✅ ' + c.name + ' complete! +' + c.reward + ' 🪙', 'achievement');
  Audio.sfxAchievement(); buzz(40);
  updateHUD(); saveVault(); checkAchievements(); renderQuests();
}
function challengeCard(c, storeKey) {
  const pct = c.claimed ? 100 : Math.min(100, Math.floor(c.progress / c.target * 100));
  const canClaim = !c.claimed && c.progress >= c.target;
  const card = document.createElement('div');
  card.style.cssText = 'background:linear-gradient(135deg,#FFF9E8,#FFF0D8);border:2px solid var(--sun);border-radius:14px;padding:12px 14px;margin-bottom:9px';
  card.innerHTML = `
    <div style="font-family:Fraunces,serif;font-weight:900;font-size:14px;color:var(--cocoa)">${c.emoji} ${c.name}</div>
    <div style="font-size:12px;color:var(--cocoa-soft);margin:2px 0 7px">${c.desc.replace('{n}', c.target.toLocaleString())}</div>
    <div style="background:var(--cream-deep);border-radius:100px;height:8px;overflow:hidden"><div style="height:100%;width:${pct}%;background:linear-gradient(90deg,var(--sun),#E8A830);border-radius:100px">×2</div></div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px">
      <span style="font-size:11px;font-weight:800;color:var(--cocoa-soft)">${c.claimed ? 'Claimed ?' : Math.min(c.progress, c.target) + ' / ' + c.target}</span>
      ${canClaim ? `<button class="shop-buy" data-claim="${storeKey}" style="padding:6px 14px">Claim 🪙 ${c.reward}</button>` : `<span style="font-size:11px;font-weight:800;color:var(--cocoa-soft)">🪙 ${c.reward}</span>`}
    </div>`;
  return card;
}
function renderChallenges(list) {
  const dTitle = document.createElement('div');
  dTitle.style.cssText = 'font-family:Fraunces,serif;font-weight:900;font-size:15px;color:var(--cocoa);margin:2px 0 8px';
  dTitle.textContent = '📅 Daily & Weekly';
  list.appendChild(dTitle);
  list.appendChild(challengeCard(getDaily(), 'daily'));
  list.appendChild(challengeCard(getWeekly(), 'weekly'));
  list.querySelectorAll('[data-claim]').forEach(b => b.addEventListener('click', () => claimChallenge(b.dataset.claim)));
  const cTitle = document.createElement('div');
  cTitle.style.cssText = 'font-family:Fraunces,serif;font-weight:900;font-size:15px;color:var(--cocoa);margin:14px 0 8px';
  cTitle.textContent = '👥 Crew Requests';
  list.appendChild(cTitle);
}

function crewQIdx(id) { if (!vault.crewQuests) vault.crewQuests = {}; return vault.crewQuests[id] || 0; }
function claimCrewQuest(id) {
  const chain = CHAR_QUESTS[id], idx = crewQIdx(id), q = chain[idx];
  if (!q || q.cur(vault) < q.goal) return;
  vault.crewQuests[id] = idx + 1;
  vault.coins += q.coins; vault.stats.lifetime_coins += q.coins;
  const g = GUESTS.find(x => x.id === id);
  if (q.unlock && !vault.unlocked_items.includes(q.unlock)) {
    vault.unlocked_items.push(q.unlock);
    const it = SHOP_ITEMS.find(s => s.id === q.unlock);
    showToast((it ? it.emoji : '🎁') + ' ' + (it ? it.name : 'A gift') + ' unlocked in the Shop!', 'achievement');
  }
  showToast(g.emoji + ' ' + q.done + ' +' + q.coins + ' 🪙', 'achievement');
  Audio.sfxAchievement(); buzz(40);
  updateHUD(); saveVault(); checkAchievements(); renderQuests();
}
function renderQuests() {
  const list = $('questList'); list.innerHTML = '';
  renderChallenges(list);
  CREW_ORDER.forEach(id => {
    const chain = CHAR_QUESTS[id], idx = crewQIdx(id), g = GUESTS.find(x => x.id === id);
    const card = document.createElement('div');
    card.style.cssText = 'background:var(--milk);border:2px solid var(--cream-deep);border-radius:14px;padding:12px 14px;margin-bottom:9px';
    if (idx >= chain.length) {
      card.innerHTML = `<div style="font-family:Fraunces,serif;font-weight:900;font-size:14px;color:var(--cocoa)">${g.emoji} ${g.name}</div><div style="font-size:12px;color:var(--cocoa-soft);margin-top:3px;font-style:italic">All favours done. ${g.name} adores you. 💜</div>`;
    } else {
      const q = chain[idx], cur = Math.min(q.cur(vault), q.goal), pct = Math.min(100, Math.floor(cur / q.goal * 100)), ready = cur >= q.goal;
      const it = q.unlock ? SHOP_ITEMS.find(s => s.id === q.unlock) : null;
      const extra = it ? (' + ' + it.emoji) : '';
      card.innerHTML = `
        <div style="font-family:Fraunces,serif;font-weight:900;font-size:14px;color:var(--cocoa)">${g.emoji} ${g.name} <span style="font-size:10px;color:var(--cocoa-soft)">${idx + 1}/${chain.length}</span>×2</div>
        <div style="font-size:12px;color:var(--cocoa-soft);margin:3px 0 7px;font-style:italic">${q.text}</div>
        <div style="background:var(--cream-deep);border-radius:100px;height:8px;overflow:hidden"><div style="height:100%;width:${pct}%;background:linear-gradient(90deg,var(--rose),var(--sun));border-radius:100px">×2</div></div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px">
          <span style="font-size:11px;font-weight:800;color:var(--cocoa-soft)">${cur} / ${q.goal}</span>
          ${ready ? `<button class="shop-buy" data-cq="${id}" style="padding:6px 14px">Claim 🪙 ${q.coins}${extra}</button>` : `<span style="font-size:11px;font-weight:800;color:var(--cocoa-soft)">🪙 ${q.coins}${extra}</span>`}
        </div>`;
    }
    list.appendChild(card);
  });
  list.querySelectorAll('[data-cq]').forEach(b => b.addEventListener('click', () => claimCrewQuest(b.dataset.cq)));
  renderPowerQuests(list);
}
$('questBtn').addEventListener('click', () => { renderQuests(); $('questModal').classList.add('show'); updateQuestDot(); });

// ============ VISUAL FEEDBACK: floating coins ============
window.floatCoins = function (n) {
  const pill = document.querySelector('.stat-pill.coins');
  if (!pill) return;
  pill.classList.remove('bump'); void pill.offsetWidth; pill.classList.add('bump');
  const r = pill.getBoundingClientRect();
  const f = document.createElement('div');
  f.className = 'coin-float';
  f.textContent = '+' + n + ' 🪙';
  f.style.left = (r.left + r.width / 2 - 22) + 'px';
  f.style.top = (r.bottom - 4) + 'px';
  document.body.appendChild(f);
  setTimeout(() => f.remove(), 900);
};

// ============ STUCK HELP: idle hint ============
function findHint() {
  for (let r = 0; r < GRID_SIZE; r++) for (let c = 0; c < GRID_SIZE; c++) {
    if (c < GRID_SIZE - 1) { swapCells({ r, c }, { r, c: c + 1 }); const ok = findMatches().length > 0; swapCells({ r, c }, { r, c: c + 1 }); if (ok) return [{ r, c }, { r, c: c + 1 }]; }
    if (r < GRID_SIZE - 1) { swapCells({ r, c }, { r: r + 1, c }); const ok = findMatches().length > 0; swapCells({ r, c }, { r: r + 1, c }); if (ok) return [{ r, c }, { r: r + 1, c }]; }
  }
  return null;
}
let hintTimer = null;
function clearHint() { document.querySelectorAll('.tile.hint').forEach(t => t.classList.remove('hint')); }
function showHint() {
  if (busy) return;
  const pair = findHint(); if (!pair) return;
  clearHint();
  pair.forEach(p => { const el = boardEl.children[p.r * GRID_SIZE + p.c]; if (el) el.classList.add('hint'); });
}
function scheduleHint() { clearTimeout(hintTimer); clearHint(); hintTimer = setTimeout(showHint, 6000); }
boardEl.addEventListener('pointerdown', scheduleHint);
scheduleHint();

// ============ DAILY VISIBILITY: badge the Quests button ============
function questClaimable() {
  try {
    const d = getDaily(), w = getWeekly();
    if (!d.claimed && d.progress >= d.target) return true;
    if (!w.claimed && w.progress >= w.target) return true;
    if (CREW_ORDER.some(id => { const q = CHAR_QUESTS[id][crewQIdx(id)]; return q && q.cur(vault) >= q.goal; })) return true;
    const pq = POWER_QUESTS[powerQIdx()];
    if (pq && pq.cur(vault) >= pq.goal) return true;
  } catch (e) {}
  return false;
}
function updateQuestDot() { const d = $('questDot'); if (d) d.classList.toggle('show', questClaimable()); }
setInterval(updateQuestDot, 3000);
updateQuestDot();

// ============ POWER-UP BOOSTERS ============
async function settleCascades() {
  let m = findMatches();
  while (m.length) { comboCount = 0; await resolveMatches(m); m = findMatches(); }
  await autoReshuffleIfStuck();
}
// Deadlock safety net: cascades can settle into a board with no valid swap
// left (hasAnyMove() was previously only ever checked once, at board init).
// Reshuffle in place until a clean, playable layout turns up, rather than
// leaving the player stuck with only the paid "New 25" reset as a way out.
async function autoReshuffleIfStuck() {
  if (hasAnyMove()) return;
  showToast('🔄 No moves left, shuffling the board...');
  let tries = 0, ok = false;
  do {
    const types = [];
    for (let r = 0; r < GRID_SIZE; r++) for (let c = 0; c < GRID_SIZE; c++) types.push(board[r][c].type);
    for (let i = types.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [types[i], types[j]] = [types[j], types[i]]; }
    let k = 0;
    for (let r = 0; r < GRID_SIZE; r++) for (let c = 0; c < GRID_SIZE; c++) board[r][c] = { ...board[r][c], type: types[k++] };
    tries++;
    ok = findMatches().length === 0 && hasAnyMove();
  } while (!ok && tries < 60);
  render();
  buzz(15);
  await sleep(220);
}
async function boosterShuffle() {
  if (busy) { showToast('One moment...'); return false; }
  busy = true;
  const types = [];
  for (let r = 0; r < GRID_SIZE; r++) for (let c = 0; c < GRID_SIZE; c++) types.push(board[r][c].type);
  for (let i = types.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [types[i], types[j]] = [types[j], types[i]]; }
  let k = 0;
  for (let r = 0; r < GRID_SIZE; r++) for (let c = 0; c < GRID_SIZE; c++) board[r][c] = { ...board[r][c], type: types[k++] };
  render(); buzz(25); Audio.sfxCombo(1);
  await sleep(220);
  comboCount = 0;
  await settleCascades();
  busy = false;
  return true;
}
async function boosterRainbow() {
  if (busy) { showToast('One moment...'); return false; }
  if (!currentGuest) { showToast('No guest to help right now'); return false; }
  const fav = currentGuest.favourite;
  const cells = [];
  for (let r = 0; r < GRID_SIZE; r++) for (let c = 0; c < GRID_SIZE; c++) if (board[r][c] && board[r][c].type === fav) cells.push({ r, c });
  if (!cells.length) { showToast('None of that snack on the board!'); return false; }
  busy = true;
  comboCount = 0;
  await resolveMatches([{ cells, dir: 'combo', length: cells.length, type: fav }]);
  await settleCascades();
  busy = false;
  return true;
}
function boosterTreat() {
  if (busy) { showToast('One moment...'); return false; }
  if (!currentGuest) { showToast('No guest waiting'); return false; }
  cravingProgress = cravingTarget;
  Audio.sfxGuestHappy(); buzz(40);
  fulfilGuest();
  updateHUD();
  return true;
}
const BOOSTERS = [
  { id: 'shuffle', emoji: '⭐', name: 'Shuffle',  desc: 'Remix the whole board when you\'re stuck', price: 60,  use: boosterShuffle },
  { id: 'rainbow', emoji: '⭐', name: 'Rainbow',  desc: "Clear every one of the guest's favourite snack", price: 120, use: boosterRainbow },
  { id: 'treat',   emoji: '⭐', name: 'Treat',    desc: 'Instantly finish the current order', price: 220, use: boosterTreat },
];
function boosterCount(id) { if (!vault.boosters) vault.boosters = {}; return vault.boosters[id] || 0; }
function grantBooster(id, n) { if (!vault.boosters) vault.boosters = {}; vault.boosters[id] = (vault.boosters[id] || 0) + n; saveVault(); renderBoosterBar(); }
async function useBooster(id) {
  const b = BOOSTERS.find(x => x.id === id); if (!b) return;
  if (boosterCount(id) < 1) { renderPowerShop(); $('powerModal').classList.add('show'); return; }
  const ok = await b.use();
  if (ok) {
    vault.boosters[id] -= 1;
    vault.stats.boosters_used = (vault.stats.boosters_used || 0) + 1;
    saveVault(); renderBoosterBar(); checkAchievements();
  }
}
function renderBoosterBar() {
  const bar = $('boosterBar'); if (!bar) return;
  bar.innerHTML = '';
  BOOSTERS.forEach(b => {
    const n = boosterCount(b.id);
    const btn = document.createElement('button');
    btn.className = 'booster-btn' + (n < 1 ? ' empty' : '');
    btn.innerHTML = `<span class="bst-count">${n > 0 ? n : '+'}</span><span class="bst-emoji">${b.emoji}</span><span class="bst-name">${b.name}</span>`;
    btn.addEventListener('click', () => useBooster(b.id));
    bar.appendChild(btn);
  });
}
function renderPowerShop() {
  const el = $('powerShop'); if (!el) return;
  el.innerHTML = '';
  BOOSTERS.forEach(b => {
    const row = document.createElement('div');
    row.className = 'pshop-row';
    row.innerHTML = `<div class="pshop-emoji">${b.emoji}</div>
      <div class="pshop-body"><div class="pshop-name">${b.name}</div><div class="pshop-desc">${b.desc}</div><div class="pshop-own">You own: ${boosterCount(b.id)}</div>×2</div>
      <button class="shop-buy" data-buy="${b.id}" style="padding:8px 12px">🪙 ${b.price}</button>`;
    el.appendChild(row);
  });
  el.querySelectorAll('[data-buy]').forEach(btn => btn.addEventListener('click', () => {
    const b = BOOSTERS.find(x => x.id === btn.dataset.buy);
    if (vault.coins < b.price) { showToast('Not enough coins yet!'); return; }
    vault.coins -= b.price; grantBooster(b.id, 1); updateHUD(); renderPowerShop();
    showToast(b.emoji + ' ' + b.name + ' added!');
  }));
}
renderBoosterBar();

// ============ DAILY LOGIN + FREE GIFT REWARDS ============
const FREE_GIFT_MS = 20 * 60 * 1000; // free booster every 20 minutes
const DAILY_REWARDS = [
  { emoji: '⭐', label: '50',  coins: 50 },
  { emoji: '⭐', label: 'x1', boosters: { shuffle: 1 } },
  { emoji: '⭐', label: '100', coins: 100 },
  { emoji: '⭐', label: 'x1', boosters: { rainbow: 1 } },
  { emoji: '⭐', label: '200', coins: 200 },
  { emoji: '⭐', label: 'x1', boosters: { treat: 1 } },
  { emoji: '⭐', label: 'BIG', coins: 400, boosters: { shuffle: 1, rainbow: 1, treat: 1 }, big: true },
];
const GIFT_POOL = ['shuffle', 'shuffle', 'shuffle', 'rainbow', 'rainbow', 'treat'];

function todayStr() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function dayNumber(str) { const [y, m, d] = str.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / 86400000); }
function dailyAvailable() { return vault.lastLogin !== todayStr(); }
function dailyIndex() { return ((vault.loginStreak || 0) % DAILY_REWARDS.length); }
function freeGiftReady() { return Date.now() - (vault.lastGift || 0) >= FREE_GIFT_MS; }
function anyRewardReady() { return dailyAvailable() || freeGiftReady(); }

function grantReward(r) {
  const parts = [];
  if (r.coins) { vault.coins += r.coins; vault.stats.lifetime_coins += r.coins; parts.push('🪙 ' + r.coins); if (window.floatCoins) window.floatCoins(r.coins); }
  if (r.boosters) for (const id in r.boosters) { grantBooster(id, r.boosters[id]); const b = BOOSTERS.find(x => x.id === id); parts.push(r.boosters[id] + '×' + (b ? b.emoji : '')); }
  return parts.join('  ');
}

function claimDaily() {
  if (!dailyAvailable()) return;
  const today = todayStr();
  // Continue the streak if the last visit was yesterday, otherwise start fresh.
  if (vault.lastLogin && dayNumber(today) - dayNumber(vault.lastLogin) === 1) vault.loginStreak = (vault.loginStreak || 0) + 1;
  else vault.loginStreak = 1;
  vault.lastLogin = today;
  const idx = (vault.loginStreak - 1) % DAILY_REWARDS.length;
  const reward = DAILY_REWARDS[idx];
  const txt = grantReward(reward);
  vault.stats.dailies_claimed = (vault.stats.dailies_claimed || 0) + 1;
  saveVaultNow(); updateHUD(); renderGifts(); updateGiftDot(); checkAchievements();
  Audio.sfxGuestHappy && Audio.sfxGuestHappy(); buzz(40);
  showToast('🎁 Day ' + vault.loginStreak + ' treat!  ' + txt);
}

function claimFreeGift() {
  if (!freeGiftReady()) return;
  const id = GIFT_POOL[Math.floor(Math.random() * GIFT_POOL.length)];
  grantBooster(id, 1);
  const b = BOOSTERS.find(x => x.id === id);
  vault.lastGift = Date.now();
  vault.stats.gifts_opened = (vault.stats.gifts_opened || 0) + 1;
  saveVaultNow(); renderGifts(); updateGiftDot(); checkAchievements();
  Audio.sfxGuestHappy && Audio.sfxGuestHappy(); buzz(30);
  showToast('🆓 Free gift: ' + (b ? b.emoji + ' ' + b.name : id) + '!');
}

function fmtCountdown(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60), ss = s % 60;
  return m + ':' + String(ss).padStart(2, '0');
}

function renderGifts() {
  const track = $('dailyTrack');
  if (track) {
    track.innerHTML = '';
    const todayIdx = dailyIndex(); // index that will be claimed next (0-based)
    const claimedToday = !dailyAvailable();
    DAILY_REWARDS.forEach((r, i) => {
      const cell = document.createElement('div');
      cell.className = 'daily-cell' + (r.big ? ' big' : '');
      // Cells before the current index this cycle are already collected.
      if (i < todayIdx || (claimedToday && i === todayIdx)) cell.classList.add('claimed');
      if (i === todayIdx) cell.classList.add('today');
      cell.innerHTML = '<span class="dc-day">D' + (i + 1) + '</span><span class="dc-emoji">' + r.emoji + '</span><span class="dc-amt">' + r.label + '</span>';
      track.appendChild(cell);
    });
    const badge = $('giftStreakBadge');
    if (badge) badge.textContent = (vault.loginStreak || 0) > 1 ? '🔥 ' + vault.loginStreak + ' day streak' : '';
  }
  const dBtn = $('claimDailyBtn');
  if (dBtn) {
    if (dailyAvailable()) { dBtn.disabled = false; dBtn.classList.add('ready'); dBtn.textContent = "Claim today's treat"; }
    else { dBtn.disabled = true; dBtn.classList.remove('ready'); dBtn.textContent = 'Come back tomorrow 🌙'; }
  }
  const gBtn = $('claimGiftBtn');
  if (gBtn) {
    if (freeGiftReady()) { gBtn.disabled = false; gBtn.classList.add('ready'); gBtn.textContent = 'Open gift 🎁'; }
    else { gBtn.disabled = true; gBtn.classList.remove('ready'); gBtn.textContent = 'Next gift in ' + fmtCountdown(FREE_GIFT_MS - (Date.now() - (vault.lastGift || 0))); }
  }
}

function updateGiftDot() { const ready = anyRewardReady(); const d = $('giftDot'); if (d) d.classList.toggle('show', ready); const g = $('giftBtn'); if (g) g.setAttribute('aria-label', ready ? 'Daily rewards and free gifts, a treat is ready' : 'Daily rewards and free gifts'); }

$('giftBtn').addEventListener('click', () => { renderGifts(); $('giftModal').classList.add('show'); const c = $('claimDailyBtn'); if (c) setTimeout(() => { try { c.focus(); } catch (e) {} }, 40); });
$('claimDailyBtn').addEventListener('click', claimDaily);
$('claimGiftBtn').addEventListener('click', claimFreeGift);

// Live-update the gift modal countdown while it's open; refresh the badge periodically.
setInterval(() => {
  if ($('giftModal').classList.contains('show')) renderGifts();
  updateGiftDot();
}, 1000);

updateGiftDot();
// A3508: never open the gift modal on load. The Gifts button and its dot are
// the prompt, so the board is playable the moment it appears.

// ============ POWER PLAY QUEST CHAIN (always on) ============
const POWER_QUESTS = [
  { text: 'Make your first 10 power-ups (match 4 or more snacks).', goal: 10, cur: v => v.stats.powerups_made || 0, coins: 150, reward: { shuffle: 1 }, done: 'Power snacks unlocked!' },
  { text: 'Create 3 rainbow tiles (match 5 in a row).', goal: 3, cur: v => v.stats.rainbows_made || 0, coins: 400, reward: { rainbow: 1 }, done: 'Taste the rainbow!' },
  { text: 'Use 5 boosters under the board.', goal: 5, cur: v => v.stats.boosters_used || 0, coins: 600, reward: { treat: 1 }, done: 'Booster pro!' },
  { text: 'Make 50 power-ups in total.', goal: 50, cur: v => v.stats.powerups_made || 0, coins: 1200, reward: { shuffle: 2, rainbow: 1 }, done: 'You are a power legend!' },
];
function powerQIdx() { return vault.powerQuest || 0; }
function claimPowerQuest() {
  const q = POWER_QUESTS[powerQIdx()]; if (!q || q.cur(vault) < q.goal) return;
  vault.powerQuest = powerQIdx() + 1;
  vault.coins += q.coins; vault.stats.lifetime_coins += q.coins;
  const rtxt = [];
  if (q.reward) for (const k in q.reward) { grantBooster(k, q.reward[k]); const b = BOOSTERS.find(x => x.id === k); rtxt.push(q.reward[k] + '×' + (b ? b.emoji : '')); }
  showToast('? ' + q.done + ' +' + q.coins + ' 🪙 ' + rtxt.join(' '), 'achievement');
  Audio.sfxAchievement(); buzz(40);
  updateHUD(); saveVault(); checkAchievements(); renderQuests();
}
function renderPowerQuests(list) {
  const title = document.createElement('div');
  title.style.cssText = 'font-family:Fraunces,serif;font-weight:900;font-size:15px;color:var(--cocoa);margin:14px 0 8px';
  title.textContent = '⚡ Power Play';
  list.appendChild(title);
  const idx = powerQIdx();
  const card = document.createElement('div');
  card.style.cssText = 'background:var(--milk);border:2px solid var(--cream-deep);border-radius:14px;padding:12px 14px;margin-bottom:9px';
  if (idx >= POWER_QUESTS.length) {
    card.innerHTML = '<div style="font-family:Fraunces,serif;font-weight:900;font-size:14px;color:var(--cocoa)">⚡ Power Play</div><div style="font-size:12px;color:var(--cocoa-soft);margin-top:3px;font-style:italic">All power quests done. You\'re a legend. ✨</div>';
  } else {
    const q = POWER_QUESTS[idx], cur = Math.min(q.cur(vault), q.goal), pct = Math.min(100, Math.floor(cur / q.goal * 100)), ready = cur >= q.goal;
    const rtxt = q.reward ? Object.keys(q.reward).map(k => { const b = BOOSTERS.find(x => x.id === k); return q.reward[k] + (b ? b.emoji : ''); }).join(' ') : '';
    card.innerHTML = `<div style="font-family:Fraunces,serif;font-weight:900;font-size:14px;color:var(--cocoa)">? Power Play <span style="font-size:10px;color:var(--cocoa-soft)">${idx + 1}/${POWER_QUESTS.length}</span>×2</div>
      <div style="font-size:12px;color:var(--cocoa-soft);margin:3px 0 7px;font-style:italic">${q.text}</div>
      <div style="background:var(--cream-deep);border-radius:100px;height:8px;overflow:hidden"><div style="height:100%;width:${pct}%;background:linear-gradient(90deg,var(--rose),var(--sun));border-radius:100px">×2</div></div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px">
        <span style="font-size:11px;font-weight:800;color:var(--cocoa-soft)">${cur} / ${q.goal}</span>
        ${ready ? `<button class="shop-buy" id="claimPowerQ" style="padding:6px 14px">Claim 🪙 ${q.coins} ${rtxt}</button>` : `<span style="font-size:11px;font-weight:800;color:var(--cocoa-soft)">🪙 ${q.coins} ${rtxt}</span>`}
      </div>`;
  }
  list.appendChild(card);
  const cb = $('claimPowerQ'); if (cb) cb.addEventListener('click', claimPowerQuest);
}
document.querySelectorAll('[data-close]').forEach(btn => {
  btn.addEventListener('click', (e) => {
    e.target.closest('.modal-backdrop').classList.remove('show');
  });
});
document.querySelectorAll('.modal-backdrop').forEach(bd => {
  bd.addEventListener('click', (e) => {
    if (e.target === bd) bd.classList.remove('show');
  });
});

// Escape key closes any open modal
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const gift = $('giftModal');
    const wasGift = gift && gift.classList.contains('show');
    document.querySelectorAll('.modal-backdrop.show').forEach(bd => bd.classList.remove('show'));
    if (wasGift) { const g = $('giftBtn'); if (g) g.focus(); }
  }
  if (e.key !== 'Tab') return;
  const modal = document.querySelector('.modal-backdrop.show');
  if (!modal) return;
  const items = [...modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(el => !el.disabled && el.offsetParent !== null);
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});

// ============ SEASONAL SYSTEM ============
function getSeason() {
  const m = new Date().getMonth();
  if (m >= 2 && m <= 4) return 'spring';
  if (m >= 5 && m <= 7) return 'summer';
  if (m >= 8 && m <= 10) return 'autumn';
  return 'winter';
}

const SEASONAL_DATA = {
  spring: { label: '🌸 Spring' },
  summer: { label: '☀️ Summer' },
  autumn: { label: '🍂 Autumn' },
  winter: { label: '❄️ Winter' }
};

function applySeasonal() {
  const season = getSeason();
  const tint = $('seasonalTint');
  if (tint) tint.className = 'seasonal-tint ' + season;
}

// ============ DAILY BONUS ============
function checkDailyBonus() {
  const today = new Date().toISOString().slice(0, 10);
  if (vault.last_daily !== today) {
    vault.last_daily = today;
    vault.coins += 50;
    vault.stats.lifetime_coins += 50;
    saveVaultNow();
    showToast('🎉 Daily bonus! +50 🪙', 'achievement');
    updateHUD();
  }
}

// ============ SHARE STATS ============
$('shareBtn').addEventListener('click', () => {
  const guestEmojis = GUESTS.map(g => g.emoji).join('');
  const season = getSeason();
  const seasonLabel = SEASONAL_DATA[season].label;
  const text = `☕ My Cozy Cafe ${seasonLabel}\n` +
    `🪙 ${vault.coins} coins \u00b7 \u2764\ufe0f ${vault.happiness} happy guests\n` +
    `🍽️ ${vault.stats.guests_served} served · ${vault.stats.matches} matches · ${vault.stats.max_combo}x best combo\n` +
    `🏆 ${vault.achievements.length}/${ACHIEVEMENTS.length} achievements\n` +
    `${guestEmojis}\n` +
    `Play at jvdesignstudio.co.uk`;

  if (navigator.share) {
    navigator.share({ text }).catch(() => {});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(text).then(() => {
      showToast('Stats copied to clipboard! 📋');
    }).catch(() => {
      showToast('Couldn\'t copy, try again');
    });
  } else {
    showToast('Sharing not supported on this browser');
  }
});

// ============ GUEST BIO (tap avatar) ============
$('guestAvatar').addEventListener('click', () => {
  if (!currentGuest) return;
  $('bioTitle').textContent = currentGuest.name + ' ' + currentGuest.emoji;
  const facts = currentGuest.facts || [];
  const favLabel = TILE_DATA[currentGuest.favourite].label;
  const hatedLabel = TILE_DATA[currentGuest.hated].label;
  let html = `<p><strong>Favourite:</strong> ${favLabel} (2× coins!)</p>`;
  html += `<p><strong>Least favourite:</strong> ${hatedLabel} (breaks your streak)</p>`;
  html += `<p style="margin-top:12px; padding-top:12px; border-top:1px dashed var(--cream-deep);">`;
  html += facts.map(f => `<em>"${f}"</em>`).join('<br><br>');
  html += `</p>`;
  $('bioContent').innerHTML = html;
  $('bioModal').classList.add('show');
});

// ============ KEYBOARD CONTROLS ============
let kbCursor = null;

document.addEventListener('keydown', (e) => {
  if (document.querySelector('.modal-backdrop.show')) return;
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) return;
  Audio.init();

  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d'].includes(e.key)) {
    e.preventDefault();
    if (!kbCursor) {
      kbCursor = { r: 3, c: 3 };
    } else {
      const dir = { ArrowUp: [-1,0], w: [-1,0], ArrowDown: [1,0], s: [1,0],
                    ArrowLeft: [0,-1], a: [0,-1], ArrowRight: [0,1], d: [0,1] };
      const d = dir[e.key];
      if (d) {
        kbCursor.r = Math.max(0, Math.min(GRID_SIZE-1, kbCursor.r + d[0]));
        kbCursor.c = Math.max(0, Math.min(GRID_SIZE-1, kbCursor.c + d[1]));
      }
    }
    renderKBCursor();
    return;
  }

  if ((e.key === ' ' || e.key === 'Enter') && kbCursor) {
    e.preventDefault();
    if (busy) return;
    handleTap(kbCursor.r, kbCursor.c);
    renderKBCursor();
    return;
  }
});

function renderKBCursor() {
  [...boardEl.children].forEach(el => el.classList.remove('kb-cursor'));
  if (kbCursor) {
    const idx = kbCursor.r * GRID_SIZE + kbCursor.c;
    const el = boardEl.children[idx];
    if (el) {
      el.classList.add('kb-cursor');
      boardEl.setAttribute('aria-activedescendant', el.id);
    }
  } else {
    boardEl.removeAttribute('aria-activedescendant');
  }
}

// ============ TUTORIAL ============
const TUTORIAL_PAGES = [
  { icon: '☕', title: 'Welcome to the <em>Cafe</em>', body: 'Match snacks to serve your guests. Swap two adjacent tiles to line up three or more of the same kind.' },
  { icon: '⭐', title: 'Guest <em>Cravings</em>', body: 'Each guest wants a specific snack. Match their favourite to fill their craving bar, and earn 2× coins! The snack icon in the HUD shows what they want.' },
  { icon: '⚡', title: '<em>Power-Ups</em>', body: 'Match 4 in a row for a striped tile that clears a whole line. Match 5 for a rainbow tile that clears every tile of one type. Swap two power-ups together for a super combo!' },
  { icon: '🛍️', title: 'The <em>Shop</em>', body: 'Spend coins on hats, accessories, backgrounds, trails, and tile skins. Tap a guest\'s avatar to learn about them. Your purchases are shared with other JVDesignStudio games.' },
  { icon: '✨', title: 'One more thing...', body: 'There are no fail states. No lives. No timers. The cafe is here whenever you need it. Enjoy.' }
];

let tutorialPage = 0;

function showTutorial() {
  tutorialPage = 0;
  renderTutorialPage();
  $('tutorialModal').classList.add('show');
}

function renderTutorialPage() {
  const page = TUTORIAL_PAGES[tutorialPage];
  $('tutorialContent').innerHTML = `
    <div class="tut-step">Step ${tutorialPage + 1} of ${TUTORIAL_PAGES.length}</div>
    <span class="tut-icon">${page.icon}</span>
    <h3>${page.title}</h3>
    <p>${page.body}</p>
  `;
  $('tutNext').textContent = tutorialPage < TUTORIAL_PAGES.length - 1 ? 'Next ?' : 'Let\'s go! ?';
}

$('tutNext').addEventListener('click', () => {
  tutorialPage++;
  if (tutorialPage >= TUTORIAL_PAGES.length) {
    $('tutorialModal').classList.remove('show');
    vault.tutorial_seen = true;
    saveVaultNow();
    return;
  }
  renderTutorialPage();
});

$('tutSkip').addEventListener('click', () => {
  $('tutorialModal').classList.remove('show');
  vault.tutorial_seen = true;
  saveVaultNow();
});

function init() {
  // Time-based secret achievement triggers
  const hour = new Date().getHours();
  if (hour >= 0 && hour < 4) vault.stats.played_at_night = true;
  if (hour >= 5 && hour < 7) vault.stats.played_at_dawn = true;

  shiftServed = 0;
  preShiftVault = JSON.parse(JSON.stringify(vault));
  createBoard();
  buildBoardOnce();
  refillQueue();
  nextGuest();
  render();
  updateHUD();
  applyCosmetics();
  applySeasonal();
  checkAchievements();
  startAmbientSystems();

  // Daily bonus check
  checkDailyBonus();

  // Tutorial on first ever visit - skip during shift, cafe is now shift-only
  if (!vault.tutorial_seen && false) {
    setTimeout(showTutorial, 600);
  }
  const ag = document.getElementById('shiftAgain');
  if(ag) ag.addEventListener('click', ()=>{ $('shiftResult').classList.remove('show'); resetShift(); });
}

init();
