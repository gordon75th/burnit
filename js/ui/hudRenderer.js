import { BOARD_SPACES, POWERUP_CARDS, SECTORS } from '../data/boardData.js';
import { getSpaceSvg } from '../data/brandLogos.js';
import { getPlayerStockValue } from '../engine/stockMarket.js';
import { escapeHtml } from './boardRenderer.js';

/**
 * Renders Side/Bottom HUD (Players, Stock Exchange w/ Sparklines, Portfolio & Power-Ups),
 * plus Deed Inspector, Trade Desk, Incoming Trade Offer, and Victory Podium modals.
 */
export class HudRenderer {
  constructor(els, engine, handlers) {
    this.els = els; // { hudBody, tabBtns, modalEl, confettiCanvas }
    this.engine = engine;
    this.handlers = handlers; // { onAction, onTradeOpen }
    this.activeTab = 'PLAYERS';
    this.selectedTradePartner = null;
    this.tradeDraft = null;
    this.bindTabs();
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

    if (this.activeTab === 'PLAYERS') {
      this.renderPlayersTab(state, curr);
    } else if (this.activeTab === 'STOCKS') {
      this.renderStocksTab(state, viewingPlayer, curr);
    } else if (this.activeTab === 'PORTFOLIO') {
      this.renderPortfolioTab(state, viewingPlayer, curr);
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

  renderPlayersTab(state, curr) {
    const html = state.players
      .map((p) => {
        const nw = this.engine.getPlayerNetWorth(p);
        const propCount = BOARD_SPACES.filter((s) => state.properties[s.id]?.ownerId === p.id).length;
        const stockVal = getPlayerStockValue(p, state.stocks);
        const isTurn = curr && curr.id === p.id && state.phase !== 'GAME_OVER';
        return `
          <div class="player-card ${isTurn ? 'is-turn' : ''} ${p.bankrupt ? 'is-bankrupt' : ''}" style="--pcolor:${p.color}">
            <div class="pc-top">
              <span class="pc-avatar" style="background:${p.color}">${p.avatar}</span>
              <div class="pc-meta">
                <div class="pc-name">${escapeHtml(p.name)} ${p.isBot ? '<span class="bot-tag">BOT</span>' : ''} ${p.inJail ? '<span class="jail-tag">JAIL</span>' : ''}</div>
                <div class="pc-sub">${propCount} Companies · Stocks $${stockVal.toLocaleString()}</div>
              </div>
              <div class="pc-cash">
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
      <div class="hud-list">${html}</div>
      <div class="hud-footer-actions">
        <button class="btn btn-ghost btn-sm" id="hudOpenTradeBtn" ${curr && !curr.isBot ? '' : 'disabled'}>🤝 Propose Trade</button>
      </div>
    `;
    this.els.hudBody.querySelector('#hudOpenTradeBtn')?.addEventListener('click', () => {
      this.showTradeComposer(state, curr);
    });
  }

  renderStocksTab(state, actor, curr) {
    const canTrade = actor && !actor.isBot && curr?.id === actor.id && (!state.pendingAction || state.pendingAction.type === 'DEBT_RESOLUTION');
    const cardsHtml = Object.values(state.stocks)
      .map((s) => {
        const owned = actor?.stocks?.[s.code] || 0;
        const deltaCls = s.lastDeltaPct > 0 ? 'up' : s.lastDeltaPct < 0 ? 'down' : 'flat';
        const sign = s.lastDeltaPct > 0 ? '+' : '';
        const spark = buildSparklineSvg(s.history, s.color);
        return `
          <div class="stock-row">
            <div class="sr-left">
              <div class="sr-head">
                <span class="sec-dot" style="background:${s.color}"></span>
                <b>${s.code}</b>
                <span class="sr-name">${s.name}</span>
              </div>
              <div class="sr-owned">Owned: <b>${owned}</b> ($${(owned * s.price).toLocaleString()})</div>
            </div>
            <div class="sr-spark">${spark}</div>
            <div class="sr-right">
              <div class="sr-price">$${s.price} <span class="delta ${deltaCls}">${sign}${s.lastDeltaPct}%</span></div>
              <div class="sr-btns">
                <button class="btn-xs btn-buy" data-sbuy="${s.code}" ${canTrade && actor.cash >= s.price ? '' : 'disabled'}>+1</button>
                <button class="btn-xs btn-sell" data-ssell="${s.code}" ${canTrade && owned > 0 ? '' : 'disabled'}>-1</button>
              </div>
            </div>
          </div>
        `;
      })
      .join('');

    this.els.hudBody.innerHTML = `
      <div class="hud-tip">Invest in any sector to earn <b>passive dividends</b> whenever rivals pay rent there!</div>
      <div class="stock-list">${cardsHtml}</div>
    `;

    this.els.hudBody.querySelectorAll('[data-sbuy]').forEach((b) => {
      b.onclick = () => this.handlers.onAction({ type: 'BUY_STOCK', sector: b.dataset.sbuy, shares: 1 });
    });
    this.els.hudBody.querySelectorAll('[data-ssell]').forEach((b) => {
      b.onclick = () => this.handlers.onAction({ type: 'SELL_STOCK', sector: b.dataset.ssell, shares: 1 });
    });
  }

  renderPortfolioTab(state, actor, curr) {
    if (!actor) return;
    const isMyTurn = !actor.isBot && curr?.id === actor.id && !state.pendingAction;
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
            return `
              <div class="prop-row">
                <span class="prop-dot" style="background:${s.color}"></span>
                <div class="prop-info" data-inspect="${s.id}">
                  <b>${escapeHtml(s.name)}</b>
                  <small>${lvlText}${pr.mortgaged ? ' · Mortgaged' : ''}</small>
                </div>
                <div class="prop-btns">
                  ${s.upgradeCost ? `<button class="btn-xs btn-buy" data-upg="${s.id}" ${canUpg ? '' : 'disabled'} title="Upgrade ($${s.upgradeCost})">▲</button>` : ''}
                  ${pr.level > 0 && isMyTurn ? `<button class="btn-xs btn-sell" data-dng="${s.id}" title="Sell Upgrade">▼</button>` : ''}
                  <button class="btn-xs btn-ghost" data-mort="${s.id}" ${isMyTurn || state.pendingAction?.type === 'DEBT_RESOLUTION' ? '' : 'disabled'}>${pr.mortgaged ? 'Unmort' : 'Mort'}</button>
                </div>
              </div>
            `;
          })
          .join('')
      : '<p class="empty-msg">No companies owned yet. Roll the dice and start acquiring!</p>';

    this.els.hudBody.innerHTML = `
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

    let bodyHtml = '';
    if (space.type === 'COMPANY') {
      const rows = ['Base Rent', '1 Branch ★', '2 Branches ★★', '3 Branches ★★★', '4 Branches ★★★★', 'Mega-HQ 🏢']
        .map((lbl, idx) => `<div class="deed-row ${prop?.level === idx ? 'active' : ''}"><span>${lbl}</span><b>$${space.rents[idx].toLocaleString()}</b></div>`)
        .join('');
      bodyHtml = `
        <div class="deed-table">${rows}</div>
        <p class="modal-sub">Sector: <b>${SECTORS[space.sector].name} (${space.sector})</b> · Upgrade Cost: <b>$${space.upgradeCost}</b></p>
      `;
    } else if (space.type === 'FINTECH') {
      bodyHtml = `
        <div class="deed-table">
          ${[1, 2, 3, 4].map((n, i) => `<div class="deed-row"><span>${n} Fintech Station${n > 1 ? 's' : ''}</span><b>$${space.rents[i].toLocaleString()}</b></div>`).join('')}
        </div>
      `;
    } else if (space.type === 'LOGISTICS') {
      bodyHtml = `<p class="news-body">Own 1 Logistics Hub: Rent = <b>60× Dice Roll</b>.<br>Own both DHL & FedEx: Rent = <b>160× Dice Roll</b>!</p>`;
    } else {
      bodyHtml = `<p class="news-body">${escapeHtml(space.subtitle || space.name)} — Special board space!</p>`;
    }

    this.openModal(`
      <div class="deed-banner" style="background:${space.color || '#1e293b'};color:${space.textColor || '#fff'}">
        <span>${escapeHtml(space.name)}</span>
        ${space.price ? `<b>$${space.price.toLocaleString()}</b>` : ''}
      </div>
      <div class="offer-logo">${getSpaceSvg(space)}</div>
      <p class="modal-sub">Owner: <b style="color:${owner ? owner.color : '#64748b'}">${owner ? `${owner.avatar} ${escapeHtml(owner.name)}` : 'Unowned'}</b></p>
      ${bodyHtml}
      <div class="modal-actions"><button class="btn btn-primary" id="closeDeedBtn">Close</button></div>
    `);
    this.els.modalEl.querySelector('#closeDeedBtn').onclick = () => this.closeModal();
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
            ${myProps.map((s) => `<label><input type="checkbox" class="tr-give-prop" value="${s.id}"> ${escapeHtml(s.name)}</label>`).join('') || '<small>No un-upgraded companies</small>'}
          </div>
        </div>
        <div class="trade-col">
          <h4>You Receive (${escapeHtml(partner.name)})</h4>
          <label class="field-lbl">Cash ($): <input type="number" id="trWantCash" value="0" min="0" max="${partner.cash}" step="100"></label>
          <div class="trade-checks">
            ${theirProps.map((s) => `<label><input type="checkbox" class="tr-want-prop" value="${s.id}"> ${escapeHtml(s.name)}</label>`).join('') || '<small>No un-upgraded companies</small>'}
          </div>
        </div>
      </div>
      <div class="modal-actions">
        <button class="btn btn-primary" id="sendTradeBtn">Send Offer</button>
        <button class="btn btn-ghost" id="cancelTradeBtn">Cancel</button>
      </div>
    `);

    this.els.modalEl.querySelector('#trPartner').onchange = (e) => {
      this.selectedTradePartner = e.target.value;
      this.showTradeComposer(state, actor);
    };
    this.els.modalEl.querySelector('#cancelTradeBtn').onclick = () => this.closeModal();
    this.els.modalEl.querySelector('#sendTradeBtn').onclick = () => {
      const giveProps = [...this.els.modalEl.querySelectorAll('.tr-give-prop:checked')].map((i) => Number(i.value));
      const wantProps = [...this.els.modalEl.querySelectorAll('.tr-want-prop:checked')].map((i) => Number(i.value));
      const giveCash = Number(this.els.modalEl.querySelector('#trGiveCash').value) || 0;
      const wantCash = Number(this.els.modalEl.querySelector('#trWantCash').value) || 0;
      this.closeModal();
      this.handlers.onAction({
        type: 'PROPOSE_TRADE',
        offer: { toPlayerId: partner.id, giveCash, wantCash, giveProps, wantProps, giveStocks: {}, wantStocks: {} },
      });
    };
  }

  showIncomingTradeModal(state, tr) {
    const from = state.players.find((p) => p.id === tr.fromId);
    const to = state.players.find((p) => p.id === tr.toId);
    const giveNames = tr.giveProps.map((id) => BOARD_SPACES[id]?.name).join(', ') || 'None';
    const wantNames = tr.wantProps.map((id) => BOARD_SPACES[id]?.name).join(', ') || 'None';
    this.openModal(`
      <h2 class="modal-title">🤝 Trade Offer for ${escapeHtml(to.name)}</h2>
      <p class="news-body"><b>${escapeHtml(from.name)}</b> offers:<br>
        <b>+$${tr.giveCash.toLocaleString()}</b> & Companies: <b>${escapeHtml(giveNames)}</b><br>
        in exchange for:<br>
        <b>$${tr.wantCash.toLocaleString()}</b> & Companies: <b>${escapeHtml(wantNames)}</b>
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
    this.els.modalEl.innerHTML = `<div class="modal-card">${html}</div>`;
    this.els.modalEl.classList.remove('hidden');
  }

  closeModal() {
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
