import { BOARD_SPACES, LOAN_INCREMENT, MAX_LOAN_DEBT, getSectorCompanies } from '../data/boardData.js?v=7';
import { scoreBlackjackHand } from './minigames.js?v=7';

/**
 * Smart AI Bot controller — evaluates monopolies, loans, unmortgaging, power-ups,
 * trades, auctions, and minigames with human-readable delays and stale-snapshot guards.
 */
export class AIBotController {
  constructor(engine, onActionCallback) {
    this.engine = engine;
    this.onActionCallback = onActionCallback;
    this.timer = null;
    this.upgradeCountTurnKey = null;
    this.upgradesThisTurn = 0;
    this.stockTurnKey = null;
    this.loanTurnKey = null;
    this.unmortTurnKey = null;
  }

  cancel() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  makeSnap(state) {
    return {
      gameId: state.gameId,
      turnSeq: state.turnSeq,
      actionSeq: state.actionSeq || 0,
    };
  }

  scheduleNext() {
    this.cancel();
    const state = this.engine.state;
    if (!state || state.phase === 'GAME_OVER') return;

    // Handle pending trade offered TO an active bot
    if (state.pendingTrade) {
      const target = this.engine.getPlayer(state.pendingTrade.toId);
      if (target?.isBot && !target.bankrupt) {
        const snap = this.makeSnap(state);
        this.timer = setTimeout(() => this.respondToTrade(target.id, snap), 750);
        return;
      }
    }

    // Handle auction if any active bot hasn't passed yet
    if (state.pendingAction?.type === 'AUCTION') {
      const auc = state.pendingAction;
      const bot = state.players.find(
        (p) => p.isBot && !p.bankrupt && !auc.passedIds.includes(p.id) && auc.highestBidderId !== p.id
      );
      if (bot) {
        const snap = this.makeSnap(state);
        this.timer = setTimeout(() => this.handleAuction(bot.id, snap), 650);
        return;
      }
    }

    const curr = this.engine.getCurrentPlayer();
    const actor = state.pendingAction?.playerId ? this.engine.getPlayer(state.pendingAction.playerId) : curr;
    if (!actor || !actor.isBot || actor.bankrupt) return;

    const snap = this.makeSnap(state);
    this.timer = setTimeout(() => this.stepBot(actor.id, snap), 680);
  }

  isValidSnap(snap, expectedBotId) {
    const s = this.engine.state;
    if (!s || s.gameId !== snap.gameId || s.turnSeq !== snap.turnSeq || (s.actionSeq || 0) !== snap.actionSeq || s.phase === 'GAME_OVER') {
      return false;
    }
    const liveBot = this.engine.getPlayer(expectedBotId);
    return !!(liveBot && liveBot.isBot && !liveBot.bankrupt);
  }

  runAction(actorId, action) {
    const res = this.engine.dispatch(action, actorId);
    if (this.onActionCallback) this.onActionCallback(res, action);
    return res;
  }

  getSectorProgress(playerId, sectorCode) {
    if (!sectorCode) return { owned: 0, total: 0, missing: 0 };
    const companies = getSectorCompanies(sectorCode);
    const owned = companies.filter((c) => this.engine.state.properties[c.id]?.ownerId === playerId).length;
    return { owned, total: companies.length, missing: companies.length - owned };
  }

  wouldCompleteSector(playerId, space) {
    if (!space || space.type !== 'COMPANY' || !space.sector) return false;
    const pr = this.engine.state.properties[space.id];
    if (pr?.ownerId === playerId) return false;
    const prog = this.getSectorProgress(playerId, space.sector);
    return prog.total > 0 && prog.missing === 1;
  }

  rivalOneAwayFromSector(botId, space) {
    if (!space || space.type !== 'COMPANY' || !space.sector) return false;
    return this.engine.state.players.some(
      (p) => !p.bankrupt && p.id !== botId && this.wouldCompleteSector(p.id, space)
    );
  }

  stepBot(botId, snap) {
    if (!this.isValidSnap(snap, botId)) return;
    const bot = this.engine.getPlayer(botId);
    const state = this.engine.state;
    const pending = state.pendingAction;

    // 1. Handle pending actions first
    if (pending) {
      if (pending.type === 'PAY_RENT') {
        if (pending.canUseShield && (pending.rent >= 400 || bot.cash < pending.rent + 600)) {
          this.runAction(bot.id, { type: 'USE_RENT_SHIELD' });
        } else {
          this.runAction(bot.id, { type: 'PAY_RENT' });
        }
        return;
      }
      if (pending.type === 'OWN_UPGRADE_PROMPT') {
        const space = BOARD_SPACES[pending.spaceId];
        const cost = this.engine.getUpgradeCost(space);
        if (this.engine.canUpgradeProperty(bot.id, pending.spaceId) && bot.cash - cost >= 1200) {
          this.runAction(bot.id, { type: 'OWN_UPGRADE_ACCEPT' });
        } else {
          this.runAction(bot.id, { type: 'OWN_UPGRADE_SKIP' });
        }
        return;
      }
      if (pending.type === 'BUY_OR_PASS') {
        const space = BOARD_SPACES[pending.spaceId];
        const highPriority = this.wouldCompleteSector(bot.id, space) || this.rivalOneAwayFromSector(bot.id, space);
        const keepBuffer = highPriority ? 250 : state.round < 3 ? 400 : 750;
        if (bot.cash - space.price >= keepBuffer || (bot.cash >= space.price && space.price <= 1400)) {
          this.runAction(bot.id, { type: 'BUY_PROPERTY' });
        } else {
          this.runAction(bot.id, { type: 'DECLINE_PROPERTY' });
        }
        return;
      }
      if (pending.type === 'NEWS_CARD') {
        this.runAction(bot.id, { type: 'ACK_NEWS' });
        return;
      }
      if (pending.type === 'DEBT_RESOLUTION') {
        this.liquidateForDebt(bot, pending.amountOwed);
        return;
      }
      if (pending.type === 'MINIGAME') {
        this.playBotMinigame(bot, pending);
        return;
      }
      return;
    }

    // 2. PRE_ROLL
    if (state.phase === 'PRE_ROLL') {
      if (bot.cards.includes('PRIVATE_JET')) {
        const monopolyTarget = BOARD_SPACES.find(
          (s) =>
            s.id !== bot.pos &&
            s.type === 'COMPANY' &&
            !state.properties[s.id]?.ownerId &&
            this.wouldCompleteSector(bot.id, s) &&
            bot.cash >= s.price + 300
        );
        if (monopolyTarget) {
          this.runAction(bot.id, { type: 'USE_POWERUP', cardId: 'PRIVATE_JET', spaceId: monopolyTarget.id });
          return;
        }
        if (bot.inJail) {
          const escapeTarget = BOARD_SPACES.find(
            (s) => s.id !== bot.pos && s.price && !state.properties[s.id]?.ownerId && bot.cash >= s.price + 300
          ) || BOARD_SPACES[18]; // Briefcase
          if (escapeTarget) {
            this.runAction(bot.id, { type: 'USE_POWERUP', cardId: 'PRIVATE_JET', spaceId: escapeTarget.id });
            return;
          }
        }
      }

      if (bot.inJail) {
        if (bot.cards.includes('TAX_HAVEN')) {
          this.runAction(bot.id, { type: 'JAIL_USE_CARD' });
          return;
        }
        const unownedCount = BOARD_SPACES.filter((s) => s.price && !state.properties[s.id]?.ownerId).length;
        const bailThresh = unownedCount > 8 ? 1600 : 2200;
        if (bot.cash >= bailThresh) {
          this.runAction(bot.id, { type: 'JAIL_PAY_BAIL' });
          return;
        }
      }
      this.runAction(bot.id, { type: 'ROLL_DICE' });
      return;
    }

    // 3. POST_ROLL: repay loans, unmortgage, upgrade (max 2/turn), power-ups, buy stocks, end turn
    if (state.phase === 'POST_ROLL') {
      const turnKey = `${state.gameId}:${state.turnSeq}`;

      // Repay loan when cash-flush
      if (this.loanTurnKey !== turnKey && (bot.loanDebt || 0) > 0 && bot.cash >= 3000) {
        this.loanTurnKey = turnKey;
        this.runAction(bot.id, { type: 'REPAY_LOAN', amount: LOAN_INCREMENT });
        return;
      }

      // Unmortgage valuable properties when cash-flush
      if (this.unmortTurnKey !== turnKey && bot.cash >= 2200) {
        const mortTarget = BOARD_SPACES.filter(
          (s) => state.properties[s.id]?.ownerId === bot.id && state.properties[s.id]?.mortgaged
        ).sort((a, b) => {
          const aMono = a.sector && this.getSectorProgress(bot.id, a.sector).missing === 0 ? 1 : 0;
          const bMono = b.sector && this.getSectorProgress(bot.id, b.sector).missing === 0 ? 1 : 0;
          return (bMono - aMono) || (b.price - a.price);
        })[0];
        if (mortTarget && bot.cash - this.engine.getUnmortgageCost(mortTarget.id) >= 1400) {
          this.unmortTurnKey = turnKey;
          this.runAction(bot.id, { type: 'MORTGAGE_PROPERTY', spaceId: mortTarget.id });
          return;
        }
      }

      // Upgrade properties (up to 2 per turn, prioritizing monopolies & high rent ROI)
      if (this.upgradeCountTurnKey !== turnKey) {
        this.upgradeCountTurnKey = turnKey;
        this.upgradesThisTurn = 0;
      }
      if (this.upgradesThisTurn < 2) {
        const upgradeTargets = BOARD_SPACES.filter(
          (s) => this.engine.canUpgradeProperty(bot.id, s.id) && bot.cash - this.engine.getUpgradeCost(s) >= 1400
        ).sort((a, b) => {
          const aMono = this.engine.ownsFullSector(bot.id, a.sector) ? 1 : 0;
          const bMono = this.engine.ownsFullSector(bot.id, b.sector) ? 1 : 0;
          if (bMono !== aMono) return bMono - aMono;
          return b.price - a.price;
        });
        if (upgradeTargets.length > 0) {
          this.upgradesThisTurn += 1;
          this.runAction(bot.id, { type: 'UPGRADE_PROPERTY', spaceId: upgradeTargets[0].id });
          return;
        }
      }

      // Use Power-Up cards
      if (bot.cards.includes('HOSTILE_TAKEOVER')) {
        const htTargets = BOARD_SPACES.filter((s) => {
          const pr = state.properties[s.id];
          if (!pr || !pr.ownerId || pr.ownerId === bot.id || pr.mortgaged || pr.level > 2) return false;
          const shares = s.sector ? (bot.stocks[s.sector] || 0) : 0;
          const cost = Math.round(s.price * (shares >= 3 ? 1.2 : 1.4));
          if (bot.cash - cost < 1100) return false;
          return this.wouldCompleteSector(bot.id, s) || (s.sector && this.engine.ownsFullSector(pr.ownerId, s.sector));
        }).sort((a, b) => (this.wouldCompleteSector(bot.id, b) ? 1 : 0) - (this.wouldCompleteSector(bot.id, a) ? 1 : 0) || b.price - a.price);
        if (htTargets.length > 0) {
          this.runAction(bot.id, { type: 'USE_POWERUP', cardId: 'HOSTILE_TAKEOVER', spaceId: htTargets[0].id });
          return;
        }
      }

      if (bot.cards.includes('INSIDER_PUMP')) {
        const bestSec = Object.entries(bot.stocks).sort((a, b) => b[1] - a[1])[0]?.[0] || 'TECH';
        this.runAction(bot.id, { type: 'USE_POWERUP', cardId: 'INSIDER_PUMP', sector: bestSec });
        return;
      }
      if (bot.cards.includes('SHORT_ATTACK')) {
        const rivalHeld = Object.keys(state.stocks)
          .filter((c) => (bot.stocks[c] || 0) === 0)
          .sort((a, b) => {
            const sumA = state.players.reduce((acc, p) => acc + (!p.bankrupt && p.id !== bot.id ? (p.stocks?.[a] || 0) : 0), 0);
            const sumB = state.players.reduce((acc, p) => acc + (!p.bankrupt && p.id !== bot.id ? (p.stocks?.[b] || 0) : 0), 0);
            return sumB - sumA;
          });
        const targetSec = rivalHeld[0] || 'MRKT';
        this.runAction(bot.id, { type: 'USE_POWERUP', cardId: 'SHORT_ATTACK', sector: targetSec });
        return;
      }
      if (bot.cards.includes('SURGE_PRICING')) {
        const owned = BOARD_SPACES
          .filter((s) => s.type === 'COMPANY' && state.properties[s.id]?.ownerId === bot.id && !state.properties[s.id]?.mortgaged && !(state.properties[s.id]?.surgeTurns > 0))
          .sort((a, b) => this.engine.calculateRent(b.id) - this.engine.calculateRent(a.id));
        if (owned.length > 0) {
          this.runAction(bot.id, { type: 'USE_POWERUP', cardId: 'SURGE_PRICING', spaceId: owned[0].id });
          return;
        }
      }
      if (bot.cards.includes('ANTITRUST_SPLIT')) {
        const targets = BOARD_SPACES
          .filter((s) => s.type === 'COMPANY' && state.properties[s.id]?.ownerId && state.properties[s.id].ownerId !== bot.id && state.properties[s.id].level > 0)
          .sort((a, b) => state.properties[b.id].level - state.properties[a.id].level);
        if (targets.length > 0) {
          this.runAction(bot.id, { type: 'USE_POWERUP', cardId: 'ANTITRUST_SPLIT', spaceId: targets[0].id });
          return;
        }
      }
      if (bot.cards.includes('SPECIAL_DIVIDEND')) {
        const bestSec = Object.entries(bot.stocks || {}).filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1])[0]?.[0];
        if (bestSec) {
          this.runAction(bot.id, { type: 'USE_POWERUP', cardId: 'SPECIAL_DIVIDEND', sector: bestSec });
          return;
        }
      }

      // Invest in stocks (dividend synergy + buffer check)
      if (this.stockTurnKey !== turnKey && bot.cash > 2400 && Math.random() < 0.6) {
        this.stockTurnKey = turnKey;
        const affordable = Object.values(state.stocks).filter(
          (st) => (bot.stocks[st.code] || 0) < 6 && this.engine.getStockBuyCost(st.code, 1) <= bot.cash - 1600
        );
        if (affordable.length > 0) {
          // Prefer sectors with owned companies (more rent = more dividends!)
          const weighted = affordable.map((st) => {
            const ownedInSec = BOARD_SPACES.filter((s) => s.sector === st.code && state.properties[s.id]?.ownerId).length;
            return { st, weight: 1 + ownedInSec * 2 };
          });
          const totalW = weighted.reduce((a, b) => a + b.weight, 0);
          let r = Math.random() * totalW;
          let pick = weighted[0].st;
          for (const w of weighted) {
            r -= w.weight;
            if (r <= 0) {
              pick = w.st;
              break;
            }
          }
          this.runAction(bot.id, { type: 'BUY_STOCK', sector: pick.code, shares: 1 });
          return;
        }
      }

      this.runAction(bot.id, { type: 'END_TURN' });
    }
  }

  playBotMinigame(bot, pending) {
    if (pending.result) {
      this.runAction(bot.id, { type: 'FINISH_MINIGAME' });
      return;
    }

    switch (pending.minigame) {
      case 'CASINO': {
        if (pending.sideBetWindowOpen) {
          this.runAction(bot.id, { type: 'CASINO_SIDE_BET_LOCK' });
          break;
        }
        if (pending.blackjack && !pending.blackjack.done) {
          const sc = scoreBlackjackHand(pending.blackjack.playerCards);
          if (pending.blackjack.playerCards.length === 2 && (sc.total === 10 || sc.total === 11) && bot.cash >= pending.blackjack.bet + 600) {
            this.runAction(bot.id, { type: 'CASINO_BJ_DOUBLE' });
          } else if (sc.total >= 17) {
            this.runAction(bot.id, { type: 'CASINO_BJ_STAND' });
          } else {
            this.runAction(bot.id, { type: 'CASINO_BJ_HIT' });
          }
          break;
        }
        if (pending.played || bot.cash < 700) {
          this.runAction(bot.id, { type: 'CASINO_FINISH', walkedAway: true });
        } else {
          const r = Math.random();
          const bet = Math.min(400, bot.cash);
          if (r < 0.4) {
            this.runAction(bot.id, { type: 'CASINO_SLOTS', bet });
          } else if (r < 0.65) {
            this.runAction(bot.id, { type: 'CASINO_PLINKO', bet });
          } else if (r < 0.85) {
            this.runAction(bot.id, { type: 'CASINO_BJ_START', bet });
          } else {
            this.runAction(bot.id, { type: 'CASINO_ROULETTE', bet, pick: Math.random() < 0.5 ? 'RED' : 'BLACK' });
          }
        }
        break;
      }
      case 'TAX': {
        if (this.engine.getActiveEventId() === 'TAX_HOLIDAY') {
          this.runAction(bot.id, { type: 'TAX_HONEST' });
        } else if (bot.cards.includes('TAX_HAVEN')) {
          this.runAction(bot.id, { type: 'TAX_HAVEN' });
        } else if (bot.cash > 2600 && Math.random() < 0.4) {
          this.runAction(bot.id, { type: 'TAX_BRIBE', success: Math.random() < 0.55 });
        } else {
          this.runAction(bot.id, { type: 'TAX_HONEST' });
        }
        break;
      }
      case 'BRIEFCASE': {
        const freeGold = this.engine.getActiveEventId() === 'HIGH_ROLLER';
        const choice = freeGold || bot.cash >= 1600 ? 'GOLD' : Math.random() < 0.5 ? 'SILVER' : 'DUCT';
        this.runAction(bot.id, { type: 'BRIEFCASE_PICK', caseType: choice });
        break;
      }
      case 'MEMECOIN': {
        if (pending.awaitingSectorPick) {
          const ownedSec = Object.entries(bot.stocks).sort((a, b) => b[1] - a[1])[0]?.[0] || 'TECH';
          this.runAction(bot.id, { type: 'MEMECOIN_VIRAL_PICK', sector: ownedSec });
        } else {
          this.runAction(bot.id, { type: 'MEMECOIN_SPIN' });
        }
        break;
      }
      case 'HACKER': {
        const rivals = this.engine.state.players.filter((p) => !p.bankrupt && p.id !== bot.id);
        if (bot.cash >= 1300 && rivals.length > 0) {
          const target = rivals.sort((a, b) => this.engine.getPlayerNetWorth(b) - this.engine.getPlayerNetWorth(a))[0];
          const topProp = BOARD_SPACES.filter(
            (s) => this.engine.state.properties[s.id]?.ownerId === target.id && !this.engine.state.properties[s.id]?.mortgaged
          ).sort((a, b) => this.engine.calculateRent(b.id) - this.engine.calculateRent(a.id))[0];
          const targetShares = Object.values(target.stocks || {}).reduce((acc, n) => acc + (n || 0), 0);

          let hackType = 'PR_SCANDAL';
          if (topProp && this.engine.calculateRent(topProp.id) >= 400) {
            hackType = 'DNS_DDOS';
          } else if (targetShares >= 2) {
            hackType = 'INSIDER_HEIST';
          }

          const targetOwnedSec = BOARD_SPACES.find((s) => s.sector && this.engine.state.properties[s.id]?.ownerId === target.id)?.sector;
          const targetStockSec = Object.entries(target.stocks || {}).sort((a, b) => b[1] - a[1])[0]?.[0];
          this.runAction(bot.id, {
            type: 'HACKER_EXECUTE',
            targetPlayerId: target.id,
            hackType,
            targetSector: targetOwnedSec || targetStockSec || 'TECH',
          });
        } else {
          this.runAction(bot.id, { type: 'HACKER_DECLINE' });
        }
        break;
      }
      default:
        this.runAction(bot.id, { type: 'FINISH_MINIGAME' });
    }
  }

  liquidateForDebt(bot, owed) {
    if (bot.cash >= owed) {
      this.runAction(bot.id, { type: 'RESOLVE_DEBT' });
      return;
    }
    // 1. Sell stocks first (highest priced)
    const stockEntry = Object.entries(bot.stocks || {})
      .filter(([, c]) => c > 0)
      .sort((a, b) => (this.engine.state.stocks[b[0]]?.price || 0) - (this.engine.state.stocks[a[0]]?.price || 0))[0];
    if (stockEntry) {
      this.runAction(bot.id, { type: 'SELL_STOCK', sector: stockEntry[0], shares: 1 });
      return;
    }
    // 2. Downgrade non-monopoly or lowest-rent upgrades
    const upg = BOARD_SPACES.filter(
      (s) => this.engine.state.properties[s.id]?.ownerId === bot.id && this.engine.state.properties[s.id].level > 0
    ).sort((a, b) => {
      const aMono = a.sector && this.engine.ownsFullSector(bot.id, a.sector) ? 1 : 0;
      const bMono = b.sector && this.engine.ownsFullSector(bot.id, b.sector) ? 1 : 0;
      return (aMono - bMono) || (a.price - b.price);
    })[0];
    if (upg) {
      this.runAction(bot.id, { type: 'DOWNGRADE_PROPERTY', spaceId: upg.id });
      return;
    }
    // 3. Mortgage non-monopoly properties first
    const nonMonoProp = BOARD_SPACES.find((s) => {
      const pr = this.engine.state.properties[s.id];
      return pr?.ownerId === bot.id && !pr.mortgaged && (!s.sector || !this.engine.ownsFullSector(bot.id, s.sector));
    });
    if (nonMonoProp) {
      this.runAction(bot.id, { type: 'MORTGAGE_PROPERTY', spaceId: nonMonoProp.id });
      return;
    }
    // 4. Take a credit loan to protect monopolies (or when out of loose assets)
    if ((bot.loanDebt || 0) + LOAN_INCREMENT <= MAX_LOAN_DEBT) {
      this.runAction(bot.id, { type: 'TAKE_LOAN', amount: LOAN_INCREMENT });
      return;
    }
    // 5. Mortgage remaining monopoly properties if credit limit reached
    const anyProp = BOARD_SPACES.find((s) => this.engine.state.properties[s.id]?.ownerId === bot.id && !this.engine.state.properties[s.id].mortgaged);
    if (anyProp) {
      this.runAction(bot.id, { type: 'MORTGAGE_PROPERTY', spaceId: anyProp.id });
      return;
    }
    this.runAction(bot.id, { type: 'RESOLVE_DEBT' });
  }

  handleAuction(botId, snap) {
    if (!this.isValidSnap(snap, botId)) return;
    const bot = this.engine.getPlayer(botId);
    const auc = this.engine.state.pendingAction;
    if (!auc || auc.type !== 'AUCTION') return;
    const space = BOARD_SPACES[auc.spaceId];
    const nextBid = auc.highestBidderId ? auc.currentBid + 50 : auc.minStart;
    const highPriority = this.wouldCompleteSector(bot.id, space) || this.rivalOneAwayFromSector(bot.id, space);
    const capMult = highPriority ? 1.35 : 1.05;
    const maxWilling = Math.min(bot.cash - 400, Math.round(space.price * capMult));
    if (nextBid <= maxWilling) {
      this.runAction(bot.id, { type: 'AUCTION_BID', amount: nextBid });
    } else {
      this.runAction(bot.id, { type: 'AUCTION_PASS' });
    }
  }

  respondToTrade(botId, snap) {
    if (!this.isValidSnap(snap, botId)) return;
    const bot = this.engine.getPlayer(botId);
    const tr = this.engine.state.pendingTrade;
    if (!tr || tr.toId !== bot.id) return;

    const propVal = (sid) => {
      const sp = BOARD_SPACES[sid];
      const pr = this.engine.state.properties[sid];
      if (!sp) return 0;
      const base = pr?.mortgaged ? sp.price * 0.5 : sp.price;
      const upg = pr?.level && sp.upgradeCost ? pr.level * sp.upgradeCost * 0.65 : 0;
      return base + upg;
    };

    let giveVal = tr.giveCash;
    let wantVal = tr.wantCash;
    let breaksBotMonopoly = false;

    for (const sid of tr.giveProps) {
      const sp = BOARD_SPACES[sid];
      let val = propVal(sid);
      if (this.wouldCompleteSector(bot.id, sp)) val *= 1.25;
      giveVal += val;
    }
    for (const sid of tr.wantProps) {
      const sp = BOARD_SPACES[sid];
      let val = propVal(sid);
      if (sp?.sector && this.engine.ownsFullSector(bot.id, sp.sector)) breaksBotMonopoly = true;
      if (this.wouldCompleteSector(tr.fromId, sp)) val *= 1.45;
      wantVal += val;
    }
    for (const [sec, cnt] of Object.entries(tr.giveStocks)) giveVal += (this.engine.state.stocks[sec]?.price || 0) * cnt;
    for (const [sec, cnt] of Object.entries(tr.wantStocks)) wantVal += (this.engine.state.stocks[sec]?.price || 0) * cnt;
    giveVal += (tr.giveCards?.length || 0) * 700;
    wantVal += (tr.wantCards?.length || 0) * 700;

    const requiredRatio = breaksBotMonopoly ? 1.4 : 0.98;
    const accept = giveVal >= wantVal * requiredRatio && bot.cash >= tr.wantCash && (giveVal > 0 || wantVal > 0);
    this.runAction(bot.id, { type: 'TRADE_RESPOND', accept });
  }
}
