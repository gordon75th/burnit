import { BOARD_SPACES, SECTORS } from '../data/boardData.js?v=3';
import { getSpaceSvg } from '../data/brandLogos.js?v=3';
import { MEMECOIN_SLICES, ROULETTE_REDS } from '../engine/minigames.js?v=3';
import { soundFX } from '../utils/audio.js?v=3';
import { escapeHtml } from './boardRenderer.js?v=3';

export class MinigameRenderer {
  constructor(overlayEl, engine, dispatchAction) {
    this.overlayEl = overlayEl;
    this.engine = engine;
    this.dispatchAction = dispatchAction;
    this.activeKey = null;
    this.casinoTab = 'SLOTS';
    this.casinoBet = 200;
    this.roulettePick = 'RED';
    this.hackerTargetId = null;
    this.hackerSector = 'TECH';
    this.rafId = null;
    this.donutOpen = false;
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
        if (this.activeKey !== 'DONUT_BRIBE') {
          this.activeKey = 'DONUT_BRIBE';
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
      const aucKey = `AUCTION_${pending.spaceId}_${pending.currentBid}_${pending.passedIds.length}`;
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

    // BUY_OR_PASS: show crisp Property Offer popup only to the acting human player
    const actor = state.players.find((p) => p.id === (pending.playerId || curr.id));
    if (!actor || actor.isBot || (localPlayerId && actor.id !== localPlayerId)) {
      this.closeAll();
      return;
    }

    if (pending.type === 'BUY_OR_PASS') {
      const key = `BUY_${pending.spaceId}_${actor.cash}`;
      if (this.activeKey !== key) {
        this.activeKey = key;
        this.renderBuyOffer(actor, pending.spaceId, state.settings.auctionsEnabled);
      }
      return;
    }

    if (pending.type === 'PAY_RENT') {
      const key = `RENT_${pending.spaceId}_${pending.rent}_${actor.cash}_${pending.canUseShield ? 1 : 0}`;
      if (this.activeKey !== key) {
        this.activeKey = key;
        this.renderPayRent(state, actor, pending);
      }
      return;
    }

    if (pending.type === 'OWN_UPGRADE_PROMPT') {
      const lvl = state.properties[pending.spaceId]?.level || 0;
      const key = `OWN_UPG_${pending.spaceId}_${actor.cash}_${lvl}`;
      if (this.activeKey !== key) {
        this.activeKey = key;
        this.renderOwnUpgradePrompt(state, actor, pending);
      }
      return;
    }

    if (pending.type === 'NEWS_CARD') {
      const key = `NEWS_${pending.card.id}`;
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

      const key = `MG_${pending.minigame}_${pending.played ? 1 : 0}_${pending.sliceIndex ?? 'n'}_${pending.awaitingSectorPick ? 1 : 0}_${pending.result ? pending.result.title || pending.result.label : 'wait'}`;
      if (this.activeKey !== key) {
        this.activeKey = key;
        this.renderMinigame(state, actor, pending);
      }
    }
  }

  closeAll() {
    this.stopAnimations();
    this.activeKey = null;
    this.overlayEl.classList.add('hidden');
    this.overlayEl.innerHTML = '';
  }

  showModal(html) {
    this.overlayEl.innerHTML = `<div class="modal-card minigame-modal">${html}</div>`;
    this.overlayEl.classList.remove('hidden');
  }

  renderBuyOffer(player, spaceId, auctionsEnabled) {
    const space = BOARD_SPACES[spaceId];
    const canAfford = player.cash >= space.price;
    const secName = space.sector ? SECTORS[space.sector].name : space.type === 'FINTECH' ? 'Fintech Network' : 'Logistics Utility';
    this.showModal(`
      <div class="deed-banner" style="background:${space.color};color:${space.textColor}">
        <span>${secName}</span>
        <b>$${space.price.toLocaleString()}</b>
      </div>
      <div class="offer-logo">${getSpaceSvg(space)}</div>
      <h2 class="modal-title">${escapeHtml(space.name)}</h2>
      <p class="modal-sub">Base Rent: <b>$${space.type === 'LOGISTICS' ? '60× Dice' : (space.rents[0] || 0).toLocaleString()}</b> · Your Cash: <b>$${player.cash.toLocaleString()}</b></p>
      <div class="modal-actions">
        <button class="btn btn-primary" id="mgBuyBtn" ${canAfford ? '' : 'disabled'}>Buy for $${space.price.toLocaleString()}</button>
        <button class="btn btn-ghost" id="mgPassBtn">${auctionsEnabled ? 'Send to Auction' : 'Pass'}</button>
      </div>
    `);
    this.overlayEl.querySelector('#mgBuyBtn').onclick = () => this.dispatchAction({ type: 'BUY_PROPERTY' });
    this.overlayEl.querySelector('#mgPassBtn').onclick = () => this.dispatchAction({ type: 'DECLINE_PROPERTY' });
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
        return `
          <div class="auction-bidder-row">
            <span><b style="color:${p.color}">${p.avatar} ${escapeHtml(p.name)}</b> ($${p.cash.toLocaleString()})</span>
            <div class="btn-row">
              <button class="btn btn-primary btn-sm" data-bid="${p.id}" data-amt="${nextBid}" ${canMin ? '' : 'disabled'}>Bid $${nextBid}</button>
              <button class="btn btn-amber btn-sm" data-bid="${p.id}" data-amt="${nextBid + 150}" ${canBig ? '' : 'disabled'}>+$200</button>
              <button class="btn btn-ghost btn-sm" data-pass="${p.id}">Pass</button>
            </div>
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
      case 'CASINO': this.renderCasino(player, pending); break;
      case 'TAX': this.renderTaxAudit(player, pending); break;
      case 'BRIEFCASE': this.renderBriefcase(player, pending); break;
      case 'MEMECOIN': this.renderMemecoin(state, player, pending); break;
      case 'HACKER': this.renderHacker(state, player, pending); break;
    }
  }

  // === 1. CASINO ===
  renderCasino(player, pending) {
    if (pending.result) {
      const r = pending.result;
      if (r.win) soundFX.jackpot();
      else soundFX.rent();
      this.showModal(`
        <div class="casino-header">🎰 MEGACORP CASINO</div>
        <h2 class="modal-title">${r.win ? '🎉 WINNER!' : '💸 HOUSE WINS'}</h2>
        ${r.reels ? `<div class="slot-reels done"><span>${r.reels[0]}</span><span>${r.reels[1]}</span><span>${r.reels[2]}</span></div>` : ''}
        <p class="news-body">${escapeHtml(r.label)}</p>
        ${r.win ? `<div class="payout-pill">+$${r.payout.toLocaleString()}</div>` : ''}
        <div class="modal-actions">
          <button class="btn btn-primary" id="casDone">Collect & Continue</button>
        </div>
      `);
      this.overlayEl.querySelector('#casDone').onclick = () => this.dispatchAction({ type: 'CASINO_FINISH', walkedAway: false });
      return;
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
    } else {
      const picks = ['RED', 'BLACK', 'EVEN', 'ODD', 'ZERO']
        .map((pk) => `<button class="chip-btn ${pk.toLowerCase()} ${this.roulettePick === pk ? 'active' : ''}" data-pick="${pk}">${pk === 'ZERO' ? '0 (12×)' : `${pk} (2×)`}</button>`)
        .join('');
      bodyHtml = `
        <div class="roulette-preview">🎡 Pick Your Bet</div>
        <div class="chip-row">${picks}</div>
        <button class="btn btn-primary btn-lg" id="spinRouletteBtn" ${player.cash < this.casinoBet ? 'disabled' : ''}>🎡 SPIN WHEEL ($${this.casinoBet})</button>
      `;
    }

    this.showModal(`
      <div class="casino-header">🎰 MEGACORP CASINO · Cash: $${player.cash.toLocaleString()}</div>
      <div class="tab-bar">
        <button class="tab-btn ${this.casinoTab === 'SLOTS' ? 'active' : ''}" data-ctab="SLOTS">🎰 Mega Slots</button>
        <button class="tab-btn ${this.casinoTab === 'ROCKET' ? 'active' : ''}" data-ctab="ROCKET">🚀 Rocket Crash</button>
        <button class="tab-btn ${this.casinoTab === 'ROULETTE' ? 'active' : ''}" data-ctab="ROULETTE">🎡 Roulette</button>
      </div>
      <div class="bet-bar"><span>Wager:</span>${betPills}</div>
      <div class="casino-stage">${bodyHtml}</div>
      <div class="modal-actions">
        <button class="btn btn-ghost" id="walkAwayBtn">🚶 Walk Away</button>
      </div>
    `);

    this.overlayEl.querySelectorAll('[data-ctab]').forEach((btn) => {
      btn.onclick = () => {
        this.casinoTab = btn.dataset.ctab;
        this.renderCasino(player, pending);
      };
    });
    this.overlayEl.querySelectorAll('[data-bet]').forEach((btn) => {
      btn.onclick = () => {
        this.casinoBet = Number(btn.dataset.bet);
        this.renderCasino(player, pending);
      };
    });
    this.overlayEl.querySelectorAll('[data-pick]').forEach((btn) => {
      btn.onclick = () => {
        this.roulettePick = btn.dataset.pick;
        this.renderCasino(player, pending);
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

    this.overlayEl.querySelector('#walkAwayBtn').onclick = () => {
      this.dispatchAction({ type: 'CASINO_FINISH', walkedAway: true });
    };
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
  renderTaxAudit(player, pending) {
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

    const honestFee = Math.max(200, Math.min(1500, Math.round(player.cash * 0.1)));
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
  renderBriefcase(player, pending) {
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
        <button class="briefcase-card gold" data-case="GOLD" ${player.cash < 400 ? 'disabled' : ''}>
          <span class="bc-icon">🧳</span>
          <b>Gold VIP Case</b>
          <small>$400 · Huge Jackpots or Lease</small>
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
