/* ===== CALL OF THE CARDS - GAME ENGINE (v2 alpha) =====
 *
 * One fortress, one crown. Both rivals build a party, spend Gold each turn
 * and try to hold 18 Power at the start of a turn to storm the Fortress.
 * Companions add Power, Tricks disrupt the other side, Artifacts bend the rules.
 *
 * The public shape (CallOfCardsGame, CARD_DB, state.p1/p2) is kept stable so
 * the page's save/story hooks and tests keep working.
 *
 * Modes: 'ai' (solo), 'pvp' (pass and play) and 'online' (two devices/tabs).
 * Online games are transport-agnostic. The page supplies `onAction(action,
 * snapshot)` and feeds remote messages back through `applyRemoteAction()`.
 */

const CARD_DB = {
  companions: [
    { id:'squire',    name:'Squire',           emoji:'🛡️', cost:1, power:1, type:'companion', text:'When recruited, draw 1 card if you already control another companion; otherwise gain 1 Gold.', effect:'draw_or_gold' },
    { id:'rogue',     name:'Wandering Rogue',  emoji:'🗡️', cost:1, power:2, type:'companion', text:'Fast, cheap pressure with no extra rules.' },
    { id:'scout',     name:'Forest Scout',     emoji:'🌿', cost:2, power:2, type:'companion', text:'When recruited, draw 1 card.', effect:'draw1' },
    { id:'smith',     name:'Dwarven Smith',    emoji:'⚒️', cost:2, power:2, type:'companion', text:'When recruited, your strongest other companion gains +1 Power for good.', effect:'forge1' },
    { id:'archer',    name:'Elf Archer',       emoji:'🏹', cost:2, power:3, type:'companion', text:'Swift, precise, never misses.' },
    { id:'healer',    name:'Healer',           emoji:'💚', cost:2, power:2, type:'companion', text:'While the Healer is in play, each of your companions (including the Healer) gains +1 Power. This stacks with Rings and other Healers.', effect:'aura_heal' },
    { id:'captain',   name:'Captain of the Guard', emoji:'🧙', cost:3, power:4, type:'companion', text:'While the Captain is in play, your party gains +1 Power.', effect:'aura_captain' },
    { id:'engineer',  name:'Siege Engineer',   emoji:'🏗️', cost:3, power:4, type:'companion', text:'When recruited, deal 1 damage to the Rival\'s strongest companion.', effect:'on_play_damage1' },
    { id:'thief',     name:'Shadow Thief',     emoji:'🦇', cost:2, power:2, type:'companion', text:'When recruited, the Rival discards 1 card.', effect:'rival_discard' },
    { id:'knight',    name:'Dragon Knight',    emoji:'🐲', cost:4, power:5, type:'companion', text:'The biggest hitter in the deck.' }
  ],
  tricks: [
    { id:'ambush',    name:'Ambush',        emoji:'🗡️', cost:1, type:'trick', effect:'damage2',      text:'Deal 2 damage to the Rival\'s strongest companion. If they have none, draw 1 card.' },
    { id:'rally',     name:'Rally',         emoji:'📯', cost:1, type:'trick', effect:'rally2',       text:'Your party gains +2 Power for this turn and the next.' },
    { id:'reinforce', name:'Reinforce',     emoji:'⚔️', cost:2, type:'trick', effect:'reinforce2',   text:'Give your strongest companion +2 Power for good.' },
    { id:'scout_ahead', name:'Scout Ahead', emoji:'🧭', cost:1, type:'trick', effect:'draw2',        text:'Draw 2 cards.' },
    { id:'fortify',   name:'Fortify',       emoji:'🏰', cost:2, type:'trick', effect:'fortify3',     text:'Your party gains +3 Power for this turn and the next.' },
    { id:'bribe',     name:'Bribe',         emoji:'💰', cost:2, type:'trick', effect:'rival_discard',text:'The Rival discards 1 random card.' },
    { id:'sweep',     name:'Sneak Attack',  emoji:'🥷', cost:2, type:'trick', effect:'damage_all1',  text:'Deal 1 damage to every Rival companion.' },
    { id:'fireball',  name:'Fireball',      emoji:'🔥', cost:2, type:'trick', effect:'damage3',      text:'Deal 3 damage to the Rival\'s strongest companion.' }
  ],
  artifacts: [
    { id:'ring',   name:'Ring of Courage',   emoji:'💍', cost:3, type:'artifact', effect:'allies_plus_1', text:'While in play, each of your companions gains +1 Power.' },
    { id:'shield', name:'Shield of Ages',    emoji:'🛡️', cost:3, type:'artifact', effect:'storm_minus_1', text:'While in play, the Fortress needs 1 less Power to storm (17 instead of 18).' },
    { id:'sword',  name:'Sword of Dawn',     emoji:'⚔️', cost:3, type:'artifact', effect:'storm_plus_2',  text:'While in play, your party gains +2 Power.' },
    { id:'amulet', name:'Amulet of Renewal', emoji:'🔮', cost:2, type:'artifact', effect:'draw_1',        text:'At the start of each of your turns, draw 1 extra card.' },
    { id:'boots',  name:'Boots of Haste',    emoji:'👢', cost:2, type:'artifact', effect:'gold_1',        text:'At the start of each of your turns, gain 1 extra Gold.' },
    { id:'crown',  name:'Crown of Whispers', emoji:'👑', cost:2, type:'artifact', effect:'draw_on_play_2',text:'When acquired, draw 2 cards.' }
  ]
};

const STORM_POWER = 18;
const GOLD_PER_TURN = 3;
const MAX_HAND = 8;

function cocShuffle(arr, rand) {
  rand = rand || Math.random;
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

class CallOfCardsGame {
  constructor(mode) {
    this.mode = mode || 'ai'; // 'ai', 'pvp' or 'online'
    this.state = null;
    this.turnPhase = 'main';
    this.turnNumber = 0;
    this.gameOver = false;
    this.onStateChange = null;
    this.onGameEnd = null;
    this.onPassDevice = null;
    this.onAction = null;
    this.localPlayer = null;
    this.onlineConnected = false;
    this.isHost = false;
    this._seeded = false;
    this._rngState = 0;
    this.cycledThisTurn = false;
    this._recruitsThisTurn = 0;
    this._aiActing = false;
  }

  /* ---- deterministic RNG (online sync) ---- */
  seedRng(seed) {
    this._seeded = true;
    this._rngState = (Number(seed) || 0) >>> 0;
    return this;
  }

  random() {
    if (!this._seeded) return Math.random();
    let t = this._rngState += 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  shuffle(arr) {
    return cocShuffle(arr, () => this.random());
  }

  /* ---- setup ---- */
  buildDeck() {
    const deck = [];
    CARD_DB.companions.forEach(c => {
      for (let i = 0; i < 3; i++) deck.push({ ...c, uid: c.id + '_' + i + '_' + Math.random().toString(36).slice(2, 7) });
    });
    CARD_DB.tricks.forEach(t => {
      for (let i = 0; i < 2; i++) deck.push({ ...t, uid: t.id + '_t' + i + '_' + Math.random().toString(36).slice(2, 7) });
    });
    CARD_DB.artifacts.forEach(a => {
      deck.push({ ...a, uid: a.id + '_a_' + Math.random().toString(36).slice(2, 7) });
    });
    return this.shuffle(deck);
  }

  makePlayer(name, handSize) {
    const deck = this.buildDeck();
    return {
      name,
      hand: deck.splice(0, handSize == null ? 5 : handSize),
      field: [],
      artifacts: [],
      discard: [],
      completed: [],
      gold: 0,
      tempPower: 0,
      tempFresh: false,
      vp: 0,
      stormed: false,
      stormReady: false,
      deck
    };
  }

  initGame(seed) {
    if (seed != null) this.seedRng(seed);
    const p1 = this.makePlayer(this.mode === 'ai' ? 'You' : 'Player 1', 5);
    const p2 = this.makePlayer(this.mode === 'ai' ? 'Rival' : 'Player 2', 5);

    this.state = {
      p1,
      p2,
      quests: [{ id: 'fortress', name: 'Storm the Fortress', emoji: '🏰', req: STORM_POWER, vp: 1 }],
      turn: 1,
      activePlayer: 'p1',
      actionSeq: 0,
      log: [],
      winTarget: 1,
      stormPower: STORM_POWER
    };

    this.turnNumber = 1;
    this.gameOver = false;
    this.log('Both rivals take their seats. Reach ' + STORM_POWER + ' Power on your turn, then storm the Fortress.');
    this.startTurn();
    this.emit();
  }

  /* ---- helpers ---- */
  active() { return this.state[this.state.activePlayer]; }
  inactive() { return this.state[this.state.activePlayer === 'p1' ? 'p2' : 'p1']; }
  isAI() { return this.mode === 'ai' && this.state.activePlayer === 'p2'; }
  isOnline() { return this.mode === 'online'; }
  getAvailableGold(p) { return p.gold; }

  setLocalPlayer(key) {
    this.localPlayer = key === 'p2' ? 'p2' : 'p1';
    return this;
  }

  canLocalAct() {
    if (!this.state || this.gameOver) return false;
    if (this.mode !== 'online') return true;
    return !!(this.onlineConnected && this.state.activePlayer === this.localPlayer);
  }

  serialize() {
    return {
      state: JSON.parse(JSON.stringify(this.state)),
      turnNumber: this.turnNumber,
      gameOver: this.gameOver,
      cycledThisTurn: !!this.cycledThisTurn,
      recruitsThisTurn: this._recruitsThisTurn || 0,
      seeded: this._seeded,
      rngState: this._rngState
    };
  }

  restore(snap) {
    if (!snap || !snap.state) return false;
    this.state = snap.state;
    if (!this.state.actionSeq) this.state.actionSeq = 0;
    this.turnNumber = snap.turnNumber || this.turnNumber || 1;
    this.gameOver = !!snap.gameOver;
    this.cycledThisTurn = !!snap.cycledThisTurn;
    this._recruitsThisTurn = snap.recruitsThisTurn || 0;
    this._seeded = !!snap.seeded;
    this._rngState = snap.rngState >>> 0;
    this.turnPhase = 'main';
    return true;
  }

  applyRemoteAction(action, snapshot) {
    if (!action) return false;
    if (snapshot) {
      const nextSeq = this.state ? (this.state.actionSeq || 0) + 1 : 1;
      if (action.seq && action.seq <= (this.state ? this.state.actionSeq || 0 : 0)) return false;
      if (action.seq && action.seq !== nextSeq) return false;
      if (this.state && action.actor && action.actor !== this.state.activePlayer) return false;
      this.restore(snapshot);
      this.emit();
      if (this.gameOver && this.onGameEnd) {
        const winner = this.state.p1.stormed ? this.state.p1 : (this.state.p2.stormed ? this.state.p2 : null);
        if (winner) this.onGameEnd(winner.name);
      }
      return true;
    }
    if (!this.state) return false;
    if (action.seq && action.seq <= (this.state.actionSeq || 0)) return false;
    if (action.actor && action.actor !== this.state.activePlayer) return false;
    const p = this.active();
    switch (action.kind) {
      case 'play': {
        const index = p.hand.findIndex(c => c.uid === action.uid);
        return index >= 0 ? this.playCard(index, false, true) : false;
      }
      case 'cycle': {
        const index = p.hand.findIndex(c => c.uid === action.uid);
        return index >= 0 ? this.cycleCard(index, true) : false;
      }
      case 'storm':
        return this.storm(true);
      case 'end':
        return this.endTurn(true);
      default:
        return false;
    }
  }

  _broadcastAction(kind, payload, actor) {
    if (this.mode !== 'online' || !this.onAction || !this.state) return;
    const action = Object.assign({
      kind,
      actor: actor || this.state.activePlayer,
      seq: (this.state.actionSeq || 0) + 1
    }, payload || {});
    this.state.actionSeq = action.seq;
    this.onAction(action, this.serialize());
  }

  /* Compatibility shims for the older playtest page. */
  get recruitsThisTurn() { return this._recruitsThisTurn || 0; }
  get maxRecruitsPerTurn() { return 2; }
  get discardedThisTurn() { return this.cycledThisTurn; }
  recruitCompanion(index) { return this.playCard(index); }
  purchaseArtifact(index) { return this.playCard(index); }
  discardCard(index) { return this.cycleCard(index); }
  canCompleteQuest(p, quest) {
    const req = quest && quest.id === 'fortress' ? this.stormReq(p) : (quest && quest.req ? quest.req : this.stormReq(p));
    return this.getTotalPower(p) >= req;
  }
  completeQuest() {
    const p = this.active();
    if (this.getTotalPower(p) >= this.stormReq(p)) p.stormReady = true;
    return this.storm();
  }

  stormReq(p) {
    const shield = p && p.artifacts.some(a => a.effect === 'storm_minus_1');
    return Math.max(4, STORM_POWER - (shield ? 1 : 0));
  }

  getTotalPower(p) {
    if (!p) return 0;
    const ring = p.artifacts.some(a => a.effect === 'allies_plus_1') ? 1 : 0;
    const healers = p.field.filter(c => c.id === 'healer').length;
    const captains = p.field.filter(c => c.id === 'captain').length;
    const sword = p.artifacts.some(a => a.effect === 'storm_plus_2') ? 2 : 0;
    let power = sword + (p.tempPower || 0) + captains;
    p.field.forEach(c => { power += Math.max(0, c.power) + ring + healers; });
    return power;
  }

  updateStormReady(p) {
    p = p || this.active();
    if (!p) return false;
    p.stormReady = !p.stormed && this.getTotalPower(p) >= this.stormReq(p);
    return p.stormReady;
  }

  canStorm(p) {
    p = p || this.active();
    return !this.gameOver && !p.stormed && !!p.stormReady && this.getTotalPower(p) >= this.stormReq(p);
  }

  drawCard(p) {
    if (!p || p.hand.length >= MAX_HAND) return false;
    if (!p.deck.length && p.discard.length) {
      p.deck = this.shuffle(p.discard.splice(0));
      this.log(p.name + ' shuffled their discard into a fresh deck.');
    }
    if (!p.deck.length) return false;
    p.hand.push(p.deck.shift());
    return true;
  }

  drawCards(p, count, source) {
    if (!p) return 0;
    let drawn = 0;
    for (let i = 0; i < count; i++) {
      if (!this.drawCard(p)) break;
      drawn++;
    }
    if (drawn < count) {
      const missing = count - drawn;
      const whose = p.name === 'You' ? 'Your' : p.name + "'s";
      const reason = p.hand.length >= MAX_HAND ? `hand is full (${MAX_HAND})` : 'deck and discard are empty';
      this.log(`${whose} ${reason}, so ${missing} draw${missing === 1 ? '' : 's'} could not be taken${source ? ' from ' + source : ''}.`);
    }
    return drawn;
  }

  discardRandom(p) {
    if (!p || !p.hand.length) return null;
    const i = Math.floor(this.random() * p.hand.length);
    const card = p.hand.splice(i, 1)[0];
    p.discard.push(card);
    return card;
  }

  /* ---- turn flow ---- */
  _settleTempPower(p) {
    if (!p) return;
    if (p.tempFresh) p.tempFresh = false;
    else p.tempPower = 0;
  }

  startTurn() {
    const p = this.active();
    this.turnPhase = 'main';
    this.cycledThisTurn = false;
    this._recruitsThisTurn = 0;

    let gold = GOLD_PER_TURN;
    if (p.artifacts.some(a => a.effect === 'gold_1')) gold += 1;
    // The second player gets +1 Gold, not an extra card, so the opening stays even.
    if (this.state.turn === 1 && p === this.state.p2) {
      gold += 1;
      this.log('The second player takes the first-move bonus: +1 Gold.');
    }
    p.gold += gold;

    let draws = 1;
    if (p.artifacts.some(a => a.effect === 'draw_1')) draws += 1;
    const oppPower = this.getTotalPower(this.inactive());
    if (oppPower - this.getTotalPower(p) >= 3) {
      draws += 1;
      this.log(`${p.name} trailed by 3 or more Power, so Underdog's Resolve drew an extra card.`);
    }
    const drawn = this.drawCards(p, draws);

    this.updateStormReady(p);
    if (p.stormReady) this.log(`${p.name} has the Fortress power. Storm it now!`);

    this.log(`Turn ${this.state.turn}: ${p.name} gained ${gold} Gold and drew ${drawn} card${drawn === 1 ? '' : 's'}.`);
  }

  endTurn(fromNetwork) {
    if (this.gameOver) return false;
    if (this.mode === 'online' && !fromNetwork && !this.canLocalAct()) return false;
    if (this.isAI()) return false;
    this._settleTempPower(this.active());

    if (this.mode === 'online') {
      const actor = this.state.activePlayer;
      this.state.activePlayer = actor === 'p1' ? 'p2' : 'p1';
      if (this.state.activePlayer === 'p1') {
        this.turnNumber++;
        this.state.turn = this.turnNumber;
      }
      this.startTurn();
      this.emit();
      if (!fromNetwork) this._broadcastAction('end', {}, actor);
      return true;
    }

    if (this.mode === 'pvp') {
      this.state.activePlayer = this.state.activePlayer === 'p1' ? 'p2' : 'p1';
      if (this.state.activePlayer === 'p1') {
        this.turnNumber++;
        this.state.turn = this.turnNumber;
      }
      const next = this.state.activePlayer;
      if (this.onPassDevice) {
        this.onPassDevice(next, () => { this.startTurn(); this.emit(); });
        return true;
      }
      this.startTurn();
      this.emit();
      return true;
    }

    this.state.activePlayer = 'p2';
    this.turnPhase = 'ai';
    this.log('The Rival studies the board...');
    this.emit();
    setTimeout(() => {
      if (this.gameOver) return;
      this.startTurn();
      this.emit();
      this._aiActing = true;
      this._aiStep(0);
    }, 800);
  }

  /* ---- player actions ---- */
  playCard(index, fromAI, fromNetwork) {
    if (this.gameOver || this.turnPhase !== 'main') return false;
    if (!fromAI && this.mode === 'ai' && this.state.activePlayer !== 'p1') return false;
    if (this.mode === 'online' && !fromNetwork && !this.canLocalAct()) return false;
    const p = this.active();
    const card = p.hand[index];
    if (!card) return false;
    if (card.cost > p.gold) return false;
    const playedUid = card.uid;

    p.hand.splice(index, 1);
    p.gold -= card.cost;

    if (card.type === 'companion') {
      const alliesBefore = p.field.slice();
      const opponent = this.inactive();
      const played = { ...card, basePower: card.power };
      p.field.push(played);
      this._recruitsThisTurn = (this._recruitsThisTurn || 0) + 1;
      this.log(`${p.name} recruited ${card.name} (${card.power} Power).`);
      switch (card.effect) {
        case 'draw1':
          this.drawCards(p, 1, card.name);
          this.log(`${card.name} drew 1 card.`);
          break;
        case 'draw_or_gold':
          if (alliesBefore.length) {
            this.drawCards(p, 1, card.name);
            this.log(`${card.name} drew 1 card.`);
          } else {
            p.gold += 1;
            this.log(`${card.name} had no other companion, so gained 1 Gold instead.`);
          }
          break;
        case 'forge1': {
          const target = alliesBefore.slice().sort((a, b) => b.power - a.power)[0];
          if (target) {
            const base = target.basePower != null ? target.basePower : target.power;
            target.power += 1;
            target.basePower = base + 1;
            this.log(`${card.name} forged +1 Power onto ${target.name}.`);
          } else {
            this.log(`${card.name} had no ally to forge for.`);
          }
          break;
        }
        case 'on_play_damage1': {
          const victim = opponent.field.slice().sort((a, b) => b.power - a.power)[0];
          if (victim) {
            this._damage(opponent, victim, 1);
            this.log(`${card.name} dealt 1 damage to ${victim.name}.`);
          } else {
            this.log(`${card.name} found no target.`);
          }
          break;
        }
        case 'rival_discard': {
          const lost = this.discardRandom(opponent);
          if (lost) this.log(`${card.name} struck! ${opponent.name} discarded ${lost.name}.`);
          break;
        }
        default:
          break;
      }
    } else if (card.type === 'artifact') {
      p.artifacts.push(card);
      this.log(`${p.name} claimed ${card.name}.`);
      if (card.effect === 'draw_on_play_2') {
        this.drawCards(p, 2, card.name);
        this.log(`${card.name} revealed 2 cards.`);
      }
    } else if (card.type === 'trick') {
      p.discard.push(card);
      this._applyTrick(card, p, this.inactive());
    } else {
      p.discard.push(card);
    }

    this.updateStormReady(this.inactive());
    this.emit();
    if (this.mode === 'online' && !fromNetwork) this._broadcastAction('play', { uid: playedUid });
    return true;
  }

  _applyTrick(card, caster, target) {
    const log = (m) => this.log(m);
    switch (card.effect) {
      case 'damage2': {
        const victim = target.field.slice().sort((a, b) => b.power - a.power)[0];
        if (victim) { this._damage(target, victim, 2); log(`${caster.name} played Ambush for 2 damage on ${victim.name}.`); }
        else { this.drawCards(caster, 1, 'Ambush'); log(`${caster.name} played Ambush, but there was no target, so drew 1.`); }
        break;
      }
      case 'damage3': {
        const victim = target.field.slice().sort((a, b) => b.power - a.power)[0];
        if (victim) { this._damage(target, victim, 3); log(`${caster.name} hurled a Fireball at ${victim.name} for 3 damage.`); }
        else { log(`${caster.name} cast Fireball at an empty field.`); }
        break;
      }
      case 'damage_all1': {
        if (!target.field.length) { log(`${caster.name} found no one to ambush.`); break; }
        target.field.slice().forEach(c => this._damage(target, c, 1, true));
        log(`${caster.name} launched a Sneak Attack on the whole Rival party.`);
        break;
      }
      case 'draw2':
        this.drawCards(caster, 2, 'Scout Ahead');
        log(`${caster.name} scouted ahead and drew 2 cards.`);
        break;
      case 'rival_discard': {
        const lost = this.discardRandom(target);
        log(lost ? `${caster.name} bribed a contact: ${target.name} discarded ${lost.name}.` : `${caster.name} found no one to bribe.`);
        break;
      }
      case 'rally2':
        caster.tempPower += 2;
        caster.tempFresh = true;
        log(`${caster.name} sounded the Rally: +2 Power for this turn and the next.`);
        break;
      case 'fortify3':
        caster.tempPower += 3;
        caster.tempFresh = true;
        log(`${caster.name} fortified the camp: +3 Power for this turn and the next.`);
        break;
      case 'reinforce2': {
        const ally = caster.field.slice().sort((a, b) => b.power - a.power)[0];
        if (ally) {
          const base = ally.basePower != null ? ally.basePower : ally.power;
          ally.power += 2;
          ally.basePower = base + 2;
          log(`${caster.name} reinforced ${ally.name} (+2 Power).`);
        } else log(`${caster.name} had no one to reinforce.`);
        break;
      }
      default:
        break;
    }
  }

  _damage(owner, companion, amount, quiet) {
    if (!owner || !companion) return;
    const damage = Math.max(0, amount || 0);
    companion.power = Math.max(0, (companion.power || 0) - damage);
    if (companion.power <= 0) {
      const i = owner.field.indexOf(companion);
      if (i >= 0) owner.field.splice(i, 1);
      const restored = Math.max(0, companion.basePower != null ? companion.basePower : companion.power);
      owner.discard.push({ ...companion, power: restored });
      if (!quiet) this.log(`${companion.name} was defeated and left the field.`);
      else this.log(`${companion.name} fell in the sneak attack.`);
    }
  }

  cycleCard(index, fromNetwork) {
    if (this.gameOver || this.turnPhase !== 'main' || this.cycledThisTurn) return false;
    if (this.mode === 'ai' && this.state.activePlayer !== 'p1') return false;
    if (this.mode === 'online' && !fromNetwork && !this.canLocalAct()) return false;
    const p = this.active();
    const card = p.hand.splice(index, 1)[0];
    if (!card) return false;
    const cycledUid = card.uid;
    p.discard.push(card);
    const drew = this.drawCards(p, 1, 'Cycle');
    this.cycledThisTurn = true;
    this.log(drew ? `${p.name} cycled ${card.name} and drew a replacement.` : `${p.name} cycled ${card.name}.`);
    this.updateStormReady(this.inactive());
    this.emit();
    if (this.mode === 'online' && !fromNetwork) this._broadcastAction('cycle', { uid: cycledUid });
    return true;
  }

  storm(fromNetwork) {
    if (this.mode === 'online' && !fromNetwork && !this.canLocalAct()) return false;
    if (!this.canStorm()) return false;
    const p = this.active();
    p.vp = this.state.winTarget;
    p.stormed = true;
    this.gameOver = true;
    this.log(`🏆 ${p.name} stormed the Fortress with ${this.getTotalPower(p)} Power and took the crown!`);
    this.emit();
    if (this.onGameEnd) this.onGameEnd(p.name);
    if (this.mode === 'online' && !fromNetwork) this._broadcastAction('storm', {});
    return true;
  }

  /* ---- rival AI ---- */
  _aiStep(depth) {
    if (this.gameOver) { this._aiActing = false; return; }
    if (depth > 14) return this._finishAITurn();
    const ai = this.active();
    const opp = this.inactive();

    if (this.canStorm(ai)) { this.storm(); this._aiActing = false; return; }

    const choice = this._aiChoose(ai, opp);
    if (!choice) return this._finishAITurn();

    if (!this.playCard(choice.index, true)) return this._finishAITurn();
    if (this.gameOver) { this._aiActing = false; return; }
    this._aiTurnTimer = setTimeout(() => this._aiStep(depth + 1), 550);
    return;
  }

  _aiChoose(ai, opp) {
    let best = null;
    const oppPower = this.getTotalPower(opp);
    const myPower = this.getTotalPower(ai);
    const need = this.stormReq(ai);
    const oppNeed = this.stormReq(opp);
    const strongestOpp = opp.field.slice().sort((a, b) => b.power - a.power)[0];
    const oppThreat = !!opp.field.length && (opp.stormReady || oppPower >= oppNeed - 2);
    const aiHasAura = ai.field.some(c => c.id === 'healer' || c.id === 'captain')
      || ai.artifacts.some(a => a.effect === 'allies_plus_1');

    ai.hand.forEach((card, index) => {
      if (card.cost > ai.gold) return;
      let score = 0;
      if (card.type === 'companion') {
        score = (card.power || 0) / Math.max(1, card.cost) * 1.4;
        if (myPower + (card.power || 0) >= need) score += 3;
        if (card.effect === 'aura_heal') score += ai.field.length >= 1 ? 2.2 : 1.0;
        if (card.effect === 'aura_captain') score += ai.field.length >= 1 ? 1.6 : 0.9;
        if (card.effect === 'draw1') score += 1.2;
        if (card.effect === 'draw_or_gold') score += ai.field.length >= 1 ? 1.2 : 0.7;
        if (card.effect === 'forge1') score += ai.field.length >= 1 ? 1.3 : 0.2;
        if (card.effect === 'on_play_damage1') {
          score += strongestOpp ? (1 + (strongestOpp.power <= 1 ? 1.1 : 0.2)) : 0.2;
          if (oppThreat) score += 0.8;
        }
        if (card.effect === 'rival_discard') score += opp.hand.length >= 3 ? 1.3 : 0.6;
      } else if (card.type === 'trick') {
        if (card.effect === 'rally2' || card.effect === 'fortify3') {
          const boost = card.effect === 'rally2' ? 2 : 3;
          score = myPower + boost >= need ? 4.2 : 0.9;
        } else if (card.effect === 'draw2') {
          score = ai.hand.length <= 5 ? 2.4 : (ai.hand.length <= 7 ? 1.2 : 0.4);
        } else if (card.effect === 'reinforce2') {
          score = ai.field.length ? 2.0 : 0.2;
          if (oppThreat) score += 0.6;
        } else if (card.effect === 'damage3' || card.effect === 'damage2' || card.effect === 'damage_all1') {
          if (!opp.field.length) {
            score = card.effect === 'damage2' ? 1.0 : 0.3;
          } else {
            const damage = card.effect === 'damage3' ? 3 : (card.effect === 'damage2' ? 2 : 1);
            const kills = card.effect === 'damage_all1'
              ? opp.field.filter(c => c.power <= 1).length
              : (strongestOpp && damage >= strongestOpp.power ? 1 : 0);
            score = 1.7 + (oppThreat ? 2.2 : 0) + kills * 0.6 + (damage >= 2 ? 0.3 : 0);
          }
        } else if (card.effect === 'rival_discard') {
          score = opp.hand.length >= 3 ? 1.9 : 0.8;
        }
      } else if (card.type === 'artifact') {
        if (card.effect === 'allies_plus_1') score = 1.2 + ai.field.length * 0.7 + (aiHasAura ? 0.4 : 0);
        else if (card.effect === 'storm_plus_2') score = 1.4 + (myPower + 2 >= need ? 2.2 : 0.4);
        else if (card.effect === 'storm_minus_1') score = 1.3 + (myPower >= need - 1 ? 2.4 : 0.4);
        else if (card.effect === 'draw_1') score = 2.0;
        else if (card.effect === 'gold_1') score = 1.7;
        else if (card.effect === 'draw_on_play_2') score = 1.8;
      }
      // Keep a little gold for a storm-turn trick if it is close.
      if (card.cost >= ai.gold && myPower < need && myPower >= need - 2) score -= 0.6;
      score -= card.cost * 0.15;
      if (!best || score > best.score) best = { index, score };
    });

    if (best && best.score > 0.8) return best;
    return null;
  }

  _finishAITurn() {
    if (this.gameOver) return;
    this._settleTempPower(this.active());
    this.state.activePlayer = 'p1';
    this.turnNumber++;
    this.state.turn = this.turnNumber;
    this.startTurn();
    this.emit();
  }

  log(msg) {
    if (!this.state) return;
    this.state.log.unshift(msg);
    if (this.state.log.length > 40) this.state.log.pop();
  }

  emit() {
    if (this.onStateChange) this.onStateChange(this.state);
  }
}

window.CallOfCardsGame = CallOfCardsGame;
window.CARD_DB = CARD_DB;
window.COC_STORM_POWER = STORM_POWER;
