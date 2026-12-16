import { BOARD_SPACES, getGridPosition, POWERUP_CARDS } from '../data/boardData.js';
import { getSpaceSvg } from '../data/brandLogos.js';

/**
 * Renders the 13x13 MegaCorp Monopoly board with protruding outer price tabs,
 * center activity log, inline dice + action controls, and live stock ticker.
 */
export class BoardRenderer {
  constructor(boardEl, engine, handlers) {
    this.boardEl = boardEl;
    this.engine = engine;
    this.handlers = handlers; // { onTileClick, onAction, onTradeClick }
    this.tileEls = new Map();
    this.centerEl = null;
    this.built = false;
  }

  buildSkeleton() {
    this.boardEl.innerHTML = '';
    this.tileEls.clear();

    for (const space of BOARD_SPACES) {
      const pos = getGridPosition(space.id);
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = `board-tile side-${space.side} type-${space.type.toLowerCase()}`;
      tile.style.gridRow = pos.row;
      tile.style.gridColumn = pos.col;
      tile.dataset.spaceId = space.id;

      // Protruding colored price tab for purchasable properties
      let tabHtml = '';
      if (space.price) {
        tabHtml = `<span class="price-tab" style="background:${space.color};color:${space.textColor}">$${space.price.toLocaleString()}</span>`;
      }

      const svg = getSpaceSvg(space);
      const labelHtml =
        space.type === 'COMPANY' || space.type === 'FINTECH' || space.type === 'LOGISTICS' || space.type === 'NEWS'
          ? ''
          : `<span class="tile-subtitle">${space.subtitle || space.name}</span>`;

      tile.innerHTML = `
        ${tabHtml}
        <div class="tile-inner">
          <div class="tile-logo">${svg}</div>
          ${labelHtml}
          <div class="tile-upgrades" data-upgrades="${space.id}"></div>
          <div class="tile-owner-bar" data-owner="${space.id}"></div>
          <div class="tile-status-badge" data-badge="${space.id}"></div>
          <div class="tile-tokens" data-tokens="${space.id}"></div>
        </div>
      `;

      tile.addEventListener('click', () => {
        this.handlers.onTileClick?.(space.id);
      });

      this.boardEl.appendChild(tile);
      this.tileEls.set(space.id, tile);
    }

    // Center hub (rows 2..12, cols 2..12)
    const center = document.createElement('div');
    center.className = 'board-center';
    center.innerHTML = `
      <div class="board-watermark">MEGACORP</div>
      <div class="center-ticker-bar" id="centerTicker"></div>
      <div class="center-log-box" id="centerLogBox"></div>
      <div class="center-controls" id="centerControls"></div>
    `;
    this.boardEl.appendChild(center);
    this.centerEl = center;
    this.built = true;
  }

  render(state, localPlayerId, isHostOrLocal) {
    if (!state) return;
    if (!this.built) this.buildSkeleton();

    // Update each tile's ownership, upgrades, badges, and player tokens
    const tokensBySpace = new Map();
    for (const p of state.players) {
      if (p.bankrupt) continue;
      if (!tokensBySpace.has(p.pos)) tokensBySpace.set(p.pos, []);
      tokensBySpace.get(p.pos).push(p);
    }

    const curr = state.players[state.currentPlayerIndex];

    for (const space of BOARD_SPACES) {
      const tile = this.tileEls.get(space.id);
      const prop = state.properties[space.id];
      const ownerBar = tile.querySelector(`[data-owner="${space.id}"]`);
      const upgEl = tile.querySelector(`[data-upgrades="${space.id}"]`);
      const badgeEl = tile.querySelector(`[data-badge="${space.id}"]`);
      const tokEl = tile.querySelector(`[data-tokens="${space.id}"]`);

      tile.classList.toggle('is-mortgaged', !!prop?.mortgaged);
      tile.classList.toggle('is-frozen', (prop?.frozenTurns || 0) > 0);
      tile.classList.toggle('is-current-pos', curr && !curr.bankrupt && curr.pos === space.id);

      if (prop && prop.ownerId) {
        const owner = state.players.find((p) => p.id === prop.ownerId);
        ownerBar.style.background = owner ? owner.color : 'transparent';
        ownerBar.style.opacity = '1';
      } else {
        ownerBar.style.background = 'transparent';
        ownerBar.style.opacity = '0';
      }

      // Upgrades
      if (prop && prop.level > 0) {
        upgEl.innerHTML = prop.level === 5
          ? `<span class="hq-badge" title="Mega-HQ">🏢</span>`
          : '★'.repeat(prop.level);
      } else {
        upgEl.innerHTML = '';
      }

      // Status badges (Mortgaged / Frozen)
      if (prop?.mortgaged) {
        badgeEl.textContent = 'MORT';
        badgeEl.className = 'tile-status-badge show mort';
      } else if (prop?.frozenTurns > 0) {
        badgeEl.textContent = '❄️DDoS';
        badgeEl.className = 'tile-status-badge show frozen';
      } else {
        badgeEl.textContent = '';
        badgeEl.className = 'tile-status-badge';
      }

      // Tokens
      const playersHere = tokensBySpace.get(space.id) || [];
      tokEl.innerHTML = playersHere
        .map((p) => {
          const isTurn = curr && p.id === curr.id;
          return `<span class="player-token ${isTurn ? 'active-token' : ''}" style="background:${p.color}" title="${p.name}">${p.avatar}</span>`;
        })
        .join('');
    }

    this.renderTicker(state);
    this.renderLog(state);
    this.renderControls(state, localPlayerId);
  }

  renderTicker(state) {
    const tickerEl = this.centerEl.querySelector('#centerTicker');
    const items = Object.values(state.stocks)
      .map((s) => {
        const arrow = s.lastDeltaPct > 0 ? '▲' : s.lastDeltaPct < 0 ? '▼' : '•';
        const cls = s.lastDeltaPct > 0 ? 'up' : s.lastDeltaPct < 0 ? 'down' : 'flat';
        return `<span class="ticker-chip ${cls}"><i style="background:${s.color}"></i><b>${s.code}</b> $${s.price} ${arrow}${Math.abs(s.lastDeltaPct)}%</span>`;
      })
      .join('');
    tickerEl.innerHTML = `<div class="ticker-track">${items}${items}</div>`;
  }

  renderLog(state) {
    const logBox = this.centerEl.querySelector('#centerLogBox');
    logBox.innerHTML = state.log
      .slice(0, 14)
      .map(
        (entry) =>
          `<div class="log-line"><span class="log-dot" style="background:${entry.color}"></span><span>${escapeHtml(entry.text)}</span></div>`
      )
      .join('');
  }

  renderControls(state, localPlayerId) {
    const ctrl = this.centerEl.querySelector('#centerControls');
    const curr = state.players[state.currentPlayerIndex];
    if (!curr || state.phase === 'GAME_OVER') {
      ctrl.innerHTML = '';
      return;
    }

    const canControl = !curr.isBot && (!localPlayerId || curr.id === localPlayerId);
    const [d1, d2] = state.lastDice || [1, 1];
    const space = BOARD_SPACES[curr.pos];

    let buttonsHtml = '';
    if (state.pendingAction) {
      const pType = state.pendingAction.type;
      if (pType === 'BUY_OR_PASS' && canControl) {
        const sp = BOARD_SPACES[state.pendingAction.spaceId];
        const canAfford = curr.cash >= sp.price;
        buttonsHtml = `
          <button class="btn btn-primary btn-sm" data-act="BUY_PROPERTY" ${canAfford ? '' : 'disabled'}>Buy ${sp.name} ($${sp.price.toLocaleString()})</button>
          <button class="btn btn-ghost btn-sm" data-act="DECLINE_PROPERTY">${state.settings.auctionsEnabled ? 'Auction' : 'Pass'}</button>
        `;
      } else if (pType === 'DEBT_RESOLUTION' && canControl) {
        const owed = state.pendingAction.amountOwed;
        const canPay = curr.cash >= owed;
        buttonsHtml = `
          <button class="btn btn-danger btn-sm" data-act="RESOLVE_DEBT">${canPay ? `Pay $${owed.toLocaleString()}` : 'Declare Bankruptcy / Check Assets'}</button>
        `;
      } else {
        buttonsHtml = `<span class="turn-hint">Resolving ${space.name}...</span>`;
      }
    } else if (state.phase === 'PRE_ROLL') {
      if (canControl) {
        if (curr.inJail) {
          const hasCard = curr.cards.includes('TAX_HAVEN');
          const canDonut = curr.donutAttemptsThisTurn === 0;
          buttonsHtml = `
            <button class="btn btn-primary btn-sm" data-act="ROLL_DICE">🎲 Roll Doubles</button>
            <button class="btn btn-amber btn-sm" data-act="JAIL_PAY_BAIL" ${curr.cash >= 500 ? '' : 'disabled'}>💸 Bail $500</button>
            ${canDonut ? `<button class="btn btn-pink btn-sm" data-act="OPEN_DONUT">🍩 Donut Bribe</button>` : ''}
            ${hasCard ? `<button class="btn btn-teal btn-sm" data-act="JAIL_USE_CARD">🏝️ Tax Haven</button>` : ''}
          `;
        } else {
          buttonsHtml = `<button class="btn btn-primary btn-roll" data-act="ROLL_DICE">🎲 Roll Dice</button>`;
        }
      } else {
        buttonsHtml = `<span class="turn-hint">${curr.isBot ? '🤖 Bot thinking...' : `Waiting for ${escapeHtml(curr.name)}...`}</span>`;
      }
    } else if (state.phase === 'POST_ROLL') {
      if (canControl) {
        const endLabel = state.extraRollAvailable ? '🎲 Bonus Roll!' : '⏭️ End Turn';
        buttonsHtml = `
          <button class="btn btn-success btn-sm" data-act="END_TURN">${endLabel}</button>
          <button class="btn btn-ghost btn-sm" data-act="OPEN_TRADE">🤝 Trade</button>
        `;
      } else {
        buttonsHtml = `<span class="turn-hint">${curr.isBot ? '🤖 Bot managing empire...' : `Waiting for ${escapeHtml(curr.name)}...`}</span>`;
      }
    }

    ctrl.innerHTML = `
      <div class="turn-banner">
        <span class="turn-pill" style="background:${curr.color}">${curr.avatar} ${escapeHtml(curr.name)}</span>
        <span class="dice-pair" title="Last Roll">
          <span class="die">${d1}</span>
          <span class="die">${d2}</span>
        </span>
      </div>
      <div class="ctrl-actions">${buttonsHtml}</div>
    `;

    ctrl.querySelectorAll('[data-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.act;
        if (act === 'OPEN_TRADE') {
          this.handlers.onTradeClick?.();
        } else if (act === 'OPEN_DONUT') {
          this.handlers.onOpenDonut?.();
        } else {
          this.handlers.onAction?.({ type: act });
        }
      });
    });
  }
}

export function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
