import { BOARD_SPACES, LOAN_INCREMENT, MAX_LOAN_DEBT, SECTORS } from '../data/boardData.js?v=5';
import { getSpaceSvg } from '../data/brandLogos.js?v=5';
import { MEMECOIN_SLICES, PLINKO_BUCKETS, ROULETTE_REDS, scoreBlackjackHand } from '../engine/minigames.js?v=5';
import { soundFX } from '../utils/audio.js?v=5';
import { escapeHtml } from './boardRenderer.js?v=5';

export class MinigameRenderer {
  constructor(overlayEl, engine, dispatchAction, isHostFn = () => true) {
    this.overlayEl = overlayEl;
    this.engine = engine;
    this.dispatchAction = dispatchAction;
    this.isHostFn = isHostFn;
    this.activeKey = null;
    this.casinoTab = 'SLOTS';
    this.casinoBet = 200;
    this.roulettePick = 'RED';
    this.hackerTargetId = null;
    this.hackerSector = 'TECH';
    this.rafId = null;
    this.donutOpen = false;
    this.raiseCashOpenForSpace = null;
    this.raiseCashOpenFlag = false;
    this.auctionRaiseCashBidderId = null;
    this.plinkoAnimating = false;
    this.lastPlinkoAnimKey = null;
    this.localSideBetAmount = 200;
    this.lastTimerInfo = null;
    this.lastLocalId = null;
  }

  stopAnimations() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  openDonutModal() {
    this.donutOpen = true;
    this.activeKey = null;
    this.render(this.engine.state, null);
  }

  closeDonutModal() {
    this.donutOpen = false;
    this.stopAnimations();
    this.overlayEl.classList.add('hidden');
    this.overlayEl.innerHTML = '';
    this.activeKey = null;
  }

  render(state, localPlayerId) {
    this.lastLocalId = localPlayerId;
    if (!state || state.phase === 'GAME_OVER') {
      this.closeAll();
      return;
    }

    const curr = state.players[state.currentPlayerIndex];
    const pending = state.pendingAction;

    // Donut Bribe modal (opened manually in Jail PRE_ROLL)
    if (this.donutOpen && state.phase === 'PRE_ROLL' && curr?.inJail && !curr.isBot && curr.donutAttemptsThisTurn === 0) {
      const canAct = !localPlayerId || curr.id === localPlayerId;
      if (canAct) {
        const key = `DONUT_BRIBE_${state.timer?.paused ? 1 : 0}_${state.timer?.pausedById || ''}`;
        if (this.activeKey !== key) {
          this.activeKey = key;
          this.renderDonutBribe(curr);
        }
        return;
      }
    } else if (this.donutOpen) {
      this.donutOpen = false;
    }

    if (!pending) {
      this.closeAll();
      return;
    }

    // For AUCTION, show to all human players
    if (pending.type === 'AUCTION') {
      const liquiditySig = state.players
        .filter((p) => !p.bankrupt && !p.isBot)
        .map((p) => `${p.id}:${p.cash}:${p.loanDebt || 0}:${Object.values(p.stocks || {}).reduce((a, b) => a + b, 0)}`)
        .join('|');
      const propSig = BOARD_SPACES.reduce((acc, s) => {
        const pr = state.properties[s.id];
        return pr?.ownerId ? `${acc},${s.id}:${pr.level}:${pr.mortgaged ? 1 : 0}` : acc;
      }, '');
      const aucKey = `AUCTION_${pending.spaceId}_${pending.currentBid}_${pending.highestBidderId || ''}_${pending.passedIds.length}_${this.auctionRaiseCashBidderId || ''}_${liquiditySig}_${propSig}_${state.timer?.paused ? 1 : 0}_${state.timer?.pausedById || ''}`;
      if (this.activeKey !== aucKey) {
        this.activeKey = aucKey;
        this.renderAuction(state, pending, localPlayerId);
      }
      return;
    }

    // Debt resolution uses HUD + center controls so player can sell stocks / mortgage!
    if (pending.type === 'DEBT_RESOLUTION') {
      this.closeAll();
      return;
    }

    const actor = state.players.find((p) => p.id === (pending.playerId || curr.id));

    // Casino Spectator Side-Bet Window for other online humans
    if (
      pending.minigame === 'CASINO' &&
      pending.sideBetWindowOpen &&
      !pending.played &&
      localPlayerId &&
      actor &&
      localPlayerId !== actor.id
    ) {
      const me = state.players.find((p) => p.id === localPlayerId);
      if (me && !me.bankrupt && !me.isBot) {
        const myBet = pending.sideBets?.[me.id];
        const skipped = pending.sideBetSkippedIds?.includes(me.id);
        const sbKey = `CASINO_SB_${state.turnSeq}_${me.id}_${myBet ? myBet.pick + myBet.amount : skipped ? 'skip' : 'open'}_${this.localSideBetAmount}_${state.timer?.paused ? 1 : 0}`;
        if (this.activeKey !== sbKey) {
          this.activeKey = sbKey;
          this.renderSpectatorSideBet(state, actor, me, pending);
        }
        return;
      }
    }

    // Other popups show only to the acting human player
    if (!actor || actor.isBot || (localPlayerId && actor.id !== localPlayerId)) {
      this.closeAll();
      return;
    }

    if (pending.type === 'BUY_OR_PASS') {
      const stockTotal = Object.values(actor.stocks || {}).reduce((a, b) => a + b, 0);
      const propSig = BOARD_SPACES.filter((s) => state.properties[s.id]?.ownerId === actor.id)
        .map((s) => `${s.id}:${state.properties[s.id].level}:${state.properties[s.id].mortgaged ? 1 : 0}`)
        .join(',');
      if (this.raiseCashOpenForSpace !== pending.spaceId) {
        this.raiseCashOpenForSpace = pending.spaceId;
        const sp = BOARD_SPACES[pending.spaceId];
        this.raiseCashOpenFlag = actor.cash < sp.price && this.hasRaisableLiquidity(state, actor);
      }
      const key = `BUY_${pending.spaceId}_${actor.cash}_${actor.loanDebt || 0}_${stockTotal}_${propSig}_${this.raiseCashOpenFlag ? 1 : 0}_${state.timer?.paused ? 1 : 0}_${state.timer?.pausedById || ''}`;
      if (this.activeKey !== key) {
        this.activeKey = key;
        this.renderBuyOffer(state, actor, pending.spaceId, state.settings.auctionsEnabled);
      }
      return;
    }

    if (pending.type === 'PAY_RENT') {
      const key = `RENT_${pending.spaceId}_${pending.rent}_${actor.cash}_${pending.canUseShield ? 1 : 0}_${state.timer?.paused ? 1 : 0}_${state.timer?.pausedById || ''}`;
      if (this.activeKey !== key) {
        this.activeKey = key;
        this.renderPayRent(state, actor, pending);
      }
      return;
    }

    if (pending.type === 'OWN_UPGRADE_PROMPT') {
      const lvl = state.properties[pending.spaceId]?.level || 0;
      const key = `OWN_UPG_${pending.spaceId}_${actor.cash}_${lvl}_${state.timer?.paused ? 1 : 0}_${state.timer?.pausedById || ''}`;
      if (this.activeKey !== key) {
        this.activeKey = key;
        this.renderOwnUpgradePrompt(state, actor, pending);
      }
      return;
    }

    if (pending.type === 'NEWS_CARD') {
      const key = `NEWS_${pending.card.id}_${state.timer?.paused ? 1 : 0}_${state.timer?.pausedById || ''}`;
      if (this.activeKey !== key) {
        this.activeKey = key;
        this.renderNewsCard(pending.card);
      }
      return;
    }

    if (pending.type === 'MINIGAME') {
      if (pending.minigame === 'CASINO' && pending.rocket && !pending.played) {
        const rKey = `CASINO_ROCKET_FLYING_${pending.rocket.crashPoint}`;
        if (this.activeKey !== rKey) {
          this.activeKey = rKey;
          this.renderRocketFlight(actor, pending.rocket);
        }
        return;
      }

      const sbSig = pending.minigame === 'CASINO'
        ? `${pending.sideBetWindowOpen ? 1 : 0}_${Object.keys(pending.sideBets || {}).length}_${(pending.sideBetSkippedIds || []).length}_${this.localSideBetAmount}`
        : '';
      const bjSig = pending.blackjack
        ? `BJ_${pending.blackjack.bet}_${pending.blackjack.playerCards.length}_${pending.blackjack.dealerCards.length}_${pending.blackjack.done ? 1 : 0}`
        : '';
      const key = `MG_${pending.minigame}_${pending.played ? 1 : 0}_${pending.sliceIndex ?? 'n'}_${pending.awaitingSectorPick ? 1 : 0}_${sbSig}_${bjSig}_${pending.result ? pending.result.title || pending.result.label : 'wait'}_${state.timer?.paused ? 1 : 0}_${state.timer?.pausedById || ''}`;
      if (this.activeKey !== key) {
        this.activeKey = key;
        this.renderMinigame(state, actor, pending);
      }
    }
  }

  closeAll() {
    this.stopAnimations();
    this.plinkoAnimating = false;
    this.activeKey = null;
    this.raiseCashOpenForSpace = null;
    this.auctionRaiseCashBidderId = null;
    this.overlayEl.classList.add('hidden');
    this.overlayEl.innerHTML = '';
  }

  showModal(html) {
    const timerBar = this.buildModalTimerBarHtml();
    this.overlayEl.innerHTML = `<div class="modal-card minigame-modal">${timerBar}${html}</div>`;
    this.overlayEl.classList.remove('hidden');
    this.bindModalTimerActions();
    if (this.lastTimerInfo) {
      this.updateTimerDisplay(this.lastTimerInfo);
    }
  }

  buildModalTimerBarHtml() {
    const state = this.engine.state;
    const t = state?.timer;
    if (!t || !t.active) return '';
    if (state.pendingAction?.minigame === 'CASINO' && state.pendingAction.rocket && !state.pendingAction.played) {
      return '';
    }
    const actorId = this.lastLocalId || t.targetPlayerId || state.players[state.currentPlayerIndex]?.id;
    const canToggle = actorId && this.engine.canPlayerToggleTimerPause(actorId);
    const hostId = state.players[0]?.id;
    const canForce = t.paused && this.isHostFn() && (!this.lastLocalId || this.lastLocalId === hostId) && t.pausedById !== actorId;

    const secs = Math.max(0, Math.ceil((t.remainingMs || 0) / 1000));
    const pct = Math.max(0, Math.min(100, Math.round(((t.remainingMs || 0) / Math.max(1, t.durationMs || 1)) * 100)));
    const stateCls = t.paused ? 'is-paused' : secs <= 4 ? 'is-urgent' : secs <= 7 ? 'is-warn' : '';

    return `
      <div class="modal-timer-bar ${stateCls}" id="modalTimerWrap">
        <div class="timer-top-row">
          <span class="timer-lbl">
            ${t.paused ? `⏸ Paused by ${escapeHtml(t.pausedByName || 'Player')}` : t.isAfkFast ? `💤 AFK Auto (${escapeHtml(t.label)})` : `⏱️ ${escapeHtml(t.label)}`}
          </span>
          <div class="timer-right">
            <span class="timer-secs" id="modalTimerSecs">${secs}s</span>
            ${canToggle ? `<button type="button" class="btn btn-ghost btn-2xs" id="modalPauseTimerBtn">${t.paused ? '▶ Resume' : '⏸ Pause Timer'}</button>` : ''}
            ${canForce ? `<button type="button" class="btn btn-amber btn-2xs" id="modalForceResumeBtn">⚡ Force Resume</button>` : ''}
          </div>
        </div>
        <div class="timer-track"><div class="timer-fill" id="modalTimerFill" style="width:${pct}%"></div></div>
      </div>
    `;
  }

  bindModalTimerActions() {
    const state = this.engine.state;
    const pauseBtn = this.overlayEl.querySelector('#modalPauseTimerBtn');
    if (pauseBtn && state) {
      pauseBtn.onclick = () => {
        const actorId = this.lastLocalId || state.timer?.targetPlayerId || state.players[state.currentPlayerIndex]?.id;
        this.dispatchAction({ type: 'TIMER_TOGGLE_PAUSE' }, actorId);
      };
    }
    const forceBtn = this.overlayEl.querySelector('#modalForceResumeBtn');
    if (forceBtn && state) {
      forceBtn.onclick = () => {
        this.dispatchAction({ type: 'TIMER_FORCE_RESUME' }, state.players[0]?.id);
      };
    }
  }

  updateTimerDisplay(info) {
    this.lastTimerInfo = info;
    const wrap = this.overlayEl?.querySelector('#modalTimerWrap');
    if (!wrap || !info || !info.active) return;
    const secsEl = wrap.querySelector('#modalTimerSecs');
    const fillEl = wrap.querySelector('#modalTimerFill');
    const secs = Math.max(0, Math.ceil(info.remainingMs / 1000));
    const pct = Math.max(0, Math.min(100, (info.remainingMs / Math.max(1, info.durationMs)) * 100));
    if (secsEl) secsEl.textContent = `${secs}s`;
    if (fillEl) fillEl.style.width = `${pct.toFixed(1)}%`;
    wrap.classList.toggle('is-paused', !!info.paused);
    wrap.classList.toggle('is-urgent', !info.paused && secs <= 4);
    wrap.classList.toggle('is-warn', !info.paused && secs > 4 && secs <= 7);
  }

  hasRaisableLiquidity(state, player) {
    if (!player) return false;
    if ((player.loanDebt || 0) < MAX_LOAN_DEBT) return true;
    if (Object.values(player.stocks || {}).some((c) => c > 0)) return true;
    return BOARD_SPACES.some((s) => {
      const pr = state.properties[s.id];
      return pr && pr.ownerId === player.id && (!pr.mortgaged || pr.level > 0);
    });
  }

  buildRaiseCashDrawerHtml(state, player, neededAmount) {
    const shortfall = Math.max(0, neededAmount - player.cash);
    const canLoan = (player.loanDebt || 0) + LOAN_INCREMENT <= MAX_LOAN_DEBT;
    const stockEntries = Object.entries(player.stocks || {}).filter(([, cnt]) => cnt > 0);
    const ownedProps = BOARD_SPACES.filter((s) => {
      const pr = state.properties[s.id];
      return pr && pr.ownerId === player.id && (!pr.mortgaged || pr.level > 0);
    });

    const stocksHtml = stockEntries.length
      ? stockEntries
          .map(([sec, cnt]) => {
            const price = state.stocks[sec]?.price || 0;
            return `
              <div class="rc-row">
                <span><b>${sec}</b> (${cnt} sh @ $${price})</span>
                <div class="rc-btns">
                  <button type="button" class="btn-xs btn-sell" data-rc-ssell="${sec}" data-shares="1" data-rc-actor="${player.id}">-1 (+$${price})</button>
                  ${cnt > 1 ? `<button type="button" class="btn-xs btn-sell" data-rc-ssell="${sec}" data-shares="${cnt}" data-rc-actor="${player.id}">All (+$${(cnt * price).toLocaleString()})</button>` : ''}
                </div>
              </div>
            `;
          })
          .join('')
      : '';

    const propsHtml = ownedProps.length
      ? ownedProps
          .map((s) => {
            const pr = state.properties[s.id];
            const refund = s.upgradeCost ? Math.round(s.upgradeCost * 0.5) : 0;
            const mortVal = this.engine.getMortgageValue(s);
            return `
              <div class="rc-row">
                <span><i class="rc-dot" style="background:${s.color}"></i><b>${escapeHtml(s.name)}</b> ${pr.level > 0 ? `(${pr.level}★)` : ''}</span>
                <div class="rc-btns">
                  ${pr.level > 0 ? `<button type="button" class="btn-xs btn-amber" data-rc-dng="${s.id}" data-rc-actor="${player.id}">▼ Sell Upg (+$${refund.toLocaleString()})</button>` : `<button type="button" class="btn-xs btn-ghost" data-rc-mort="${s.id}" data-rc-actor="${player.id}">🏦 Mortgage (+$${mortVal.toLocaleString()})</button>`}
                </div>
              </div>
            `;
          })
          .join('')
      : '';

    return `
      <div class="raise-cash-drawer">
        <div class="rc-head">
          <span>💰 Raise Cash (${escapeHtml(player.name)})</span>
          <span class="${shortfall > 0 ? 'text-danger' : 'text-success'}">
            ${shortfall > 0 ? `Need $${shortfall.toLocaleString()} more` : '✅ Enough cash!'}
          </span>
        </div>
        <div class="rc-loan-row">
          <span>🏦 Credit Line ($${(player.loanDebt || 0).toLocaleString()}/$${MAX_LOAN_DEBT.toLocaleString()} · 10% GO int.)</span>
          <button type="button" class="btn btn-primary btn-xs" data-rc-loan="${player.id}" ${canLoan ? '' : 'disabled'}>Borrow +$${LOAN_INCREMENT.toLocaleString()}</button>
        </div>
        ${stocksHtml || propsHtml ? `<div class="rc-scroll">${stocksHtml}${propsHtml}</div>` : '<p class="rc-empty">No stocks or unmortgaged companies left.</p>'}
      </div>
    `;
  }

  bindRaiseCashActions(root) {
    root.querySelectorAll('[data-rc-ssell]').forEach((b) => {
      b.onclick = () =>
        this.dispatchAction(
          { type: 'SELL_STOCK', sector: b.dataset.rcSsell, shares: Number(b.dataset.shares) || 1 },
          b.dataset.rcActor
        );
    });
    root.querySelectorAll('[data-rc-dng]').forEach((b) => {
      b.onclick = () =>
        this.dispatchAction({ type: 'DOWNGRADE_PROPERTY', spaceId: Number(b.dataset.rcDng) }, b.dataset.rcActor);
    });
    root.querySelectorAll('[data-rc-mort]').forEach((b) => {
      b.onclick = () =>
        this.dispatchAction({ type: 'MORTGAGE_PROPERTY', spaceId: Number(b.dataset.rcMort) }, b.dataset.rcActor);
    });
    root.querySelectorAll('[data-rc-loan]').forEach((b) => {
      b.onclick = () =>
        this.dispatchAction({ type: 'TAKE_LOAN', amount: LOAN_INCREMENT }, b.dataset.rcLoan);
    });
  }

  renderBuyOffer(state, player, spaceId, auctionsEnabled) {
    const space = BOARD_SPACES[spaceId];
    const canAfford = player.cash >= space.price;
    const hasLiquidity = this.hasRaisableLiquidity(state, player);
    const secName = space.sector ? SECTORS[space.sector].name : space.type === 'FINTECH' ? 'Fintech Network' : 'Logistics Utility';
    const drawerHtml = this.raiseCashOpenFlag ? this.buildRaiseCashDrawerHtml(state, player, space.price) : '';

    this.showModal(`
      <div class="deed-banner" style="background:${space.color};color:${space.textColor}">
        <span>${secName}</span>
        <b>$${space.price.toLocaleString()}</b>
      </div>
      <div class="offer-logo">${getSpaceSvg(space)}</div>
      <h2 class="modal-title">${escapeHtml(space.name)}</h2>
      <p class="modal-sub">Base Rent: <b>$${space.type === 'LOGISTICS' ? '60× Dice' : (space.rents[0] || 0).toLocaleString()}</b> · Your Cash: <b>$${player.cash.toLocaleString()}</b></p>
      <div class="modal-actions wrap">
        <button class="btn btn-primary" id="mgBuyBtn" ${canAfford ? '' : 'disabled'}>Buy for $${space.price.toLocaleString()}</button>
        ${hasLiquidity ? `<button type="button" class="btn btn-amber" id="mgToggleRaiseBtn">${this.raiseCashOpenFlag ? 'Hide Raise Cash' : '💰 Raise Cash'}</button>` : ''}
        <button class="btn btn-ghost" id="mgPassBtn">${auctionsEnabled ? 'Send to Auction' : 'Pass'}</button>
      </div>
      ${drawerHtml}
    `);
    this.overlayEl.querySelector('#mgBuyBtn').onclick = () => this.dispatchAction({ type: 'BUY_PROPERTY' });
    this.overlayEl.querySelector('#mgPassBtn').onclick = () => this.dispatchAction({ type: 'DECLINE_PROPERTY' });
    const toggleBtn = this.overlayEl.querySelector('#mgToggleRaiseBtn');
    if (toggleBtn) {
      toggleBtn.onclick = () => {
        this.raiseCashOpenFlag = !this.raiseCashOpenFlag;
        this.activeKey = null;
        this.renderBuyOffer(state, player, spaceId, auctionsEnabled);
      };
    }
    this.bindRaiseCashActions(this.overlayEl);
  }

  renderPayRent(state, player, pending) {
    const space = BOARD_SPACES[pending.spaceId];
    const owner = state.players.find((p) => p.id === pending.ownerId);
    const bd = pending.breakdown || {};
    const secName = space.sector
      ? SECTORS[space.sector].name
      : space.type === 'FINTECH'
        ? 'Fintech Network'
        : 'Logistics Utility';
    const canPay = player.cash >= pending.rent;
    const afterCash = player.cash - pending.rent;

    const rows = [];
    if (bd.kind === 'COMPANY') {
      rows.push(`<div class="rb-row"><span>Building Tier</span><b>${escapeHtml(bd.levelLabel || 'Base Rent')}</b></div>`);
      if (bd.fullSectorBonus) {
        rows.push(`<div class="rb-row boost"><span>Sector Monopoly</span><b>2× Base Rent</b></div>`);
      }
      if (bd.surgeActive) {
        rows.push(`<div class="rb-row boost"><span>⚡ Surge Pricing Card</span><b>2× Rent</b></div>`);
      }
      if (bd.eventRentMod) {
        rows.push(`<div class="rb-row ${bd.eventRentMod.startsWith('+') ? 'boost' : 'discount'}"><span>🌍 Global Event</span><b>${bd.eventRentMod} Rent</b></div>`);
      }
      if (bd.scandalHalved) {
        rows.push(`<div class="rb-row discount"><span>PR Scandal Active</span><b>-50% Rent</b></div>`);
      }
      rows.push(`<div class="rb-row"><span>Market Impact</span><b>+5% ${escapeHtml(bd.sectorCode || '')}</b></div>`);
      if (bd.dividendPreview?.length) {
        const divList = bd.dividendPreview.map((d) => `${escapeHtml(d.name)} +$${d.amount}`).join(', ');
        rows.push(`<div class="rb-row"><span>Sector Dividends</span><b>${divList}</b></div>`);
      }
    } else if (bd.kind === 'FINTECH') {
      rows.push(`<div class="rb-row"><span>Stations Owned</span><b>${bd.ownedCount || 1} / 4</b></div>`);
    } else if (bd.kind === 'LOGISTICS') {
      rows.push(`<div class="rb-row"><span>Hubs Owned</span><b>${bd.ownedCount || 1} / 2</b></div>`);
      rows.push(`<div class="rb-row"><span>Dice Formula</span><b>${bd.diceTotal || 7} × $${bd.multiplier || 60}</b></div>`);
    }

    this.showModal(`
      <div class="deed-banner" style="background:${space.color};color:${space.textColor}">
        <span>💸 RENT DUE · ${escapeHtml(secName)}</span>
        <b>$${pending.rent.toLocaleString()}</b>
      </div>
      <div class="offer-logo">${getSpaceSvg(space)}</div>
      <h2 class="modal-title">${escapeHtml(space.name)}</h2>
      <div class="rent-owner-line">
        <span>Owned by</span>
        <span class="rent-owner-chip" style="background:${owner?.color || '#64748b'}">${owner?.avatar || '🏢'} ${escapeHtml(owner?.name || 'Rival')}</span>
      </div>
      <div class="rent-amount-hero ${canPay ? '' : 'shortfall'}">-$${pending.rent.toLocaleString()}</div>
      <div class="rent-breakdown-card">${rows.join('')}</div>
      <p class="modal-sub">
        Your Cash: <b>$${player.cash.toLocaleString()}</b> ·
        ${canPay
          ? `After Rent: <b>$${afterCash.toLocaleString()}</b>`
          : `<span class="text-danger"><b>Short by $${(pending.rent - player.cash).toLocaleString()}!</b></span>`}
      </p>
      <div class="modal-actions wrap">
        <button class="btn ${canPay ? 'btn-danger' : 'btn-amber'} btn-lg" id="mgPayRentBtn">
          ${canPay ? `💸 Pay $${pending.rent.toLocaleString()} Rent` : `⚠️ Raise Cash ($${(pending.rent - player.cash).toLocaleString()} short)`}
        </button>
        ${pending.canUseShield ? `<button class="btn btn-teal btn-lg" id="mgRentShieldBtn">🛡️ Use Rent Shield ($0)</button>` : ''}
      </div>
    `);

    this.overlayEl.querySelector('#mgPayRentBtn').onclick = () => {
      if (canPay) soundFX.rent();
      else soundFX.siren();
      this.dispatchAction({ type: 'PAY_RENT' });
    };
    const shieldBtn = this.overlayEl.querySelector('#mgRentShieldBtn');
    if (shieldBtn) {
      shieldBtn.onclick = () => {
        soundFX.shield();
        this.dispatchAction({ type: 'USE_RENT_SHIELD' });
      };
    }
  }

  renderOwnUpgradePrompt(state, player, pending) {
    const space = BOARD_SPACES[pending.spaceId];
    const prop = state.properties[pending.spaceId];
    const levelNames = ['Base', '1 Branch ★', '2 Branches ★★', '3 Branches ★★★', '4 Branches ★★★★', 'Mega-HQ 🏢'];
    const curLvl = prop?.level || 0;
    const nextLvl = Math.min(5, curLvl + 1);
    const curRent = this.engine.calculateRent(space.id);
    const nextRent = space.rents[nextLvl] || curRent;

    this.showModal(`
      <div class="deed-banner" style="background:${space.color};color:${space.textColor}">
        <span>🏗️ YOUR COMPANY · QUICK UPGRADE</span>
        <b>$${space.upgradeCost.toLocaleString()}</b>
      </div>
      <div class="offer-logo">${getSpaceSvg(space)}</div>
      <h2 class="modal-title">${escapeHtml(space.name)}</h2>
      <div class="upgrade-compare-box">
        <div class="uc-col">
          <small>Current</small>
          <b>${levelNames[curLvl]}</b>
          <span>$${curRent.toLocaleString()} rent</span>
        </div>
        <div class="uc-arrow">→</div>
        <div class="uc-col next">
          <small>After Upgrade</small>
          <b>${levelNames[nextLvl]}</b>
          <span>$${nextRent.toLocaleString()} rent</span>
        </div>
      </div>
      <p class="modal-sub">
        Your Cash: <b>$${player.cash.toLocaleString()}</b>${space.sector ? ` · Boosts <b>${space.sector}</b> stock +6%` : ''}
      </p>
      <div class="modal-actions">
        <button class="btn btn-success" id="mgOwnUpgYes">🏗️ Upgrade ($${space.upgradeCost.toLocaleString()})</button>
        <button class="btn btn-ghost" id="mgOwnUpgNo">Skip</button>
      </div>
    `);

    this.overlayEl.querySelector('#mgOwnUpgYes').onclick = () => this.dispatchAction({ type: 'OWN_UPGRADE_ACCEPT' });
    this.overlayEl.querySelector('#mgOwnUpgNo').onclick = () => this.dispatchAction({ type: 'OWN_UPGRADE_SKIP' });
  }

  renderAuction(state, auc, localPlayerId) {
    const space = BOARD_SPACES[auc.spaceId];
    const highest = auc.highestBidderId ? state.players.find((p) => p.id === auc.highestBidderId) : null;
    const nextBid = auc.highestBidderId ? auc.currentBid + 50 : auc.minStart;

    const biddersHtml = state.players
      .filter((p) => !p.bankrupt && !p.isBot && !auc.passedIds.includes(p.id) && (!localPlayerId || p.id === localPlayerId))
      .map((p) => {
        const canMin = p.cash >= nextBid && auc.highestBidderId !== p.id;
        const canBig = p.cash >= nextBid + 150 && auc.highestBidderId !== p.id;
        const hasLiq = this.hasRaisableLiquidity(state, p);
        const drawerOpen = this.auctionRaiseCashBidderId === p.id;
        const shortForMin = p.cash < nextBid && auc.highestBidderId !== p.id;
        return `
          <div class="auction-bidder-wrap">
            <div class="auction-bidder-row">
              <span><b style="color:${p.color}">${p.avatar} ${escapeHtml(p.name)}</b> ($${p.cash.toLocaleString()})</span>
              <div class="btn-row">
                <button class="btn btn-primary btn-sm" data-bid="${p.id}" data-amt="${nextBid}" ${canMin ? '' : 'disabled'}>Bid $${nextBid}</button>
                <button class="btn btn-amber btn-sm" data-bid="${p.id}" data-amt="${nextBid + 150}" ${canBig ? '' : 'disabled'}>+$200</button>
                ${hasLiq ? `<button type="button" class="btn ${shortForMin ? 'btn-amber' : 'btn-ghost'} btn-sm" data-auc-raise="${p.id}">${drawerOpen ? 'Hide' : '💰 Raise'}</button>` : ''}
                <button class="btn btn-ghost btn-sm" data-pass="${p.id}">Pass</button>
              </div>
            </div>
            ${drawerOpen ? this.buildRaiseCashDrawerHtml(state, p, nextBid) : ''}
          </div>
        `;
      })
      .join('');

    this.showModal(`
      <div class="deed-banner" style="background:${space.color};color:${space.textColor}">
        <span>🔨 LIVE AUCTION</span>
        <b>List: $${space.price.toLocaleString()}</b>
      </div>
      <div class="offer-logo">${getSpaceSvg(space)}</div>
      <h2 class="modal-title">${escapeHtml(space.name)}</h2>
      <div class="auction-status">
        Current Bid: <b>${highest ? `$${auc.currentBid.toLocaleString()} by ${escapeHtml(highest.name)}` : 'No bids yet'}</b>
      </div>
      <div class="auction-bidders">${biddersHtml || '<p class="modal-sub">Bots are bidding...</p>'}</div>
    `);

    this.overlayEl.querySelectorAll('[data-bid]').forEach((b) => {
      b.onclick = () => this.dispatchAction({ type: 'AUCTION_BID', amount: Number(b.dataset.amt) }, b.dataset.bid);
    });
    this.overlayEl.querySelectorAll('[data-pass]').forEach((b) => {
      b.onclick = () => this.dispatchAction({ type: 'AUCTION_PASS' }, b.dataset.pass);
    });
    this.overlayEl.querySelectorAll('[data-auc-raise]').forEach((b) => {
      b.onclick = () => {
        const pid = b.dataset.aucRaise;
        this.auctionRaiseCashBidderId = this.auctionRaiseCashBidderId === pid ? null : pid;
        this.activeKey = null;
        this.renderAuction(state, auc, localPlayerId);
      };
    });
    this.bindRaiseCashActions(this.overlayEl);
  }

  renderNewsCard(card) {
    this.showModal(`
      <div class="news-header">📰 BREAKING NEWS</div>
      <h2 class="modal-title">${escapeHtml(card.title)}</h2>
      <p class="news-body">${escapeHtml(card.text)}</p>
      <div class="modal-actions">
        <button class="btn btn-primary" id="mgNewsAck">Continue</button>
      </div>
    `);
    this.overlayEl.querySelector('#mgNewsAck').onclick = () => this.dispatchAction({ type: 'ACK_NEWS' });
  }

  renderMinigame(state, player, pending) {
    this.stopAnimations();
    switch (pending.minigame) {
      case 'CASINO': this.renderCasino(state, player, pending); break;
      case 'TAX': this.renderTaxAudit(state, player, pending); break;
      case 'BRIEFCASE': this.renderBriefcase(state, player, pending); break;
      case 'MEMECOIN': this.renderMemecoin(state, player, pending); break;
      case 'HACKER': this.renderHacker(state, player, pending); break;
    }
  }

  // === 1. CASINO + SPECTATOR SIDE-BETS + BLACKJACK + PLINKO ===
  renderSpectatorSideBet(state, actor, me, pending) {
    const myBet = pending.sideBets?.[me.id];
    const skipped = pending.sideBetSkippedIds?.includes(me.id);
    const otherBetsHtml = Object.entries(pending.sideBets || {})
      .map(([pid, b]) => {
        const sp = state.players.find((p) => p.id === pid);
        return `<span class="sb-chip" style="border-color:${sp?.color || '#64748b'}">${sp?.avatar || '🎲'} ${escapeHtml(sp?.name || '')}: $${b.amount} on ${b.pick === 'WIN' ? 'Player' : 'House'}</span>`;
      })
      .join('');

    let controlsHtml = '';
    if (myBet) {
      controlsHtml = `<div class="payout-pill">✅ Locked: $${myBet.amount} on ${myBet.pick === 'WIN' ? '🏆 Player Wins' : '🏦 House Wins'} (2×)</div>`;
    } else if (skipped) {
      controlsHtml = `<p class="modal-sub">You skipped this side-bet. Waiting for ${escapeHtml(actor.name)} to play...</p>`;
    } else {
      const amtBtns = [200, 500]
        .map((a) => `<button type="button" class="chip-btn ${this.localSideBetAmount === a ? 'active' : ''}" data-sbamt="${a}" ${me.cash < a ? 'disabled' : ''}>$${a}</button>`)
        .join('');
      controlsHtml = `
        <div class="bet-bar"><span>Your Wager:</span>${amtBtns}</div>
        <div class="modal-actions wrap">
          <button type="button" class="btn btn-success" id="sbWinBtn" ${me.cash < this.localSideBetAmount ? 'disabled' : ''}>🏆 ${escapeHtml(actor.name)} Wins (2×)</button>
          <button type="button" class="btn btn-danger" id="sbLoseBtn" ${me.cash < this.localSideBetAmount ? 'disabled' : ''}>🏦 House Wins (2×)</button>
          <button type="button" class="btn btn-ghost" id="sbSkipBtn">Skip</button>
        </div>
      `;
    }

    this.showModal(`
      <div class="casino-header">🎲 CASINO SPECTATOR SIDE-BETS</div>
      <h2 class="modal-title">${actor.avatar} ${escapeHtml(actor.name)} Entered the Casino!</h2>
      <p class="news-body">Predict whether ${escapeHtml(actor.name)} beats the house (2× payout; refunded on push or walk away). Your Cash: <b>$${me.cash.toLocaleString()}</b></p>
      ${otherBetsHtml ? `<div class="sb-feed">${otherBetsHtml}</div>` : ''}
      ${controlsHtml}
    `);

    this.overlayEl.querySelectorAll('[data-sbamt]').forEach((b) => {
      b.onclick = () => {
        this.localSideBetAmount = Number(b.dataset.sbamt);
        this.renderSpectatorSideBet(state, actor, me, pending);
      };
    });
    this.overlayEl.querySelector('#sbWinBtn')?.addEventListener('click', () => {
      this.dispatchAction({ type: 'CASINO_SIDE_BET', pick: 'WIN', amount: this.localSideBetAmount }, me.id);
    });
    this.overlayEl.querySelector('#sbLoseBtn')?.addEventListener('click', () => {
      this.dispatchAction({ type: 'CASINO_SIDE_BET', pick: 'LOSE', amount: this.localSideBetAmount }, me.id);
    });
    this.overlayEl.querySelector('#sbSkipBtn')?.addEventListener('click', () => {
      this.dispatchAction({ type: 'CASINO_SIDE_BET_SKIP' }, me.id);
    });
  }

  renderCasino(state, player, pending) {
    // 1. Plinko animation before showing result card
    if (pending.result?.game === 'PLINKO') {
      const plKey = `${state.turnSeq}_${pending.result.path.join('')}_${pending.result.payout}`;
      if (this.lastPlinkoAnimKey !== plKey) {
        this.lastPlinkoAnimKey = plKey;
        this.renderPlinkoDropAnimation(state, player, pending);
        return;
      }
    }

    // 2. Final Result Screen
    if (pending.result) {
      const r = pending.result;
      if (r.win) soundFX.jackpot();
      else if (!r.push) soundFX.rent();

      const sideSummaryHtml = pending.sideBetSummary?.length
        ? `<div class="sb-summary">
            <b>🎲 Spectator Side-Bets:</b>
            ${pending.sideBetSummary.map((s) => `<span class="sb-chip ${s.outcome.toLowerCase()}">${escapeHtml(s.name)}: ${s.outcome === 'WIN' ? `+$${s.payout}` : s.outcome === 'REFUND' ? `Refund $${s.payout}` : `-$${s.amount}`}</span>`).join('')}
          </div>`
        : '';

      let extraVisual = '';
      if (r.reels) {
        extraVisual = `<div class="slot-reels done"><span>${r.reels[0]}</span><span>${r.reels[1]}</span><span>${r.reels[2]}</span></div>`;
      } else if (r.game === 'BLACKJACK') {
        extraVisual = `
          <div class="bj-table done">
            <div class="bj-hand"><span>Dealer (${r.dealerTotal})</span><div class="bj-cards">${this.renderBjCardsHtml(r.dealerCards)}</div></div>
            <div class="bj-hand"><span>You (${r.playerTotal})</span><div class="bj-cards">${this.renderBjCardsHtml(r.playerCards)}</div></div>
          </div>
        `;
      }

      this.showModal(`
        <div class="casino-header">🎰 MEGACORP CASINO${state.activeEvent?.id === 'HIGH_ROLLER' ? ' · ✨ +25% HIGH-ROLLER' : ''}</div>
        <h2 class="modal-title">${r.win ? '🎉 WINNER!' : r.push ? '🤝 PUSH' : '💸 HOUSE WINS'}</h2>
        ${extraVisual}
        <p class="news-body">${escapeHtml(r.label)}</p>
        ${r.payout > 0 ? `<div class="payout-pill">+$${r.payout.toLocaleString()}</div>` : ''}
        ${sideSummaryHtml}
        <div class="modal-actions">
          <button class="btn btn-primary" id="casDone">Collect & Continue</button>
        </div>
      `);
      this.overlayEl.querySelector('#casDone').onclick = () => this.dispatchAction({ type: 'CASINO_FINISH', walkedAway: false });
      return;
    }

    // 3. Active Blackjack hand
    if (pending.blackjack && !pending.blackjack.done) {
      this.renderBlackjackActive(player, pending.blackjack);
      return;
    }

    // 4. Online Side-Bet Waiting Gate for Active Player
    const isOnline = !!this.lastLocalId;
    if (pending.sideBetWindowOpen && isOnline) {
      const sbList = Object.entries(pending.sideBets || {})
        .map(([pid, b]) => {
          const sp = state.players.find((p) => p.id === pid);
          return `<span class="sb-chip" style="border-color:${sp?.color || '#64748b'}">${sp?.avatar || '🎲'} ${escapeHtml(sp?.name || '')}: $${b.amount} on ${b.pick === 'WIN' ? 'You' : 'House'}</span>`;
        })
        .join('');
      this.showModal(`
        <div class="casino-header">🎰 MEGACORP CASINO · Cash: $${player.cash.toLocaleString()}</div>
        <h2 class="modal-title">🎲 Spectators Placing Side-Bets...</h2>
        <p class="news-body">Other players have a few seconds to bet on whether you beat the house!</p>
        <div class="sb-feed">${sbList || '<span class="modal-sub">Waiting for side-bets...</span>'}</div>
        <div class="modal-actions">
          <button type="button" class="btn btn-primary btn-lg" id="lockSideBetsBtn">🎰 Start Playing Now</button>
        </div>
      `);
      this.overlayEl.querySelector('#lockSideBetsBtn').onclick = () =>
        this.dispatchAction({ type: 'CASINO_SIDE_BET_LOCK' });
      return;
    }

    // Local pass-and-play inline spectator side-bet strip
    let localSideBetsHtml = '';
    if (pending.sideBetWindowOpen && !isOnline) {
      const others = state.players.filter((p) => !p.bankrupt && !p.isBot && p.id !== player.id);
      if (others.length > 0) {
        const rows = others
          .map((op) => {
            const b = pending.sideBets?.[op.id];
            const sk = pending.sideBetSkippedIds?.includes(op.id);
            if (b) {
              return `<div class="sb-local-row"><span><b>${op.avatar} ${escapeHtml(op.name)}</b></span><span class="sb-chip">$${b.amount} on ${b.pick === 'WIN' ? 'Player' : 'House'}</span></div>`;
            }
            if (sk) {
              return `<div class="sb-local-row"><span>${op.avatar} ${escapeHtml(op.name)}</span><small>Skipped</small></div>`;
            }
            return `
              <div class="sb-local-row">
                <span><b style="color:${op.color}">${op.avatar} ${escapeHtml(op.name)}</b> ($${op.cash.toLocaleString()})</span>
                <div class="rc-btns">
                  <button type="button" class="btn-xs btn-buy" data-lsb="${op.id}" data-pick="WIN" ${op.cash >= 200 ? '' : 'disabled'}>Player $200</button>
                  <button type="button" class="btn-xs btn-sell" data-lsb="${op.id}" data-pick="LOSE" ${op.cash >= 200 ? '' : 'disabled'}>House $200</button>
                  <button type="button" class="btn-xs btn-ghost" data-lsb-skip="${op.id}">Skip</button>
                </div>
              </div>
            `;
          })
          .join('');
        localSideBetsHtml = `<div class="sb-local-box"><div class="sb-local-head"><b>🎲 Friends Side-Bets (2×)</b><button type="button" class="btn-xs btn-ghost" id="lockSideBetsBtn">Close</button></div>${rows}</div>`;
      }
    }

    const bets = [200, 500, 1000, 2000].filter((b) => b <= Math.max(200, player.cash));
    if (!bets.includes(this.casinoBet)) this.casinoBet = bets[0] || 200;

    const betPills = [200, 500, 1000, 2000]
      .map((b) => `<button class="chip-btn ${this.casinoBet === b ? 'active' : ''}" data-bet="${b}" ${player.cash < b ? 'disabled' : ''}>$${b}</button>`)
      .join('');

    let bodyHtml = '';
    if (this.casinoTab === 'SLOTS') {
      bodyHtml = `
        <div class="slot-reels" id="slotReels"><span>7️⃣</span><span>💎</span><span>🚀</span></div>
        <p class="modal-sub">3× 7️⃣ = <b>10× + Power-Up</b> · 3× 🚀 = <b>7×</b> · 3× 💎 = <b>5×</b> · Pair = <b>1.3×–2×</b></p>
        <button class="btn btn-primary btn-lg" id="spinSlotsBtn" ${player.cash < this.casinoBet ? 'disabled' : ''}>🎰 SPIN FOR $${this.casinoBet}</button>
      `;
    } else if (this.casinoTab === 'ROCKET') {
      bodyHtml = `
        <div class="rocket-preview">🚀 <span>1.00× → ???</span></div>
        <p class="modal-sub">Launch the rocket and hit <b>CASH OUT</b> before it explodes!</p>
        <button class="btn btn-danger btn-lg" id="launchRocketBtn" ${player.cash < this.casinoBet ? 'disabled' : ''}>🚀 LAUNCH FOR $${this.casinoBet}</button>
      `;
    } else if (this.casinoTab === 'ROULETTE') {
      const picks = ['RED', 'BLACK', 'EVEN', 'ODD', 'ZERO']
        .map((pk) => `<button class="chip-btn ${pk.toLowerCase()} ${this.roulettePick === pk ? 'active' : ''}" data-pick="${pk}">${pk === 'ZERO' ? '0 (12×)' : `${pk} (2×)`}</button>`)
        .join('');
      bodyHtml = `
        <div class="roulette-preview">🎡 Pick Your Bet</div>
        <div class="chip-row">${picks}</div>
        <button class="btn btn-primary btn-lg" id="spinRouletteBtn" ${player.cash < this.casinoBet ? 'disabled' : ''}>🎡 SPIN WHEEL ($${this.casinoBet})</button>
      `;
    } else if (this.casinoTab === 'BLACKJACK') {
      bodyHtml = `
        <div class="bj-preview">🃏 Beat the Dealer to 21</div>
        <p class="modal-sub">Win = <b>2×</b> · Natural Blackjack = <b>2.5×</b> · Dealer stands on 17.</p>
        <button class="btn btn-primary btn-lg" id="dealBjBtn" ${player.cash < this.casinoBet ? 'disabled' : ''}>🃏 DEAL HAND ($${this.casinoBet})</button>
      `;
    } else {
      bodyHtml = `
        ${this.buildPlinkoBoardHtml()}
        <p class="modal-sub">Drop the chip down the pegs! Outer buckets pay up to <b>5×</b>!</p>
        <button class="btn btn-primary btn-lg" id="dropPlinkoBtn" ${player.cash < this.casinoBet ? 'disabled' : ''}>🎯 DROP CHIP ($${this.casinoBet})</button>
      `;
    }

    this.showModal(`
      <div class="casino-header">🎰 MEGACORP CASINO · Cash: $${player.cash.toLocaleString()}${state.activeEvent?.id === 'HIGH_ROLLER' ? ' · ✨ +25%' : ''}</div>
      <div class="tab-bar">
        <button class="tab-btn ${this.casinoTab === 'SLOTS' ? 'active' : ''}" data-ctab="SLOTS">🎰 Slots</button>
        <button class="tab-btn ${this.casinoTab === 'ROCKET' ? 'active' : ''}" data-ctab="ROCKET">🚀 Rocket</button>
        <button class="tab-btn ${this.casinoTab === 'ROULETTE' ? 'active' : ''}" data-ctab="ROULETTE">🎡 Roulette</button>
        <button class="tab-btn ${this.casinoTab === 'BLACKJACK' ? 'active' : ''}" data-ctab="BLACKJACK">🃏 Blackjack</button>
        <button class="tab-btn ${this.casinoTab === 'PLINKO' ? 'active' : ''}" data-ctab="PLINKO">🎯 Plinko</button>
      </div>
      ${localSideBetsHtml}
      <div class="bet-bar"><span>Wager:</span>${betPills}</div>
      <div class="casino-stage">${bodyHtml}</div>
      <div class="modal-actions">
        <button class="btn btn-ghost" id="walkAwayBtn">🚶 Walk Away</button>
      </div>
    `);

    this.overlayEl.querySelectorAll('[data-lsb]').forEach((b) => {
      b.onclick = () =>
        this.dispatchAction({ type: 'CASINO_SIDE_BET', pick: b.dataset.pick, amount: 200 }, b.dataset.lsb);
    });
    this.overlayEl.querySelectorAll('[data-lsb-skip]').forEach((b) => {
      b.onclick = () => this.dispatchAction({ type: 'CASINO_SIDE_BET_SKIP' }, b.dataset.lsbSkip);
    });
    this.overlayEl.querySelector('#lockSideBetsBtn')?.addEventListener('click', () => {
      this.dispatchAction({ type: 'CASINO_SIDE_BET_LOCK' });
    });

    this.overlayEl.querySelectorAll('[data-ctab]').forEach((btn) => {
      btn.onclick = () => {
        this.casinoTab = btn.dataset.ctab;
        this.renderCasino(state, player, pending);
      };
    });
    this.overlayEl.querySelectorAll('[data-bet]').forEach((btn) => {
      btn.onclick = () => {
        this.casinoBet = Number(btn.dataset.bet);
        this.renderCasino(state, player, pending);
      };
    });
    this.overlayEl.querySelectorAll('[data-pick]').forEach((btn) => {
      btn.onclick = () => {
        this.roulettePick = btn.dataset.pick;
        this.renderCasino(state, player, pending);
      };
    });

    const spinBtn = this.overlayEl.querySelector('#spinSlotsBtn');
    if (spinBtn) {
      spinBtn.onclick = () => {
        spinBtn.disabled = true;
        const reelsEl = this.overlayEl.querySelector('#slotReels');
        const syms = ['🍒', '🍋', '🔔', '💎', '🚀', '7️⃣'];
        let ticks = 0;
        const timer = setInterval(() => {
          soundFX.slotTick();
          reelsEl.innerHTML = `<span>${syms[ticks % 6]}</span><span>${syms[(ticks + 2) % 6]}</span><span>${syms[(ticks + 4) % 6]}</span>`;
          ticks++;
          if (ticks > 9) {
            clearInterval(timer);
            this.dispatchAction({ type: 'CASINO_SLOTS', bet: this.casinoBet });
          }
        }, 70);
      };
    }

    const launchBtn = this.overlayEl.querySelector('#launchRocketBtn');
    if (launchBtn) {
      launchBtn.onclick = () => this.dispatchAction({ type: 'CASINO_ROCKET_START', bet: this.casinoBet });
    }

    const roulBtn = this.overlayEl.querySelector('#spinRouletteBtn');
    if (roulBtn) {
      roulBtn.onclick = () => {
        roulBtn.disabled = true;
        soundFX.slotTick();
        setTimeout(() => this.dispatchAction({ type: 'CASINO_ROULETTE', bet: this.casinoBet, pick: this.roulettePick }), 350);
      };
    }

    const dealBjBtn = this.overlayEl.querySelector('#dealBjBtn');
    if (dealBjBtn) {
      dealBjBtn.onclick = () => this.dispatchAction({ type: 'CASINO_BJ_START', bet: this.casinoBet });
    }

    const dropPlinkoBtn = this.overlayEl.querySelector('#dropPlinkoBtn');
    if (dropPlinkoBtn) {
      dropPlinkoBtn.onclick = () => this.dispatchAction({ type: 'CASINO_PLINKO', bet: this.casinoBet });
    }

    this.overlayEl.querySelector('#walkAwayBtn').onclick = () => {
      this.dispatchAction({ type: 'CASINO_FINISH', walkedAway: true });
    };
  }

  renderBjCardsHtml(cards, hideSecond = false) {
    return (cards || [])
      .map((c, idx) => {
        if (hideSecond && idx === 1) {
          return `<span class="bj-card back">🂠</span>`;
        }
        return `<span class="bj-card ${c.color}">${escapeHtml(c.rank)}${c.suit}</span>`;
      })
      .join('');
  }

  renderBlackjackActive(player, bj) {
    const pScore = scoreBlackjackHand(bj.playerCards);
    const dVisible = scoreBlackjackHand([bj.dealerCards[0]]);
    const canDouble = bj.playerCards.length === 2 && player.cash >= bj.bet;

    this.showModal(`
      <div class="casino-header">🃏 BLACKJACK · Bet: $${bj.bet.toLocaleString()}</div>
      <div class="bj-table">
        <div class="bj-hand">
          <span>Dealer (${dVisible.total} + ?)</span>
          <div class="bj-cards">${this.renderBjCardsHtml(bj.dealerCards, true)}</div>
        </div>
        <div class="bj-hand">
          <span>You (${pScore.total}${pScore.isSoft ? ' soft' : ''})</span>
          <div class="bj-cards">${this.renderBjCardsHtml(bj.playerCards)}</div>
        </div>
      </div>
      <div class="modal-actions wrap">
        <button type="button" class="btn btn-primary" id="bjHitBtn">🃏 Hit</button>
        <button type="button" class="btn btn-success" id="bjStandBtn">✋ Stand</button>
        <button type="button" class="btn btn-amber" id="bjDoubleBtn" ${canDouble ? '' : 'disabled'}>2× Double</button>
      </div>
    `);
    this.overlayEl.querySelector('#bjHitBtn').onclick = () => this.dispatchAction({ type: 'CASINO_BJ_HIT' });
    this.overlayEl.querySelector('#bjStandBtn').onclick = () => this.dispatchAction({ type: 'CASINO_BJ_STAND' });
    this.overlayEl.querySelector('#bjDoubleBtn').onclick = () => this.dispatchAction({ type: 'CASINO_BJ_DOUBLE' });
  }

  buildPlinkoBoardHtml() {
    const pegs = [];
    for (let row = 0; row < 8; row++) {
      const count = row + 3;
      const y = 24 + row * 19;
      for (let col = 0; col < count; col++) {
        const x = 140 + (col - (count - 1) / 2) * 26;
        pegs.push(`<circle cx="${x}" cy="${y}" r="3.2" class="plinko-peg"/>`);
      }
    }
    const buckets = PLINKO_BUCKETS.map((mult, idx) => {
      const cls = mult >= 2.5 ? 'high' : mult >= 1.4 ? 'mid' : 'low';
      return `<div class="plinko-bucket ${cls}" data-pbucket="${idx}">${mult}×</div>`;
    }).join('');

    return `
      <div class="plinko-board">
        <svg viewBox="0 0 280 182" class="plinko-svg">
          ${pegs.join('')}
          <circle id="plinkoChip" cx="140" cy="10" r="6.5" class="plinko-chip hidden"/>
        </svg>
        <div class="plinko-buckets">${buckets}</div>
      </div>
    `;
  }

  renderPlinkoDropAnimation(state, player, pending) {
    this.stopAnimations();
    this.plinkoAnimating = true;
    const res = pending.result;
    this.showModal(`
      <div class="casino-header">🎯 PLINKO · Bet: $${res.bet.toLocaleString()}</div>
      <h2 class="modal-title">Dropping Chip...</h2>
      <div class="casino-stage">${this.buildPlinkoBoardHtml()}</div>
    `);

    const chip = this.overlayEl.querySelector('#plinkoChip');
    if (!chip) {
      this.plinkoAnimating = false;
      this.renderCasino(state, player, pending);
      return;
    }
    chip.classList.remove('hidden');

    let step = 0;
    let colPos = 0; // offset in half-steps from center
    const waypoints = [{ x: 140, y: 10 }];
    for (let r = 0; r < res.path.length; r++) {
      colPos += res.path[r] === 1 ? 0.5 : -0.5;
      waypoints.push({ x: 140 + colPos * 26, y: 24 + r * 19 + 8 });
    }
    const finalBucketEl = this.overlayEl.querySelector(`[data-pbucket="${res.bucketIndex}"]`);

    const timer = setInterval(() => {
      step += 1;
      if (step < waypoints.length) {
        const pt = waypoints[step];
        chip.setAttribute('cx', pt.x.toFixed(1));
        chip.setAttribute('cy', pt.y.toFixed(1));
        soundFX.slotTick();
      } else {
        clearInterval(timer);
        if (finalBucketEl) finalBucketEl.classList.add('hit');
        if (res.win) soundFX.jackpot();
        else soundFX.rent();
        setTimeout(() => {
          this.plinkoAnimating = false;
          this.activeKey = null;
          if (this.engine.state?.pendingAction?.result?.game === 'PLINKO') {
            this.renderCasino(this.engine.state, player, this.engine.state.pendingAction);
          }
        }, 550);
      }
    }, 135);
  }

  renderRocketFlight(player, rocket) {
    this.stopAnimations();
    this.showModal(`
      <div class="casino-header">🚀 ROCKET CRASH · Bet: $${rocket.bet}</div>
      <div class="rocket-arena">
        <div class="rocket-mult" id="rocketMult">1.00×</div>
        <div class="rocket-ship" id="rocketShip">🚀</div>
      </div>
      <div class="modal-actions">
        <button class="btn btn-success btn-lg" id="cashoutBtn">💰 CASH OUT NOW!</button>
      </div>
    `);

    const multEl = this.overlayEl.querySelector('#rocketMult');
    const shipEl = this.overlayEl.querySelector('#rocketShip');
    const btn = this.overlayEl.querySelector('#cashoutBtn');
    let mult = 1.0;
    let resolved = false;
    const start = performance.now();

    btn.onclick = () => {
      if (resolved) return;
      resolved = true;
      this.stopAnimations();
      soundFX.jackpot();
      this.dispatchAction({ type: 'CASINO_ROCKET_RESOLVE', cashoutMult: Math.round(mult * 100) / 100 });
    };

    const tick = (now) => {
      if (resolved) return;
      const elapsed = (now - start) / 1000;
      mult = Math.pow(Math.E, elapsed * 0.34);
      if (mult >= rocket.crashPoint) {
        resolved = true;
        multEl.textContent = `💥 ${rocket.crashPoint.toFixed(2)}×`;
        multEl.classList.add('crashed');
        shipEl.textContent = '💥';
        btn.disabled = true;
        soundFX.explosion();
        setTimeout(() => {
          this.dispatchAction({ type: 'CASINO_ROCKET_RESOLVE', cashoutMult: null });
        }, 650);
        return;
      }
      multEl.textContent = `${mult.toFixed(2)}×`;
      const shift = Math.min(85, (mult - 1) * 22);
      shipEl.style.transform = `translate(${shift}px, ${-shift * 0.55}px) rotate(-15deg)`;
      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  // === 2. TAX AUDIT ===
  renderTaxAudit(state, player, pending) {
    if (pending.result) {
      this.showModal(`
        <div class="minigame-badge tax">📋 TAX AUDIT</div>
        <h2 class="modal-title">${escapeHtml(pending.result.title)}</h2>
        <p class="news-body">${escapeHtml(pending.result.desc)}</p>
        <div class="modal-actions"><button class="btn btn-primary" id="mgDone">Continue</button></div>
      `);
      this.overlayEl.querySelector('#mgDone').onclick = () => this.dispatchAction({ type: 'FINISH_MINIGAME' });
      return;
    }

    const isTaxHoliday = state.activeEvent?.id === 'TAX_HOLIDAY';
    const honestFee = isTaxHoliday ? 0 : Math.max(200, Math.min(1500, Math.round(player.cash * 0.1)));
    const hasHaven = player.cards.includes('TAX_HAVEN');

    this.showModal(`
      <div class="minigame-badge tax">📋 SURPRISE TAX AUDIT</div>
      <h2 class="modal-title">The Tax Inspector Wants a Word!</h2>
      <p class="news-body">Pay honestly, test your timing with a sneaky envelope bribe, or roll the Cayman Islands gamble.</p>
      <div class="timing-box">
        <div class="timing-label">Bribe Timing Bar (Hit green zone for $300 bribe; miss = $2,200 fine!)</div>
        <div class="timing-track">
          <div class="timing-sweet" style="left:38%;width:24%"></div>
          <div class="timing-cursor" id="bribeCursor"></div>
        </div>
      </div>
      <div class="modal-actions wrap">
        <button class="btn btn-primary" id="taxBribeBtn">🤫 Slip Bribe Envelope</button>
        <button class="btn btn-ghost" id="taxHonestBtn">Pay Honest ($${honestFee})</button>
        <button class="btn btn-amber" id="taxCaymanBtn">🌴 Cayman 50/50</button>
        ${hasHaven ? `<button class="btn btn-teal" id="taxHavenBtn">🏝️ Use Tax Haven ($0)</button>` : ''}
      </div>
    `);

    const cursor = this.overlayEl.querySelector('#bribeCursor');
    let pos = 0;
    let dir = 1;
    const anim = () => {
      pos += dir * 2.1;
      if (pos >= 96) { pos = 96; dir = -1; }
      if (pos <= 0) { pos = 0; dir = 1; }
      cursor.style.left = `${pos}%`;
      this.rafId = requestAnimationFrame(anim);
    };
    this.rafId = requestAnimationFrame(anim);

    this.overlayEl.querySelector('#taxBribeBtn').onclick = () => {
      this.stopAnimations();
      const success = pos >= 36 && pos <= 62;
      if (success) soundFX.buy(); else soundFX.siren();
      this.dispatchAction({ type: 'TAX_BRIBE', success });
    };
    this.overlayEl.querySelector('#taxHonestBtn').onclick = () => {
      this.stopAnimations();
      this.dispatchAction({ type: 'TAX_HONEST' });
    };
    this.overlayEl.querySelector('#taxCaymanBtn').onclick = () => {
      this.stopAnimations();
      this.dispatchAction({ type: 'TAX_CAYMAN' });
    };
    const havenBtn = this.overlayEl.querySelector('#taxHavenBtn');
    if (havenBtn) {
      havenBtn.onclick = () => {
        this.stopAnimations();
        this.dispatchAction({ type: 'TAX_HAVEN' });
      };
    }
  }

  // === 3. MYSTERY BRIEFCASE ===
  renderBriefcase(state, player, pending) {
    if (pending.result) {
      if (pending.result.win) soundFX.buy(); else soundFX.rent();
      this.showModal(`
        <div class="minigame-badge case">💼 MYSTERY BRIEFCASE</div>
        <h2 class="modal-title">${escapeHtml(pending.result.title)}</h2>
        <p class="news-body">${escapeHtml(pending.result.desc)}</p>
        <div class="modal-actions"><button class="btn btn-primary" id="mgDone">Continue</button></div>
      `);
      this.overlayEl.querySelector('#mgDone').onclick = () => this.dispatchAction({ type: 'FINISH_MINIGAME' });
      return;
    }

    const freeGold = state.activeEvent?.id === 'HIGH_ROLLER';

    this.showModal(`
      <div class="minigame-badge case">💼 MYSTERY BRIEFCASE AUCTION</div>
      <h2 class="modal-title">Pick Your Briefcase!</h2>
      <p class="news-body">Three suspiciously heavy briefcases fell off an armored truck. Which one are you opening?</p>
      <div class="briefcase-grid">
        <button class="briefcase-card silver" data-case="SILVER">
          <span class="bc-icon">💼</span>
          <b>Silver Case</b>
          <small>Free · Safe Tech & Stocks</small>
        </button>
        <button class="briefcase-card gold" data-case="GOLD" ${!freeGold && player.cash < 400 ? 'disabled' : ''}>
          <span class="bc-icon">🧳</span>
          <b>Gold VIP Case</b>
          <small>${freeGold ? 'FREE (High-Roller!)' : '$400'} · Huge Jackpots or Lease</small>
        </button>
        <button class="briefcase-card duct" data-case="DUCT">
          <span class="bc-icon">📦</span>
          <b>Duct-Taped Case</b>
          <small>Free · Pure Chaos Inside</small>
        </button>
      </div>
    `);
    this.overlayEl.querySelectorAll('[data-case]').forEach((b) => {
      b.onclick = () => this.dispatchAction({ type: 'BRIEFCASE_PICK', caseType: b.dataset.case });
    });
  }

  // === 4. MEME COIN WHEEL ===
  renderMemecoin(state, player, pending) {
    if (pending.awaitingSectorPick) {
      const btns = Object.values(state.stocks)
        .map((s) => `<button class="chip-btn" style="border-color:${s.color}" data-vsec="${s.code}"><b>${s.code}</b> $${s.price}</button>`)
        .join('');
      this.showModal(`
        <div class="minigame-badge meme">🐦 VIRAL TWEET!</div>
        <h2 class="modal-title">Pick a Sector to Pump +22%!</h2>
        <div class="chip-row">${btns}</div>
      `);
      this.overlayEl.querySelectorAll('[data-vsec]').forEach((b) => {
        b.onclick = () => this.dispatchAction({ type: 'MEMECOIN_VIRAL_PICK', sector: b.dataset.vsec });
      });
      return;
    }

    if (pending.result) {
      if (pending.result.win) soundFX.jackpot(); else soundFX.explosion();
      this.showModal(`
        <div class="minigame-badge meme">🪙 MEME COIN WHEEL</div>
        <h2 class="modal-title">${escapeHtml(pending.result.title)}</h2>
        <p class="news-body">${escapeHtml(pending.result.desc)}</p>
        <div class="modal-actions"><button class="btn btn-primary" id="mgDone">Continue</button></div>
      `);
      this.overlayEl.querySelector('#mgDone').onclick = () => this.dispatchAction({ type: 'FINISH_MINIGAME' });
      return;
    }

    const slicesSvg = MEMECOIN_SLICES.map((sl, i) => {
      const a0 = (i * 45 - 90) * (Math.PI / 180);
      const a1 = ((i + 1) * 45 - 90) * (Math.PI / 180);
      const x1 = 100 + 92 * Math.cos(a0);
      const y1 = 100 + 92 * Math.sin(a0);
      const x2 = 100 + 92 * Math.cos(a1);
      const y2 = 100 + 92 * Math.sin(a1);
      const mid = i * 45 + 22.5;
      return `
        <path d="M100,100 L${x1},${y1} A92,92 0 0,1 ${x2},${y2} Z" fill="${sl.color}" stroke="#ffffff" stroke-width="2"/>
        <text x="100" y="30" text-anchor="middle" font-size="18" transform="rotate(${mid},100,100)">${sl.label.split(' ')[0]}</text>
      `;
    }).join('');

    this.showModal(`
      <div class="minigame-badge meme">🪙 MEME COIN RUG-PULL WHEEL</div>
      <h2 class="modal-title">Moon or Rug Pull?</h2>
      <div class="wheel-wrap">
        <div class="wheel-pointer">▼</div>
        <svg viewBox="0 0 200 200" class="meme-wheel-svg" id="memeWheelSvg">${slicesSvg}</svg>
      </div>
      <div class="modal-actions">
        <button class="btn btn-primary btn-lg" id="spinMemeBtn">🪙 SPIN THE WHEEL!</button>
      </div>
    `);

    const btn = this.overlayEl.querySelector('#spinMemeBtn');
    btn.onclick = () => {
      btn.disabled = true;
      soundFX.slotTick();
      const svg = this.overlayEl.querySelector('#memeWheelSvg');
      svg.style.transform = 'rotate(780deg)';
      setTimeout(() => this.dispatchAction({ type: 'MEMECOIN_SPIN' }), 550);
    };
  }

  // === 5. HACKER / SABOTAGE DEN ===
  renderHacker(state, player, pending) {
    if (pending.result) {
      soundFX.zap();
      this.showModal(`
        <div class="minigame-badge hacker">&gt;_ HACKER DEN</div>
        <h2 class="modal-title">${escapeHtml(pending.result.title)}</h2>
        <p class="news-body">${escapeHtml(pending.result.desc)}</p>
        <div class="modal-actions"><button class="btn btn-primary" id="mgDone">Continue</button></div>
      `);
      this.overlayEl.querySelector('#mgDone').onclick = () => this.dispatchAction({ type: 'FINISH_MINIGAME' });
      return;
    }

    const rivals = state.players.filter((p) => !p.bankrupt && p.id !== player.id);
    if (!rivals.some((r) => r.id === this.hackerTargetId)) {
      this.hackerTargetId = rivals[0]?.id || null;
    }
    const rivalBtns = rivals
      .map((r) => `<button class="chip-btn ${this.hackerTargetId === r.id ? 'active' : ''}" data-htgt="${r.id}">${r.avatar} ${escapeHtml(r.name)}</button>`)
      .join('');
    const secOptions = Object.values(SECTORS)
      .map((s) => `<option value="${s.code}" ${this.hackerSector === s.code ? 'selected' : ''}>${s.code} (${s.name})</option>`)
      .join('');

    const canAfford = player.cash >= 600 && rivals.length > 0;

    this.showModal(`
      <div class="minigame-badge hacker">&gt;_ DARKWEB SABOTAGE DEN</div>
      <h2 class="modal-title">Pay $600 to Prank a Rival</h2>
      <div class="bet-bar"><span>Target Rival:</span>${rivalBtns}</div>
      <div class="bet-bar"><span>Sector (for PR Scandal):</span><select id="hackerSecSel" class="select-sm">${secOptions}</select></div>
      <div class="hacker-grid">
        <button class="hack-btn" data-hack="PR_SCANDAL" ${canAfford ? '' : 'disabled'}><b>📰 PR Scandal</b><small>Sector -25% & halve target's rent</small></button>
        <button class="hack-btn" data-hack="INSIDER_HEIST" ${canAfford ? '' : 'disabled'}><b>🕵️ Insider Heist</b><small>Steal 2 shares from target</small></button>
        <button class="hack-btn" data-hack="GPS_SPOOF" ${canAfford ? '' : 'disabled'}><b>🛰️ GPS Spoof</b><small>Swap board positions with target</small></button>
        <button class="hack-btn" data-hack="DNS_DDOS" ${canAfford ? '' : 'disabled'}><b>⚡ DNS DDoS</b><small>Freeze rival company rent 2 turns</small></button>
      </div>
      <div class="modal-actions">
        <button class="btn btn-ghost" id="hackDeclineBtn">Stay Clean ($700 Firewall Fee)</button>
      </div>
    `);

    this.overlayEl.querySelectorAll('[data-htgt]').forEach((b) => {
      b.onclick = () => {
        this.hackerTargetId = b.dataset.htgt;
        this.renderHacker(state, player, pending);
      };
    });
    this.overlayEl.querySelector('#hackerSecSel').onchange = (e) => {
      this.hackerSector = e.target.value;
    };
    this.overlayEl.querySelectorAll('[data-hack]').forEach((b) => {
      b.onclick = () => {
        this.dispatchAction({
          type: 'HACKER_EXECUTE',
          hackType: b.dataset.hack,
          targetPlayerId: this.hackerTargetId,
          targetSector: this.hackerSector,
        });
      };
    });
    this.overlayEl.querySelector('#hackDeclineBtn').onclick = () => this.dispatchAction({ type: 'HACKER_DECLINE' });
  }

  // === 6. JAILBREAK DONUT-BRIBE ===
  renderDonutBribe(player) {
    this.stopAnimations();
    this.showModal(`
      <div class="minigame-badge tax">🍩 JAILBREAK DONUT-BRIBE</div>
      <h2 class="modal-title">Distract the Guard!</h2>
      <p class="news-body">Hit the green zone to toss the pink frosted donut cleanly onto the guard's desk and escape Jail free! Miss = $250 donut fine.</p>
      <div class="timing-box">
        <div class="timing-track">
          <div class="timing-sweet" style="left:40%;width:20%"></div>
          <div class="timing-cursor" id="donutCursor"></div>
        </div>
      </div>
      <div class="modal-actions">
        <button class="btn btn-pink btn-lg" id="tossDonutBtn">🍩 TOSS DONUT!</button>
        <button class="btn btn-ghost" id="cancelDonutBtn">Cancel</button>
      </div>
    `);

    const cursor = this.overlayEl.querySelector('#donutCursor');
    let pos = 0;
    let dir = 1;
    const anim = () => {
      pos += dir * 2.4;
      if (pos >= 96) { pos = 96; dir = -1; }
      if (pos <= 0) { pos = 0; dir = 1; }
      cursor.style.left = `${pos}%`;
      this.rafId = requestAnimationFrame(anim);
    };
    this.rafId = requestAnimationFrame(anim);

    this.overlayEl.querySelector('#tossDonutBtn').onclick = () => {
      this.stopAnimations();
      const success = pos >= 38 && pos <= 62;
      if (success) soundFX.buy(); else soundFX.siren();
      this.donutOpen = false;
      this.activeKey = null;
      this.dispatchAction({ type: 'JAIL_DONUT_ATTEMPT', success });
    };
    this.overlayEl.querySelector('#cancelDonutBtn').onclick = () => this.closeDonutModal();
  }
}
