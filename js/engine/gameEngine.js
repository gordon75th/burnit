import {
  BOARD_SIZE,
  BOARD_SPACES,
  BREAKING_NEWS_CARDS,
  LOBBY_PRESETS,
  LOAN_GO_INTEREST_RATE,
  LOAN_INCREMENT,
  MAX_LOAN_DEBT,
  POWERUP_CARDS,
  SECTORS,
  getSectorCompanies,
} from '../data/boardData.js?v=7';
import {
  createInitialStocks,
  adjustSectorPrice,
  adjustAllSectors,
  setSectorPrice,
  quoteStockBuy,
  quoteStockSell,
  tickOrganicMarket,
  getPlayerStockValue,
} from './stockMarket.js?v=7';
import {
  rollSlotReels,
  evaluateSlots,
  generateRocketCrashPoint,
  spinRouletteNumber,
  evaluateRoulette,
  pickBriefcaseOutcome,
  MEMECOIN_SLICES,
  drawBlackjackCard,
  scoreBlackjackHand,
  playDealerBlackjack,
  simulatePlinkoDrop,
} from './minigames.js?v=7';
import {
  GLOBAL_EVENTS,
  pickNextGlobalEvent,
  evaluateMilestones,
} from './worldEvents.js?v=7';

export const SAVE_STORAGE_KEY = 'megacorp_monopoly_save_v1';

const ALL_CARD_IDS = Object.keys(POWERUP_CARDS);
const SECONDARY_GRACE_ACTIONS = new Set([
  'BUY_STOCK',
  'SELL_STOCK',
  'UPGRADE_PROPERTY',
  'DOWNGRADE_PROPERTY',
  'MORTGAGE_PROPERTY',
  'TAKE_LOAN',
  'REPAY_LOAN',
  'USE_POWERUP',
]);

function createEmptyStats(startingCash = 0) {
  return {
    rentCollected: 0,
    rentPaid: 0,
    dividendsEarned: 0,
    casinoNet: 0,
    casinoWins: 0,
    propertiesBought: 0,
    upgradesBuilt: 0,
    tradesCompleted: 0,
    powerupsUsed: 0,
    turnsInJail: 0,
    doublesRolled: 0,
    peakNetWorth: startingCash,
  };
}

export class GameEngine {
  constructor(initialState = null) {
    this.state = initialState;
    this.listeners = new Set();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(event = null) {
    for (const fn of this.listeners) {
      fn(this.state, event);
    }
  }

  static createNewGame(config) {
    const preset = LOBBY_PRESETS[config.presetId] || LOBBY_PRESETS.party20;
    const startingCash = Number(config.startingCash) || preset.startingCash;
    const players = config.players.map((p, idx) => ({
      id: p.id || `p${idx + 1}`,
      name: (p.name || `Player ${idx + 1}`).trim().slice(0, 18),
      color: p.color,
      avatar: p.avatar,
      isBot: !!p.isBot,
      peerId: p.peerId || null,
      cash: startingCash,
      pos: 0,
      inJail: false,
      jailTurns: 0,
      doublesCount: 0,
      bankrupt: false,
      stocks: {},
      cards: [], // clean start
      donutAttemptsThisTurn: 0,
      loanDebt: 0,
      consecutiveTimeouts: 0,
      isAfk: false,
      milestones: [],
      stats: createEmptyStats(startingCash),
    }));

    const properties = {};
    for (const space of BOARD_SPACES) {
      if (space.type === 'COMPANY' || space.type === 'FINTECH' || space.type === 'LOGISTICS') {
        properties[space.id] = {
          ownerId: null,
          level: 0, // 0 = base, 1..4 = Branches, 5 = Mega-HQ
          mortgaged: false,
          mortgagedPrincipal: 0,
          frozenTurns: 0, // DNS DDoS sabotage
          surgeTurns: 0, // Surge Pricing Power-Up (2x rent)
        };
      }
    }

    const initialHistoryValues = Object.fromEntries(players.map((p) => [p.id, startingCash]));

    return {
      gameId: `g_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      turnSeq: 1,
      actionSeq: 1,
      rollEventSeq: 0,
      lastRollEvent: null,
      rentEventSeq: 0,
      lastRentEvent: null,
      milestoneEventSeq: 0,
      lastMilestoneEvent: null,
      boardPopSeq: 0,
      lastBoardPopEvent: null,
      settings: {
        presetId: preset.id,
        presetName: preset.name,
        winMode: preset.winMode,
        maxRounds: config.maxRounds || preset.maxRounds,
        targetNetWorth: config.targetNetWorth || preset.targetNetWorth,
        startingCash,
        quickBuild: config.quickBuild ?? preset.quickBuild,
        auctionsEnabled: config.auctionsEnabled ?? preset.auctionsEnabled,
        timerPreset: config.timerPreset || 'normal',
        worldEventsEnabled: config.worldEventsEnabled ?? true,
      },
      round: 1,
      currentPlayerIndex: 0,
      phase: 'PRE_ROLL', // PRE_ROLL | ACTION_REQUIRED | POST_ROLL | GAME_OVER
      lastDice: [1, 1],
      extraRollAvailable: false,
      players,
      properties,
      stocks: createInitialStocks(),
      sectorScandals: {}, // { SECTOR: { ownerId, turnsLeft } }
      activeEvent: null,
      lastEventId: null,
      milestones: {},
      timer: null,
      pendingAction: null,
      pendingTrade: null,
      winnerId: null,
      winReason: null,
      rankings: [],
      netWorthHistory: [{ round: 1, values: initialHistoryValues }],
      log: [
        {
          id: 1,
          playerId: players[0].id,
          color: players[0].color,
          text: `Welcome to MegaCorp Monopoly (${preset.name})! ${players[0].name} rolls first.`,
        },
      ],
    };
  }

  static normalizeState(state) {
    if (!state || typeof state !== 'object') return state;
    if (!state.settings) state.settings = {};
    if (!state.settings.timerPreset) state.settings.timerPreset = 'normal';
    if (typeof state.settings.worldEventsEnabled !== 'boolean') state.settings.worldEventsEnabled = true;
    if (!state.milestones) state.milestones = {};
    if (typeof state.milestoneEventSeq !== 'number') state.milestoneEventSeq = 0;
    if (!('lastMilestoneEvent' in state)) state.lastMilestoneEvent = null;
    if (typeof state.boardPopSeq !== 'number') state.boardPopSeq = 0;
    if (!('lastBoardPopEvent' in state)) state.lastBoardPopEvent = null;
    if (!('activeEvent' in state)) state.activeEvent = null;
    if (!('lastEventId' in state)) state.lastEventId = null;
    if (!('timer' in state)) state.timer = null;
    if (!('winReason' in state)) state.winReason = null;
    if (!Array.isArray(state.netWorthHistory)) state.netWorthHistory = [];

    for (const p of state.players || []) {
      if (typeof p.loanDebt !== 'number') p.loanDebt = 0;
      if (typeof p.consecutiveTimeouts !== 'number') p.consecutiveTimeouts = 0;
      if (typeof p.isAfk !== 'boolean') p.isAfk = false;
      if (!Array.isArray(p.milestones)) p.milestones = [];
      if (!Array.isArray(p.cards)) p.cards = [];
      if (!p.stocks) p.stocks = {};
      p.stats = { ...createEmptyStats(p.cash || 0), ...(p.stats || {}) };
    }
    for (const [sid, pr] of Object.entries(state.properties || {})) {
      if (typeof pr.surgeTurns !== 'number') pr.surgeTurns = 0;
      if (typeof pr.frozenTurns !== 'number') pr.frozenTurns = 0;
      if (typeof pr.mortgagedPrincipal !== 'number') {
        const sp = BOARD_SPACES[Number(sid)];
        pr.mortgagedPrincipal = pr.mortgaged && sp?.price ? Math.round(sp.price * 0.5) : 0;
      }
    }
    return state;
  }

  getCurrentPlayer() {
    if (!this.state) return null;
    return this.state.players[this.state.currentPlayerIndex] || null;
  }

  getPlayer(playerId) {
    return this.state?.players.find((p) => p.id === playerId) || null;
  }

  addLog(playerId, text) {
    if (!this.state) return;
    const p = this.getPlayer(playerId);
    const entry = {
      id: (this.state.log[0]?.id || 0) + 1,
      playerId: playerId || null,
      color: p ? p.color : '#64748b',
      text,
    };
    this.state.log = [entry, ...this.state.log].slice(0, 45);
  }

  recordBoardPop(spaceId, text, variant = 'neutral') {
    if (!this.state) return;
    this.state.boardPopSeq = (this.state.boardPopSeq || 0) + 1;
    this.state.lastBoardPopEvent = { id: this.state.boardPopSeq, spaceId, text, variant };
  }

  snapshotNetWorthHistory() {
    if (!this.state) return;
    if (!Array.isArray(this.state.netWorthHistory)) this.state.netWorthHistory = [];
    const values = {};
    for (const p of this.state.players) {
      const nw = this.getPlayerNetWorth(p);
      values[p.id] = nw;
      if (!p.bankrupt && p.stats) {
        p.stats.peakNetWorth = Math.max(p.stats.peakNetWorth || 0, nw);
      }
    }
    const existing = this.state.netWorthHistory.find((entry) => entry.round === this.state.round);
    if (existing) {
      existing.values = values;
    } else {
      this.state.netWorthHistory.push({ round: this.state.round, values });
    }
  }

  getStockBuyCost(sectorCode, shares = 1) {
    return quoteStockBuy(this.state?.stocks?.[sectorCode], shares).totalCost;
  }

  getStockSellProceeds(sectorCode, shares = 1) {
    return quoteStockSell(this.state?.stocks?.[sectorCode], shares).totalProceeds;
  }

  getUnmortgageCost(spaceId) {
    const space = BOARD_SPACES[spaceId];
    const prop = this.state?.properties?.[spaceId];
    if (!space || !prop) return 0;
    const principal = prop.mortgagedPrincipal > 0 ? prop.mortgagedPrincipal : Math.round(space.price * 0.5);
    return Math.round((principal * 1.1) / 10) * 10;
  }

  getPlayerPropertyValue(player) {
    if (!player || player.bankrupt) return 0;
    let total = 0;
    for (const space of BOARD_SPACES) {
      const prop = this.state.properties[space.id];
      if (prop && prop.ownerId === player.id) {
        total += prop.mortgaged ? Math.round(space.price * 0.5) : space.price;
        if (space.upgradeCost && prop.level > 0) {
          total += prop.level * Math.round(space.upgradeCost * 0.8);
        }
      }
    }
    return total;
  }

  getActiveEventId() {
    return this.state?.activeEvent?.id || null;
  }

  getUpgradeCost(space) {
    if (!space || !space.upgradeCost) return 0;
    if (this.getActiveEventId() === 'STARTUP_SUBSIDY') {
      return Math.max(100, Math.round((space.upgradeCost * 0.7) / 50) * 50);
    }
    return space.upgradeCost;
  }

  getMortgageValue(space) {
    if (!space || !space.price) return 0;
    const rate = this.getActiveEventId() === 'LIQUIDATION_FRENZY' ? 0.65 : 0.5;
    return Math.round(space.price * rate);
  }

  getGoSalary(landedDirect = false) {
    const base = landedDirect ? 3000 : 2000;
    const holidayBonus = this.getActiveEventId() === 'TAX_HOLIDAY' ? 1000 : 0;
    return base + holidayBonus;
  }

  applyGoPayout(player, landedDirect = false) {
    const salary = this.getGoSalary(landedDirect);
    const debt = player.loanDebt || 0;
    const interest = debt > 0 ? Math.round(debt * LOAN_GO_INTEREST_RATE) : 0;
    const net = salary - interest;
    player.cash += net;
    const actionText = landedDirect ? 'landed directly on GO!' : 'passed GO';
    if (interest > 0) {
      this.addLog(
        player.id,
        `${player.name} ${actionText} (+$${salary.toLocaleString()} salary − $${interest.toLocaleString()} loan interest = +$${net.toLocaleString()}).`
      );
    } else {
      this.addLog(
        player.id,
        `${player.name} ${actionText} and received $${salary.toLocaleString()}${this.getActiveEventId() === 'TAX_HOLIDAY' ? ' (Tax Holiday bonus!)' : ''}.`
      );
    }
    return { salary, interest, net };
  }

  getPlayerNetWorth(player) {
    if (!player || player.bankrupt) return 0;
    let total = player.cash;
    total += this.getPlayerPropertyValue(player);
    total += getPlayerStockValue(player, this.state.stocks);
    total -= player.loanDebt || 0;
    return total;
  }

  ownsFullSector(playerId, sectorCode) {
    const companies = getSectorCompanies(sectorCode);
    return companies.every((c) => {
      const p = this.state.properties[c.id];
      return p && p.ownerId === playerId && !p.mortgaged;
    });
  }

  canUpgradeProperty(playerId, spaceId) {
    const space = BOARD_SPACES[spaceId];
    const prop = this.state.properties[spaceId];
    const player = this.getPlayer(playerId);
    if (!space || space.type !== 'COMPANY' || !prop || !player) return false;
    if (prop.ownerId !== playerId || prop.mortgaged || prop.level >= 5) return false;
    if (player.cash < this.getUpgradeCost(space)) return false;
    if (this.state.settings.quickBuild) return true;
    return this.ownsFullSector(playerId, space.sector);
  }

  calculateRent(spaceId, diceTotal = 7) {
    const space = BOARD_SPACES[spaceId];
    const prop = this.state.properties[spaceId];
    if (!space || !prop || !prop.ownerId || prop.mortgaged) return 0;
    if (prop.frozenTurns > 0) return 0;

    if (space.type === 'COMPANY') {
      let rent = space.rents[prop.level] || space.rents[0];
      if (prop.level === 0 && this.ownsFullSector(prop.ownerId, space.sector)) {
        rent *= 2;
      }
      if ((prop.surgeTurns || 0) > 0) {
        rent *= 2;
      }
      const scandal = this.state.sectorScandals[space.sector];
      if (scandal && scandal.ownerId === prop.ownerId && scandal.turnsLeft > 0) {
        rent = Math.round(rent * 0.5);
      }
      const evId = this.getActiveEventId();
      if (evId === 'SURGE_PRICING') {
        rent = Math.round(rent * 1.35);
      } else if (evId === 'GLOBAL_RECESSION') {
        rent = Math.round(rent * 0.7);
      }
      return rent;
    }

    if (space.type === 'FINTECH') {
      const count = BOARD_SPACES.filter(
        (s) => s.type === 'FINTECH' && this.state.properties[s.id]?.ownerId === prop.ownerId && !this.state.properties[s.id]?.mortgaged
      ).length;
      return space.rents[Math.max(0, count - 1)] || 250;
    }

    if (space.type === 'LOGISTICS') {
      const count = BOARD_SPACES.filter(
        (s) => s.type === 'LOGISTICS' && this.state.properties[s.id]?.ownerId === prop.ownerId && !this.state.properties[s.id]?.mortgaged
      ).length;
      return count >= 2 ? diceTotal * 160 : diceTotal * 60;
    }

    return 0;
  }

  getRentBreakdown(spaceId, diceTotal = 7, tenantId = null) {
    const space = BOARD_SPACES[spaceId];
    const prop = this.state.properties[spaceId];
    const rent = this.calculateRent(spaceId, diceTotal);
    const levelNames = ['Base Rent', '1 Branch', '2 Branches', '3 Branches', '4 Branches', 'Mega-HQ'];

    if (!space || !prop || !prop.ownerId) {
      return { rent: 0, kind: space?.type || 'COMPANY', dividendPreview: [] };
    }

    if (space.type === 'COMPANY') {
      const fullSectorBonus = prop.level === 0 && this.ownsFullSector(prop.ownerId, space.sector);
      const surgeActive = (prop.surgeTurns || 0) > 0;
      const scandal = this.state.sectorScandals[space.sector];
      const scandalHalved = !!(scandal && scandal.ownerId === prop.ownerId && scandal.turnsLeft > 0);
      const evId = this.getActiveEventId();
      const eventRentMod = evId === 'SURGE_PRICING' ? '+35%' : evId === 'GLOBAL_RECESSION' ? '-30%' : null;
      const divMult = evId === 'BULL_MARKET' ? 2 : 1;
      const dividendPreview = [];
      for (const p of this.state.players) {
        if (p.bankrupt || p.id === tenantId) continue;
        const shares = p.stocks?.[space.sector] || 0;
        if (shares > 0 && rent > 0) {
          dividendPreview.push({
            playerId: p.id,
            name: p.name,
            color: p.color,
            shares,
            amount: Math.max(25, Math.min(750, Math.round(rent * 0.12 * shares))) * divMult,
          });
        }
      }
      return {
        rent,
        kind: 'COMPANY',
        baseRent: space.rents[0],
        level: prop.level,
        levelLabel: levelNames[prop.level] || 'Base Rent',
        fullSectorBonus,
        surgeActive,
        scandalHalved,
        eventRentMod,
        sectorCode: space.sector,
        sectorName: SECTORS[space.sector]?.name || space.sector,
        dividendPreview,
      };
    }

    if (space.type === 'FINTECH') {
      const ownedCount = BOARD_SPACES.filter(
        (s) => s.type === 'FINTECH' && this.state.properties[s.id]?.ownerId === prop.ownerId && !this.state.properties[s.id]?.mortgaged
      ).length;
      return { rent, kind: 'FINTECH', ownedCount, dividendPreview: [] };
    }

    if (space.type === 'LOGISTICS') {
      const ownedCount = BOARD_SPACES.filter(
        (s) => s.type === 'LOGISTICS' && this.state.properties[s.id]?.ownerId === prop.ownerId && !this.state.properties[s.id]?.mortgaged
      ).length;
      return { rent, kind: 'LOGISTICS', ownedCount, diceTotal, multiplier: ownedCount >= 2 ? 160 : 60, dividendPreview: [] };
    }

    return { rent, kind: space.type, dividendPreview: [] };
  }

  grantRandomCard(playerId) {
    const p = this.getPlayer(playerId);
    if (!p) return null;
    const cardId = ALL_CARD_IDS[Math.floor(Math.random() * ALL_CARD_IDS.length)];
    p.cards.push(cardId);
    return cardId;
  }

  /**
   * Authoritative action dispatcher. Returns { ok, error?, event? }
   */
  dispatch(action, actorPlayerId = null, meta = null) {
    const res = this.dispatchCore(action, actorPlayerId, meta);
    if (res?.ok && this.state) {
      this.state.actionSeq = (this.state.actionSeq || 0) + 1;
      const curr = this.getCurrentPlayer();
      const actingId = actorPlayerId || curr?.id;
      const actor = this.getPlayer(actingId);
      if (!meta?.fromTimeout && action.type !== 'TIMER_FORCE_RESUME') {
        if (actor && !actor.isBot) {
          actor.consecutiveTimeouts = 0;
          actor.isAfk = false;
        }
      }
      if (!meta?.fromTimeout && SECONDARY_GRACE_ACTIONS.has(action.type)) {
        this.grantActivePlayGrace(actingId, action.liveRemainingMs, 5000);
        if (this.state.pendingAction?.type === 'BUY_OR_PASS' || this.state.pendingAction?.type === 'AUCTION') {
          this.extendActiveTimerIfLow(10000);
        }
      }
    }
    return res;
  }

  isLiquidationAllowed(actingId) {
    const player = this.getPlayer(actingId);
    if (!player || player.bankrupt) return false;
    const pending = this.state.pendingAction;
    if (!pending) {
      return this.getCurrentPlayer()?.id === actingId;
    }
    if (pending.type === 'DEBT_RESOLUTION' || pending.type === 'BUY_OR_PASS') {
      return pending.playerId === actingId;
    }
    if (pending.type === 'AUCTION') {
      return !pending.passedIds.includes(actingId);
    }
    return false;
  }

  grantActivePlayGrace(actingId, liveRemainingMs = null, graceMs = 5000) {
    const t = this.state?.timer;
    if (!t || !t.active || t.paused || t.isAfkFast) return;
    if (t.targetPlayerId !== actingId && !t.isMulti) return;
    const base = typeof liveRemainingMs === 'number' && Number.isFinite(liveRemainingMs) ? liveRemainingMs : t.remainingMs;
    t.remainingMs = Math.min(t.durationMs || base + graceMs, Math.max(0, Math.round(base)) + graceMs);
    t.timerSeq = (t.timerSeq || 0) + 1;
  }

  extendActiveTimerIfLow(minMs = 10000) {
    const t = this.state?.timer;
    if (!t || !t.active || t.paused) return;
    if (t.remainingMs < minMs) {
      t.remainingMs = Math.min(t.durationMs || minMs, minMs);
      t.timerSeq = (t.timerSeq || 0) + 1;
    }
  }

  canPlayerToggleTimerPause(actingId) {
    const t = this.state?.timer;
    if (!t || !t.active) return false;
    const actor = this.getPlayer(actingId);
    if (!actor || actor.bankrupt || actor.isBot) return false;
    if (t.paused) {
      return t.pausedById === actingId || t.targetPlayerId === actingId || t.isMulti;
    }
    if (this.state.pendingTrade) {
      return this.state.pendingTrade.toId === actingId;
    }
    const pending = this.state.pendingAction;
    if (pending?.type === 'AUCTION') {
      return !pending.passedIds.includes(actingId);
    }
    if (pending?.minigame === 'CASINO' && pending.sideBetWindowOpen) {
      return true;
    }
    const expectedId = pending?.playerId || this.getCurrentPlayer()?.id;
    return actingId === expectedId;
  }

  handleTimerTogglePause(actingId, liveRemainingMs = null) {
    const t = this.state?.timer;
    if (!t || !t.active) return { ok: false, error: 'No active timer.' };
    if (!this.canPlayerToggleTimerPause(actingId)) {
      return { ok: false, error: 'Only the active player can pause this timer.' };
    }
    const actor = this.getPlayer(actingId);
    if (!t.paused) {
      if (typeof liveRemainingMs === 'number' && Number.isFinite(liveRemainingMs)) {
        t.remainingMs = Math.max(1000, Math.min(t.durationMs || liveRemainingMs, Math.round(liveRemainingMs)));
      }
      t.paused = true;
      t.pausedById = actingId;
      t.pausedByName = actor?.name || 'Player';
      t.timerSeq = (t.timerSeq || 0) + 1;
      this.addLog(actingId, `${actor?.name || 'Player'} paused the timer.`);
    } else {
      t.paused = false;
      t.pausedById = null;
      t.pausedByName = null;
      t.timerSeq = (t.timerSeq || 0) + 1;
      this.addLog(actingId, `${actor?.name || 'Player'} resumed the timer.`);
    }
    this.emit({ type: 'TIMER_UPDATED' });
    return { ok: true };
  }

  handleTimerForceResume(actingId, meta = null) {
    const t = this.state?.timer;
    if (!t || !t.active || !t.paused) return { ok: false, error: 'Timer is not paused.' };
    const hostId = this.state.players[0]?.id;
    const isAllowed = meta?.isHost || actingId === hostId || actingId === t.pausedById;
    if (!isAllowed) {
      return { ok: false, error: 'Only the Host can force-resume another player’s timer.' };
    }
    const prevName = t.pausedByName || 'player';
    t.paused = false;
    t.pausedById = null;
    t.pausedByName = null;
    t.timerSeq = (t.timerSeq || 0) + 1;
    this.addLog(actingId, `Host resumed the timer (was paused by ${prevName}).`);
    this.emit({ type: 'TIMER_UPDATED' });
    return { ok: true };
  }

  handlePlayerReturnAfk(actingId) {
    const player = this.getPlayer(actingId);
    if (!player) return { ok: false };
    player.consecutiveTimeouts = 0;
    player.isAfk = false;
    if (this.state.timer?.active && this.state.timer.targetPlayerId === actingId && this.state.timer.isAfkFast) {
      // Force turnTimer to recalculate full duration on next sync
      this.state.timer = null;
    }
    this.addLog(actingId, `${player.name} is back from AFK!`);
    this.emit({ type: 'AFK_RETURNED', playerId: actingId });
    return { ok: true };
  }

  dispatchCore(action, actorPlayerId = null, meta = null) {
    if (!this.state || this.state.phase === 'GAME_OVER') {
      return { ok: false, error: 'Game is not active.' };
    }

    const curr = this.getCurrentPlayer();
    const actingId = actorPlayerId || curr.id;
    const actor = this.getPlayer(actingId);

    // Timer & AFK controls
    if (action.type === 'TIMER_TOGGLE_PAUSE') {
      return this.handleTimerTogglePause(actingId, action.remainingMs);
    }
    if (action.type === 'TIMER_FORCE_RESUME') {
      return this.handleTimerForceResume(actingId, meta);
    }
    if (action.type === 'PLAYER_RETURN_AFK') {
      return this.handlePlayerReturnAfk(actingId);
    }

    // Trade responses, auction bids & casino side-bets can come from non-current players
    if (action.type === 'TRADE_RESPOND') {
      return this.handleTradeRespond(actingId, action.accept);
    }
    if (action.type === 'AUCTION_BID' || action.type === 'AUCTION_PASS') {
      return this.handleAuctionAction(actingId, action);
    }
    if (action.type === 'CASINO_SIDE_BET' || action.type === 'CASINO_SIDE_BET_SKIP') {
      return this.handleCasinoSideBet(actingId, action);
    }

    // Liquidation & Loans can be used during BUY_OR_PASS, AUCTION (by active bidders), DEBT_RESOLUTION, or normal turn
    if (
      action.type === 'SELL_STOCK' ||
      action.type === 'DOWNGRADE_PROPERTY' ||
      action.type === 'MORTGAGE_PROPERTY' ||
      action.type === 'TAKE_LOAN'
    ) {
      if (!this.isLiquidationAllowed(actingId)) {
        return { ok: false, error: 'Cannot raise cash right now.' };
      }
      if (action.type === 'SELL_STOCK') {
        return this.handleStockTrade(actor, action.sector, -(action.shares || 1), true);
      }
      if (action.type === 'DOWNGRADE_PROPERTY') {
        return this.handleDowngradeProperty(actor, action.spaceId);
      }
      if (action.type === 'MORTGAGE_PROPERTY') {
        return this.handleMortgageToggle(actor, action.spaceId, !!this.state.pendingAction);
      }
      if (action.type === 'TAKE_LOAN') {
        return this.handleTakeLoan(actor, action.amount);
      }
    }

    // All other turn actions require it to be actingId's turn (or pendingAction owner)
    const expectedId = this.state.pendingAction?.playerId || curr.id;
    if (actingId !== expectedId) {
      return { ok: false, error: 'Not your turn.' };
    }

    switch (action.type) {
      case 'ROLL_DICE': return this.handleRollDice(curr);
      case 'JAIL_PAY_BAIL': return this.handleJailBail(curr);
      case 'JAIL_USE_CARD': return this.handleJailCard(curr);
      case 'JAIL_DONUT_ATTEMPT': return this.handleJailDonut(curr, action.success);
      case 'BUY_PROPERTY': return this.handleBuyProperty(curr);
      case 'DECLINE_PROPERTY': return this.handleDeclineProperty(curr);
      case 'PAY_RENT': return this.handlePayRent(curr, false);
      case 'USE_RENT_SHIELD': return this.handlePayRent(curr, true);
      case 'OWN_UPGRADE_ACCEPT': return this.handleOwnUpgradePrompt(curr, true);
      case 'OWN_UPGRADE_SKIP': return this.handleOwnUpgradePrompt(curr, false);
      case 'ACK_NEWS': return this.handleAckNews(curr);
      case 'RESOLVE_DEBT': return this.handleResolveDebt(curr);
      case 'UPGRADE_PROPERTY': return this.handleUpgradeProperty(curr, action.spaceId);
      case 'BUY_STOCK': return this.handleStockTrade(curr, action.sector, action.shares || 1, false);
      case 'REPAY_LOAN': return this.handleRepayLoan(curr, action.amount);
      case 'USE_POWERUP': return this.handleUsePowerUp(curr, action);
      case 'PROPOSE_TRADE': return this.handleProposeTrade(curr, action.offer);
      case 'END_TURN': return this.handleEndTurn(curr);
      // Minigames
      case 'CASINO_SIDE_BET_LOCK': return this.handleCasinoSideBetLock(curr);
      case 'CASINO_SLOTS': return this.handleCasinoSlots(curr, action.bet);
      case 'CASINO_ROCKET_START': return this.handleCasinoRocketStart(curr, action.bet);
      case 'CASINO_ROCKET_RESOLVE': return this.handleCasinoRocketResolve(curr, action.cashoutMult);
      case 'CASINO_ROULETTE': return this.handleCasinoRoulette(curr, action.bet, action.pick);
      case 'CASINO_BJ_START': return this.handleCasinoBlackjackStart(curr, action.bet);
      case 'CASINO_BJ_HIT': return this.handleCasinoBlackjackHit(curr);
      case 'CASINO_BJ_STAND': return this.handleCasinoBlackjackStand(curr);
      case 'CASINO_BJ_DOUBLE': return this.handleCasinoBlackjackDouble(curr);
      case 'CASINO_PLINKO': return this.handleCasinoPlinko(curr, action.bet);
      case 'CASINO_FINISH': return this.handleCasinoFinish(curr, action.walkedAway);
      case 'TAX_HONEST': return this.handleTaxHonest(curr);
      case 'TAX_HAVEN': return this.handleTaxHaven(curr);
      case 'TAX_BRIBE': return this.handleTaxBribe(curr, action.success);
      case 'TAX_CAYMAN': return this.handleTaxCayman(curr);
      case 'BRIEFCASE_PICK': return this.handleBriefcasePick(curr, action.caseType);
      case 'MEMECOIN_SPIN': return this.handleMemecoinSpin(curr);
      case 'MEMECOIN_VIRAL_PICK': return this.handleMemecoinViralPick(curr, action.sector);
      case 'HACKER_EXECUTE': return this.handleHackerExecute(curr, action);
      case 'HACKER_DECLINE': return this.handleHackerDecline(curr);
      case 'FINISH_MINIGAME': return this.handleFinishMinigame(curr);
      default:
        return { ok: false, error: `Unknown action: ${action.type}` };
    }
  }

  handleRollDice(player) {
    if (this.state.phase !== 'PRE_ROLL' || this.state.pendingAction) {
      return { ok: false, error: 'Cannot roll right now.' };
    }
    if (this.state.pendingTrade) {
      return { ok: false, error: 'Wait for the pending trade offer to be answered.' };
    }
    const d1 = 1 + Math.floor(Math.random() * 6);
    const d2 = 1 + Math.floor(Math.random() * 6);
    const total = d1 + d2;
    const isDoubles = d1 === d2;
    const oldPos = player.pos;
    this.state.lastDice = [d1, d2];
    if (isDoubles && player.stats) player.stats.doublesRolled += 1;

    if (player.inJail) {
      if (isDoubles) {
        player.inJail = false;
        player.jailTurns = 0;
        this.state.extraRollAvailable = false;
        this.addLog(player.id, `${player.name} rolled doubles (${d1}+${d2}) and escaped Jail!`);
        this.state.lastRollEvent = {
          id: (this.state.rollEventSeq = (this.state.rollEventSeq || 0) + 1),
          playerId: player.id,
          oldPos,
          steps: total,
          dice: [d1, d2],
          isDoubles,
          passedGo: oldPos + total >= BOARD_SIZE,
          goNetDelta: null,
        };
        return this.advancePlayerBySteps(player, total, { dice: [d1, d2] });
      }
      player.jailTurns += 1;
      if (player.stats) player.stats.turnsInJail += 1;
      if (player.jailTurns >= 3) {
        player.inJail = false;
        player.jailTurns = 0;
        this.addLog(player.id, `${player.name} served 3 turns, paid $500 release fee, and rolled ${total}.`);
        if (player.cash >= 500) {
          this.state.lastRollEvent = {
            id: (this.state.rollEventSeq = (this.state.rollEventSeq || 0) + 1),
            playerId: player.id,
            oldPos,
            steps: total,
            dice: [d1, d2],
            isDoubles,
            passedGo: oldPos + total >= BOARD_SIZE,
            goNetDelta: null,
          };
          this.chargePlayer(player, 500, null, 'Jail release fee', () => {
            this.advancePlayerBySteps(player, total, { dice: [d1, d2] });
          });
        } else {
          this.state.lastRollEvent = {
            id: (this.state.rollEventSeq = (this.state.rollEventSeq || 0) + 1),
            playerId: player.id,
            oldPos,
            steps: 0,
            dice: [d1, d2],
            isDoubles,
            passedGo: false,
            goNetDelta: null,
          };
          this.chargePlayer(player, 500, null, 'Jail release fee', null, {
            postPaySteps: total,
            postPayDice: [d1, d2],
          });
        }
        this.finalizeTurnCheck();
        this.emit({ type: 'DICE_ROLLED', dice: [d1, d2], playerId: player.id });
        return { ok: true };
      }
      this.addLog(player.id, `${player.name} rolled ${d1}+${d2} — still stuck in Jail (turn ${player.jailTurns}/3).`);
      this.state.phase = 'POST_ROLL';
      this.state.extraRollAvailable = false;
      this.state.lastRollEvent = {
        id: (this.state.rollEventSeq = (this.state.rollEventSeq || 0) + 1),
        playerId: player.id,
        oldPos,
        steps: 0,
        dice: [d1, d2],
        isDoubles,
        passedGo: false,
        goNetDelta: null,
      };
      this.emit({ type: 'DICE_ROLLED', dice: [d1, d2], playerId: player.id });
      return { ok: true };
    }

    if (isDoubles) {
      player.doublesCount += 1;
      if (player.doublesCount >= 3) {
        player.doublesCount = 0;
        this.state.extraRollAvailable = false;
        this.state.lastRollEvent = {
          id: (this.state.rollEventSeq = (this.state.rollEventSeq || 0) + 1),
          playerId: player.id,
          oldPos,
          steps: 0,
          dice: [d1, d2],
          isDoubles,
          passedGo: false,
          goNetDelta: null,
        };
        this.sendToJail(player, '3 consecutive doubles! SEC flagged your speedrun.');
        this.emit({ type: 'DICE_ROLLED', dice: [d1, d2], playerId: player.id });
        return { ok: true };
      }
      this.state.extraRollAvailable = true;
    } else {
      player.doublesCount = 0;
      this.state.extraRollAvailable = false;
    }

    this.state.lastRollEvent = {
      id: (this.state.rollEventSeq = (this.state.rollEventSeq || 0) + 1),
      playerId: player.id,
      oldPos,
      steps: total,
      dice: [d1, d2],
      isDoubles,
      passedGo: oldPos + total >= BOARD_SIZE,
      goNetDelta: null,
    };
    return this.advancePlayerBySteps(player, total, { dice: [d1, d2] });
  }

  handleJailBail(player) {
    if (!player.inJail || this.state.phase !== 'PRE_ROLL') return { ok: false };
    if (player.cash < 500) return { ok: false, error: 'Need $500 cash to pay bail.' };
    player.cash -= 500;
    player.inJail = false;
    player.jailTurns = 0;
    this.addLog(player.id, `${player.name} paid $500 bail and is free to roll!`);
    this.emit({ type: 'BAIL_PAID', playerId: player.id });
    return { ok: true };
  }

  handleJailCard(player) {
    if (!player.inJail || this.state.phase !== 'PRE_ROLL') return { ok: false };
    const idx = player.cards.indexOf('TAX_HAVEN');
    if (idx === -1) return { ok: false, error: 'No Tax Haven card.' };
    player.cards.splice(idx, 1);
    player.inJail = false;
    player.jailTurns = 0;
    this.addLog(player.id, `${player.name} flashed a Tax Haven card and walked out of Jail!`);
    this.emit({ type: 'CARD_USED', playerId: player.id, cardId: 'TAX_HAVEN' });
    return { ok: true };
  }

  handleJailDonut(player, success) {
    if (!player.inJail || this.state.phase !== 'PRE_ROLL' || player.donutAttemptsThisTurn > 0) {
      return { ok: false, error: 'Donut bribe already attempted this turn.' };
    }
    player.donutAttemptsThisTurn += 1;
    if (success) {
      player.inJail = false;
      player.jailTurns = 0;
      this.addLog(player.id, `${player.name} tossed a glazed donut cleanly — cop distracted! Escaped Jail!`);
      this.emit({ type: 'DONUT_SUCCESS', playerId: player.id });
    } else {
      const fine = Math.min(player.cash, 250);
      player.cash -= fine;
      this.addLog(player.id, `${player.name} dropped the donut on the floor! Paid $${fine} fine.`);
      this.emit({ type: 'DONUT_FAIL', playerId: player.id });
    }
    return { ok: true };
  }

  sendToJail(player, reason) {
    player.pos = 12;
    player.inJail = true;
    player.jailTurns = 0;
    player.doublesCount = 0;
    this.state.extraRollAvailable = false;
    this.state.phase = 'POST_ROLL';
    this.state.pendingAction = null;
    this.addLog(player.id, `${player.name} went to Jail! (${reason})`);
    this.emit({ type: 'TO_JAIL', playerId: player.id });
  }

  advancePlayerBySteps(player, steps, rollInfo = null) {
    const oldPos = player.pos;
    const rawPos = oldPos + steps;
    const passedGo = rawPos >= BOARD_SIZE;
    const newPos = rawPos % BOARD_SIZE;
    player.pos = newPos;

    if (passedGo && newPos !== 0) {
      const goRes = this.applyGoPayout(player, false);
      if (this.state.lastRollEvent?.playerId === player.id) {
        this.state.lastRollEvent.goNetDelta = goRes.net;
      }
    }

    this.resolveLanding(player, newPos, steps, rollInfo);
    return { ok: true };
  }

  movePlayerTo(player, targetPos, collectGo = true) {
    const oldPos = player.pos;
    if (collectGo && targetPos < oldPos && targetPos !== 0) {
      this.applyGoPayout(player, false);
    }
    player.pos = targetPos;
    this.resolveLanding(player, targetPos, 7, null);
  }

  resolveLanding(player, spaceId, diceTotal, rollInfo) {
    const space = BOARD_SPACES[spaceId];
    this.state.phase = 'ACTION_REQUIRED';

    if (space.type === 'CORNER_GO') {
      const goRes = this.applyGoPayout(player, true);
      if (this.state.lastRollEvent?.playerId === player.id && rollInfo?.dice) {
        this.state.lastRollEvent.goNetDelta = goRes.net;
      } else {
        this.recordBoardPop(0, `${goRes.net >= 0 ? '+' : '-'}$${Math.abs(goRes.net).toLocaleString()} GO!`, goRes.net >= 0 ? 'pos' : 'neg');
      }
      this.state.phase = 'POST_ROLL';
    } else if (space.type === 'CORNER_JAIL') {
      this.addLog(player.id, `${player.name} is Just Visiting Jail (brought donuts).`);
      this.state.phase = 'POST_ROLL';
    } else if (space.type === 'CORNER_GO_JAIL') {
      this.sendToJail(player, 'Landed on Go To Jail!');
    } else if (space.type === 'CORNER_CASINO') {
      const eligibleSpectators = this.state.players.filter(
        (p) => !p.bankrupt && !p.isBot && p.id !== player.id
      );
      this.addLog(player.id, `${player.name} entered the MegaCorp Casino!`);
      this.state.pendingAction = {
        type: 'MINIGAME',
        minigame: 'CASINO',
        playerId: player.id,
        played: false,
        result: null,
        rocket: null,
        blackjack: null,
        sideBetWindowOpen: !player.isBot && eligibleSpectators.length > 0,
        sideBets: {},
        sideBetSkippedIds: [],
        sideBetSummary: null,
        sideBetsSettled: false,
      };
    } else if (space.type === 'MINIGAME_TAX') {
      this.addLog(player.id, `${player.name} got flagged for a Surprise Tax Audit!`);
      this.state.pendingAction = {
        type: 'MINIGAME',
        minigame: 'TAX',
        playerId: player.id,
        result: null,
      };
    } else if (space.type === 'MINIGAME_BRIEFCASE') {
      this.addLog(player.id, `${player.name} found 3 Mystery Briefcases!`);
      this.state.pendingAction = {
        type: 'MINIGAME',
        minigame: 'BRIEFCASE',
        playerId: player.id,
        result: null,
      };
    } else if (space.type === 'MINIGAME_MEMECOIN') {
      this.addLog(player.id, `${player.name} stepped onto the Meme Coin Rug-Pull Wheel!`);
      this.state.pendingAction = {
        type: 'MINIGAME',
        minigame: 'MEMECOIN',
        playerId: player.id,
        sliceIndex: null,
        awaitingSectorPick: false,
        result: null,
      };
    } else if (space.type === 'MINIGAME_HACKER') {
      this.addLog(player.id, `${player.name} slipped into the Hacker / Sabotage Den!`);
      this.state.pendingAction = {
        type: 'MINIGAME',
        minigame: 'HACKER',
        playerId: player.id,
        result: null,
      };
    } else if (space.type === 'NEWS') {
      const card = BREAKING_NEWS_CARDS[Math.floor(Math.random() * BREAKING_NEWS_CARDS.length)];
      this.addLog(player.id, `${player.name} drew Breaking News: ${card.title}`);
      this.state.pendingAction = {
        type: 'NEWS_CARD',
        playerId: player.id,
        card,
      };
    } else if (space.type === 'COMPANY' || space.type === 'FINTECH' || space.type === 'LOGISTICS') {
      const prop = this.state.properties[spaceId];
      if (!prop.ownerId) {
        this.state.pendingAction = {
          type: 'BUY_OR_PASS',
          playerId: player.id,
          spaceId,
        };
      } else if (prop.ownerId === player.id) {
        this.addLog(player.id, `${player.name} visited their own company (${space.name}).`);
        if (!player.isBot && this.canUpgradeProperty(player.id, spaceId)) {
          this.state.pendingAction = {
            type: 'OWN_UPGRADE_PROMPT',
            playerId: player.id,
            spaceId,
          };
        } else {
          this.state.phase = 'POST_ROLL';
        }
      } else if (prop.mortgaged) {
        this.addLog(player.id, `${player.name} landed on ${space.name} (mortgaged — $0 rent).`);
        this.state.phase = 'POST_ROLL';
      } else if (prop.frozenTurns > 0) {
        this.addLog(player.id, `${player.name} landed on ${space.name} (DDoS Frozen — $0 rent!).`);
        this.state.phase = 'POST_ROLL';
      } else {
        const owner = this.getPlayer(prop.ownerId);
        const breakdown = this.getRentBreakdown(spaceId, diceTotal, player.id);
        if (breakdown.rent <= 0) {
          this.state.phase = 'POST_ROLL';
        } else {
          this.state.pendingAction = {
            type: 'PAY_RENT',
            playerId: player.id,
            ownerId: owner.id,
            spaceId,
            rent: breakdown.rent,
            diceTotal,
            canUseShield: player.cards.includes('RENT_SHIELD'),
            breakdown,
          };
          this.addLog(player.id, `${player.name} landed on ${owner.name}'s ${space.name} — $${breakdown.rent.toLocaleString()} rent due!`);
        }
      }
    }

    this.finalizeTurnCheck();
    this.emit({
      type: 'PLAYER_MOVED',
      playerId: player.id,
      spaceId,
      dice: rollInfo?.dice || null,
    });
  }

  distributeSectorDividends(sectorCode, rentPaid, tenantId) {
    const divMult = this.getActiveEventId() === 'BULL_MARKET' ? 2 : 1;
    const payouts = [];
    for (const p of this.state.players) {
      if (p.bankrupt || p.id === tenantId) continue;
      const shares = p.stocks[sectorCode] || 0;
      if (shares > 0) {
        const div = Math.max(25, Math.min(750, Math.round(rentPaid * 0.12 * shares))) * divMult;
        p.cash += div;
        if (p.stats) p.stats.dividendsEarned += div;
        payouts.push(`${p.name} +$${div}`);
      }
    }
    if (payouts.length > 0) {
      this.addLog(null, `${SECTORS[sectorCode].name} Dividends${divMult > 1 ? ' (2× Bull Market)' : ''}: ${payouts.join(', ')}`);
    }
  }

  chargePlayer(player, amount, recipient, reason, onPaid = null, meta = null) {
    if (amount <= 0) {
      if (onPaid) onPaid();
      return;
    }
    if (player.cash >= amount) {
      player.cash -= amount;
      if (recipient) {
        recipient.cash += amount;
        this.addLog(player.id, `${player.name} paid $${amount.toLocaleString()} ${reason} to ${recipient.name}.`);
      } else {
        this.addLog(player.id, `${player.name} paid $${amount.toLocaleString()} (${reason}).`);
      }
      if (onPaid) onPaid();
    } else {
      this.state.phase = 'ACTION_REQUIRED';
      this.state.pendingAction = {
        type: 'DEBT_RESOLUTION',
        playerId: player.id,
        amountOwed: amount,
        recipientId: recipient ? recipient.id : null,
        reason,
        ...(meta || {}),
      };
      this.addLog(player.id, `${player.name} owes $${amount.toLocaleString()} (${reason}) and must raise cash!`);
    }
  }

  handlePayRent(player, useShield = false) {
    const pending = this.state.pendingAction;
    if (!pending || pending.type !== 'PAY_RENT' || pending.playerId !== player.id) {
      return { ok: false };
    }
    const space = BOARD_SPACES[pending.spaceId];
    const owner = this.getPlayer(pending.ownerId);

    if (useShield) {
      const idx = player.cards.indexOf('RENT_SHIELD');
      if (idx === -1) return { ok: false, error: 'No Rent Shield card.' };
      player.cards.splice(idx, 1);
      this.state.pendingAction = null;
      this.state.phase = 'POST_ROLL';
      this.addLog(player.id, `${player.name} used Rent Shield to block $${pending.rent.toLocaleString()} rent at ${space.name}!`);
      this.recordBoardPop(space.id, 'BLOCKED!', 'shield');
      this.state.lastRentEvent = {
        id: (this.state.rentEventSeq = (this.state.rentEventSeq || 0) + 1),
        payerId: player.id,
        ownerId: owner ? owner.id : null,
        spaceId: space.id,
        amount: pending.rent,
        shielded: true,
      };
      this.finalizeTurnCheck();
      this.emit({ type: 'RENT_SHIELDED', playerId: player.id, ownerId: owner?.id, spaceId: space.id, amount: pending.rent });
      return { ok: true };
    }

    this.state.pendingAction = null;
    this.chargePlayer(
      player,
      pending.rent,
      owner,
      `rent at ${space.name}`,
      () => {
        if (player.stats) player.stats.rentPaid += pending.rent;
        if (owner?.stats) owner.stats.rentCollected += pending.rent;
        if (space.sector) {
          adjustSectorPrice(this.state.stocks, space.sector, 0.05);
          this.distributeSectorDividends(space.sector, pending.rent, player.id);
        }
        this.recordBoardPop(space.id, `-$${pending.rent.toLocaleString()}`, 'neg');
        this.state.lastRentEvent = {
          id: (this.state.rentEventSeq = (this.state.rentEventSeq || 0) + 1),
          payerId: player.id,
          ownerId: owner ? owner.id : null,
          spaceId: space.id,
          amount: pending.rent,
          shielded: false,
        };
        this.state.phase = 'POST_ROLL';
      },
      { rentSpaceId: space.id }
    );
    this.finalizeTurnCheck();
    if (this.state.pendingAction?.type !== 'DEBT_RESOLUTION') {
      this.emit({ type: 'RENT_PAID', playerId: player.id, ownerId: owner?.id, spaceId: space.id, amount: pending.rent });
    }
    return { ok: true };
  }

  handleOwnUpgradePrompt(player, accept) {
    const pending = this.state.pendingAction;
    if (!pending || pending.type !== 'OWN_UPGRADE_PROMPT' || pending.playerId !== player.id) {
      return { ok: false };
    }
    if (accept) {
      const res = this.handleUpgradeProperty(player, pending.spaceId);
      if (!res.ok) return res;
    }
    this.state.pendingAction = null;
    this.state.phase = 'POST_ROLL';
    this.finalizeTurnCheck();
    return { ok: true };
  }

  handleResolveDebt(player) {
    const pending = this.state.pendingAction;
    if (!pending || pending.type !== 'DEBT_RESOLUTION') return { ok: false };
    const recipient = pending.recipientId ? this.getPlayer(pending.recipientId) : null;

    if (player.cash >= pending.amountOwed) {
      player.cash -= pending.amountOwed;
      if (recipient) recipient.cash += pending.amountOwed;
      this.addLog(player.id, `${player.name} raised the cash and paid $${pending.amountOwed.toLocaleString()}!`);
      if (typeof pending.rentSpaceId === 'number') {
        if (player.stats) player.stats.rentPaid += pending.amountOwed;
        if (recipient?.stats) recipient.stats.rentCollected += pending.amountOwed;
        const rentSpace = BOARD_SPACES[pending.rentSpaceId];
        if (rentSpace?.sector) {
          adjustSectorPrice(this.state.stocks, rentSpace.sector, 0.05);
          this.distributeSectorDividends(rentSpace.sector, pending.amountOwed, player.id);
        }
        this.recordBoardPop(pending.rentSpaceId, `-$${pending.amountOwed.toLocaleString()}`, 'neg');
        this.state.lastRentEvent = {
          id: (this.state.rentEventSeq = (this.state.rentEventSeq || 0) + 1),
          payerId: player.id,
          ownerId: pending.recipientId || null,
          spaceId: pending.rentSpaceId,
          amount: pending.amountOwed,
          shielded: false,
        };
      }
      this.state.pendingAction = null;
      if (pending.postPaySteps > 0) {
        const dice = pending.postPayDice || [1, 1];
        this.state.lastRollEvent = {
          id: (this.state.rollEventSeq = (this.state.rollEventSeq || 0) + 1),
          playerId: player.id,
          oldPos: player.pos,
          steps: pending.postPaySteps,
          dice,
          isDoubles: dice[0] === dice[1],
          passedGo: player.pos + pending.postPaySteps >= BOARD_SIZE,
          goNetDelta: null,
        };
        this.advancePlayerBySteps(player, pending.postPaySteps, { dice });
      } else {
        this.state.phase = 'POST_ROLL';
      }
      this.finalizeTurnCheck();
      this.emit({ type: 'DEBT_PAID', playerId: player.id });
      return { ok: true };
    }

    // Check if player has ANY assets left to liquidate (stocks, upgrades, unmortgaged companies)
    const hasStocks = Object.values(player.stocks || {}).some((n) => n > 0);
    const hasAssets = BOARD_SPACES.some((s) => {
      const pr = this.state.properties[s.id];
      return pr && pr.ownerId === player.id && (!pr.mortgaged || pr.level > 0);
    });

    if (hasStocks || hasAssets) {
      return { ok: false, error: 'Sell stocks, downgrade, or mortgage companies to raise cash first!' };
    }

    // Bankrupt!
    const remaining = Math.max(0, player.cash);
    if (recipient) recipient.cash += remaining;
    player.cash = 0;
    player.loanDebt = 0;
    player.bankrupt = true;
    player.stocks = {};
    for (const s of BOARD_SPACES) {
      const pr = this.state.properties[s.id];
      if (pr && pr.ownerId === player.id) {
        pr.ownerId = recipient ? recipient.id : null;
        pr.level = recipient ? pr.level : 0;
        pr.mortgaged = recipient ? pr.mortgaged : false;
      }
    }
    this.state.pendingAction = null;
    this.state.extraRollAvailable = false;
    this.addLog(player.id, `${player.name} went BANKRUPT!`);
    this.checkWinCondition(true);
    if (this.state.phase !== 'GAME_OVER') {
      this.advanceToNextPlayer();
    }
    this.emit({ type: 'BANKRUPT', playerId: player.id });
    return { ok: true };
  }

  handleBuyProperty(player) {
    const pending = this.state.pendingAction;
    if (!pending || pending.type !== 'BUY_OR_PASS') return { ok: false };
    const space = BOARD_SPACES[pending.spaceId];
    if (player.cash < space.price) return { ok: false, error: 'Not enough cash.' };

    player.cash -= space.price;
    this.state.properties[space.id].ownerId = player.id;
    if (player.stats) player.stats.propertiesBought += 1;
    this.state.pendingAction = null;
    this.state.phase = 'POST_ROLL';
    this.addLog(player.id, `${player.name} bought ${space.name} for $${space.price.toLocaleString()}.`);
    this.recordBoardPop(space.id, 'BOUGHT!', 'pos');

    if (space.sector) {
      adjustSectorPrice(this.state.stocks, space.sector, 0.08);
      if (this.ownsFullSector(player.id, space.sector)) {
        adjustSectorPrice(this.state.stocks, space.sector, 0.14);
        this.addLog(player.id, `${player.name} monopolized ${SECTORS[space.sector].name}! Stock surged +14%!`);
      }
    }

    this.finalizeTurnCheck();
    this.emit({ type: 'PROPERTY_BOUGHT', playerId: player.id, spaceId: space.id });
    return { ok: true };
  }

  handleDeclineProperty(player) {
    const pending = this.state.pendingAction;
    if (!pending || pending.type !== 'BUY_OR_PASS') return { ok: false };
    const space = BOARD_SPACES[pending.spaceId];

    const activePlayers = this.state.players.filter((p) => !p.bankrupt);
    if (this.state.settings.auctionsEnabled && activePlayers.length >= 2) {
      const startRate = this.getActiveEventId() === 'LIQUIDATION_FRENZY' ? 0.3 : 0.4;
      const startBid = Math.max(100, Math.round((space.price * startRate) / 50) * 50);
      this.state.pendingAction = {
        type: 'AUCTION',
        playerId: null, // any active non-passed bidder can act
        initiatorId: player.id,
        spaceId: space.id,
        currentBid: startBid - 50,
        minStart: startBid,
        highestBidderId: null,
        passedIds: [],
      };
      this.addLog(player.id, `${player.name} passed on ${space.name} — Auction started at $${startBid}!`);
      this.emit({ type: 'AUCTION_STARTED', spaceId: space.id });
      return { ok: true };
    }

    this.state.pendingAction = null;
    this.state.phase = 'POST_ROLL';
    this.addLog(player.id, `${player.name} passed on buying ${space.name}.`);
    this.emit({ type: 'PROPERTY_PASSED', playerId: player.id, spaceId: space.id });
    return { ok: true };
  }

  handleAuctionAction(actorId, action) {
    const auc = this.state.pendingAction;
    if (!auc || auc.type !== 'AUCTION') return { ok: false };
    const actor = this.getPlayer(actorId);
    if (!actor || actor.bankrupt || auc.passedIds.includes(actorId)) return { ok: false };

    if (action.type === 'AUCTION_BID') {
      if (actorId === auc.highestBidderId) {
        return { ok: false, error: 'You already hold the highest bid.' };
      }
      const amount = Number(action.amount);
      const minRequired = auc.highestBidderId ? auc.currentBid + 50 : auc.minStart;
      if (amount < minRequired || actor.cash < amount) {
        return { ok: false, error: `Bid must be at least $${minRequired} and within your cash.` };
      }
      auc.currentBid = amount;
      auc.highestBidderId = actorId;
      this.addLog(actorId, `${actor.name} bid $${amount.toLocaleString()} for ${BOARD_SPACES[auc.spaceId].name}!`);
    } else if (action.type === 'AUCTION_PASS') {
      if (actorId === auc.highestBidderId) {
        return { ok: false, error: 'Highest bidder cannot pass.' };
      }
      auc.passedIds.push(actorId);
    }

    // Check if auction concludes
    let auctionWon = false;
    const active = this.state.players.filter((p) => !p.bankrupt);
    const remaining = active.filter((p) => !auc.passedIds.includes(p.id));
    if (remaining.length === 0 || (remaining.length === 1 && auc.highestBidderId === remaining[0].id)) {
      const space = BOARD_SPACES[auc.spaceId];
      if (auc.highestBidderId) {
        const winner = this.getPlayer(auc.highestBidderId);
        winner.cash -= auc.currentBid;
        this.state.properties[space.id].ownerId = winner.id;
        if (winner.stats) winner.stats.propertiesBought += 1;
        auctionWon = true;
        this.addLog(winner.id, `${winner.name} won ${space.name} at auction for $${auc.currentBid.toLocaleString()}!`);
        this.recordBoardPop(space.id, 'SOLD!', 'pos');
        if (space.sector) {
          adjustSectorPrice(this.state.stocks, space.sector, 0.08);
          if (this.ownsFullSector(winner.id, space.sector)) {
            adjustSectorPrice(this.state.stocks, space.sector, 0.14);
            this.addLog(winner.id, `${winner.name} monopolized ${SECTORS[space.sector].name}! Stock surged +14%!`);
          }
        }
      } else {
        this.addLog(null, `No bids for ${space.name} — stays unowned.`);
      }
      this.state.pendingAction = null;
      this.state.phase = 'POST_ROLL';
      this.finalizeTurnCheck();
    }

    this.emit({ type: auctionWon ? 'AUCTION_WON' : 'AUCTION_UPDATE' });
    return { ok: true };
  }

  handleAckNews(player) {
    const pending = this.state.pendingAction;
    if (!pending || pending.type !== 'NEWS_CARD') return { ok: false };
    const card = pending.card;
    this.state.pendingAction = null;

    if (card.stockEffects) {
      for (const [sec, delta] of Object.entries(card.stockEffects)) {
        adjustSectorPrice(this.state.stocks, sec, delta);
      }
    }
    if (card.allSectorsDelta) {
      adjustAllSectors(this.state.stocks, card.allSectorsDelta);
    }
    if (card.grantCard) {
      player.cards.push(card.grantCard);
    }
    if (card.grantRandomCard) {
      const cid = this.grantRandomCard(player.id);
      this.addLog(player.id, `${player.name} received Power-Up: ${POWERUP_CARDS[cid].name}!`);
    }

    if (card.goToJail) {
      this.sendToJail(player, card.title);
      return { ok: true };
    }
    if (typeof card.moveTo === 'number') {
      this.movePlayerTo(player, card.moveTo, !!card.collectGo);
      return { ok: true };
    }

    let cashDelta = card.cashDelta || 0;
    if (card.perCompanyFee) {
      const count = BOARD_SPACES.filter((s) => this.state.properties[s.id]?.ownerId === player.id).length;
      cashDelta -= count * card.perCompanyFee;
    }
    if (card.perShareBonus) {
      const shares = Object.values(player.stocks || {}).reduce((a, b) => a + b, 0);
      cashDelta += Math.max(card.minBonus || 0, shares * card.perShareBonus);
    }

    if (cashDelta >= 0) {
      player.cash += cashDelta;
      this.state.phase = 'POST_ROLL';
    } else {
      this.chargePlayer(player, Math.abs(cashDelta), null, card.title, () => {
        this.state.phase = 'POST_ROLL';
      });
    }

    this.finalizeTurnCheck();
    this.emit({ type: 'NEWS_RESOLVED', playerId: player.id });
    return { ok: true };
  }

  handleUpgradeProperty(player, spaceId) {
    if (!this.canUpgradeProperty(player.id, spaceId)) {
      return { ok: false, error: 'Cannot upgrade this company right now.' };
    }
    const space = BOARD_SPACES[spaceId];
    const prop = this.state.properties[spaceId];
    const cost = this.getUpgradeCost(space);
    player.cash -= cost;
    prop.level += 1;
    if (player.stats) player.stats.upgradesBuilt += 1;
    const label = prop.level === 5 ? 'Mega-HQ' : `Branch #${prop.level}`;
    this.addLog(player.id, `${player.name} built ${label} at ${space.name} ($${cost.toLocaleString()}).`);
    this.recordBoardPop(space.id, prop.level === 5 ? 'MEGA-HQ!' : `LVL ${prop.level}`, 'info');
    if (space.sector) adjustSectorPrice(this.state.stocks, space.sector, 0.06);
    this.finalizeTurnCheck();
    this.emit({ type: 'UPGRADED', playerId: player.id, spaceId });
    return { ok: true };
  }

  handleDowngradeProperty(player, spaceId) {
    const space = BOARD_SPACES[spaceId];
    const prop = this.state.properties[spaceId];
    if (!space || !prop || prop.ownerId !== player.id || prop.level <= 0) return { ok: false };
    const refund = Math.round(space.upgradeCost * 0.5);
    prop.level -= 1;
    player.cash += refund;
    this.addLog(player.id, `${player.name} sold an upgrade at ${space.name} for $${refund.toLocaleString()}.`);
    this.emit({ type: 'DOWNGRADED', playerId: player.id, spaceId });
    return { ok: true };
  }

  handleMortgageToggle(player, spaceId, onlyMortgage = false) {
    const space = BOARD_SPACES[spaceId];
    const prop = this.state.properties[spaceId];
    if (!space || !prop || prop.ownerId !== player.id) return { ok: false };
    if (!prop.mortgaged) {
      if (prop.level > 0) return { ok: false, error: 'Sell upgrades before mortgaging.' };
      const val = this.getMortgageValue(space);
      prop.mortgaged = true;
      prop.mortgagedPrincipal = val;
      player.cash += val;
      this.addLog(player.id, `${player.name} mortgaged ${space.name} for $${val.toLocaleString()}.`);
    } else {
      if (onlyMortgage) return { ok: false, error: 'Cannot unmortgage during a popup.' };
      const cost = this.getUnmortgageCost(spaceId);
      if (player.cash < cost) return { ok: false, error: `Need $${cost} to unmortgage.` };
      player.cash -= cost;
      prop.mortgaged = false;
      prop.mortgagedPrincipal = 0;
      this.addLog(player.id, `${player.name} unmortgaged ${space.name} for $${cost.toLocaleString()}.`);
    }
    this.emit({ type: 'MORTGAGED', playerId: player.id, spaceId });
    return { ok: true };
  }

  handleStockTrade(player, sectorCode, deltaShares, allowInLiquidation = false) {
    const stock = this.state.stocks[sectorCode];
    if (!stock || !deltaShares) return { ok: false };
    if (deltaShares > 0 && this.state.pendingAction) {
      return { ok: false, error: 'Finish your current popup first.' };
    }
    if (!allowInLiquidation && this.state.pendingAction && this.state.pendingAction.type !== 'DEBT_RESOLUTION') {
      return { ok: false, error: 'Finish your current popup first.' };
    }
    const owned = player.stocks[sectorCode] || 0;
    if (deltaShares > 0) {
      const shareCount = Math.floor(deltaShares);
      if (shareCount <= 0) return { ok: false };
      const quote = quoteStockBuy(stock, shareCount);
      if (player.cash < quote.totalCost) return { ok: false, error: 'Not enough cash for stock.' };
      player.cash -= quote.totalCost;
      player.stocks[sectorCode] = owned + shareCount;
      setSectorPrice(this.state.stocks, sectorCode, quote.finalPrice);
      this.addLog(player.id, `${player.name} bought ${shareCount} ${sectorCode} share(s) for $${quote.totalCost.toLocaleString()} (avg $${quote.avgPrice}).`);
    } else {
      const sellCount = Math.floor(Math.abs(deltaShares));
      if (sellCount <= 0 || owned < sellCount) return { ok: false, error: 'Not enough shares owned.' };
      const quote = quoteStockSell(stock, sellCount);
      player.cash += quote.totalProceeds;
      player.stocks[sectorCode] = owned - sellCount;
      setSectorPrice(this.state.stocks, sectorCode, quote.finalPrice);
      this.addLog(player.id, `${player.name} sold ${sellCount} ${sectorCode} share(s) for $${quote.totalProceeds.toLocaleString()} (avg $${quote.avgPrice}).`);
    }
    this.finalizeTurnCheck();
    this.emit({ type: 'STOCK_TRADED', playerId: player.id, sectorCode });
    return { ok: true };
  }

  handleTakeLoan(player, amount = LOAN_INCREMENT) {
    const amt = Math.max(LOAN_INCREMENT, Math.min(LOAN_INCREMENT, Number(amount) || LOAN_INCREMENT));
    const currDebt = player.loanDebt || 0;
    if (currDebt + amt > MAX_LOAN_DEBT) {
      return { ok: false, error: `Credit limit is $${MAX_LOAN_DEBT.toLocaleString()}.` };
    }
    player.loanDebt = currDebt + amt;
    player.cash += amt;
    this.addLog(player.id, `${player.name} borrowed $${amt.toLocaleString()} from Corporate Credit Line (Total debt: $${player.loanDebt.toLocaleString()}).`);
    this.finalizeTurnCheck();
    this.emit({ type: 'LOAN_TAKEN', playerId: player.id, amount: amt });
    return { ok: true };
  }

  handleRepayLoan(player, amount = LOAN_INCREMENT) {
    if (this.state.pendingAction) {
      return { ok: false, error: 'Finish your current popup first.' };
    }
    const debt = player.loanDebt || 0;
    if (debt <= 0) return { ok: false, error: 'No active loan debt.' };
    const amt = amount === 'ALL' ? debt : Math.min(debt, Math.max(LOAN_INCREMENT, Number(amount) || LOAN_INCREMENT));
    if (player.cash < amt) {
      return { ok: false, error: `Need $${amt.toLocaleString()} cash to repay.` };
    }
    player.cash -= amt;
    player.loanDebt = debt - amt;
    this.addLog(player.id, `${player.name} repaid $${amt.toLocaleString()} loan debt (Remaining: $${player.loanDebt.toLocaleString()}).`);
    this.finalizeTurnCheck();
    this.emit({ type: 'LOAN_REPAID', playerId: player.id, amount: amt });
    return { ok: true };
  }

  handleUsePowerUp(player, action) {
    const idx = player.cards.indexOf(action.cardId);
    if (idx === -1) return { ok: false, error: 'Card not found.' };
    if (this.state.pendingAction) return { ok: false, error: 'Finish current action first.' };

    if (action.cardId === 'PRIVATE_JET') {
      if (this.state.phase !== 'PRE_ROLL') {
        return { ok: false, error: 'Private Jet can only be used before rolling.' };
      }
      const targetId = Number(action.spaceId);
      const dest = BOARD_SPACES[targetId];
      if (!Number.isInteger(targetId) || !dest || targetId === player.pos || dest.type === 'CORNER_GO_JAIL') {
        return { ok: false, error: 'Select a valid destination space.' };
      }
      player.cards.splice(idx, 1);
      if (player.stats) player.stats.powerupsUsed += 1;
      if (player.inJail) {
        player.inJail = false;
        player.jailTurns = 0;
      }
      this.addLog(player.id, `${player.name} boarded a Private Jet straight to ${dest.name}!`);
      this.movePlayerTo(player, targetId, true);
      this.emit({ type: 'POWERUP_USED', playerId: player.id, cardId: action.cardId });
      return { ok: true };
    } else if (action.cardId === 'SURGE_PRICING') {
      const space = BOARD_SPACES[action.spaceId];
      const prop = this.state.properties[action.spaceId];
      if (!space || space.type !== 'COMPANY' || !prop || prop.ownerId !== player.id || prop.mortgaged) {
        return { ok: false, error: 'Select one of your unmortgaged companies.' };
      }
      player.cards.splice(idx, 1);
      prop.surgeTurns = 3;
      this.addLog(player.id, `${player.name} activated Surge Pricing on ${space.name} (2× rent for 3 rounds)!`);
    } else if (action.cardId === 'ANTITRUST_SPLIT') {
      const space = BOARD_SPACES[action.spaceId];
      const prop = this.state.properties[action.spaceId];
      if (!space || !prop || !prop.ownerId || prop.ownerId === player.id || prop.level <= 0) {
        return { ok: false, error: 'Select a rival company with at least 1 upgrade.' };
      }
      const victim = this.getPlayer(prop.ownerId);
      player.cards.splice(idx, 1);
      prop.level -= 1;
      if (space.sector) adjustSectorPrice(this.state.stocks, space.sector, -0.12);
      this.addLog(player.id, `${player.name} hit ${victim?.name || 'rival'}’s ${space.name} with Antitrust Split (-1 level${space.sector ? `, ${space.sector} -12%` : ''})!`);
    } else if (action.cardId === 'SPECIAL_DIVIDEND') {
      const sec = action.sector;
      const shares = player.stocks?.[sec] || 0;
      if (!this.state.stocks[sec] || shares <= 0) {
        return { ok: false, error: 'Select a sector where you own at least 1 share.' };
      }
      const payout = shares * 350;
      player.cards.splice(idx, 1);
      player.cash += payout;
      this.addLog(player.id, `${player.name} triggered Special Dividend on ${sec} (${shares} shares × $350 = +$${payout.toLocaleString()})!`);
    } else if (action.cardId === 'INSIDER_PUMP') {
      const sec = action.sector;
      if (!this.state.stocks[sec]) return { ok: false, error: 'Select a sector.' };
      player.cards.splice(idx, 1);
      adjustSectorPrice(this.state.stocks, sec, 0.28);
      this.addLog(player.id, `${player.name} played Insider Pump on ${SECTORS[sec].name} (+28%)!`);
    } else if (action.cardId === 'SHORT_ATTACK') {
      const sec = action.sector;
      if (!this.state.stocks[sec]) return { ok: false, error: 'Select a sector.' };
      player.cards.splice(idx, 1);
      adjustSectorPrice(this.state.stocks, sec, -0.25);
      player.cash += 1200;
      this.addLog(player.id, `${player.name} ran a Short Attack on ${SECTORS[sec].name} (-25%) and pocketed $1,200!`);
    } else if (action.cardId === 'HOSTILE_TAKEOVER') {
      const space = BOARD_SPACES[action.spaceId];
      const prop = this.state.properties[action.spaceId];
      if (!space || !prop || !prop.ownerId || prop.ownerId === player.id || prop.mortgaged || prop.level > 2) {
        return { ok: false, error: 'Target must be an unmortgaged rival company with ≤2 upgrades.' };
      }
      const shares = space.sector ? (player.stocks[space.sector] || 0) : 0;
      const mult = shares >= 3 ? 1.2 : 1.4;
      const cost = Math.round(space.price * mult);
      if (player.cash < cost) return { ok: false, error: `Need $${cost.toLocaleString()} cash for Hostile Takeover.` };
      const victim = this.getPlayer(prop.ownerId);
      player.cards.splice(idx, 1);
      player.cash -= cost;
      victim.cash += cost;
      prop.ownerId = player.id;
      this.addLog(player.id, `HOSTILE TAKEOVER! ${player.name} seized ${space.name} from ${victim.name} for $${cost.toLocaleString()}!`);
      if (space.sector) adjustSectorPrice(this.state.stocks, space.sector, 0.12);
    } else {
      return { ok: false, error: 'That card triggers automatically when needed.' };
    }

    this.finalizeTurnCheck();
    if (player.stats) player.stats.powerupsUsed += 1;
    this.emit({ type: 'POWERUP_USED', playerId: player.id, cardId: action.cardId });
    return { ok: true };
  }

  validateTradeTerms(from, to, tr) {
    if (!from || !to || from.bankrupt || to.bankrupt) return 'Invalid trade partner.';
    if (from.cash < tr.giveCash || to.cash < tr.wantCash) return 'Insufficient cash for trade.';
    for (const sid of tr.giveProps || []) {
      const pr = this.state.properties[sid];
      if (!pr || pr.ownerId !== from.id || pr.level > 0) return 'Offered company is no longer tradable.';
    }
    for (const sid of tr.wantProps || []) {
      const pr = this.state.properties[sid];
      if (!pr || pr.ownerId !== to.id || pr.level > 0) return 'Requested company is no longer tradable.';
    }
    for (const [sec, cnt] of Object.entries(tr.giveStocks || {})) {
      if (cnt > 0 && (from.stocks[sec] || 0) < cnt) return 'Not enough offered shares.';
    }
    for (const [sec, cnt] of Object.entries(tr.wantStocks || {})) {
      if (cnt > 0 && (to.stocks[sec] || 0) < cnt) return 'Partner no longer has requested shares.';
    }
    const countCards = (list) => {
      const m = {};
      for (const c of list || []) m[c] = (m[c] || 0) + 1;
      return m;
    };
    const fromHave = countCards(from.cards);
    const toHave = countCards(to.cards);
    for (const [cid, cnt] of Object.entries(countCards(tr.giveCards))) {
      if ((fromHave[cid] || 0) < cnt) return 'Missing offered Power-Up card.';
    }
    for (const [cid, cnt] of Object.entries(countCards(tr.wantCards))) {
      if ((toHave[cid] || 0) < cnt) return 'Partner missing requested Power-Up card.';
    }
    const hasAnything =
      tr.giveCash > 0 ||
      tr.wantCash > 0 ||
      (tr.giveProps?.length || 0) > 0 ||
      (tr.wantProps?.length || 0) > 0 ||
      Object.values(tr.giveStocks || {}).some((c) => c > 0) ||
      Object.values(tr.wantStocks || {}).some((c) => c > 0) ||
      (tr.giveCards?.length || 0) > 0 ||
      (tr.wantCards?.length || 0) > 0;
    if (!hasAnything) return 'Include at least one asset or cash in the trade.';
    return null;
  }

  handleProposeTrade(player, offer) {
    if (this.state.pendingAction) return { ok: false, error: 'Finish your current popup before trading.' };
    if (this.state.pendingTrade) return { ok: false, error: 'A trade is already pending.' };
    const target = this.getPlayer(offer.toPlayerId);
    if (!target || target.bankrupt || target.id === player.id) return { ok: false, error: 'Invalid trade partner.' };

    const tr = {
      fromId: player.id,
      toId: target.id,
      giveCash: Math.max(0, Math.floor(Number(offer.giveCash) || 0)),
      wantCash: Math.max(0, Math.floor(Number(offer.wantCash) || 0)),
      giveProps: offer.giveProps || [],
      wantProps: offer.wantProps || [],
      giveStocks: offer.giveStocks || {},
      wantStocks: offer.wantStocks || {},
      giveCards: Array.isArray(offer.giveCards) ? [...offer.giveCards] : [],
      wantCards: Array.isArray(offer.wantCards) ? [...offer.wantCards] : [],
    };
    const err = this.validateTradeTerms(player, target, tr);
    if (err) return { ok: false, error: err };

    this.state.pendingTrade = tr;
    this.addLog(player.id, `${player.name} sent a trade offer to ${target.name}.`);
    this.emit({ type: 'TRADE_PROPOSED' });
    return { ok: true };
  }

  handleTradeRespond(responderId, accept) {
    const tr = this.state.pendingTrade;
    if (!tr || tr.toId !== responderId) return { ok: false };
    const from = this.getPlayer(tr.fromId);
    const to = this.getPlayer(tr.toId);

    if (!accept) {
      this.state.pendingTrade = null;
      this.addLog(to.id, `${to.name} declined ${from.name}'s trade offer.`);
      this.emit({ type: 'TRADE_DECLINED' });
      return { ok: true };
    }

    const err = this.validateTradeTerms(from, to, tr);
    if (err) {
      this.state.pendingTrade = null;
      this.addLog(null, `Trade between ${from?.name || 'Player'} and ${to?.name || 'Partner'} cancelled (${err})`);
      this.emit({ type: 'TRADE_CANCELLED' });
      return { ok: true };
    }
    this.state.pendingTrade = null;

    from.cash = from.cash - tr.giveCash + tr.wantCash;
    to.cash = to.cash - tr.wantCash + tr.giveCash;

    for (const sid of tr.giveProps) this.state.properties[sid].ownerId = to.id;
    for (const sid of tr.wantProps) this.state.properties[sid].ownerId = from.id;

    for (const [sec, cnt] of Object.entries(tr.giveStocks)) {
      if (cnt > 0) {
        from.stocks[sec] = (from.stocks[sec] || 0) - cnt;
        to.stocks[sec] = (to.stocks[sec] || 0) + cnt;
      }
    }
    for (const [sec, cnt] of Object.entries(tr.wantStocks)) {
      if (cnt > 0) {
        to.stocks[sec] = (to.stocks[sec] || 0) - cnt;
        from.stocks[sec] = (from.stocks[sec] || 0) + cnt;
      }
    }

    for (const cid of tr.giveCards || []) {
      const i = from.cards.indexOf(cid);
      if (i !== -1) {
        from.cards.splice(i, 1);
        to.cards.push(cid);
      }
    }
    for (const cid of tr.wantCards || []) {
      const i = to.cards.indexOf(cid);
      if (i !== -1) {
        to.cards.splice(i, 1);
        from.cards.push(cid);
      }
    }

    if (from.stats) from.stats.tradesCompleted += 1;
    if (to.stats) to.stats.tradesCompleted += 1;
    this.addLog(from.id, `Trade completed between ${from.name} and ${to.name}!`);
    this.finalizeTurnCheck();
    this.emit({ type: 'TRADE_ACCEPTED' });
    return { ok: true };
  }

  // === MINIGAME HANDLERS ===

  applyCasinoEventBonus(payout, isWin) {
    if (isWin && payout > 0 && this.getActiveEventId() === 'HIGH_ROLLER') {
      return Math.round(payout * 1.25);
    }
    return payout;
  }

  recordCasinoStats(player, bet, payout, isWin) {
    if (!player?.stats) return;
    player.stats.casinoNet += (payout || 0) - (bet || 0);
    if (isWin) player.stats.casinoWins += 1;
  }

  handleCasinoSideBet(actorId, action) {
    const p = this.state.pendingAction;
    if (!p || p.minigame !== 'CASINO' || !p.sideBetWindowOpen || p.played) {
      return { ok: false, error: 'Side-bet window is closed.' };
    }
    if (actorId === p.playerId) return { ok: false, error: 'Active player cannot place a side-bet.' };
    const actor = this.getPlayer(actorId);
    if (!actor || actor.bankrupt || actor.isBot) return { ok: false };
    if (p.sideBets[actorId] || p.sideBetSkippedIds.includes(actorId)) {
      return { ok: false, error: 'Already responded to side-bet.' };
    }

    if (action.type === 'CASINO_SIDE_BET') {
      const pick = action.pick === 'LOSE' ? 'LOSE' : 'WIN';
      const amount = Number(action.amount) === 500 ? 500 : 200;
      if (actor.cash < amount) return { ok: false, error: `Need $${amount} for side-bet.` };
      actor.cash -= amount;
      p.sideBets[actorId] = { pick, amount };
      this.addLog(actorId, `${actor.name} side-bet $${amount} on ${pick === 'WIN' ? 'Player Wins' : 'House Wins'}!`);
    } else {
      p.sideBetSkippedIds.push(actorId);
    }

    const eligible = this.state.players.filter((pl) => !pl.bankrupt && !pl.isBot && pl.id !== p.playerId);
    const allDone = eligible.every((pl) => p.sideBets[pl.id] || p.sideBetSkippedIds.includes(pl.id));
    if (allDone) {
      p.sideBetWindowOpen = false;
    }

    this.emit({ type: 'MINIGAME_UPDATE' });
    return { ok: true };
  }

  handleCasinoSideBetLock(player) {
    const p = this.state.pendingAction;
    if (!p || p.minigame !== 'CASINO' || p.playerId !== player.id) return { ok: false };
    p.sideBetWindowOpen = false;
    this.emit({ type: 'MINIGAME_UPDATE' });
    return { ok: true };
  }

  settleCasinoSideBets(pending, walkedAway = false) {
    if (!pending || pending.sideBetsSettled) return;
    pending.sideBetsSettled = true;
    const entries = Object.entries(pending.sideBets || {});
    if (entries.length > 0) {
      const summary = [];
      const winners = [];
      for (const [pid, bet] of entries) {
        const sp = this.getPlayer(pid);
        if (!sp || sp.bankrupt) continue;
        if (walkedAway || pending.result?.push) {
          sp.cash += bet.amount;
          summary.push({ playerId: pid, name: sp.name, color: sp.color, pick: bet.pick, amount: bet.amount, outcome: 'REFUND', payout: bet.amount });
        } else {
          const won = (bet.pick === 'WIN' && pending.result?.win) || (bet.pick === 'LOSE' && !pending.result?.win);
          if (won) {
            const payout = bet.amount * 2;
            sp.cash += payout;
            summary.push({ playerId: pid, name: sp.name, color: sp.color, pick: bet.pick, amount: bet.amount, outcome: 'WIN', payout });
            winners.push(`${sp.name} +$${payout}`);
          } else {
            summary.push({ playerId: pid, name: sp.name, color: sp.color, pick: bet.pick, amount: bet.amount, outcome: 'LOSE', payout: 0 });
          }
        }
      }
      pending.sideBetSummary = summary;
      if (walkedAway || pending.result?.push) {
        this.addLog(null, `Casino side-bets refunded.`);
      } else if (winners.length > 0) {
        this.addLog(null, `Side-Bet Winners: ${winners.join(', ')}`);
      }
    }
    evaluateMilestones(this, {
      playerId: pending.playerId,
      casinoWinAmount: pending.result?.win ? (pending.result.payout || 0) : 0,
    });
  }

  handleCasinoSlots(player, bet) {
    const p = this.state.pendingAction;
    if (!p || p.minigame !== 'CASINO' || p.played) return { ok: false };
    p.sideBetWindowOpen = false;
    const cleanBet = Math.max(100, Math.min(player.cash, Number(bet) || 200));
    if (player.cash < cleanBet) return { ok: false, error: 'Not enough cash.' };
    player.cash -= cleanBet;
    const reels = rollSlotReels();
    const res = evaluateSlots(reels, cleanBet);
    const payout = this.applyCasinoEventBonus(res.payout, res.win);
    player.cash += payout;
    let bonusCard = null;
    if (res.bonusCard) bonusCard = this.grantRandomCard(player.id);
    p.played = true;
    p.result = { game: 'SLOTS', bet: cleanBet, reels, ...res, payout, bonusCard };
    this.recordCasinoStats(player, cleanBet, payout, res.win);
    this.addLog(player.id, `${player.name} spun Mega Slots ($${cleanBet}): [${reels.join(' ')}] → ${res.win ? `Won $${payout.toLocaleString()}!` : 'Bust!'}`);
    this.settleCasinoSideBets(p, false);
    this.emit({ type: 'MINIGAME_UPDATE' });
    return { ok: true, result: p.result };
  }

  handleCasinoRocketStart(player, bet) {
    const p = this.state.pendingAction;
    if (!p || p.minigame !== 'CASINO' || p.played || p.rocket) return { ok: false };
    p.sideBetWindowOpen = false;
    const cleanBet = Math.max(100, Math.min(player.cash, Number(bet) || 200));
    if (player.cash < cleanBet) return { ok: false, error: 'Not enough cash.' };
    player.cash -= cleanBet;
    const crashPoint = generateRocketCrashPoint();
    p.rocket = { bet: cleanBet, crashPoint };
    this.emit({ type: 'ROCKET_LAUNCHED', crashPoint });
    return { ok: true, crashPoint };
  }

  handleCasinoRocketResolve(player, cashoutMult) {
    const p = this.state.pendingAction;
    if (!p || p.minigame !== 'CASINO' || !p.rocket || p.played) return { ok: false };
    const { bet, crashPoint } = p.rocket;
    const validCashout = cashoutMult && cashoutMult > 1.0 && cashoutMult <= crashPoint;
    const rawPayout = validCashout ? Math.round(bet * cashoutMult) : 0;
    const payout = this.applyCasinoEventBonus(rawPayout, !!validCashout);
    player.cash += payout;
    p.played = true;
    p.result = {
      game: 'ROCKET',
      bet,
      crashPoint,
      cashedOutAt: validCashout ? cashoutMult : null,
      payout,
      win: validCashout,
      label: validCashout
        ? `Cashed out at ${cashoutMult.toFixed(2)}×! Won $${payout.toLocaleString()}!`
        : `Rocket crashed at ${crashPoint.toFixed(2)}×!`,
    };
    this.recordCasinoStats(player, bet, payout, !!validCashout);
    this.addLog(player.id, `${player.name} Rocket Crash ($${bet}): ${p.result.label}`);
    this.settleCasinoSideBets(p, false);
    this.emit({ type: 'MINIGAME_UPDATE' });
    return { ok: true };
  }

  handleCasinoRoulette(player, bet, pick) {
    const p = this.state.pendingAction;
    if (!p || p.minigame !== 'CASINO' || p.played) return { ok: false };
    p.sideBetWindowOpen = false;
    const cleanBet = Math.max(100, Math.min(player.cash, Number(bet) || 200));
    if (player.cash < cleanBet) return { ok: false, error: 'Not enough cash.' };
    player.cash -= cleanBet;
    const spin = spinRouletteNumber();
    const res = evaluateRoulette(spin, pick, cleanBet);
    const payout = this.applyCasinoEventBonus(res.payout, res.win);
    player.cash += payout;
    p.played = true;
    p.result = { game: 'ROULETTE', bet: cleanBet, pick, spin, ...res, payout };
    this.recordCasinoStats(player, cleanBet, payout, res.win);
    this.addLog(player.id, `${player.name} Roulette (${pick}, $${cleanBet}): ${res.label}`);
    this.settleCasinoSideBets(p, false);
    this.emit({ type: 'MINIGAME_UPDATE' });
    return { ok: true };
  }

  finalizeBlackjack(player, pending) {
    const bj = pending.blackjack;
    const pScore = scoreBlackjackHand(bj.playerCards);
    const dealerRes = playDealerBlackjack(bj.dealerCards);
    bj.dealerCards = dealerRes.cards;
    bj.done = true;

    const dScore = dealerRes.score;
    let win = false;
    let push = false;
    let payout = 0;
    let label = '';

    if (pScore.isBust) {
      label = `Bust with ${pScore.total}! House wins.`;
    } else if (pScore.isBlackjack && !dScore.isBlackjack) {
      win = true;
      payout = this.applyCasinoEventBonus(Math.round(bj.bet * 2.5), true);
      label = `BLACKJACK! Paid 2.5× ($${payout.toLocaleString()})!`;
    } else if (dScore.isBlackjack && !pScore.isBlackjack) {
      label = `Dealer hit Blackjack (21)! House wins.`;
    } else if (dScore.isBust || pScore.total > dScore.total) {
      win = true;
      payout = this.applyCasinoEventBonus(bj.bet * 2, true);
      label = `You beat Dealer (${pScore.total} vs ${dScore.isBust ? 'Bust' : dScore.total})! Won $${payout.toLocaleString()}!`;
    } else if (pScore.total === dScore.total) {
      push = true;
      payout = bj.bet;
      label = `Push (${pScore.total} = ${dScore.total}) — $${bj.bet.toLocaleString()} returned.`;
    } else {
      label = `Dealer wins (${dScore.total} vs ${pScore.total}).`;
    }

    player.cash += payout;
    pending.played = true;
    this.recordCasinoStats(player, bj.bet, payout, win);
    pending.result = {
      game: 'BLACKJACK',
      bet: bj.bet,
      playerCards: bj.playerCards,
      dealerCards: bj.dealerCards,
      playerTotal: pScore.total,
      dealerTotal: dScore.total,
      payout,
      win,
      push,
      label,
    };
    this.addLog(player.id, `${player.name} Blackjack ($${bj.bet}): ${label}`);
    this.settleCasinoSideBets(pending, false);
    this.emit({ type: 'MINIGAME_UPDATE' });
  }

  handleCasinoBlackjackStart(player, bet) {
    const p = this.state.pendingAction;
    if (!p || p.minigame !== 'CASINO' || p.played || p.blackjack) return { ok: false };
    p.sideBetWindowOpen = false;
    const cleanBet = Math.max(100, Math.min(player.cash, Number(bet) || 200));
    if (player.cash < cleanBet) return { ok: false, error: 'Not enough cash.' };
    player.cash -= cleanBet;
    const playerCards = [drawBlackjackCard(), drawBlackjackCard()];
    const dealerCards = [drawBlackjackCard(), drawBlackjackCard()];
    p.blackjack = { bet: cleanBet, playerCards, dealerCards, done: false };
    const pScore = scoreBlackjackHand(playerCards);
    if (pScore.isBlackjack) {
      this.finalizeBlackjack(player, p);
      return { ok: true };
    }
    this.emit({ type: 'MINIGAME_UPDATE' });
    return { ok: true };
  }

  handleCasinoBlackjackHit(player) {
    const p = this.state.pendingAction;
    if (!p || p.minigame !== 'CASINO' || p.played || !p.blackjack || p.blackjack.done) return { ok: false };
    p.blackjack.playerCards.push(drawBlackjackCard());
    const pScore = scoreBlackjackHand(p.blackjack.playerCards);
    if (pScore.isBust || pScore.total === 21) {
      this.finalizeBlackjack(player, p);
      return { ok: true };
    }
    this.emit({ type: 'MINIGAME_UPDATE' });
    return { ok: true };
  }

  handleCasinoBlackjackStand(player) {
    const p = this.state.pendingAction;
    if (!p || p.minigame !== 'CASINO' || p.played || !p.blackjack || p.blackjack.done) return { ok: false };
    this.finalizeBlackjack(player, p);
    return { ok: true };
  }

  handleCasinoBlackjackDouble(player) {
    const p = this.state.pendingAction;
    if (!p || p.minigame !== 'CASINO' || p.played || !p.blackjack || p.blackjack.done) return { ok: false };
    if (p.blackjack.playerCards.length !== 2) return { ok: false, error: 'Can only double on opening hand.' };
    if (player.cash < p.blackjack.bet) return { ok: false, error: 'Not enough cash to double down.' };
    player.cash -= p.blackjack.bet;
    p.blackjack.bet *= 2;
    p.blackjack.playerCards.push(drawBlackjackCard());
    this.finalizeBlackjack(player, p);
    return { ok: true };
  }

  handleCasinoPlinko(player, bet) {
    const p = this.state.pendingAction;
    if (!p || p.minigame !== 'CASINO' || p.played) return { ok: false };
    p.sideBetWindowOpen = false;
    const cleanBet = Math.max(100, Math.min(player.cash, Number(bet) || 200));
    if (player.cash < cleanBet) return { ok: false, error: 'Not enough cash.' };
    player.cash -= cleanBet;
    const res = simulatePlinkoDrop(cleanBet);
    const payout = this.applyCasinoEventBonus(res.payout, res.win);
    player.cash += payout;
    p.played = true;
    this.recordCasinoStats(player, cleanBet, payout, res.win);
    p.result = {
      game: 'PLINKO',
      bet: cleanBet,
      ...res,
      payout,
      label: res.win
        ? `Landed in ${res.multiplier}× bucket! Won $${payout.toLocaleString()}!`
        : `Landed in ${res.multiplier}× bucket ($${payout.toLocaleString()} returned).`,
    };
    this.addLog(player.id, `${player.name} Plinko ($${cleanBet}): ${p.result.label}`);
    this.settleCasinoSideBets(p, false);
    this.emit({ type: 'MINIGAME_UPDATE' });
    return { ok: true };
  }

  handleCasinoFinish(player, walkedAway = false) {
    const p = this.state.pendingAction;
    if (!p || p.minigame !== 'CASINO') return { ok: false };
    p.sideBetWindowOpen = false;
    if (walkedAway || !p.played) {
      this.settleCasinoSideBets(p, true);
      this.addLog(player.id, `${player.name} walks away from the casino.`);
    }
    this.state.pendingAction = null;
    this.state.phase = 'POST_ROLL';
    this.finalizeTurnCheck();
    this.emit({ type: 'MINIGAME_DONE' });
    return { ok: true };
  }

  handleTaxHonest(player) {
    const p = this.state.pendingAction;
    if (!p || p.minigame !== 'TAX' || p.result) return { ok: false };
    if (this.getActiveEventId() === 'TAX_HOLIDAY') {
      p.result = { title: 'Tax Holiday!', desc: 'Tax Holiday active — $0 owed!', win: true };
      this.addLog(player.id, `${player.name} paid $0 tax thanks to Tax Holiday!`);
      this.emit({ type: 'MINIGAME_UPDATE' });
      return { ok: true };
    }
    const fee = Math.max(200, Math.min(1500, Math.round(player.cash * 0.1)));
    p.result = { title: 'Paid Honest Taxes', desc: `Paid $${fee.toLocaleString()} cleanly. Inspector tips his hat.`, win: true };
    this.chargePlayer(player, fee, null, 'Honest Tax Audit', () => {
      // Keep result visible until user clicks Continue unless debt resolution took over
      if (!this.state.pendingAction) return;
    });
    if (this.state.pendingAction?.type === 'DEBT_RESOLUTION') return { ok: true };
    this.emit({ type: 'MINIGAME_UPDATE' });
    return { ok: true };
  }

  handleTaxHaven(player) {
    const p = this.state.pendingAction;
    if (!p || p.minigame !== 'TAX' || p.result) return { ok: false };
    const idx = player.cards.indexOf('TAX_HAVEN');
    if (idx === -1) return { ok: false, error: 'No Tax Haven card.' };
    player.cards.splice(idx, 1);
    p.result = { title: 'Tax Haven Activated!', desc: 'You handed over your Bermuda paperwork. $0 owed!', win: true };
    this.addLog(player.id, `${player.name} used Tax Haven to dodge the Tax Audit!`);
    this.emit({ type: 'MINIGAME_UPDATE' });
    return { ok: true };
  }

  handleTaxBribe(player, success) {
    const p = this.state.pendingAction;
    if (!p || p.minigame !== 'TAX' || p.result) return { ok: false };
    if (success) {
      const fee = 300;
      p.result = { title: 'Smooth Bribe!', desc: 'The inspector winked and pocketed $300. Audit closed!', win: true };
      this.addLog(player.id, `${player.name} successfully bribed the Tax Inspector for $300!`);
      this.chargePlayer(player, fee, null, 'Tax Bribe');
    } else {
      const fine = 2200;
      p.result = { title: 'BUSTED!', desc: 'You slipped the cash onto a live microphone! $2,200 penalty!', win: false };
      this.addLog(player.id, `${player.name} failed the bribe and got fined $2,200!`);
      this.chargePlayer(player, fine, null, 'Failed Bribe Fine');
    }
    this.emit({ type: 'MINIGAME_UPDATE' });
    return { ok: true };
  }

  handleTaxCayman(player) {
    const p = this.state.pendingAction;
    if (!p || p.minigame !== 'TAX' || p.result) return { ok: false };
    if (Math.random() < 0.5) {
      player.cards.push('TAX_HAVEN');
      p.result = { title: 'Cayman Success!', desc: '$0 tax AND you picked up a Tax Haven card!', win: true };
      this.addLog(player.id, `${player.name} hid assets in the Caymans and gained a Tax Haven card!`);
    } else {
      p.result = { title: 'Audited Straight to Jail!', desc: 'The IRS traced your yacht! Go straight to Jail!', win: false, sendToJail: true };
    }
    this.emit({ type: 'MINIGAME_UPDATE' });
    return { ok: true };
  }

  handleBriefcasePick(player, caseType) {
    const p = this.state.pendingAction;
    if (!p || p.minigame !== 'BRIEFCASE' || p.result) return { ok: false };
    const isFreeGold = this.getActiveEventId() === 'HIGH_ROLLER';
    const entryCost = caseType === 'GOLD' && !isFreeGold ? 400 : 0;
    if (player.cash < entryCost) return { ok: false, error: 'Need $400 for the Gold VIP Case.' };
    player.cash -= entryCost;

    const outcome = pickBriefcaseOutcome(caseType);
    let extraNote = '';
    if (outcome.cashDelta) {
      if (outcome.cashDelta > 0) player.cash += outcome.cashDelta;
      else this.chargePlayer(player, Math.abs(outcome.cashDelta), null, outcome.title);
    }
    if (outcome.shares) {
      const codes = Object.keys(this.state.stocks);
      const sec = codes[Math.floor(Math.random() * codes.length)];
      player.stocks[sec] = (player.stocks[sec] || 0) + outcome.shares;
      extraNote = ` (+${outcome.shares} ${sec} shares!)`;
    }
    if (outcome.grantCard) {
      const cid = this.grantRandomCard(player.id);
      extraNote = ` (Got ${POWERUP_CARDS[cid].name}!)`;
    }
    if (outcome.specificCard) {
      player.cards.push(outcome.specificCard);
    }
    if (outcome.freeUpgrade) {
      const candidates = BOARD_SPACES.filter(
        (s) =>
          s.type === 'COMPANY' &&
          this.state.properties[s.id]?.ownerId === player.id &&
          !this.state.properties[s.id].mortgaged &&
          this.state.properties[s.id].level < 5
      ).sort((a, b) => (b.price - a.price) || (this.state.properties[a.id].level - this.state.properties[b.id].level));
      const owned = candidates[0];
      if (owned) {
        this.state.properties[owned.id].level += 1;
        if (player.stats) player.stats.upgradesBuilt += 1;
        this.recordBoardPop(owned.id, this.state.properties[owned.id].level === 5 ? 'MEGA-HQ!' : 'FREE UPG!', 'info');
        extraNote = ` (Upgraded ${owned.name}!)`;
      } else {
        player.cash += outcome.fallbackCash;
        extraNote = ` (No eligible company to upgrade — got +$${outcome.fallbackCash}!)`;
      }
    }

    p.result = {
      title: outcome.title,
      icon: outcome.icon,
      desc: `${outcome.desc}${extraNote}`,
      win: (outcome.cashDelta || 0) >= 0,
    };
    this.addLog(player.id, `${player.name} opened ${caseType} briefcase: ${outcome.title}${extraNote}`);
    if (this.state.pendingAction?.type === 'DEBT_RESOLUTION') return { ok: true };
    this.finalizeTurnCheck();
    this.emit({ type: 'MINIGAME_UPDATE' });
    return { ok: true };
  }

  handleMemecoinSpin(player) {
    const p = this.state.pendingAction;
    if (!p || p.minigame !== 'MEMECOIN' || p.sliceIndex !== null) return { ok: false };
    const idx = Math.floor(Math.random() * MEMECOIN_SLICES.length);
    const slice = MEMECOIN_SLICES[idx];
    p.sliceIndex = idx;

    if (slice.id === 'TO_THE_MOON') {
      player.cash += 2200;
      p.result = { title: slice.label, desc: slice.desc, win: true };
    } else if (slice.id === 'AIRDROP') {
      const codes = Object.keys(this.state.stocks);
      const sec = codes[Math.floor(Math.random() * codes.length)];
      player.stocks[sec] = (player.stocks[sec] || 0) + 2;
      p.result = { title: slice.label, desc: `Received 2 free ${sec} shares!`, win: true };
    } else if (slice.id === 'WHALE_PUMP') {
      const top = Object.values(this.state.stocks).sort((a, b) => b.price - a.price)[0];
      adjustSectorPrice(this.state.stocks, top.code, 0.25);
      p.result = { title: slice.label, desc: `${top.name} (${top.code}) surged +25%!`, win: true };
    } else if (slice.id === 'RUG_PULLED') {
      p.result = { title: slice.label, desc: slice.desc, win: false };
      this.chargePlayer(player, 900, null, 'Meme Coin Rug Pull');
    } else if (slice.id === 'VIRAL_TWEET') {
      p.awaitingSectorPick = true;
    } else if (slice.id === 'DIAMOND_HANDS') {
      const cid = this.grantRandomCard(player.id);
      p.result = { title: slice.label, desc: `Received ${POWERUP_CARDS[cid].name}!`, win: true };
    } else if (slice.id === 'GAS_FEES') {
      p.result = { title: slice.label, desc: slice.desc, win: false };
      this.chargePlayer(player, 350, null, 'Crypto Gas Fees');
    } else if (slice.id === 'CASINO_TP') {
      p.result = { title: slice.label, desc: 'Chauffeur is taking you to the Casino!', win: true, tpCasino: true };
    }

    this.addLog(player.id, `${player.name} spun Meme Wheel: ${slice.label}!`);
    this.emit({ type: 'MINIGAME_UPDATE' });
    return { ok: true, sliceIndex: idx };
  }

  handleMemecoinViralPick(player, sectorCode) {
    const p = this.state.pendingAction;
    if (!p || p.minigame !== 'MEMECOIN' || !p.awaitingSectorPick) return { ok: false };
    if (!this.state.stocks[sectorCode]) return { ok: false };
    p.awaitingSectorPick = false;
    adjustSectorPrice(this.state.stocks, sectorCode, 0.22);
    p.result = {
      title: 'Viral Tweet Sent!',
      desc: `${SECTORS[sectorCode].name} (${sectorCode}) pumped +22%!`,
      win: true,
    };
    this.addLog(player.id, `${player.name} pumped ${sectorCode} +22% with a viral tweet!`);
    this.emit({ type: 'MINIGAME_UPDATE' });
    return { ok: true };
  }

  handleHackerExecute(player, action) {
    const p = this.state.pendingAction;
    if (!p || p.minigame !== 'HACKER' || p.result) return { ok: false };
    const cost = 600;
    if (player.cash < cost) return { ok: false, error: 'Need $600 to hire the hacker!' };
    const target = this.getPlayer(action.targetPlayerId);
    if (!target || target.bankrupt || target.id === player.id) return { ok: false, error: 'Pick a rival player.' };
    const hackType = action.hackType;
    if (hackType === 'GPS_SPOOF' && target.inJail) {
      return { ok: false, error: 'Cannot GPS-spoof a player locked in Jail!' };
    }

    player.cash -= cost;

    if (hackType === 'PR_SCANDAL') {
      const sec = action.targetSector || 'TECH';
      adjustSectorPrice(this.state.stocks, sec, -0.25);
      this.state.sectorScandals[sec] = { ownerId: target.id, turnsLeft: 2 };
      p.result = {
        title: 'PR Scandal Unleashed!',
        desc: `${SECTORS[sec].name} crashed -25% and ${target.name}'s ${sec} rents are halved for 2 rounds!`,
        win: true,
      };
      this.addLog(player.id, `${player.name} leaked a ${sec} PR scandal against ${target.name}!`);
    } else if (hackType === 'INSIDER_HEIST') {
      const targetSecs = Object.entries(target.stocks || {})
        .filter(([, c]) => c > 0)
        .sort((a, b) => (this.state.stocks[b[0]]?.price || 0) - (this.state.stocks[a[0]]?.price || 0));
      if (targetSecs.length > 0) {
        const [sec, cnt] = targetSecs[0];
        const stolen = Math.min(2, cnt);
        target.stocks[sec] -= stolen;
        player.stocks[sec] = (player.stocks[sec] || 0) + stolen;
        p.result = {
          title: 'Insider Heist Complete!',
          desc: `Stole ${stolen} ${sec} stock share(s) from ${target.name}'s portfolio!`,
          win: true,
        };
        this.addLog(player.id, `${player.name} hacked ${target.name} and stole ${stolen} ${sec} share(s)!`);
      } else {
        const skim = Math.min(target.cash, 650);
        if (skim > 0) {
          target.cash -= skim;
          player.cash += skim;
          p.result = {
            title: 'Crypto Wallet Skimmed!',
            desc: `${target.name} had no stocks, so you skimmed $${skim.toLocaleString()} directly from their wallet!`,
            win: true,
          };
          this.addLog(player.id, `${player.name} skimmed $${skim.toLocaleString()} from ${target.name}'s wallet!`);
        } else {
          player.cash += 450;
          p.result = {
            title: 'Zero-Day Bug Bounty!',
            desc: `${target.name} had no stocks or cash — sold the exploit for $450!`,
            win: true,
          };
          this.addLog(player.id, `${player.name} collected a $450 bug bounty!`);
        }
      }
    } else if (hackType === 'GPS_SPOOF') {
      const tmp = player.pos;
      player.pos = target.pos;
      target.pos = tmp;
      p.result = {
        title: 'GPS Spoofed!',
        desc: `Swapped board positions with ${target.name}!`,
        win: true,
      };
      this.addLog(player.id, `${player.name} GPS-spoofed and swapped places with ${target.name}!`);
    } else if (hackType === 'DNS_DDOS') {
      const owned = BOARD_SPACES.filter(
        (s) => this.state.properties[s.id]?.ownerId === target.id && !this.state.properties[s.id]?.mortgaged
      ).sort((a, b) => this.calculateRent(b.id) - this.calculateRent(a.id))[0];
      if (owned) {
        this.state.properties[owned.id].frozenTurns = 2;
        p.result = {
          title: 'DNS DDoS Attack!',
          desc: `${target.name}'s ${owned.name} is offline and collects $0 rent for 2 rounds!`,
          win: true,
        };
        this.addLog(player.id, `${player.name} DDoS-froze ${target.name}'s ${owned.name}!`);
      } else {
        player.cash += 500;
        p.result = {
          title: 'Bounty Collected!',
          desc: `${target.name} owns no active companies — sold the zero-day exploit for $500!`,
          win: true,
        };
      }
    }

    this.emit({ type: 'MINIGAME_UPDATE' });
    return { ok: true };
  }

  handleHackerDecline(player) {
    const p = this.state.pendingAction;
    if (!p || p.minigame !== 'HACKER' || p.result) return { ok: false };
    p.result = { title: 'Firewall Fee Paid', desc: 'Stayed clean and paid $700 IT security fee.', win: false };
    this.chargePlayer(player, 700, null, 'Firewall Protection Fee');
    this.emit({ type: 'MINIGAME_UPDATE' });
    return { ok: true };
  }

  handleFinishMinigame(player) {
    const p = this.state.pendingAction;
    if (!p || p.type !== 'MINIGAME') return { ok: false };
    const result = p.result;
    this.state.pendingAction = null;

    if (result?.sendToJail) {
      this.sendToJail(player, 'Caught hiding assets in Caymans!');
      return { ok: true };
    }
    if (result?.tpCasino) {
      this.movePlayerTo(player, 24, false);
      return { ok: true };
    }

    this.state.phase = 'POST_ROLL';
    this.finalizeTurnCheck();
    this.emit({ type: 'MINIGAME_DONE' });
    return { ok: true };
  }

  handleEndTurn(player) {
    if (this.state.pendingAction) return { ok: false, error: 'Resolve current popup before ending turn.' };
    if (this.state.pendingTrade) return { ok: false, error: 'Wait for the pending trade offer to be answered.' };
    if (this.state.phase === 'PRE_ROLL') return { ok: false, error: 'Roll the dice first!' };

    if (this.state.extraRollAvailable && !player.inJail && !player.bankrupt) {
      this.state.extraRollAvailable = false;
      this.state.phase = 'PRE_ROLL';
      this.addLog(player.id, `${player.name} rolled doubles and gets a bonus roll!`);
      this.emit({ type: 'BONUS_ROLL', playerId: player.id });
      return { ok: true };
    }

    this.advanceToNextPlayer();
    this.emit({ type: 'TURN_ENDED' });
    return { ok: true };
  }

  advanceToNextPlayer() {
    const total = this.state.players.length;
    let nextIdx = this.state.currentPlayerIndex;
    let wrapped = false;

    for (let i = 0; i < total; i++) {
      nextIdx = (nextIdx + 1) % total;
      if (nextIdx <= this.state.currentPlayerIndex) wrapped = true;
      if (!this.state.players[nextIdx].bankrupt) break;
    }

    if (wrapped) {
      this.state.round += 1;
      tickOrganicMarket(this.state.stocks, this.getActiveEventId() === 'BULL_MARKET');
      // Tick down frozen properties, surge pricing & scandals
      for (const prop of Object.values(this.state.properties)) {
        if (prop.frozenTurns > 0) prop.frozenTurns -= 1;
        if (prop.surgeTurns > 0) prop.surgeTurns -= 1;
      }
      for (const [sec, sc] of Object.entries(this.state.sectorScandals)) {
        sc.turnsLeft -= 1;
        if (sc.turnsLeft <= 0) delete this.state.sectorScandals[sec];
      }

      if (this.state.activeEvent) {
        this.state.activeEvent.turnsLeft -= 1;
        if (this.state.activeEvent.turnsLeft <= 0) {
          const ended = GLOBAL_EVENTS[this.state.activeEvent.id];
          this.state.activeEvent = null;
          if (ended) this.addLog(null, `Global Event ended: ${ended.name}.`);
        }
      }

      this.addLog(null, `Round ${this.state.round} started — Stock Market ticked!`);
      this.snapshotNetWorthHistory();

      if (this.state.settings.worldEventsEnabled && this.state.round >= 3 && this.state.round % 3 === 0) {
        const ev = pickNextGlobalEvent(this.state.lastEventId);
        this.state.activeEvent = { id: ev.id, turnsLeft: 2 };
        this.state.lastEventId = ev.id;
        if (ev.id === 'GLOBAL_RECESSION') {
          adjustAllSectors(this.state.stocks, -0.08);
        }
        this.addLog(null, `GLOBAL EVENT: ${ev.name} — ${ev.shortEffect} (2 rounds)!`);
      }

      if (this.checkWinCondition(false)) return;
    }

    this.state.currentPlayerIndex = nextIdx;
    this.state.turnSeq += 1;
    this.state.phase = 'PRE_ROLL';
    this.state.extraRollAvailable = false;
    const nextP = this.state.players[nextIdx];
    nextP.donutAttemptsThisTurn = 0;
  }

  finalizeTurnCheck() {
    evaluateMilestones(this);
    this.checkWinCondition(false);
  }

  checkWinCondition(fromBankruptcy) {
    if (this.state.phase === 'GAME_OVER') return true;
    const active = this.state.players.filter((p) => !p.bankrupt);

    if (active.length <= 1) {
      this.declareGameOver(active[0]?.id || null, 'Last Tycoon Standing!');
      return true;
    }

    if (this.state.settings.winMode === 'NET_WORTH') {
      for (const p of active) {
        if (this.getPlayerNetWorth(p) >= this.state.settings.targetNetWorth) {
          this.declareGameOver(p.id, `Reached $${this.state.settings.targetNetWorth.toLocaleString()} Net Worth!`);
          return true;
        }
      }
    }

    if (this.state.settings.winMode === 'ROUNDS' && !fromBankruptcy && this.state.round > this.state.settings.maxRounds) {
      const sorted = [...active].sort((a, b) => this.getPlayerNetWorth(b) - this.getPlayerNetWorth(a));
      this.declareGameOver(sorted[0].id, `${this.state.settings.maxRounds} Rounds Complete!`);
      return true;
    }

    return false;
  }

  declareGameOver(winnerId, reason) {
    this.state.phase = 'GAME_OVER';
    this.state.pendingAction = null;
    this.state.pendingTrade = null;
    this.state.timer = null;
    this.state.winnerId = winnerId;
    this.state.winReason = reason;
    this.snapshotNetWorthHistory();
    this.state.rankings = [...this.state.players]
      .map((p) => {
        const propertyValue = this.getPlayerPropertyValue(p);
        const stockValue = p.bankrupt ? 0 : getPlayerStockValue(p, this.state.stocks);
        const loanDebt = p.bankrupt ? 0 : (p.loanDebt || 0);
        const cash = p.bankrupt ? 0 : p.cash;
        return {
          id: p.id,
          name: p.name,
          avatar: p.avatar,
          color: p.color,
          isBot: !!p.isBot,
          bankrupt: p.bankrupt,
          cash,
          propertyValue,
          stockValue,
          loanDebt,
          netWorth: this.getPlayerNetWorth(p),
          milestones: [...(p.milestones || [])],
          stats: { ...(p.stats || {}) },
        };
      })
      .sort((a, b) => b.netWorth - a.netWorth);
    const w = this.getPlayer(winnerId);
    this.addLog(winnerId, `GAME OVER: ${w ? w.name : 'Nobody'} wins! (${reason})`);
    this.emit({ type: 'GAME_OVER', winnerId, reason });
  }
}
