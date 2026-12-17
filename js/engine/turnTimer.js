import { ACTION_TIMER_BASE_MS, BOARD_SPACES, TIMER_PRESETS } from '../data/boardData.js?v=7';

/**
 * Authoritative Action Timer & AFK controller.
 * Host/Local owns countdown expiration and auto-actions; Guests track remainingMs smoothly in-place.
 */
export class TurnTimerController {
  constructor(engine, callbacks) {
    this.engine = engine;
    this.callbacks = callbacks; // { isHostOrLocal, isAnimating, onTimeoutDispatch, onTickDisplay }
    this.timeoutHandle = null;
    this.displayInterval = null;
    this.lastTimerSeq = -1;
    this.localDeadlineMs = 0;
    this.lastSyncedKey = null;
    this.lastTickedSecond = null;
  }

  destroy() {
    this.clearTimeoutHandle();
    this.stopDisplayInterval();
    this.lastTimerSeq = -1;
    this.localDeadlineMs = 0;
    this.lastSyncedKey = null;
    this.lastTickedSecond = null;
  }

  clearTimeoutHandle() {
    if (this.timeoutHandle) {
      clearTimeout(this.timeoutHandle);
      this.timeoutHandle = null;
    }
  }

  stopDisplayInterval() {
    if (this.displayInterval) {
      clearInterval(this.displayInterval);
      this.displayInterval = null;
    }
  }

  computeTarget(state) {
    if (!state || state.phase === 'GAME_OVER') return null;
    const preset = TIMER_PRESETS[state.settings?.timerPreset || 'normal'];
    if (!preset || preset.multiplier <= 0) return null;

    if (state.pendingTrade) {
      const tr = state.pendingTrade;
      const target = this.engine.getPlayer(tr.toId);
      if (!target || target.bankrupt || target.isBot) return null;
      return {
        key: `TRADE:${state.turnSeq}:${tr.fromId}:${tr.toId}`,
        label: `Trade Offer (${target.name})`,
        baseMs: ACTION_TIMER_BASE_MS.TRADE,
        multiplier: preset.multiplier,
        targetPlayerId: target.id,
        isMulti: false,
        isSideBetWindow: false,
      };
    }

    const pending = state.pendingAction;
    if (pending) {
      if (pending.type === 'AUCTION') {
        const activeHumans = state.players.filter(
          (p) => !p.bankrupt && !p.isBot && !pending.passedIds.includes(p.id)
        );
        const needHumans = activeHumans.filter((p) => p.id !== pending.highestBidderId);
        if (!needHumans.length) return null;
        return {
          key: `AUCTION:${state.turnSeq}:${pending.spaceId}:${pending.currentBid}:${pending.highestBidderId || 'none'}:${pending.passedIds.length}`,
          label: 'Auction Bid',
          baseMs: ACTION_TIMER_BASE_MS.AUCTION,
          multiplier: preset.multiplier,
          targetPlayerId: null,
          isMulti: true,
          isSideBetWindow: false,
        };
      }

      if (pending.minigame === 'CASINO' && pending.sideBetWindowOpen) {
        return {
          key: `CASINO_SB:${state.turnSeq}:${pending.playerId}`,
          label: 'Spectator Side-Bets',
          baseMs: ACTION_TIMER_BASE_MS.CASINO_SIDE_BET,
          multiplier: 1.0,
          targetPlayerId: null,
          isMulti: true,
          isSideBetWindow: true,
        };
      }

      if (pending.minigame === 'CASINO' && pending.rocket && !pending.played) {
        return { pausedByAnim: true };
      }

      const curr = this.engine.getCurrentPlayer();
      const actor = this.engine.getPlayer(pending.playerId || curr?.id);
      if (!actor || actor.bankrupt || actor.isBot) return null;

      const labelMap = {
        BUY_OR_PASS: 'Buy or Pass',
        PAY_RENT: 'Pay Rent',
        OWN_UPGRADE_PROMPT: 'Upgrade Prompt',
        NEWS_CARD: 'Breaking News',
        DEBT_RESOLUTION: 'Resolve Debt',
        MINIGAME: pending.minigame === 'CASINO' ? 'Casino' : 'Minigame',
      };
      const baseMs = ACTION_TIMER_BASE_MS[pending.type] || ACTION_TIMER_BASE_MS.MINIGAME;
      const subKey = `${pending.minigame || ''}:${pending.played ? 1 : 0}:${pending.result ? 1 : 0}:${pending.awaitingSectorPick ? 1 : 0}:${pending.blackjack?.playerCards?.length || 0}`;
      return {
        key: `PENDING:${state.turnSeq}:${pending.type}:${actor.id}:${subKey}`,
        label: labelMap[pending.type] || 'Action',
        baseMs,
        multiplier: preset.multiplier,
        targetPlayerId: actor.id,
        isMulti: false,
        isSideBetWindow: false,
      };
    }

    const curr = this.engine.getCurrentPlayer();
    if (!curr || curr.bankrupt || curr.isBot) return null;

    if (state.phase === 'PRE_ROLL') {
      return {
        key: `PRE_ROLL:${state.turnSeq}:${curr.id}:${curr.inJail ? 1 : 0}:${state.extraRollAvailable ? 1 : 0}`,
        label: curr.inJail ? 'Jail Roll' : 'Roll Dice',
        baseMs: ACTION_TIMER_BASE_MS.PRE_ROLL,
        multiplier: preset.multiplier,
        targetPlayerId: curr.id,
        isMulti: false,
        isSideBetWindow: false,
      };
    }

    if (state.phase === 'POST_ROLL') {
      return {
        key: `POST_ROLL:${state.turnSeq}:${curr.id}:${state.extraRollAvailable ? 1 : 0}`,
        label: state.extraRollAvailable ? 'Bonus Roll' : 'End Turn',
        baseMs: ACTION_TIMER_BASE_MS.POST_ROLL,
        multiplier: preset.multiplier,
        targetPlayerId: curr.id,
        isMulti: false,
        isSideBetWindow: false,
      };
    }

    return null;
  }

  sync(state) {
    this.clearTimeoutHandle();
    const isHost = !!this.callbacks.isHostOrLocal?.();
    const isAnim = !!this.callbacks.isAnimating?.();

    if (!state || state.phase === 'GAME_OVER') {
      if (isHost && state && state.timer) state.timer = null;
      this.stopDisplayInterval();
      this.lastSyncedKey = null;
      this.lastTickedSecond = null;
      this.callbacks.onTickDisplay?.(null);
      return;
    }

    if (isHost) {
      const target = this.computeTarget(state);
      if (!target) {
        state.timer = null;
      } else if (!target.pausedByAnim && !isAnim) {
        if (!state.timer || state.timer.key !== target.key) {
          const targetPlayer = target.targetPlayerId ? this.engine.getPlayer(target.targetPlayerId) : null;
          const isAfkFast = !!(targetPlayer && targetPlayer.isAfk && !target.isSideBetWindow);
          const durationMs = isAfkFast
            ? ACTION_TIMER_BASE_MS.AFK_GRACE
            : Math.round(target.baseMs * target.multiplier);
          state.timer = {
            active: true,
            key: target.key,
            timerSeq: (state.timer?.timerSeq || 0) + 1,
            label: target.label,
            durationMs,
            remainingMs: durationMs,
            paused: false,
            pausedById: null,
            pausedByName: null,
            targetPlayerId: target.targetPlayerId || null,
            isMulti: !!target.isMulti,
            isSideBetWindow: !!target.isSideBetWindow,
            isAfkFast,
          };
        }
        if (state.timer?.active && !state.timer.paused) {
          const seq = state.timer.timerSeq;
          const seqChanged = seq !== this.lastTimerSeq || this.lastSyncedKey !== state.timer.key;
          const waitMs = seqChanged
            ? Math.max(50, state.timer.remainingMs)
            : Math.max(50, this.localDeadlineMs - Date.now());
          this.timeoutHandle = setTimeout(() => this.executeTimeout(seq), waitMs);
        }
      }
    }

    // Both Host & Guest update local display tracking
    const t = state.timer;
    if (!t || !t.active || isAnim) {
      this.stopDisplayInterval();
      this.callbacks.onTickDisplay?.(t && t.active && isAnim ? this.buildDisplayInfo(t) : null);
      return;
    }

    if (t.timerSeq !== this.lastTimerSeq || t.paused || this.lastSyncedKey !== t.key) {
      this.lastTimerSeq = t.timerSeq;
      this.localDeadlineMs = Date.now() + Math.max(0, t.remainingMs || 0);
    }
    this.lastSyncedKey = t.key;

    this.emitDisplay(state);
    if (!t.paused) {
      if (!this.displayInterval) {
        this.displayInterval = setInterval(() => this.emitDisplay(this.engine.state), 200);
      }
    } else {
      this.stopDisplayInterval();
    }
  }

  getLiveRemainingMs() {
    const t = this.engine.state?.timer;
    if (!t || !t.active) return 0;
    if (t.paused) return Math.max(0, t.remainingMs || 0);
    return Math.max(0, this.localDeadlineMs - Date.now());
  }

  buildDisplayInfo(t) {
    if (!t || !t.active) return null;
    const remainingMs = t.paused ? Math.max(0, t.remainingMs || 0) : Math.max(0, this.localDeadlineMs - Date.now());
    return {
      active: true,
      label: t.label,
      durationMs: t.durationMs || 1,
      remainingMs,
      paused: !!t.paused,
      pausedById: t.pausedById || null,
      pausedByName: t.pausedByName || null,
      targetPlayerId: t.targetPlayerId || null,
      isMulti: !!t.isMulti,
      isSideBetWindow: !!t.isSideBetWindow,
      isAfkFast: !!t.isAfkFast,
    };
  }

  emitDisplay(state) {
    if (!state?.timer?.active) {
      this.stopDisplayInterval();
      this.callbacks.onTickDisplay?.(null);
      return;
    }
    const info = this.buildDisplayInfo(state.timer);
    this.callbacks.onTickDisplay?.(info);
    if (info && !info.paused) {
      const secs = Math.max(0, Math.ceil(info.remainingMs / 1000));
      if (secs > 0 && secs <= 5) {
        const tickKey = `${state.timer.timerSeq}:${secs}`;
        if (this.lastTickedSecond !== tickKey) {
          this.lastTickedSecond = tickKey;
          this.callbacks.onCountdownSecond?.(secs, info);
        }
      }
    }
  }

  markPlayerTimedOut(playerId) {
    const p = this.engine.getPlayer(playerId);
    if (!p || p.isBot || p.bankrupt) return;
    p.consecutiveTimeouts = (p.consecutiveTimeouts || 0) + 1;
    if (p.consecutiveTimeouts >= 2 && !p.isAfk) {
      p.isAfk = true;
      this.engine.addLog(p.id, `${p.name} marked AFK after 2 timeouts (3s auto-play until back).`);
    }
  }

  executeTimeout(expectedSeq) {
    this.timeoutHandle = null;
    const state = this.engine.state;
    if (!state || state.phase === 'GAME_OVER') return;
    if (this.callbacks.isAnimating?.()) {
      this.timeoutHandle = setTimeout(() => this.executeTimeout(expectedSeq), 300);
      return;
    }
    const t = state.timer;
    if (!t || !t.active || t.paused || t.timerSeq !== expectedSeq) return;

    // 1. Pending Trade
    if (state.pendingTrade) {
      const target = this.engine.getPlayer(state.pendingTrade.toId);
      if (target && !target.isBot) {
        this.markPlayerTimedOut(target.id);
        this.engine.addLog(target.id, `${target.name} timed out — trade declined.`);
        this.callbacks.onTimeoutDispatch?.({ type: 'TRADE_RESPOND', accept: false }, target.id);
      }
      return;
    }

    const pending = state.pendingAction;
    if (pending) {
      // 2. Auction
      if (pending.type === 'AUCTION') {
        const toPass = state.players.filter(
          (p) => !p.bankrupt && !p.isBot && !pending.passedIds.includes(p.id) && p.id !== pending.highestBidderId
        );
        if (toPass.length > 0) {
          for (const p of toPass) {
            this.markPlayerTimedOut(p.id);
            this.engine.addLog(p.id, `${p.name} timed out — passed on auction.`);
            this.engine.dispatch({ type: 'AUCTION_PASS' }, p.id, { fromTimeout: true });
            if (this.engine.state.pendingAction?.type !== 'AUCTION') break;
          }
          this.callbacks.onTimeoutDispatch?.(null, null, true);
        }
        return;
      }

      // 3. Casino Side-Bet Window (does NOT count as AFK)
      if (pending.minigame === 'CASINO' && pending.sideBetWindowOpen) {
        this.engine.addLog(null, `Casino side-bet window closed.`);
        this.callbacks.onTimeoutDispatch?.({ type: 'CASINO_SIDE_BET_LOCK' }, pending.playerId);
        return;
      }

      const actor = this.engine.getPlayer(pending.playerId || this.engine.getCurrentPlayer()?.id);
      if (!actor || actor.isBot || actor.bankrupt) return;
      this.markPlayerTimedOut(actor.id);

      if (pending.type === 'BUY_OR_PASS') {
        this.engine.addLog(actor.id, `${actor.name} timed out — passed on property.`);
        this.callbacks.onTimeoutDispatch?.({ type: 'DECLINE_PROPERTY' }, actor.id);
        return;
      }
      if (pending.type === 'PAY_RENT') {
        this.engine.addLog(actor.id, `${actor.name} timed out — auto-paying rent.`);
        this.callbacks.onTimeoutDispatch?.({ type: 'PAY_RENT' }, actor.id);
        return;
      }
      if (pending.type === 'OWN_UPGRADE_PROMPT') {
        this.callbacks.onTimeoutDispatch?.({ type: 'OWN_UPGRADE_SKIP' }, actor.id);
        return;
      }
      if (pending.type === 'NEWS_CARD') {
        this.engine.addLog(actor.id, `${actor.name} timed out — resolved Breaking News.`);
        this.callbacks.onTimeoutDispatch?.({ type: 'ACK_NEWS' }, actor.id);
        return;
      }
      if (pending.type === 'DEBT_RESOLUTION') {
        this.autoLiquidateTimeout(actor);
        return;
      }
      if (pending.type === 'MINIGAME') {
        this.autoMinigameTimeout(actor, pending);
        return;
      }
      return;
    }

    const curr = this.engine.getCurrentPlayer();
    if (!curr || curr.isBot || curr.bankrupt) return;
    this.markPlayerTimedOut(curr.id);

    if (state.phase === 'PRE_ROLL') {
      this.engine.addLog(curr.id, `${curr.name} timed out — auto-rolled!`);
      this.callbacks.onTimeoutDispatch?.({ type: 'ROLL_DICE' }, curr.id);
    } else if (state.phase === 'POST_ROLL') {
      this.engine.addLog(curr.id, `${curr.name} timed out — auto-ended turn.`);
      this.callbacks.onTimeoutDispatch?.({ type: 'END_TURN' }, curr.id);
    }
  }

  autoLiquidateTimeout(actor) {
    const owed = this.engine.state.pendingAction?.amountOwed || 0;
    let safety = 40;
    while (
      safety-- > 0 &&
      this.engine.state.pendingAction?.type === 'DEBT_RESOLUTION' &&
      actor.cash < owed
    ) {
      const stockEntry = Object.entries(actor.stocks || {}).find(([, c]) => c > 0);
      if (stockEntry) {
        this.engine.dispatch({ type: 'SELL_STOCK', sector: stockEntry[0], shares: 1 }, actor.id, { fromTimeout: true });
        continue;
      }
      const upg = BOARD_SPACES.find(
        (s) => this.engine.state.properties[s.id]?.ownerId === actor.id && this.engine.state.properties[s.id].level > 0
      );
      if (upg) {
        this.engine.dispatch({ type: 'DOWNGRADE_PROPERTY', spaceId: upg.id }, actor.id, { fromTimeout: true });
        continue;
      }
      const prop = BOARD_SPACES.find(
        (s) => this.engine.state.properties[s.id]?.ownerId === actor.id && !this.engine.state.properties[s.id].mortgaged
      );
      if (prop) {
        this.engine.dispatch({ type: 'MORTGAGE_PROPERTY', spaceId: prop.id }, actor.id, { fromTimeout: true });
        continue;
      }
      break;
    }
    this.engine.addLog(actor.id, `${actor.name} timed out — auto-resolved debt.`);
    this.callbacks.onTimeoutDispatch?.({ type: 'RESOLVE_DEBT' }, actor.id);
  }

  autoMinigameTimeout(actor, pending) {
    if (pending.minigame === 'CASINO') {
      if (pending.result) {
        this.callbacks.onTimeoutDispatch?.({ type: 'CASINO_FINISH', walkedAway: false }, actor.id);
      } else if (pending.blackjack && !pending.blackjack.done) {
        this.engine.addLog(actor.id, `${actor.name} timed out — auto-stood in Blackjack.`);
        this.callbacks.onTimeoutDispatch?.({ type: 'CASINO_BJ_STAND' }, actor.id);
      } else {
        this.callbacks.onTimeoutDispatch?.({ type: 'CASINO_FINISH', walkedAway: true }, actor.id);
      }
      return;
    }

    if (pending.result) {
      this.callbacks.onTimeoutDispatch?.({ type: 'FINISH_MINIGAME' }, actor.id);
      return;
    }

    switch (pending.minigame) {
      case 'TAX':
        this.engine.addLog(actor.id, `${actor.name} timed out — paid honest tax.`);
        this.callbacks.onTimeoutDispatch?.({ type: 'TAX_HONEST' }, actor.id);
        break;
      case 'BRIEFCASE':
        this.engine.addLog(actor.id, `${actor.name} timed out — opened Silver Briefcase.`);
        this.callbacks.onTimeoutDispatch?.({ type: 'BRIEFCASE_PICK', caseType: 'SILVER' }, actor.id);
        break;
      case 'MEMECOIN':
        if (pending.awaitingSectorPick) {
          const sec = Object.entries(actor.stocks || {}).sort((a, b) => b[1] - a[1])[0]?.[0] || 'TECH';
          this.callbacks.onTimeoutDispatch?.({ type: 'MEMECOIN_VIRAL_PICK', sector: sec }, actor.id);
        } else {
          this.callbacks.onTimeoutDispatch?.({ type: 'MEMECOIN_SPIN' }, actor.id);
        }
        break;
      case 'HACKER':
        this.engine.addLog(actor.id, `${actor.name} timed out — stayed clean.`);
        this.callbacks.onTimeoutDispatch?.({ type: 'HACKER_DECLINE' }, actor.id);
        break;
      default:
        this.callbacks.onTimeoutDispatch?.({ type: 'FINISH_MINIGAME' }, actor.id);
    }
  }
}
