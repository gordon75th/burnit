import { BOARD_SIZE, BOARD_SPACES, SECTORS, getGridPosition } from '../data/boardData.js?v=7';
import { getSpaceSvg } from '../data/brandLogos.js?v=7';
import {
  iconSvg,
  renderHotelSvg,
  renderHouseSvg,
  renderTokenSvg,
  stripLegacyEmojis,
} from '../data/icons.js?v=7';
import { GLOBAL_EVENTS } from '../engine/worldEvents.js?v=7';
import { soundFX } from '../utils/audio.js?v=7';

const PIP_LAYOUTS = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const FACE_TARGET_ROT = {
  1: { x: 0, y: 0 },
  2: { x: -90, y: 0 },
  3: { x: 0, y: -90 },
  4: { x: 0, y: 90 },
  5: { x: 90, y: 0 },
  6: { x: 0, y: 180 },
};

function renderPipsGrid(val) {
  const active = new Set(PIP_LAYOUTS[val] || [4]);
  let html = '';
  for (let i = 0; i < 9; i++) {
    html += active.has(i) ? '<span class="pip"></span>' : '<span></span>';
  }
  return html;
}

function build3DCubeHtml(id) {
  const faces = [1, 2, 3, 4, 5, 6]
    .map((f) => `<div class="die-face face-${f}">${renderPipsGrid(f)}</div>`)
    .join('');
  return `
    <div class="die-3d-wrap">
      <div class="die-3d-scene">
        <div class="die-3d" id="${id}">${faces}</div>
      </div>
      <div class="die-shadow"></div>
    </div>
  `;
}

/**
 * Renders the classic 13x13 sage-green Monopoly board with flush inner color strips,
 * diagonal MEGACORP banner + angled card decks, and external tabletop control wing updates.
 */
export class BoardRenderer {
  constructor(boardEl, engine, handlers) {
    this.boardEl = boardEl;
    this.engine = engine;
    this.handlers = handlers; // { onTileClick, onAction, onTradeClick, onOpenDonut }
    this.tileEls = new Map();
    this.centerEl = null;
    this.built = false;
    this.filtersBound = false;
    this.animToken = 0;
    this.isAnimating = false;
    this.visualPosOverrides = new Map();
    this.lastState = null;
    this.lastLocalId = null;
    this.lastIsHost = true;
    this.lastTimerInfo = null;
    this.logFilter = 'ALL';
    this.isTouchPrimary = typeof window !== 'undefined' && !!window.matchMedia?.('(hover: none)')?.matches;
  }

  cancelAnimations() {
    this.animToken += 1;
    this.isAnimating = false;
    this.visualPosOverrides.clear();
    const stage = this.centerEl?.querySelector('#diceStageOverlay');
    if (stage) {
      stage.classList.add('hidden');
      stage.innerHTML = '';
    }
    this.hideTooltip();
  }

  bindLogFilterButtons() {
    if (this.filtersBound) return;
    const filtersEl = document.getElementById('centerLogFilters');
    if (!filtersEl) return;
    this.filtersBound = true;
    filtersEl.querySelectorAll('[data-logfilter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.logFilter = btn.dataset.logfilter;
        filtersEl.querySelectorAll('[data-logfilter]').forEach((b) => b.classList.toggle('active', b === btn));
        if (this.lastState) this.renderLog(this.lastState);
      });
    });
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

      const svg = getSpaceSvg(space);

      if (space.type === 'COMPANY') {
        tile.innerHTML = `
          <div class="tile-inner">
            <div class="color-strip" style="background:${space.color}">
              <div class="tile-upgrades" data-upgrades="${space.id}"></div>
            </div>
            <div class="tile-body">
              <div class="tile-name">${escapeHtml(space.name)}</div>
              <div class="tile-logo">${svg}</div>
              <div class="tile-price">$${space.price.toLocaleString()}</div>
            </div>
            <div class="tile-owner-bar" data-owner="${space.id}"></div>
            <div class="tile-status-badge" data-badge="${space.id}"></div>
            <div class="tile-tokens" data-tokens="${space.id}"></div>
          </div>
        `;
      } else if (space.type === 'FINTECH' || space.type === 'LOGISTICS') {
        tile.innerHTML = `
          <div class="tile-inner">
            <div class="tile-body utility-body">
              <div class="tile-name">${escapeHtml(space.name)}</div>
              <div class="tile-logo">${svg}</div>
              <div class="tile-price">$${space.price.toLocaleString()}</div>
            </div>
            <div class="tile-owner-bar" data-owner="${space.id}"></div>
            <div class="tile-status-badge" data-badge="${space.id}"></div>
            <div class="tile-tokens" data-tokens="${space.id}"></div>
          </div>
        `;
      } else if (space.type === 'CORNER_GO' || space.type === 'CORNER_JAIL') {
        tile.innerHTML = `
          <div class="tile-inner corner-inner">
            <div class="tile-logo corner-art">${svg}</div>
            <div class="tile-tokens" data-tokens="${space.id}"></div>
          </div>
        `;
      } else if (space.type === 'CORNER_CASINO' || space.type === 'CORNER_GO_JAIL') {
        tile.innerHTML = `
          <div class="tile-inner corner-inner">
            <div class="tile-logo corner-art">${svg}</div>
            <span class="tile-subtitle">${escapeHtml(space.subtitle || space.name)}</span>
            <div class="tile-tokens" data-tokens="${space.id}"></div>
          </div>
        `;
      } else {
        // NEWS, MINIGAME_TAX, MINIGAME_BRIEFCASE, MINIGAME_MEMECOIN, MINIGAME_HACKER
        tile.innerHTML = `
          <div class="tile-inner special-inner">
            <div class="tile-name">${escapeHtml(space.name)}</div>
            <div class="tile-logo">${svg}</div>
            ${space.subtitle ? `<span class="tile-subtitle">${escapeHtml(space.subtitle)}</span>` : ''}
            <div class="tile-tokens" data-tokens="${space.id}"></div>
          </div>
        `;
      }

      tile.addEventListener('click', () => {
        this.hideTooltip();
        this.handlers.onTileClick?.(space.id);
      });
      tile.addEventListener('mouseenter', () => this.showTooltip(space.id));
      tile.addEventListener('mouseleave', () => this.hideTooltip());

      this.boardEl.appendChild(tile);
      this.tileEls.set(space.id, tile);
    }

    // Center hub (rows 2..12, cols 2..12) — classic physical Monopoly center artwork
    const center = document.createElement('div');
    center.className = 'board-center';
    center.innerHTML = `
      <div class="center-deck deck-events" aria-hidden="true">
        <div class="deck-slot">
          <div class="deck-stack">
            <div class="deck-card deck-card-back"></div>
            <div class="deck-card deck-card-front">
              ${iconSvg('news', 'deck-svg')}
              <span>MARKET EVENTS</span>
            </div>
          </div>
        </div>
      </div>

      <div class="center-brand-banner" aria-hidden="true">
        <div class="banner-kicker">THE CORPORATE PROPERTY TRADING GAME</div>
        <div class="red-diagonal-banner">
          <div class="red-banner-inner">MEGACORP</div>
        </div>
      </div>

      <div class="center-deck deck-chance" aria-hidden="true">
        <div class="deck-slot">
          <div class="deck-stack">
            <div class="deck-card deck-card-back"></div>
            <div class="deck-card deck-card-front">
              <span class="deck-qmark">?</span>
              <span>BREAKING NEWS</span>
            </div>
          </div>
        </div>
      </div>

      <div class="board-tooltip hidden" id="boardTooltip"></div>
      <div class="dice-stage-overlay hidden" id="diceStageOverlay"></div>
    `;
    this.boardEl.appendChild(center);
    this.centerEl = center;
    this.bindLogFilterButtons();
    this.built = true;
  }

  showTooltip(spaceId) {
    if (this.isTouchPrimary) return;
    const tip = this.centerEl?.querySelector('#boardTooltip');
    const state = this.lastState;
    if (!tip || !state || this.isAnimating) return;
    const space = BOARD_SPACES[spaceId];
    if (!space) return;

    const prop = state.properties[spaceId];
    if (!prop && !space.subtitle) {
      this.hideTooltip();
      return;
    }

    if (!prop) {
      tip.innerHTML = `
        <div class="bt-top"><b>${escapeHtml(space.name)}</b></div>
        <div class="bt-sub"><span>${escapeHtml(space.subtitle || '')}</span></div>
      `;
      tip.classList.remove('hidden');
      return;
    }

    const owner = prop.ownerId ? state.players.find((p) => p.id === prop.ownerId) : null;
    const secLabel = space.sector ? SECTORS[space.sector]?.name : space.type === 'FINTECH' ? 'Fintech' : 'Logistics';
    const liveRent = prop.ownerId
      ? space.type === 'LOGISTICS'
        ? `${this.engine.calculateRent(spaceId, 1)}× Dice`
        : `$${this.engine.calculateRent(spaceId).toLocaleString()}`
      : `$${(space.rents?.[0] || 0).toLocaleString()} base`;

    const levelNames = ['Base', '1 Branch', '2 Branches', '3 Branches', '4 Branches', 'Mega-HQ'];
    const surgeNote = (prop.surgeTurns || 0) > 0 ? ` · 2× (${prop.surgeTurns}r)` : '';
    const statusText = prop.mortgaged
      ? 'MORTGAGED'
      : prop.frozenTurns > 0
        ? `DDoS Frozen (${prop.frozenTurns}r)`
        : owner
          ? `${levelNames[prop.level] || 'Base'} · Rent ${liveRent}${surgeNote}`
          : `Price $${space.price.toLocaleString()} · ${liveRent}`;

    tip.innerHTML = `
      <div class="bt-top" style="background:${space.color || '#111111'};color:${space.textColor || '#ffffff'}">
        <b>${escapeHtml(space.name)}</b>
        <span class="bt-sec">${escapeHtml(secLabel)}</span>
      </div>
      <div class="bt-sub">
        <span>${owner ? `<b class="bt-owner" style="color:${owner.color}">${renderTokenSvg(owner.avatar, 'mini-token-svg')} ${escapeHtml(owner.name)}</b>` : 'Unowned'}</span>
        <span>${escapeHtml(statusText)}</span>
      </div>
    `;
    tip.classList.remove('hidden');
  }

  hideTooltip() {
    const tip = this.centerEl?.querySelector('#boardTooltip');
    if (tip) tip.classList.add('hidden');
  }

  render(state, localPlayerId, isHostOrLocal) {
    if (!state) return;
    if (!this.built) this.buildSkeleton();
    this.lastState = state;
    this.lastLocalId = localPlayerId;
    this.lastIsHost = !!isHostOrLocal;

    // Update each tile's ownership, upgrades, badges, and player tokens
    const tokensBySpace = new Map();
    for (const p of state.players) {
      if (p.bankrupt) continue;
      const ov = this.visualPosOverrides.get(p.id);
      const drawPos = ov ? ov.pos : p.pos;
      if (!tokensBySpace.has(drawPos)) tokensBySpace.set(drawPos, []);
      tokensBySpace.get(drawPos).push({ player: p, hopping: !!ov?.hopping });
    }

    const curr = state.players[state.currentPlayerIndex];
    const currOv = curr ? this.visualPosOverrides.get(curr.id) : null;
    const activeDrawPos = curr && !curr.bankrupt ? (currOv ? currOv.pos : curr.pos) : -1;

    for (const space of BOARD_SPACES) {
      const tile = this.tileEls.get(space.id);
      const tokEl = tile.querySelector(`[data-tokens="${space.id}"]`);

      tile.classList.toggle('is-current-pos', activeDrawPos === space.id);

      // Tokens always update smoothly (even during hop animation)
      const playersHere = tokensBySpace.get(space.id) || [];
      tokEl.innerHTML = playersHere
        .map(({ player: p, hopping }) => {
          const isTurn = curr && p.id === curr.id;
          return `<span class="player-token ${isTurn ? 'active-token' : ''} ${hopping ? 'token-hopping' : ''}" style="--pcolor:${p.color}" title="${escapeHtml(p.name)}">${renderTokenSvg(p.avatar, 'board-token-svg')}</span>`;
        })
        .join('');

      // Spoiler-free: skip post-roll ownership/badge/status updates while dice/hop is animating
      if (this.isAnimating) continue;

      const prop = state.properties[space.id];
      const ownerBar = tile.querySelector(`[data-owner="${space.id}"]`);
      const upgEl = tile.querySelector(`[data-upgrades="${space.id}"]`);
      const badgeEl = tile.querySelector(`[data-badge="${space.id}"]`);

      tile.classList.toggle('is-mortgaged', !!prop?.mortgaged);
      tile.classList.toggle('is-frozen', (prop?.frozenTurns || 0) > 0);
      const isMono =
        space.type === 'COMPANY' &&
        !!prop?.ownerId &&
        !prop.mortgaged &&
        this.engine.ownsFullSector(prop.ownerId, space.sector);
      tile.classList.toggle('is-monopoly', isMono);

      if (ownerBar) {
        if (prop && prop.ownerId) {
          const owner = state.players.find((p) => p.id === prop.ownerId);
          const ownerColor = owner ? owner.color : '#64748b';
          tile.classList.add('is-owned');
          tile.style.setProperty('--owner-color', ownerColor);
          ownerBar.style.background = ownerColor;
          ownerBar.style.opacity = '1';
        } else {
          tile.classList.remove('is-owned');
          tile.style.removeProperty('--owner-color');
          ownerBar.style.background = 'transparent';
          ownerBar.style.opacity = '0';
        }
      }

      // Upgrades (classic green Monopoly houses & red hotel)
      if (upgEl) {
        if (prop && prop.level > 0) {
          upgEl.innerHTML = prop.level === 5
            ? `<span class="hq-badge" title="Mega-HQ">${renderHotelSvg()}</span>`
            : Array.from({ length: prop.level }, () => `<span class="upg-pip" title="Branch">${renderHouseSvg()}</span>`).join('');
        } else {
          upgEl.innerHTML = '';
        }
      }

      // Status badges (Mortgaged / Frozen / Surge)
      if (badgeEl) {
        if (prop?.mortgaged) {
          badgeEl.textContent = 'MORT';
          badgeEl.className = 'tile-status-badge show mort';
        } else if (prop?.frozenTurns > 0) {
          badgeEl.innerHTML = `${iconSvg('snowflake', 'badge-svg')} DDoS`;
          badgeEl.className = 'tile-status-badge show frozen';
        } else if ((prop?.surgeTurns || 0) > 0) {
          badgeEl.innerHTML = `${iconSvg('bolt', 'badge-svg')} 2×`;
          badgeEl.className = 'tile-status-badge show surge';
        } else {
          badgeEl.textContent = '';
          badgeEl.className = 'tile-status-badge';
        }
      }
    }

    if (this.isAnimating) {
      this.hideTooltip();
      return;
    }

    this.renderTicker(state);
    this.renderEventBanner(state);
    this.renderLog(state);
    this.renderControls(state, localPlayerId);
  }

  renderEventBanner(state) {
    const el = document.getElementById('centerEventBanner');
    if (!el) return;
    const active = state.activeEvent;
    const ev = active ? GLOBAL_EVENTS[active.id] : null;
    if (!ev) {
      el.classList.add('hidden');
      el.innerHTML = '';
      return;
    }
    el.classList.remove('hidden');
    el.style.borderLeftColor = ev.color;
    el.innerHTML = `
      <span class="ceb-title">${iconSvg(ev.icon, 'inline-svg')} <b>${escapeHtml(ev.name)}</b></span>
      <span class="ceb-desc">${escapeHtml(ev.shortEffect)}</span>
      <span class="ceb-turns">${active.turnsLeft}r left</span>
    `;
  }

  renderTicker(state) {
    const tickerEl = document.getElementById('centerTicker');
    if (!tickerEl) return;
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
    const logBox = document.getElementById('centerLogBox');
    if (!logBox) return;
    let entries = state.log || [];
    if (this.logFilter === 'CASH') {
      entries = entries.filter((e) => /rent|paid|GO|salary|loan|interest|dividend|mortgaged|bought|sold|bounty|skimmed|tax|fine/i.test(e.text));
    } else if (this.logFilter === 'MARKET') {
      entries = entries.filter((e) => /stock|share|sector|dividend|monopolized|pumped|crashed|scandal|Insider|Short Attack|Market/i.test(e.text));
    } else if (this.logFilter === 'EVENTS') {
      entries = entries.filter((e) => /EVENT|MILESTONE|Casino|Slots|Rocket|Roulette|Blackjack|Plinko|Briefcase|Meme|Hacker|DDoS|Spoof|Jail|Donut|Breaking News|Trade|BANKRUPT/i.test(e.text));
    }
    logBox.innerHTML = entries
      .slice(0, 18)
      .map(
        (entry) =>
          `<div class="log-line"><span class="log-dot" style="background:${entry.color}"></span><span>${escapeHtml(stripLegacyEmojis(entry.text))}</span></div>`
      )
      .join('') || '<div class="log-empty">No matching log entries yet.</div>';
  }

  renderControls(state, localPlayerId) {
    const ctrl = document.getElementById('centerControls');
    if (!ctrl) return;
    const curr = state.players[state.currentPlayerIndex];
    if (!curr || state.phase === 'GAME_OVER') {
      ctrl.innerHTML = '';
      return;
    }

    const canControl = !this.isAnimating && !curr.isBot && (!localPlayerId || curr.id === localPlayerId);
    const [d1, d2] = state.lastDice || [1, 1];
    const space = BOARD_SPACES[curr.pos];

    let buttonsHtml = '';
    if (state.pendingAction) {
      const pType = state.pendingAction.type;
      if (pType === 'BUY_OR_PASS' && canControl) {
        const sp = BOARD_SPACES[state.pendingAction.spaceId];
        const canAfford = curr.cash >= sp.price;
        buttonsHtml = `
          <button class="btn btn-primary btn-sm" data-act="BUY_PROPERTY" ${canAfford ? '' : 'disabled'}>Buy ${escapeHtml(sp.name)} ($${sp.price.toLocaleString()})</button>
          <button class="btn btn-ghost btn-sm" data-act="DECLINE_PROPERTY">${state.settings.auctionsEnabled ? 'Auction' : 'Pass'}</button>
        `;
      } else if (pType === 'PAY_RENT') {
        buttonsHtml = `<span class="turn-hint">${iconSvg('cash', 'inline-svg')} ${escapeHtml(curr.name)} owes $${state.pendingAction.rent.toLocaleString()} rent at ${escapeHtml(space.name)}...</span>`;
      } else if (pType === 'OWN_UPGRADE_PROMPT') {
        buttonsHtml = `<span class="turn-hint">${iconSvg('building', 'inline-svg')} Checking upgrade for ${escapeHtml(space.name)}...</span>`;
      } else if (pType === 'DEBT_RESOLUTION' && canControl) {
        const owed = state.pendingAction.amountOwed;
        const canPay = curr.cash >= owed;
        buttonsHtml = `
          <button class="btn btn-danger btn-sm" data-act="RESOLVE_DEBT">${canPay ? `Pay $${owed.toLocaleString()}` : `Short $${(owed - curr.cash).toLocaleString()} · Check Bankruptcy`}</button>
        `;
      } else {
        buttonsHtml = `<span class="turn-hint">Resolving ${escapeHtml(space.name)}...</span>`;
      }
    } else if (state.phase === 'PRE_ROLL') {
      if (canControl) {
        if (curr.inJail) {
          const hasCard = curr.cards.includes('TAX_HAVEN');
          const canDonut = curr.donutAttemptsThisTurn === 0;
          buttonsHtml = `
            <button class="btn btn-primary btn-sm" data-act="ROLL_DICE">${iconSvg('dice', 'inline-svg')} Roll Doubles</button>
            <button class="btn btn-amber btn-sm" data-act="JAIL_PAY_BAIL" ${curr.cash >= 500 ? '' : 'disabled'}>${iconSvg('cash', 'inline-svg')} Bail $500</button>
            ${canDonut ? `<button class="btn btn-pink btn-sm" data-act="OPEN_DONUT">${iconSvg('donut', 'inline-svg')} Donut Bribe</button>` : ''}
            ${hasCard ? `<button class="btn btn-teal btn-sm" data-act="JAIL_USE_CARD">${iconSvg('island', 'inline-svg')} Tax Haven</button>` : ''}
            <button class="btn btn-ghost btn-sm" data-act="OPEN_TRADE">${iconSvg('handshake', 'inline-svg')} Propose Trade</button>
          `;
        } else {
          buttonsHtml = `
            <button class="btn btn-primary btn-roll" data-act="ROLL_DICE">${iconSvg('dice', 'inline-svg')} Roll Dice</button>
            <button class="btn btn-ghost btn-sm" data-act="OPEN_TRADE">${iconSvg('handshake', 'inline-svg')} Propose Trade</button>
          `;
        }
      } else {
        buttonsHtml = `<span class="turn-hint">${curr.isBot ? `${iconSvg('bot', 'inline-svg')} Bot thinking...` : `Waiting for ${escapeHtml(curr.name)}...`}</span>`;
      }
    } else if (state.phase === 'POST_ROLL') {
      if (canControl) {
        const endLabel = state.extraRollAvailable ? `${iconSvg('dice', 'inline-svg')} Bonus Roll!` : `${iconSvg('endTurn', 'inline-svg')} End Turn`;
        buttonsHtml = `
          <button class="btn btn-success btn-sm" data-act="END_TURN">${endLabel}</button>
          <button class="btn btn-ghost btn-sm" data-act="OPEN_TRADE">${iconSvg('handshake', 'inline-svg')} Propose Trade</button>
        `;
      } else {
        buttonsHtml = `<span class="turn-hint">${curr.isBot ? `${iconSvg('bot', 'inline-svg')} Bot managing empire...` : `Waiting for ${escapeHtml(curr.name)}...`}</span>`;
      }
    }

    const timerHtml = this.buildCenterTimerHtml(state, localPlayerId);

    ctrl.innerHTML = `
      ${timerHtml}
      <div class="turn-banner">
        <span class="turn-pill" style="background:${curr.color}">${renderTokenSvg(curr.avatar, 'mini-token-svg')} ${escapeHtml(curr.name)}</span>
        <span class="dice-pair" title="Last Roll: ${d1} + ${d2}">
          <span class="die-mini val-${d1}">${renderPipsGrid(d1)}</span>
          <span class="die-mini val-${d2}">${renderPipsGrid(d2)}</span>
        </span>
      </div>
      <div class="ctrl-actions">${buttonsHtml}</div>
    `;

    this.bindCenterTimerActions(ctrl, state);
    if (this.lastTimerInfo) {
      this.updateTimerDisplay(this.lastTimerInfo);
    }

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

  buildCenterTimerHtml(state, localPlayerId) {
    const t = state.timer;
    if (!t || !t.active || this.isAnimating) return '';

    const actorId = localPlayerId || t.targetPlayerId || state.players[state.currentPlayerIndex]?.id;
    const canToggle = actorId && this.engine.canPlayerToggleTimerPause(actorId);
    const hostId = state.players[0]?.id;
    const canForce = t.paused && this.lastIsHost && (!localPlayerId || localPlayerId === hostId) && t.pausedById !== actorId;

    const secs = Math.max(0, Math.ceil((t.remainingMs || 0) / 1000));
    const pct = Math.max(0, Math.min(100, Math.round(((t.remainingMs || 0) / Math.max(1, t.durationMs || 1)) * 100)));
    const stateCls = t.paused ? 'is-paused' : secs <= 4 ? 'is-urgent' : secs <= 7 ? 'is-warn' : '';

    return `
      <div class="center-timer-wrap ${stateCls}" id="centerTimerWrap">
        <div class="timer-top-row">
          <span class="timer-lbl">
            ${t.paused ? `${iconSvg('pause', 'inline-svg')} Paused by ${escapeHtml(t.pausedByName || 'Player')}` : t.isAfkFast ? `${iconSvg('sleep', 'inline-svg')} AFK Auto (${escapeHtml(t.label)})` : `${iconSvg('timer', 'inline-svg')} ${escapeHtml(t.label)}`}
          </span>
          <div class="timer-right">
            <span class="timer-secs" id="centerTimerSecs">${secs}s</span>
            ${canToggle ? `<button type="button" class="btn btn-ghost btn-2xs" id="centerPauseTimerBtn">${t.paused ? `${iconSvg('play', 'inline-svg')} Resume` : `${iconSvg('pause', 'inline-svg')} Pause Timer`}</button>` : ''}
            ${canForce ? `<button type="button" class="btn btn-amber btn-2xs" id="centerForceResumeBtn">${iconSvg('bolt', 'inline-svg')} Force Resume</button>` : ''}
          </div>
        </div>
        <div class="timer-track"><div class="timer-fill" id="centerTimerFill" style="width:${pct}%"></div></div>
      </div>
    `;
  }

  bindCenterTimerActions(ctrl, state) {
    const pauseBtn = ctrl.querySelector('#centerPauseTimerBtn');
    if (pauseBtn) {
      pauseBtn.onclick = () => {
        const actorId = this.lastLocalId || state.timer?.targetPlayerId || state.players[state.currentPlayerIndex]?.id;
        this.handlers.onAction?.({ type: 'TIMER_TOGGLE_PAUSE' }, actorId);
      };
    }
    const forceBtn = ctrl.querySelector('#centerForceResumeBtn');
    if (forceBtn) {
      forceBtn.onclick = () => {
        this.handlers.onAction?.({ type: 'TIMER_FORCE_RESUME' }, state.players[0]?.id);
      };
    }
  }

  updateTimerDisplay(info) {
    this.lastTimerInfo = info;
    const wrap = document.getElementById('centerTimerWrap');
    if (!wrap || !info || !info.active) return;
    const secsEl = wrap.querySelector('#centerTimerSecs');
    const fillEl = wrap.querySelector('#centerTimerFill');
    const secs = Math.max(0, Math.ceil(info.remainingMs / 1000));
    const pct = Math.max(0, Math.min(100, (info.remainingMs / Math.max(1, info.durationMs)) * 100));
    if (secsEl) secsEl.textContent = `${secs}s`;
    if (fillEl) fillEl.style.width = `${pct.toFixed(1)}%`;
    wrap.classList.toggle('is-paused', !!info.paused);
    wrap.classList.toggle('is-urgent', !info.paused && secs <= 4);
    wrap.classList.toggle('is-warn', !info.paused && secs > 4 && secs <= 7);
  }

  playDiceAndHopAnimation(rollEv, state, localPlayerId, isBot, onComplete) {
    this.cancelAnimations();
    if (!this.built) this.buildSkeleton();
    const token = ++this.animToken;
    this.isAnimating = true;

    const { playerId, oldPos, steps, dice, isDoubles } = rollEv;
    const [d1, d2] = dice || [1, 1];
    const total = d1 + d2;
    const player = state.players.find((p) => p.id === playerId);

    // Pin token visually at oldPos while dice tumble
    if (steps > 0 && typeof oldPos === 'number') {
      this.visualPosOverrides.set(playerId, { pos: oldPos, hopping: false });
    }
    this.render(state, localPlayerId, true);

    const stage = this.centerEl.querySelector('#diceStageOverlay');
    const labelText = isDoubles
      ? `DOUBLES! ${player?.name || ''} rolled ${d1}+${d2} (${total})`
      : `${player?.name || ''} rolled ${d1} + ${d2} = ${total}`;

    stage.innerHTML = `
      <div class="dice-3d-row">
        ${build3DCubeHtml('dieCube1')}
        ${build3DCubeHtml('dieCube2')}
      </div>
      <div class="dice-result-pill ${isDoubles ? 'is-doubles' : ''}" id="diceResultPill">${escapeHtml(labelText)}</div>
    `;
    stage.classList.remove('hidden');

    const c1 = stage.querySelector('#dieCube1');
    const c2 = stage.querySelector('#dieCube2');
    const pill = stage.querySelector('#diceResultPill');

    // Initial tilted pose (no transition)
    c1.style.transition = 'none';
    c2.style.transition = 'none';
    c1.style.transform = 'translateY(-44px) scale(0.68) rotateX(40deg) rotateY(45deg) rotateZ(-25deg)';
    c2.style.transform = 'translateY(-44px) scale(0.68) rotateX(-35deg) rotateY(120deg) rotateZ(25deg)';
    void c1.offsetWidth;

    const tumbleMs = isBot ? 520 : 680;
    const holdMs = isBot ? 220 : 340;
    const r1 = FACE_TARGET_ROT[d1] || { x: 0, y: 0 };
    const r2 = FACE_TARGET_ROT[d2] || { x: 0, y: 0 };

    requestAnimationFrame(() => {
      if (token !== this.animToken) return;
      soundFX.dice();
      c1.style.transition = `transform ${tumbleMs}ms cubic-bezier(0.2, 1.16, 0.36, 1)`;
      c2.style.transition = `transform ${tumbleMs}ms cubic-bezier(0.2, 1.16, 0.36, 1)`;
      c1.style.transform = `translateY(0) scale(1) rotateX(${720 + r1.x}deg) rotateY(${720 + r1.y}deg) rotateZ(0deg)`;
      c2.style.transform = `translateY(0) scale(1) rotateX(${1080 + r2.x}deg) rotateY(${720 + r2.y}deg) rotateZ(0deg)`;
    });

    setTimeout(() => {
      if (token !== this.animToken) return;
      pill.classList.add('show');
    }, Math.round(tumbleMs * 0.78));

    setTimeout(() => {
      if (token !== this.animToken) return;
      stage.classList.add('hidden');
      stage.innerHTML = '';

      if (!steps || steps <= 0 || typeof oldPos !== 'number') {
        this.visualPosOverrides.clear();
        this.isAnimating = false;
        onComplete?.();
        return;
      }

      const stepMs = isBot ? 55 : Math.min(95, Math.floor(820 / steps));
      let hop = 0;
      const doHop = () => {
        if (token !== this.animToken) return;
        hop += 1;
        const nextPos = (oldPos + hop) % BOARD_SIZE;
        this.visualPosOverrides.set(playerId, { pos: nextPos, hopping: true });
        if (nextPos === 0 && rollEv.passedGo) {
          soundFX.goBonus();
          const net = typeof rollEv.goNetDelta === 'number' ? rollEv.goNetDelta : this.engine.getGoSalary(hop === steps);
          const sign = net >= 0 ? '+' : '-';
          this.spawnTilePop(0, `${sign}$${Math.abs(net).toLocaleString()} GO!`, net >= 0 ? 'pos' : 'neg');
        } else {
          soundFX.hop();
        }
        this.render(state, localPlayerId, true);

        if (hop < steps) {
          setTimeout(doHop, stepMs);
        } else {
          setTimeout(() => {
            if (token !== this.animToken) return;
            this.visualPosOverrides.clear();
            this.isAnimating = false;
            const landedTile = this.tileEls.get(nextPos);
            if (landedTile) {
              landedTile.classList.remove('tile-landed');
              void landedTile.offsetWidth;
              landedTile.classList.add('tile-landed');
              setTimeout(() => landedTile.classList.remove('tile-landed'), 950);
            }
            onComplete?.();
          }, 110);
        }
      };
      doHop();
    }, tumbleMs + holdMs);
  }

  spawnTilePop(spaceId, label, variant = 'pos') {
    const tile = this.tileEls.get(spaceId);
    if (!tile) return;
    const pop = document.createElement('span');
    pop.className = `tile-pop go-pop ${variant}`;
    pop.textContent = label;
    tile.appendChild(pop);
    setTimeout(() => pop.remove(), 1250);
  }

  spawnGoPop(label) {
    this.spawnTilePop(0, label, 'pos');
  }

  centerViewportOnSpace(viewportEl, spaceId) {
    if (!viewportEl) return;
    const tile = this.tileEls.get(spaceId);
    if (!tile) return;
    const vpRect = viewportEl.getBoundingClientRect();
    const tileRect = tile.getBoundingClientRect();
    const targetLeft = viewportEl.scrollLeft + (tileRect.left - vpRect.left) - (vpRect.width - tileRect.width) / 2;
    const targetTop = viewportEl.scrollTop + (tileRect.top - vpRect.top) - (vpRect.height - tileRect.height) / 2;
    viewportEl.scrollTo({
      left: Math.max(0, targetLeft),
      top: Math.max(0, targetTop),
      behavior: 'smooth',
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
