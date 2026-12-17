import { BOARD_SPACES } from '../data/boardData.js?v=5';
import { scoreBlackjackHand } from './minigames.js?v=5';

/**
 * Smart AI Bot controller — executes bot turns smoothly with human-readable delays
 * and cancels cleanly if gameId or turnSeq changes.
 */
export class AIBotController {
  constructor(engine, onActionCallback) {
    this.engine = engine;
    this.onActionCallback = onActionCallback;
    this.timer = null;
    this.upgradedTurnKey = null;
    this.stockTurnKey = null;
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
    this.timer = setTimeout(() => this.stepBot(actor.id, snap), 700);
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
        this.runAction(bot.id, { type: 'OWN_UPGRADE_SKIP' });
        return;
      }
      if (pending.type === 'BUY_OR_PASS') {
        const space = BOARD_SPACES[pending.spaceId];
        const keepBuffer = state.round < 3 ? 400 : 800;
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
      if (bot.inJail) {
        if (bot.cards.includes('TAX_HAVEN')) {
          this.runAction(bot.id, { type: 'JAIL_USE_CARD' });
          return;
        }
        if (bot.cash >= 2200) {
          this.runAction(bot.id, { type: 'JAIL_PAY_BAIL' });
          return;
        }
      }
      this.runAction(bot.id, { type: 'ROLL_DICE' });
      return;
    }

    // 3. POST_ROLL: upgrade properties (max 1 per turn), buy/sell stocks, use powerups, then end turn
    if (state.phase === 'POST_ROLL') {
      const turnKey = `${state.gameId}:${state.turnSeq}`;
      if (this.upgradedTurnKey !== turnKey) {
        const upgradeTarget = BOARD_SPACES.find(
          (s) => this.engine.canUpgradeProperty(bot.id, s.id) && bot.cash - this.engine.getUpgradeCost(s) >= 1500
        );
        if (upgradeTarget) {
          this.upgradedTurnKey = turnKey;
          this.runAction(bot.id, { type: 'UPGRADE_PROPERTY', spaceId: upgradeTarget.id });
          return;
        }
      }

      // Use Power-Up cards
      if (bot.cards.includes('INSIDER_PUMP')) {
        const bestSec = Object.entries(bot.stocks).sort((a, b) => b[1] - a[1])[0]?.[0] || 'TECH';
        this.runAction(bot.id, { type: 'USE_POWERUP', cardId: 'INSIDER_PUMP', sector: bestSec });
        return;
      }
      if (bot.cards.includes('SHORT_ATTACK')) {
        const worstSec = Object.keys(state.stocks).find((c) => (bot.stocks[c] || 0) === 0) || 'MRKT';
        this.runAction(bot.id, { type: 'USE_POWERUP', cardId: 'SHORT_ATTACK', sector: worstSec });
        return;
      }
      if (bot.cards.includes('SURGE_PRICING')) {
        const owned = BOARD_SPACES
          .filter((s) => s.type === 'COMPANY' && state.properties[s.id]?.ownerId === bot.id && !state.properties[s.id]?.mortgaged)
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

      // Occasionally invest in stocks (max 1 share per turn; keep >$1800 cash)
      if (this.stockTurnKey !== turnKey && bot.cash > 2800 && Math.random() < 0.55) {
        this.stockTurnKey = turnKey;
        const affordable = Object.values(state.stocks).filter((st) => st.price <= bot.cash - 1800);
        if (affordable.length > 0) {
          const pick = affordable[Math.floor(Math.random() * affordable.length)];
          if ((bot.stocks[pick.code] || 0) < 6) {
            this.runAction(bot.id, { type: 'BUY_STOCK', sector: pick.code, shares: 1 });
            return;
          }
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
        if (pending.blackjack && !pending.blackjack.done) {
          const sc = scoreBlackjackHand(pending.blackjack.playerCards);
          if (sc.total >= 17) {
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
          if (r < 0.5) {
            this.runAction(bot.id, { type: 'CASINO_SLOTS', bet });
          } else if (r < 0.75) {
            this.runAction(bot.id, { type: 'CASINO_PLINKO', bet });
          } else {
            this.runAction(bot.id, { type: 'CASINO_BJ_START', bet });
          }
        }
        break;
      }
      case 'TAX': {
        if (bot.cards.includes('TAX_HAVEN')) {
          this.runAction(bot.id, { type: 'TAX_HAVEN' });
        } else if (bot.cash > 2600 && Math.random() < 0.45) {
          this.runAction(bot.id, { type: 'TAX_BRIBE', success: Math.random() < 0.55 });
        } else {
          this.runAction(bot.id, { type: 'TAX_HONEST' });
        }
        break;
      }
      case 'BRIEFCASE': {
        const choice = bot.cash >= 1600 ? 'GOLD' : Math.random() < 0.5 ? 'SILVER' : 'DUCT';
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
        if (bot.cash >= 1400 && rivals.length > 0) {
          const target = rivals.sort((a, b) => this.engine.getPlayerNetWorth(b) - this.engine.getPlayerNetWorth(a))[0];
          this.runAction(bot.id, {
            type: 'HACKER_EXECUTE',
            targetPlayerId: target.id,
            hackType: 'PR_SCANDAL',
            targetSector: 'TECH',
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
    // Sell a stock first
    const stockEntry = Object.entries(bot.stocks || {}).find(([, c]) => c > 0);
    if (stockEntry) {
      this.runAction(bot.id, { type: 'SELL_STOCK', sector: stockEntry[0], shares: 1 });
      return;
    }
    // Downgrade
    const upg = BOARD_SPACES.find((s) => this.engine.state.properties[s.id]?.ownerId === bot.id && this.engine.state.properties[s.id].level > 0);
    if (upg) {
      this.runAction(bot.id, { type: 'DOWNGRADE_PROPERTY', spaceId: upg.id });
      return;
    }
    // Mortgage
    const prop = BOARD_SPACES.find((s) => this.engine.state.properties[s.id]?.ownerId === bot.id && !this.engine.state.properties[s.id].mortgaged);
    if (prop) {
      this.runAction(bot.id, { type: 'MORTGAGE_PROPERTY', spaceId: prop.id });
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
    const maxWilling = Math.min(bot.cash - 500, Math.round(space.price * 1.05));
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

    // Evaluate rough value given vs wanted
    let giveVal = tr.giveCash;
    let wantVal = tr.wantCash;
    for (const sid of tr.giveProps) giveVal += BOARD_SPACES[sid]?.price || 0;
    for (const sid of tr.wantProps) wantVal += BOARD_SPACES[sid]?.price || 0;
    for (const [sec, cnt] of Object.entries(tr.giveStocks)) giveVal += (this.engine.state.stocks[sec]?.price || 0) * cnt;
    for (const [sec, cnt] of Object.entries(tr.wantStocks)) wantVal += (this.engine.state.stocks[sec]?.price || 0) * cnt;
    giveVal += (tr.giveCards?.length || 0) * 700;
    wantVal += (tr.wantCards?.length || 0) * 700;

    const accept = giveVal >= wantVal * 0.95 && bot.cash >= tr.wantCash;
    this.runAction(bot.id, { type: 'TRADE_RESPOND', accept });
  }
}
