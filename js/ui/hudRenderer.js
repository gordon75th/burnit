import { BOARD_SPACES, POWERUP_CARDS, SECTORS } from '../data/boardData.js?v=4';
import { getSpaceSvg } from '../data/brandLogos.js?v=4';
import { getPlayerStockValue } from '../engine/stockMarket.js?v=4';
import { escapeHtml } from './boardRenderer.js?v=4';

/**
 * Renders Side/Bottom HUD (Players, Stock Exchange w/ Sparklines, Portfolio & Power-Ups),
 * plus Deed Inspector (with direct property actions), Trade Desk, Incoming Trade Offer, and Victory Podium modals.
 */
export class HudRenderer {
  constructor(els, engine, handlers) {
    this.els = els; // { hudBody, tabBtns, modalEl, confettiCanvas }
    this.engine = engine;
    this.handlers = handlers; // { onAction, onBackToLobby }
    this.activeTab = 'PLAYERS';
    this.selectedTradePartner = null;
    this.tradeDraft = null;
    this.lastCashByPlayer = new Map();
    this.lastGameId = null;
    this.openDeedSpaceId = null;
    this.bindTabs();
  }

  resetTracking() {
    this.lastCashByPlayer.clear();
    this.lastGameId = null;
    this.openDeedSpaceId = null;
  }

  bindTabs() {
    this.els.tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.hudTab;
        this.els.tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        this.render(this.engine.state, this.lastLocalId);
      });
    });
  }

  render(state, localPlayerId) {
    if (!state) return;
    this.lastLocalId = localPlayerId;
    const curr = state.players[state.currentPlayerIndex];
    const viewingPlayer =
      (localPlayerId && state.players.find((p) => p.id === localPlayerId)) ||
      (!curr?.isBot ? curr : state.players.find((p) => !p.isBot && !p.bankrupt) || curr);

    // Track cash deltas for animated cash pops
    const deltasByPlayer = new Map();
    if (this.lastGameId !== state.gameId) {
      this.lastGameId = state.gameId;
      this.lastCashByPlayer.clear();
      for (const p of state.players) this.lastCashByPlayer.set(p.id, p.cash);
    } else {
      for (const p of state.players) {
        const prev = this.lastCashByPlayer.get(p.id);
        if (typeof prev === 'number' && prev !== p.cash) {
          deltasByPlayer.set(p.id, p.cash - prev);
        }
        this.lastCashByPlayer.set(p.id, p.cash);
      }
    }

    const debtBannerHtml = this.buildDebtBannerHtml(state);

    if (this.activeTab === 'PLAYERS') {
      this.renderPlayersTab(state, curr, deltasByPlayer, debtBannerHtml);
    } else if (this.activeTab === 'STOCKS') {
      this.renderStocksTab(state, viewingPlayer, curr, debtBannerHtml);
    } else if (this.activeTab === 'PORTFOLIO') {
      this.renderPortfolioTab(state, viewingPlayer, curr, debtBannerHtml);
    }

    this.bindDebtBannerActions();

    // Refresh open Deed Inspector if still open (for local & online updates)
    if (this.openDeedSpaceId !== null && !this.els.modalEl.classList.contains('hidden')) {
      this.showDeedModal(state, this.openDeedSpaceId);
    }

    // Check for incoming trade targeted at a human player
    if (state.pendingTrade) {
      const target = state.players.find((p) => p.id === state.pendingTrade.toId);
      if (target && !target.isBot && (!localPlayerId || target.id === localPlayerId)) {
        this.showIncomingTradeModal(state, state.pendingTrade);
      }
    }

    if (state.phase === 'GAME_OVER') {
      this.showVictoryModal(state);
    }
  }

  buildDebtBannerHtml(state) {
    const pending = state.pendingAction;
    if (!pending || pending.type !== 'DEBT_RESOLUTION') return '';
    const debtor = state.players.find((p) => p.id === pending.playerId);
    if (!debtor || debtor.isBot || (this.lastLocalId && debtor.id !== this.lastLocalId)) return '';

    const owed = pending.amountOwed;
    const shortfall = Math.max(0, owed - debtor.cash);
    const hasStocks = Object.values(debtor.stocks || {}).some((n) => n > 0);
    const hasProps = BOARD_SPACES.some((s) => {
      const pr = state.properties[s.id];
      return pr && pr.ownerId === debtor.id && (!pr.mortgaged || pr.level > 0);
    });

    let actionBtnHtml = '';
    if (shortfall === 0) {
      actionBtnHtml = `<button class="btn btn-success btn-sm" id="debtResolveBtn">💸 Pay $${owed.toLocaleString()} Now</button>`;
    } else if (!hasStocks && !hasProps) {
      actionBtnHtml = `<button class="btn btn-danger btn-sm" id="debtResolveBtn">💀 Declare Bankruptcy</button>`;
    } else {
      actionBtnHtml = `<button class="btn btn-amber btn-sm" disabled>Raise $${shortfall.toLocaleString()} more</button>`;
    }

    return `
      <div class="debt-assistant-banner">
        <div class="dab-head">
          <b>⚠️ Cash Shortfall</b>
          <span>Owe $${owed.toLocaleString()} (${escapeHtml(pending.reason || 'Payment')})</span>
        </div>
        <div class="dab-stats">
          <span>Cash: <b>$${debtor.cash.toLocaleString()}</b></span>
          <span>${shortfall > 0 ? `<b class="text-danger">Short: $${shortfall.toLocaleString()}</b>` : `<b class="text-success">✅ Ready to pay!</b>`}</span>
        </div>
        <div class="dab-actions">
          ${shortfall > 0 && hasStocks ? `<button class="btn btn-ghost btn-xs" data-debt-tab="STOCKS">📈 Sell Stocks</button>` : ''}
          ${shortfall > 0 && hasProps ? `<button class="btn btn-ghost btn-xs" data-debt-tab="PORTFOLIO">💼 Mortgage</button>` : ''}
          ${actionBtnHtml}
        </div>
      </div>
    `;
  }

  bindDebtBannerActions() {
    this.els.hudBody.querySelectorAll('[data-debt-tab]').forEach((b) => {
      b.onclick = () => {
        this.activeTab = b.dataset.debtTab;
        this.els.tabBtns.forEach((btn) => btn.classList.toggle('active', btn.dataset.hudTab === this.activeTab));
        this.render(this.engine.state, this.lastLocalId);
      };
    });
    const resolveBtn = this.els.hudBody.querySelector('#debtResolveBtn');
    if (resolveBtn) {
      resolveBtn.onclick = () => this.handlers.onAction({ type: 'RESOLVE_DEBT' });
    }
  }

  renderPlayersTab(state, curr, deltasByPlayer = new Map(), debtBannerHtml = '') {
    const activePlayers = state.players.filter((p) => !p.bankrupt);
    const netWorths = activePlayers.map((p) => ({ id: p.id, nw: this.engine.getPlayerNetWorth(p) }));
    const maxNw = netWorths.length ? Math.max(...netWorths.map((x) => x.nw)) : 0;
    const minNw = netWorths.length ? Math.min(...netWorths.map((x) => x.nw)) : 0;
    const leaderId = maxNw > minNw ? netWorths.find((x) => x.nw === maxNw)?.id : null;

    const html = state.players
      .map((p) => {
        const nw = this.engine.getPlayerNetWorth(p);
        const propCount = BOARD_SPACES.filter((s) => state.properties[s.id]?.ownerId === p.id).length;
        const stockVal = getPlayerStockValue(p, state.stocks);
        const isTurn = curr && curr.id === p.id && state.phase !== 'GAME_OVER';
        const delta = deltasByPlayer.get(p.id) || 0;
        const flashCls = delta > 0 ? 'cash-flash-pos' : delta < 0 ? 'cash-flash-neg' : '';
        const deltaHtml = delta
          ? `<span class="cash-delta-pop ${delta > 0 ? 'pos' : 'neg'}">${delta > 0 ? '+' : '-'}$${Math.abs(delta).toLocaleString()}</span>`
          : '';
        return `
          <div class="player-card ${isTurn ? 'is-turn' : ''} ${p.bankrupt ? 'is-bankrupt' : ''} ${flashCls}" style="--pcolor:${p.color}">
            <div class="pc-top">
              <span class="pc-avatar" style="background:${p.color}">${p.avatar}</span>
              <div class="pc-meta">
                <div class="pc-name">${leaderId === p.id ? '<span title="Net Worth Leader">👑</span>' : ''}${escapeHtml(p.name)} ${p.isBot ? '<span class="bot-tag">BOT</span>' : ''} ${p.inJail ? '<span class="jail-tag">JAIL</span>' : ''}</div>
                <div class="pc-sub">${propCount} Companies · Stocks $${stockVal.toLocaleString()}</div>
              </div>
              <div class="pc-cash">
                ${deltaHtml}
                <b>$${p.cash.toLocaleString()}</b>
                <small>NW: $${nw.toLocaleString()}</small>
              </div>
            </div>
            ${p.cards.length ? `<div class="pc-cards">${p.cards.map((cid) => `<span class="mini-card-pill" title="${escapeHtml(POWERUP_CARDS[cid].name)}">${POWERUP_CARDS[cid].icon}</span>`).join('')}</div>` : ''}
          </div>
        `;
      })
      .join('');

    this.els.hudBody.innerHTML = `
      ${debtBannerHtml}
      <div class="hud-list">${html}</div>
      <div class="hud-footer-actions">
        <button class="btn btn-ghost btn-sm" id="hudOpenTradeBtn" ${curr && !curr.isBot && (!this.lastLocalId || curr.id === this.lastLocalId) && !state.pendingAction ? '' : 'disabled'}>🤝 Propose Trade</button>
      </div>
    `;
    this.els.hudBody.querySelector('#hudOpenTradeBtn')?.addEventListener('click', () => {
      this.showTradeComposer(state, curr);
    });
  }

  renderStocksTab(state, actor, curr, debtBannerHtml = '') {
    const canTrade = actor && !actor.isBot && curr?.id === actor.id && (!state.pendingAction || state.pendingAction.type === 'DEBT_RESOLUTION');
    const cardsHtml = Object.values(state.stocks)
      .map((s) => {
        const owned = actor?.stocks?.[s.code] || 0;
        const deltaCls = s.lastDeltaPct > 0 ? 'up' : s.lastDeltaPct < 0 ? 'down' : 'flat';
        const sign = s.lastDeltaPct > 0 ? '+' : '';
        const spark = buildSparklineSvg(s.history, s.color);

        const secOwners = BOARD_SPACES.filter((sp) => sp.sector === s.code)
          .map((sp) => {
            const oid = state.properties[sp.id]?.ownerId;
            const op = oid ? state.players.find((p) => p.id === oid) : null;
            return op
              ? `<span class="sec-owner-dot" style="background:${op.color}" title="${escapeHtml(op.name)} owns ${escapeHtml(sp.name)}"></span>`
              : `<span class="sec-owner-dot empty" title="${escapeHtml(sp.name)} (Unowned)"></span>`;
          })
          .join('');

        return `
          <div class="stock-row">
            <div class="sr-left">
              <div class="sr-head">
                <span class="sec-dot" style="background:${s.color}"></span>
                <b>${s.code}</b>
                <span class="sr-name">${s.name}</span>
              </div>
              <div class="sr-owned">
                Owned: <b>${owned}</b> ($${(owned * s.price).toLocaleString()})
                <span class="sector-owners" title="Company ownership in ${s.name}">${secOwners}</span>
              </div>
            </div>
            <div class="sr-spark">${spark}</div>
            <div class="sr-right">
              <div class="sr-price">$${s.price} <span class="delta ${deltaCls}">${sign}${s.lastDeltaPct}%</span></div>
              <div class="sr-btns">
                <button class="btn-xs btn-buy" data-sbuy="${s.code}" data-shares="1" ${canTrade && actor.cash >= s.price ? '' : 'disabled'}>+1</button>
                <button class="btn-xs btn-buy" data-sbuy="${s.code}" data-shares="5" ${canTrade && actor.cash >= s.price * 5 ? '' : 'disabled'}>+5</button>
                <button class="btn-xs btn-sell" data-ssell="${s.code}" data-shares="1" ${canTrade && owned > 0 ? '' : 'disabled'}>-1</button>
                <button class="btn-xs btn-sell" data-ssell="${s.code}" data-shares="${owned}" ${canTrade && owned > 1 ? '' : 'disabled'}>All</button>
              </div>
            </div>
          </div>
        `;
      })
      .join('');

    this.els.hudBody.innerHTML = `
      ${debtBannerHtml}
      <div class="hud-tip">Invest in any sector to earn <b>passive dividends</b> whenever rivals pay rent there! Dots show company owners.</div>
      <div class="stock-list">${cardsHtml}</div>
    `;

    this.els.hudBody.querySelectorAll('[data-sbuy]').forEach((b) => {
      b.onclick = () => this.handlers.onAction({ type: 'BUY_STOCK', sector: b.dataset.sbuy, shares: Number(b.dataset.shares) || 1 });
    });
    this.els.hudBody.querySelectorAll('[data-ssell]').forEach((b) => {
      b.onclick = () => this.handlers.onAction({ type: 'SELL_STOCK', sector: b.dataset.ssell, shares: Number(b.dataset.shares) || 1 });
    });
  }

  renderPortfolioTab(state, actor, curr, debtBannerHtml = '') {
    if (!actor) return;
    const isMyTurn = !actor.isBot && curr?.id === actor.id && !state.pendingAction;
    const isDebtTurn = !actor.isBot && curr?.id === actor.id && state.pendingAction?.type === 'DEBT_RESOLUTION';
    const ownedSpaces = BOARD_SPACES.filter((s) => state.properties[s.id]?.ownerId === actor.id);

    const cardsHtml = actor.cards.length
      ? actor.cards
          .map((cid, i) => {
            const c = POWERUP_CARDS[cid];
            const usable = isMyTurn && ['INSIDER_PUMP', 'SHORT_ATTACK', 'HOSTILE_TAKEOVER'].includes(cid);
            return `
              <div class="powerup-card" style="border-left-color:${c.color}">
                <div class="pu-top"><span>${c.icon} <b>${c.name}</b></span>
                  ${usable ? `<button class="btn btn-primary btn-xs" data-usecard="${cid}" data-cidx="${i}">Use</button>` : `<span class="pu-passive">Auto</span>`}
                </div>
                <p>${c.description}</p>
              </div>
            `;
          })
          .join('')
      : '<p class="empty-msg">No Power-Up cards yet. Draw <b>?</b> Breaking News or win Casino jackpots!</p>';

    const propsHtml = ownedSpaces.length
      ? ownedSpaces
          .map((s) => {
            const pr = state.properties[s.id];
            const canUpg = isMyTurn && this.engine.canUpgradeProperty(actor.id, s.id);
            const lvlText = pr.level === 5 ? 'Mega-HQ 🏢' : pr.level > 0 ? `${pr.level}★` : 'Base';
            const canMort = (isMyTurn && (!pr.mortgaged ? pr.level === 0 : actor.cash >= Math.round(s.price * 0.55))) || (isDebtTurn && !pr.mortgaged && pr.level === 0);
            return `
              <div class="prop-row">
                <span class="prop-dot" style="background:${s.color}"></span>
                <div class="prop-info" data-inspect="${s.id}">
                  <b>${escapeHtml(s.name)}</b>
                  <small>${lvlText}${pr.mortgaged ? ' · Mortgaged' : ''}</small>
                </div>
                <div class="prop-btns">
                  ${s.upgradeCost ? `<button class="btn-xs btn-buy" data-upg="${s.id}" ${canUpg ? '' : 'disabled'} title="Upgrade ($${s.upgradeCost})">▲</button>` : ''}
                  ${pr.level > 0 && (isMyTurn || isDebtTurn) ? `<button class="btn-xs btn-sell" data-dng="${s.id}" title="Sell Upgrade">▼</button>` : ''}
                  <button class="btn-xs btn-ghost" data-mort="${s.id}" ${canMort ? '' : 'disabled'}>${pr.mortgaged ? 'Unmort' : 'Mort'}</button>
                </div>
              </div>
            `;
          })
          .join('')
      : '<p class="empty-msg">No companies owned yet. Roll the dice and start acquiring!</p>';

    this.els.hudBody.innerHTML = `
      ${debtBannerHtml}
      <h4 class="hud-subhead">Corporate Power-Up Cards</h4>
      <div class="pu-list">${cardsHtml}</div>
      <h4 class="hud-subhead">Your Companies (${ownedSpaces.length})</h4>
      <div class="prop-list">${propsHtml}</div>
    `;

    this.els.hudBody.querySelectorAll('[data-upg]').forEach((b) => {
      b.onclick = () => this.handlers.onAction({ type: 'UPGRADE_PROPERTY', spaceId: Number(b.dataset.upg) });
    });
    this.els.hudBody.querySelectorAll('[data-dng]').forEach((b) => {
      b.onclick = () => this.handlers.onAction({ type: 'DOWNGRADE_PROPERTY', spaceId: Number(b.dataset.dng) });
    });
    this.els.hudBody.querySelectorAll('[data-mort]').forEach((b) => {
      b.onclick = () => this.handlers.onAction({ type: 'MORTGAGE_PROPERTY', spaceId: Number(b.dataset.mort) });
    });
    this.els.hudBody.querySelectorAll('[data-inspect]').forEach((el) => {
      el.onclick = () => this.showDeedModal(state, Number(el.dataset.inspect));
    });
    this.els.hudBody.querySelectorAll('[data-usecard]').forEach((b) => {
      b.onclick = () => this.showPowerUpTargetModal(state, actor, b.dataset.usecard);
    });
  }

  showDeedModal(state, spaceId) {
    const space = BOARD_SPACES[spaceId];
    const prop = state.properties[spaceId];
    const owner = prop?.ownerId ? state.players.find((p) => p.id === prop.ownerId) : null;
    const curr = state.players[state.currentPlayerIndex];
    const viewingPlayer =
      (this.lastLocalId && state.players.find((p) => p.id === this.lastLocalId)) ||
      (!curr?.isBot ? curr : state.players.find((p) => !p.isBot && !p.bankrupt) || curr);

    let bodyHtml = '';
    if (space.type === 'COMPANY') {
      const hasMonopoly = owner && this.engine.ownsFullSector(owner.id, space.sector);
      const rows = ['Base Rent', '1 Branch ★', '2 Branches ★★', '3 Branches ★★★', '4 Branches ★★★★', 'Mega-HQ 🏢']
        .map((lbl, idx) => {
          const val = idx === 0 && hasMonopoly ? space.rents[0] * 2 : space.rents[idx];
          return `<div class="deed-row ${prop?.level === idx ? 'active' : ''}"><span>${lbl}${idx === 0 && hasMonopoly ? ' (2× Monopoly)' : ''}</span><b>$${val.toLocaleString()}</b></div>`;
        })
        .join('');
      bodyHtml = `
        <div class="deed-table">${rows}</div>
        <p class="modal-sub">Sector: <b>${SECTORS[space.sector].name} (${space.sector})</b> · Upgrade Cost: <b>$${space.upgradeCost.toLocaleString()}</b></p>
      `;
    } else if (space.type === 'FINTECH') {
      const ownedCount = owner
        ? BOARD_SPACES.filter((s) => s.type === 'FINTECH' && state.properties[s.id]?.ownerId === owner.id && !state.properties[s.id]?.mortgaged).length
        : 0;
      bodyHtml = `
        <div class="deed-table">
          ${[1, 2, 3, 4].map((n, i) => `<div class="deed-row ${ownedCount === n ? 'active' : ''}"><span>${n} Fintech Station${n > 1 ? 's' : ''}</span><b>$${space.rents[i].toLocaleString()}</b></div>`).join('')}
        </div>
      `;
    } else if (space.type === 'LOGISTICS') {
      bodyHtml = `<p class="news-body">Own 1 Logistics Hub: Rent = <b>60× Dice Roll</b>.<br>Own both DHL &amp; FedEx: Rent = <b>160× Dice Roll</b>!</p>`;
    } else {
      bodyHtml = `<p class="news-body">${escapeHtml(space.subtitle || space.name)} — Special board space!</p>`;
    }

    const statusBadges = [];
    if (prop?.mortgaged) statusBadges.push('<span class="deed-status-pill mort">MORTGAGED</span>');
    if (prop?.frozenTurns > 0) statusBadges.push(`<span class="deed-status-pill frozen">❄️ DDoS Frozen (${prop.frozenTurns}r)</span>`);

    const isOwnerTurn = owner && viewingPlayer && owner.id === viewingPlayer.id && !viewingPlayer.isBot && curr?.id === viewingPlayer.id;
    const canManageNormal = isOwnerTurn && !state.pendingAction;
    const canLiquidateDebt = isOwnerTurn && state.pendingAction?.type === 'DEBT_RESOLUTION';

    let manageHtml = '';
    if (canManageNormal || canLiquidateDebt) {
      const btns = [];
      if (canManageNormal && space.upgradeCost && prop.level < 5) {
        const canUpg = this.engine.canUpgradeProperty(owner.id, spaceId);
        btns.push(`<button class="btn btn-success btn-sm" id="deedUpgBtn" ${canUpg ? '' : 'disabled'}>▲ Upgrade ($${space.upgradeCost.toLocaleString()})</button>`);
      }
      if (prop.level > 0) {
        const refund = Math.round(space.upgradeCost * 0.5);
        btns.push(`<button class="btn btn-amber btn-sm" id="deedDngBtn">▼ Sell Upgrade (+$${refund.toLocaleString()})</button>`);
      }
      if (!prop.mortgaged) {
        const mortVal = Math.round(space.price * 0.5);
        btns.push(`<button class="btn btn-ghost btn-sm" id="deedMortBtn" ${prop.level > 0 ? 'disabled title="Sell upgrades before mortgaging"' : ''}>🏦 Mortgage (+$${mortVal.toLocaleString()})</button>`);
      } else if (canManageNormal) {
        const unmortCost = Math.round(space.price * 0.55);
        btns.push(`<button class="btn btn-primary btn-sm" id="deedMortBtn" ${owner.cash < unmortCost ? 'disabled' : ''}>🔓 Unmortgage (-$${unmortCost.toLocaleString()})</button>`);
      }
      if (btns.length) manageHtml = `<div class="deed-manage-bar">${btns.join('')}</div>`;
    }

    this.openModal(`
      <div class="deed-banner" style="background:${space.color || '#1e293b'};color:${space.textColor || '#fff'}">
        <span>${escapeHtml(space.name)}</span>
        ${space.price ? `<b>$${space.price.toLocaleString()}</b>` : ''}
      </div>
      <div class="offer-logo">${getSpaceSvg(space)}</div>
      <p class="modal-sub">Owner: <b style="color:${owner ? owner.color : '#64748b'}">${owner ? `${owner.avatar} ${escapeHtml(owner.name)}` : 'Unowned'}</b> ${statusBadges.join(' ')}</p>
      ${bodyHtml}
      ${manageHtml}
      <div class="modal-actions"><button class="btn btn-primary" id="closeDeedBtn">Close</button></div>
    `);
    this.openDeedSpaceId = spaceId;

    this.els.modalEl.querySelector('#closeDeedBtn').onclick = () => this.closeModal();
    this.els.modalEl.querySelector('#deedUpgBtn')?.addEventListener('click', () => {
      this.handlers.onAction({ type: 'UPGRADE_PROPERTY', spaceId });
    });
    this.els.modalEl.querySelector('#deedDngBtn')?.addEventListener('click', () => {
      this.handlers.onAction({ type: 'DOWNGRADE_PROPERTY', spaceId });
    });
    this.els.modalEl.querySelector('#deedMortBtn')?.addEventListener('click', () => {
      this.handlers.onAction({ type: 'MORTGAGE_PROPERTY', spaceId });
    });
  }

  showPowerUpTargetModal(state, actor, cardId) {
    const card = POWERUP_CARDS[cardId];
    if (cardId === 'INSIDER_PUMP' || cardId === 'SHORT_ATTACK') {
      const btns = Object.values(state.stocks)
        .map((s) => `<button class="chip-btn" style="border-color:${s.color}" data-psec="${s.code}"><b>${s.code}</b> $${s.price}</button>`)
        .join('');
      this.openModal(`
        <h2 class="modal-title">${card.icon} ${card.name}</h2>
        <p class="news-body">${card.description}</p>
        <div class="chip-row">${btns}</div>
        <div class="modal-actions"><button class="btn btn-ghost" id="cancelPu">Cancel</button></div>
      `);
      this.els.modalEl.querySelectorAll('[data-psec]').forEach((b) => {
        b.onclick = () => {
          this.closeModal();
          this.handlers.onAction({ type: 'USE_POWERUP', cardId, sector: b.dataset.psec });
        };
      });
      this.els.modalEl.querySelector('#cancelPu').onclick = () => this.closeModal();
    } else if (cardId === 'HOSTILE_TAKEOVER') {
      const targets = BOARD_SPACES.filter((s) => {
        const pr = state.properties[s.id];
        return pr && pr.ownerId && pr.ownerId !== actor.id && !pr.mortgaged && pr.level <= 2;
      });
      const listHtml = targets.length
        ? targets
            .map((s) => {
              const shares = s.sector ? (actor.stocks[s.sector] || 0) : 0;
              const cost = Math.round(s.price * (shares >= 3 ? 1.2 : 1.4));
              return `<button class="chip-btn" data-htspace="${s.id}" ${actor.cash < cost ? 'disabled' : ''}>${escapeHtml(s.name)} — $${cost.toLocaleString()}</button>`;
            })
            .join('')
        : '<p class="news-body">No eligible rival companies right now (must be unmortgaged with ≤2 upgrades).</p>';
      this.openModal(`
        <h2 class="modal-title">🦈 Hostile Takeover</h2>
        <p class="news-body">${card.description}</p>
        <div class="chip-row">${listHtml}</div>
        <div class="modal-actions"><button class="btn btn-ghost" id="cancelPu">Cancel</button></div>
      `);
      this.els.modalEl.querySelectorAll('[data-htspace]').forEach((b) => {
        b.onclick = () => {
          this.closeModal();
          this.handlers.onAction({ type: 'USE_POWERUP', cardId, spaceId: Number(b.dataset.htspace) });
        };
      });
      this.els.modalEl.querySelector('#cancelPu').onclick = () => this.closeModal();
    }
  }

  showTradeComposer(state, actor) {
    const partners = state.players.filter((p) => !p.bankrupt && p.id !== actor.id);
    if (!partners.length) return;
    const partner = partners.find((p) => p.id === this.selectedTradePartner) || partners[0];
    this.selectedTradePartner = partner.id;

    const myProps = BOARD_SPACES.filter((s) => state.properties[s.id]?.ownerId === actor.id && state.properties[s.id].level === 0);
    const theirProps = BOARD_SPACES.filter((s) => state.properties[s.id]?.ownerId === partner.id && state.properties[s.id].level === 0);
    const myStocks = Object.entries(actor.stocks || {}).filter(([, c]) => c > 0);
    const theirStocks = Object.entries(partner.stocks || {}).filter(([, c]) => c > 0);

    const partnerOpts = partners
      .map((p) => `<option value="${p.id}" ${p.id === partner.id ? 'selected' : ''}>${p.avatar} ${escapeHtml(p.name)} ($${p.cash.toLocaleString()})</option>`)
      .join('');

    this.openModal(`
      <h2 class="modal-title">🤝 Corporate Trade Desk</h2>
      <div class="bet-bar"><span>Partner:</span><select id="trPartner" class="select-sm">${partnerOpts}</select></div>
      <div class="trade-grid">
        <div class="trade-col">
          <h4>You Give (${escapeHtml(actor.name)})</h4>
          <label class="field-lbl">Cash ($): <input type="number" id="trGiveCash" value="0" min="0" max="${actor.cash}" step="100"></label>
          <div class="trade-checks">
            ${myProps.map((s) => `<label><input type="checkbox" class="tr-give-prop" value="${s.id}"> ${escapeHtml(s.name)} <small>($${s.price})</small></label>`).join('') || '<small>No un-upgraded companies</small>'}
          </div>
          ${myStocks.length ? `<div class="trade-stocks">${myStocks.map(([sec, cnt]) => `<label class="tr-stock-row"><span><b>${sec}</b> (${cnt} @ $${state.stocks[sec]?.price})</span><input type="number" class="tr-give-stock" data-sec="${sec}" value="0" min="0" max="${cnt}"></label>`).join('')}</div>` : ''}
        </div>
        <div class="trade-col">
          <h4>You Receive (${escapeHtml(partner.name)})</h4>
          <label class="field-lbl">Cash ($): <input type="number" id="trWantCash" value="0" min="0" max="${partner.cash}" step="100"></label>
          <div class="trade-checks">
            ${theirProps.map((s) => `<label><input type="checkbox" class="tr-want-prop" value="${s.id}"> ${escapeHtml(s.name)} <small>($${s.price})</small></label>`).join('') || '<small>No un-upgraded companies</small>'}
          </div>
          ${theirStocks.length ? `<div class="trade-stocks">${theirStocks.map(([sec, cnt]) => `<label class="tr-stock-row"><span><b>${sec}</b> (${cnt} @ $${state.stocks[sec]?.price})</span><input type="number" class="tr-want-stock" data-sec="${sec}" value="0" min="0" max="${cnt}"></label>`).join('')}</div>` : ''}
        </div>
      </div>
      <div class="trade-val-bar" id="tradeValBar">Value Offered: <b>$0</b> · Value Requested: <b>$0</b></div>
      <div class="modal-actions">
        <button class="btn btn-primary" id="sendTradeBtn">Send Offer</button>
        <button class="btn btn-ghost" id="cancelTradeBtn">Cancel</button>
      </div>
    `);

    const updateTradeValBar = () => {
      let giveVal = Math.max(0, Number(this.els.modalEl.querySelector('#trGiveCash').value) || 0);
      let wantVal = Math.max(0, Number(this.els.modalEl.querySelector('#trWantCash').value) || 0);
      this.els.modalEl.querySelectorAll('.tr-give-prop:checked').forEach((el) => { giveVal += BOARD_SPACES[Number(el.value)]?.price || 0; });
      this.els.modalEl.querySelectorAll('.tr-want-prop:checked').forEach((el) => { wantVal += BOARD_SPACES[Number(el.value)]?.price || 0; });
      this.els.modalEl.querySelectorAll('.tr-give-stock').forEach((el) => {
        const cnt = Math.max(0, Math.min(Number(el.max), Number(el.value) || 0));
        giveVal += cnt * (state.stocks[el.dataset.sec]?.price || 0);
      });
      this.els.modalEl.querySelectorAll('.tr-want-stock').forEach((el) => {
        const cnt = Math.max(0, Math.min(Number(el.max), Number(el.value) || 0));
        wantVal += cnt * (state.stocks[el.dataset.sec]?.price || 0);
      });
      this.els.modalEl.querySelector('#tradeValBar').innerHTML = `Value Offered: <b>$${giveVal.toLocaleString()}</b> · Value Requested: <b>$${wantVal.toLocaleString()}</b>`;
    };

    this.els.modalEl.querySelectorAll('input').forEach((inp) => inp.addEventListener('input', updateTradeValBar));
    this.els.modalEl.querySelector('#trPartner').onchange = (e) => {
      this.selectedTradePartner = e.target.value;
      this.showTradeComposer(state, actor);
    };
    this.els.modalEl.querySelector('#cancelTradeBtn').onclick = () => this.closeModal();
    this.els.modalEl.querySelector('#sendTradeBtn').onclick = () => {
      const giveProps = [...this.els.modalEl.querySelectorAll('.tr-give-prop:checked')].map((i) => Number(i.value));
      const wantProps = [...this.els.modalEl.querySelectorAll('.tr-want-prop:checked')].map((i) => Number(i.value));
      const giveCash = Math.max(0, Number(this.els.modalEl.querySelector('#trGiveCash').value) || 0);
      const wantCash = Math.max(0, Number(this.els.modalEl.querySelector('#trWantCash').value) || 0);
      const giveStocks = {};
      const wantStocks = {};
      this.els.modalEl.querySelectorAll('.tr-give-stock').forEach((el) => {
        const cnt = Math.max(0, Math.min(Number(el.max), Math.floor(Number(el.value) || 0)));
        if (cnt > 0) giveStocks[el.dataset.sec] = cnt;
      });
      this.els.modalEl.querySelectorAll('.tr-want-stock').forEach((el) => {
        const cnt = Math.max(0, Math.min(Number(el.max), Math.floor(Number(el.value) || 0)));
        if (cnt > 0) wantStocks[el.dataset.sec] = cnt;
      });
      this.closeModal();
      this.handlers.onAction({
        type: 'PROPOSE_TRADE',
        offer: { toPlayerId: partner.id, giveCash, wantCash, giveProps, wantProps, giveStocks, wantStocks },
      });
    };
  }

  showIncomingTradeModal(state, tr) {
    const from = state.players.find((p) => p.id === tr.fromId);
    const to = state.players.find((p) => p.id === tr.toId);
    const giveNames = tr.giveProps.map((id) => BOARD_SPACES[id]?.name).join(', ') || 'None';
    const wantNames = tr.wantProps.map((id) => BOARD_SPACES[id]?.name).join(', ') || 'None';
    const giveStocks = Object.entries(tr.giveStocks || {}).filter(([, c]) => c > 0).map(([s, c]) => `${c} ${s}`).join(', ') || 'None';
    const wantStocks = Object.entries(tr.wantStocks || {}).filter(([, c]) => c > 0).map(([s, c]) => `${c} ${s}`).join(', ') || 'None';
    this.openModal(`
      <h2 class="modal-title">🤝 Trade Offer for ${escapeHtml(to.name)}</h2>
      <p class="news-body"><b>${escapeHtml(from.name)}</b> offers:<br>
        <b>+$${tr.giveCash.toLocaleString()}</b> · Companies: <b>${escapeHtml(giveNames)}</b> · Stocks: <b>${escapeHtml(giveStocks)}</b><br>
        in exchange for:<br>
        <b>$${tr.wantCash.toLocaleString()}</b> · Companies: <b>${escapeHtml(wantNames)}</b> · Stocks: <b>${escapeHtml(wantStocks)}</b>
      </p>
      <div class="modal-actions">
        <button class="btn btn-success" id="accTradeBtn">Accept Trade</button>
        <button class="btn btn-danger" id="decTradeBtn">Decline</button>
      </div>
    `);
    this.els.modalEl.querySelector('#accTradeBtn').onclick = () => {
      this.closeModal();
      this.handlers.onAction({ type: 'TRADE_RESPOND', accept: true }, to.id);
    };
    this.els.modalEl.querySelector('#decTradeBtn').onclick = () => {
      this.closeModal();
      this.handlers.onAction({ type: 'TRADE_RESPOND', accept: false }, to.id);
    };
  }

  showVictoryModal(state) {
    const rows = state.rankings
      .map((r, i) => `
        <div class="podium-row ${i === 0 ? 'first' : ''}">
          <span>#${i + 1} ${r.avatar} <b style="color:${r.color}">${escapeHtml(r.name)}</b></span>
          <b>${r.bankrupt ? 'BANKRUPT' : `$${r.netWorth.toLocaleString()}`}</b>
        </div>
      `)
      .join('');
    this.openModal(`
      <div class="casino-header">🏆 MATCH COMPLETE</div>
      <h2 class="modal-title">${escapeHtml(state.rankings[0]?.name || 'Winner')} Takes the Crown!</h2>
      <div class="podium-list">${rows}</div>
      <div class="modal-actions">
        <button class="btn btn-primary" id="backLobbyBtn">Back to Lobby</button>
      </div>
    `);
    this.els.modalEl.querySelector('#backLobbyBtn').onclick = () => {
      this.closeModal();
      this.handlers.onBackToLobby?.();
    };
    this.launchConfetti();
  }

  launchConfetti() {
    const canvas = this.els.confettiCanvas;
    if (!canvas) return;
    canvas.classList.remove('hidden');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const ctx = canvas.getContext('2d');
    const pieces = Array.from({ length: 90 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * -canvas.height,
      w: 6 + Math.random() * 8,
      h: 8 + Math.random() * 10,
      vy: 2 + Math.random() * 4,
      vx: -1.5 + Math.random() * 3,
      color: ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'][Math.floor(Math.random() * 6)],
    }));
    let frames = 0;
    const step = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.w, p.h);
      }
      frames++;
      if (frames < 180) requestAnimationFrame(step);
      else canvas.classList.add('hidden');
    };
    requestAnimationFrame(step);
  }

  openModal(html) {
    this.openDeedSpaceId = null;
    this.els.modalEl.innerHTML = `<div class="modal-card">${html}</div>`;
    this.els.modalEl.classList.remove('hidden');
  }

  closeModal() {
    this.openDeedSpaceId = null;
    this.els.modalEl.classList.add('hidden');
    this.els.modalEl.innerHTML = '';
  }
}

function buildSparklineSvg(history, color) {
  const pts = history && history.length > 1 ? history : [100, 100];
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = Math.max(10, max - min);
  const coords = pts
    .map((v, i) => {
      const x = (i / (pts.length - 1)) * 68 + 2;
      const y = 22 - ((v - min) / span) * 18;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return `<svg viewBox="0 0 72 26" class="spark-svg"><polyline fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${coords}"/></svg>`;
}
