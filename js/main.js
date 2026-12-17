import { BOARD_SPACES, LOBBY_PRESETS, PLAYER_AVATARS, PLAYER_COLORS } from './data/boardData.js?v=7';
import { getFallbackLogoSvg } from './data/brandLogos.js?v=7';
import { TOKEN_LABELS, iconSvg, normalizeTokenId, renderTokenSvg } from './data/icons.js?v=7';
import { GameEngine, SAVE_STORAGE_KEY } from './engine/gameEngine.js?v=7';
import { AIBotController } from './engine/aiBot.js?v=7';
import { TurnTimerController } from './engine/turnTimer.js?v=7';
import { GLOBAL_EVENTS } from './engine/worldEvents.js?v=7';
import { MultiplayerManager, generateRoomCode, getClientUuid } from './net/multiplayer.js?v=7';
import { BoardRenderer, escapeHtml } from './ui/boardRenderer.js?v=7';
import { MinigameRenderer } from './ui/minigameRenderer.js?v=7';
import { HudRenderer } from './ui/hudRenderer.js?v=7';
import { soundFX } from './utils/audio.js?v=7';
import { clearMatchHistory, loadMatchHistory, recordMatch } from './utils/matchHistory.js?v=7';
import { drawQRCode } from './utils/qrcode.js?v=7';

const $ = (sel) => document.querySelector(sel);
const ZOOM_LEVELS = [1, 1.4, 1.75];
const LIVE_REMAINING_ACTIONS = new Set([
  'TIMER_TOGGLE_PAUSE',
  'BUY_STOCK',
  'SELL_STOCK',
  'UPGRADE_PROPERTY',
  'DOWNGRADE_PROPERTY',
  'MORTGAGE_PROPERTY',
  'TAKE_LOAN',
  'REPAY_LOAN',
  'USE_POWERUP',
]);

const stateUI = {
  lobbyMode: 'LOCAL', // LOCAL | CREATE_ONLINE | JOIN_ONLINE
  presetId: 'party20',
  quickBuild: true,
  auctionsEnabled: true,
  timerPreset: 'normal',
  worldEventsEnabled: true,
  roomCode: generateRoomCode(),
  localPlayerId: null, // null in LOCAL pass-and-play; player.id in ONLINE
  zoomLevel: 1,
  lastAnimatedRollId: 0,
  lastShownRentEventId: 0,
  lastShownMilestoneId: 0,
  lastShownBoardPopId: 0,
  lastAnnouncedEventSig: null,
  lastSeenTradeSig: null,
  roster: [
    { id: 'p1', name: 'Alex', color: PLAYER_COLORS[0].hex, avatar: PLAYER_AVATARS[0], isBot: false, peerUuid: null },
    { id: 'p2', name: 'Mia', color: PLAYER_COLORS[1].hex, avatar: PLAYER_AVATARS[1], isBot: true, peerUuid: null },
    { id: 'p3', name: 'Sam', color: PLAYER_COLORS[2].hex, avatar: PLAYER_AVATARS[2], isBot: true, peerUuid: null },
    { id: 'p4', name: 'Zoe', color: PLAYER_COLORS[3].hex, avatar: PLAYER_AVATARS[3], isBot: true, peerUuid: null },
  ],
};

const engine = new GameEngine();
let aiBot = null;

const boardRenderer = new BoardRenderer($('#gameBoard'), engine, {
  onTileClick: (spaceId) => {
    if (engine.state) hudRenderer.showDeedModal(engine.state, spaceId);
  },
  onAction: (action, explicitActorId) => dispatchGameAction(action, explicitActorId),
  onTradeClick: () => {
    const curr = engine.getCurrentPlayer();
    if (curr && !curr.isBot && (!stateUI.localPlayerId || curr.id === stateUI.localPlayerId)) {
      hudRenderer.showTradeComposer(engine.state, curr);
    }
  },
  onOpenDonut: () => minigameRenderer.openDonutModal(),
});

const minigameRenderer = new MinigameRenderer(
  $('#minigameOverlay'),
  engine,
  (action, explicitActorId) => {
    dispatchGameAction(action, explicitActorId);
  },
  () => net.role !== 'GUEST'
);

const hudRenderer = new HudRenderer(
  {
    matsEl: $('#playerMatsWing'),
    debtMountEl: $('#hudDebtMount'),
    logPaneEl: $('#ledgerLogPane'),
    hudBody: $('#hudBody'),
    tabBtns: document.querySelectorAll('.hud-tab'),
    modalEl: $('#hudModalOverlay'),
    confettiCanvas: $('#confettiCanvas'),
  },
  engine,
  {
    onAction: (action, explicitActorId) => dispatchGameAction(action, explicitActorId),
    onBackToLobby: () => returnToLobby(),
    canRematch: () => net.role !== 'GUEST',
    onRematch: () => startNewMatch(),
  }
);

const net = new MultiplayerManager({
  onStatus: (msg) => {
    $('#hostNetStatus').textContent = msg;
    $('#joinNetStatus').textContent = msg;
  },
  onError: (msg) => showToast(msg),
  onJoinFailed: () => {
    const btn = $('#joinRoomBtn');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `${iconSvg('link', 'inline-svg')} <span>Join Room</span>`;
    }
  },
  onPeerJoined: (clientUuid, profile) => {
    if (stateUI.lobbyMode !== 'CREATE_ONLINE') return;
    // Check if already in roster
    let slot = stateUI.roster.find((r) => r.peerUuid === clientUuid);
    const alreadyJoined = !!slot;
    if (!slot) {
      // Replace first open human slot or AI bot slot (skip slot 0 which belongs to Host)
      slot =
        stateUI.roster.find((r, idx) => idx > 0 && !r.peerUuid && !r.isBot) ||
        stateUI.roster.find((r, idx) => idx > 0 && !r.peerUuid && r.isBot);
      if (!slot && stateUI.roster.length < 6) {
        const idx = stateUI.roster.length;
        slot = {
          id: `p${idx + 1}`,
          name: profile?.name || `Player ${idx + 1}`,
          color: PLAYER_COLORS[idx % PLAYER_COLORS.length].hex,
          avatar: PLAYER_AVATARS[idx % PLAYER_AVATARS.length],
          isBot: false,
          peerUuid: clientUuid,
        };
        stateUI.roster.push(slot);
      } else if (slot) {
        slot.isBot = false;
        slot.peerUuid = clientUuid;
        if (profile?.name) slot.name = profile.name.slice(0, 16);
      } else if (!engine.state) {
        net.broadcastFromHost({ type: 'ERROR_MSG', message: 'Room is full (max 6 players).', _to: clientUuid });
        return;
      }
    }
    if (engine.state) {
      const gp = engine.state.players.find((p) => p.peerId === clientUuid);
      if (gp) {
        net.broadcastFromHost({ type: 'GAME_STATE', state: engine.state, _to: clientUuid });
      } else {
        net.broadcastFromHost({ type: 'ERROR_MSG', message: 'This match has already started!', _to: clientUuid });
      }
    } else {
      renderRoster();
      broadcastLobbyState();
    }
    if (!alreadyJoined) {
      showToast(`${slot?.name || 'A friend'} joined the room!`);
    }
  },
  onSyncRequest: (clientUuid) => {
    if (stateUI.lobbyMode !== 'CREATE_ONLINE') return;
    if (engine.state) {
      const gp = engine.state.players.find((p) => p.peerId === clientUuid);
      if (gp) net.broadcastFromHost({ type: 'GAME_STATE', state: engine.state, _to: clientUuid });
    } else {
      broadcastLobbyState();
    }
  },
  onActionIntent: (clientUuid, action) => {
    if (!engine.state) return;
    const player = engine.state.players.find((p) => p.peerId === clientUuid);
    if (!player) return;
    const needsLive = LIVE_REMAINING_ACTIONS.has(action?.type);
    const liveMs = turnTimer.getLiveRemainingMs();
    let cleanAction = action;
    if (action?.type === 'TIMER_TOGGLE_PAUSE' && typeof action.remainingMs !== 'number') {
      cleanAction = { ...action, remainingMs: liveMs };
    } else if (needsLive && typeof action.liveRemainingMs !== 'number') {
      cleanAction = { ...action, liveRemainingMs: liveMs };
    }
    const res = engine.dispatch(cleanAction, player.id, { isHost: false });
    if (!res.ok) {
      if (res.error) {
        net.broadcastFromHost({ type: 'ERROR_MSG', message: res.error, _to: clientUuid });
      }
    } else {
      afterStateMutated();
    }
  },
  onLobbyState: (lobby) => {
    const btn = $('#joinRoomBtn');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `${iconSvg('link', 'inline-svg')} <span>Join Room</span>`;
    }
    $('#joinNetStatus').textContent = `Joined room ${net.roomCode}! Waiting for Host to start...`;
    $('#guestWaitingBox').classList.remove('hidden');
    $('#guestRosterPreview').innerHTML = lobby.roster
      .map((r) => `<span class="preview-chip" style="background:${r.color}">${renderTokenSvg(r.avatar, 'mini-token-svg')} ${escapeHtml(r.name)} ${r.isBot ? iconSvg('bot', 'inline-svg') : ''}</span>`)
      .join('');
  },
  onGameState: (remoteState, myUuid) => {
    const btn = $('#joinRoomBtn');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `${iconSvg('link', 'inline-svg')} <span>Join Room</span>`;
    }
    const firstEnter = $('#gameScreen').classList.contains('hidden');
    const isNewMatch = engine.state?.gameId && remoteState?.gameId && engine.state.gameId !== remoteState.gameId;
    if (isNewMatch) {
      boardRenderer.cancelAnimations();
      minigameRenderer.closeAll();
      hudRenderer.closeModal();
      hudRenderer.resetTracking();
    }
    engine.state = GameEngine.normalizeState(remoteState);
    const me = remoteState.players.find((p) => p.peerId === myUuid);
    stateUI.localPlayerId = me ? me.id : '__SPECTATOR__';
    if (firstEnter || isNewMatch) {
      stateUI.lastAnimatedRollId = remoteState.lastRollEvent?.id || 0;
      stateUI.lastShownRentEventId = remoteState.lastRentEvent?.id || 0;
      stateUI.lastShownMilestoneId = remoteState.lastMilestoneEvent?.id || 0;
      stateUI.lastShownBoardPopId = remoteState.lastBoardPopEvent?.id || 0;
      stateUI.lastAnnouncedEventSig = remoteState.activeEvent
        ? `${remoteState.activeEvent.id}:${remoteState.round - (2 - remoteState.activeEvent.turnsLeft)}`
        : null;
      stateUI.lastSeenTradeSig = null;
      if (firstEnter) enterGameScreen();
    }
    handleStatePresentation(false);
  },
});

const turnTimer = new TurnTimerController(engine, {
  isHostOrLocal: () => net.role !== 'GUEST',
  isAnimating: () => boardRenderer.isAnimating || minigameRenderer.plinkoAnimating,
  onTimeoutDispatch: (action, actorId, alreadyDispatched = false) => {
    if (!alreadyDispatched && action) {
      const res = engine.dispatch(action, actorId, { fromTimeout: true });
      if (!res?.ok) {
        turnTimer.sync(engine.state);
        return;
      }
    }
    afterStateMutated();
  },
  onTickDisplay: (info) => {
    boardRenderer.updateTimerDisplay(info);
    minigameRenderer.updateTimerDisplay(info);
    hudRenderer.updateTimerDisplay(info);
  },
  onCountdownSecond: (secs, info) => {
    if (!engine.state || engine.state.phase === 'GAME_OVER') return;
    const targetId = info.targetPlayerId;
    const targetPlayer = targetId ? engine.getPlayer(targetId) : null;
    const isLocalActor =
      !targetId ||
      (stateUI.localPlayerId ? targetId === stateUI.localPlayerId : targetPlayer && !targetPlayer.isBot);
    if (isLocalActor) {
      soundFX.timerTick(secs <= 2);
    }
  },
});

aiBot = new AIBotController(engine, (res) => {
  if (res.ok) afterStateMutated();
});

engine.subscribe((st, ev) => {
  if (!ev) return;
  if (ev.type === 'PROPERTY_BOUGHT' || ev.type === 'UPGRADED') {
    soundFX.buy();
  } else if (ev.type === 'TO_JAIL') {
    soundFX.siren();
  } else if (ev.type === 'GAME_OVER') {
    soundFX.win();
  } else if (ev.type === 'AUCTION_UPDATE') {
    soundFX.auctionBid();
  } else if (ev.type === 'AUCTION_WON') {
    soundFX.auctionWon();
  } else if (ev.type === 'LOAN_TAKEN' || ev.type === 'LOAN_REPAID') {
    soundFX.loan();
  } else if (ev.type === 'BANKRUPT') {
    soundFX.bankrupt();
  } else if (ev.type === 'POWERUP_USED') {
    soundFX.zap();
  }
});

// Automatic inline SVG fallback if any brand logo image ever fails to load
document.addEventListener(
  'error',
  (ev) => {
    const el = ev.target;
    if (el && el.tagName === 'IMG' && el.dataset.fallbackLogo) {
      const fallback = getFallbackLogoSvg(el.dataset.fallbackLogo);
      if (fallback) {
        const wrap = document.createElement('span');
        wrap.innerHTML = fallback;
        if (wrap.firstElementChild) el.replaceWith(wrap.firstElementChild);
      }
    }
  },
  true
);

function dispatchGameAction(action, explicitActorId = null) {
  soundFX.unlock();
  if (boardRenderer.isAnimating) return;
  let enrichedAction = action;
  if (LIVE_REMAINING_ACTIONS.has(action?.type)) {
    const liveMs = turnTimer.getLiveRemainingMs();
    if (action.type === 'TIMER_TOGGLE_PAUSE' && typeof action.remainingMs !== 'number') {
      enrichedAction = { ...action, remainingMs: liveMs };
    } else if (typeof action.liveRemainingMs !== 'number') {
      enrichedAction = { ...action, liveRemainingMs: liveMs };
    }
  }

  if (net.role === 'GUEST') {
    const { sentRemote } = net.sendToHost({
      type: 'ACTION_INTENT',
      clientUuid: net.clientUuid,
      action: enrichedAction,
    });
    if (!sentRemote && net.receivedViaMqtt) {
      showToast('Reconnecting to room... tap again in a moment.');
    }
    return;
  }
  const actorId = explicitActorId || stateUI.localPlayerId || engine.getCurrentPlayer()?.id;
  const res = engine.dispatch(enrichedAction, actorId, { isHost: true });
  if (!res.ok) {
    if (res.error) showToast(res.error);
    return;
  }
  afterStateMutated();
}

function afterStateMutated() {
  turnTimer.sync(engine.state);
  if (net.role === 'HOST') {
    net.broadcastFromHost({ type: 'GAME_STATE', state: engine.state });
  } else if (stateUI.lobbyMode === 'LOCAL') {
    try {
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(engine.state));
    } catch {}
  }
  handleStatePresentation(true);
}

function handleStatePresentation(isHostOrLocal) {
  const s = engine.state;
  if (!s) return;
  const rollEv = s.lastRollEvent;

  if (rollEv && rollEv.id !== stateUI.lastAnimatedRollId) {
    stateUI.lastAnimatedRollId = rollEv.id;
    const roller = s.players.find((p) => p.id === rollEv.playerId);
    minigameRenderer.closeAll();
    updateTopPills(s);
    updateAfkBanner(s);
    // Keep HUD & center log spoiler-free until the dice & token hop animation completes
    boardRenderer.playDiceAndHopAnimation(rollEv, s, stateUI.localPlayerId, !!roller?.isBot, () => {
      turnTimer.sync(engine.state);
      renderAll();
      checkRentCelebration(engine.state);
      checkMilestoneCelebration(engine.state);
      checkBoardPopCelebration(engine.state);
      checkGlobalEventAnnouncement(engine.state);
      if (stateUI.zoomLevel > 1 && roller) {
        boardRenderer.centerViewportOnSpace($('#boardViewport'), roller.pos);
      }
      if (isHostOrLocal) {
        if (net.role === 'HOST') net.broadcastFromHost({ type: 'GAME_STATE', state: engine.state });
        aiBot.scheduleNext();
      }
    });
    turnTimer.sync(s);
    return;
  }

  turnTimer.sync(s);
  renderAll();
  checkRentCelebration(s);
  checkMilestoneCelebration(s);
  checkBoardPopCelebration(s);
  checkGlobalEventAnnouncement(s);
  checkIncomingTradeAudio(s);
  if (isHostOrLocal && !boardRenderer.isAnimating) {
    aiBot.scheduleNext();
  }
}

function checkBoardPopCelebration(s) {
  const ev = s?.lastBoardPopEvent;
  if (!ev || ev.id === stateUI.lastShownBoardPopId) return;
  stateUI.lastShownBoardPopId = ev.id;
  boardRenderer.spawnTilePop(ev.spaceId, ev.text, ev.variant || 'pos');
}

function checkGlobalEventAnnouncement(s) {
  const active = s?.activeEvent;
  if (!active) {
    stateUI.lastAnnouncedEventSig = null;
    return;
  }
  const sig = `${active.id}:${s.round - (2 - active.turnsLeft)}`;
  if (stateUI.lastAnnouncedEventSig === sig) return;
  stateUI.lastAnnouncedEventSig = sig;
  const ev = GLOBAL_EVENTS[active.id];
  if (ev) {
    soundFX.eventAlert();
    showToast(`Global Event: ${ev.name} — ${ev.shortEffect}!`, 'celebrate', ev.icon);
  }
}

function checkIncomingTradeAudio(s) {
  const tr = s?.pendingTrade;
  if (!tr) {
    stateUI.lastSeenTradeSig = null;
    return;
  }
  const to = s.players.find((p) => p.id === tr.toId);
  if (!to || to.isBot || (stateUI.localPlayerId && to.id !== stateUI.localPlayerId)) return;
  const sig = `${s.turnSeq}:${tr.fromId}:${tr.toId}`;
  if (stateUI.lastSeenTradeSig === sig) return;
  stateUI.lastSeenTradeSig = sig;
  soundFX.tradeOffer();
}

function checkMilestoneCelebration(s) {
  const ev = s?.lastMilestoneEvent;
  if (!ev || ev.id === stateUI.lastShownMilestoneId) return;
  stateUI.lastShownMilestoneId = ev.id;
  soundFX.milestone();
  showToast(`${ev.playerName} claimed ${ev.name} (+$${ev.reward.toLocaleString()})!`, 'celebrate', ev.icon);
}

function updateAfkBanner(s) {
  const banner = $('#afkBanner');
  if (!banner) return;
  if (!s || s.phase === 'GAME_OVER') {
    banner.classList.add('hidden');
    return;
  }
  const curr = s.players[s.currentPlayerIndex];
  const target = stateUI.localPlayerId
    ? s.players.find((p) => p.id === stateUI.localPlayerId)
    : curr;
  const show = !!(target && !target.isBot && target.isAfk);
  banner.classList.toggle('hidden', !show);
}

function checkRentCelebration(s) {
  const ev = s?.lastRentEvent;
  if (!ev || ev.id === stateUI.lastShownRentEventId) return;
  stateUI.lastShownRentEventId = ev.id;
  if (ev.shielded) return;
  const owner = s.players.find((p) => p.id === ev.ownerId);
  const payer = s.players.find((p) => p.id === ev.payerId);
  if (owner && !owner.isBot && (!stateUI.localPlayerId || owner.id === stateUI.localPlayerId) && payer?.isBot) {
    soundFX.rentCollected();
    const spName = BOARD_SPACES[ev.spaceId]?.name || 'your company';
    showToast(`${payer.name} paid you $${ev.amount.toLocaleString()} rent at ${spName}!`, 'celebrate', 'cash');
  }
}

function updateTopPills(s) {
  const roundLabel =
    s.settings.winMode === 'ROUNDS'
      ? `Round ${Math.min(s.round, s.settings.maxRounds)} / ${s.settings.maxRounds}`
      : `Round ${s.round}`;
  $('#roundPill').textContent = roundLabel;

  const evPill = $('#eventPill');
  if (evPill) {
    const ev = s.activeEvent ? GLOBAL_EVENTS[s.activeEvent.id] : null;
    if (ev) {
      evPill.innerHTML = `${iconSvg(ev.icon, 'inline-svg')} <span>${escapeHtml(ev.name)} (${s.activeEvent.turnsLeft}r)</span>`;
      evPill.title = ev.description;
      evPill.classList.remove('hidden');
    } else {
      evPill.classList.add('hidden');
    }
  }

  if (net.roomCode) {
    $('#roomPill').textContent = `Room: ${net.roomCode}`;
    $('#roomPill').classList.remove('hidden');
  } else {
    $('#roomPill').classList.add('hidden');
  }
}

function renderAll() {
  if (!engine.state) return;
  const s = engine.state;
  updateTopPills(s);
  updateAfkBanner(s);
  if (s.phase === 'GAME_OVER') {
    recordMatch(s);
  }

  boardRenderer.render(s, stateUI.localPlayerId, net.role !== 'GUEST');
  if (!boardRenderer.isAnimating) {
    minigameRenderer.render(s, stateUI.localPlayerId);
  }
  hudRenderer.render(s, stateUI.localPlayerId);
}

// === LOBBY UI ===
function initLobby() {
  renderPresets();
  renderRoster();
  checkSavedGame();

  // Mode tabs
  document.querySelectorAll('.mode-tab').forEach((btn) => {
    btn.onclick = () => switchLobbyMode(btn.dataset.mode);
  });

  $('#addPlayerBtn').onclick = () => {
    if (stateUI.roster.length >= 6) return;
    const idx = stateUI.roster.length;
    const usedColors = new Set(stateUI.roster.map((r) => r.color));
    const nextColor = PLAYER_COLORS.find((c) => !usedColors.has(c.hex))?.hex || PLAYER_COLORS[idx % PLAYER_COLORS.length].hex;
    const usedAvatars = new Set(stateUI.roster.map((r) => r.avatar));
    const nextAvatar = PLAYER_AVATARS.find((a) => !usedAvatars.has(a)) || PLAYER_AVATARS[idx % PLAYER_AVATARS.length];
    stateUI.roster.push({
      id: `p${Date.now()}_${idx + 1}`,
      name: `Player ${idx + 1}`,
      color: nextColor,
      avatar: nextAvatar,
      isBot: true,
      peerUuid: null,
    });
    renderRoster();
    broadcastLobbyState();
  };

  $('#toggleQuickBuild').onchange = (e) => { stateUI.quickBuild = e.target.checked; };
  $('#toggleAuctions').onchange = (e) => { stateUI.auctionsEnabled = e.target.checked; };
  $('#toggleWorldEvents').onchange = (e) => { stateUI.worldEventsEnabled = e.target.checked; };
  $('#timerPresetSelect').onchange = (e) => { stateUI.timerPreset = e.target.value; };
  $('#afkReturnBtn').onclick = () => {
    const curr = engine.getCurrentPlayer();
    const actorId = stateUI.localPlayerId || curr?.id;
    if (actorId) dispatchGameAction({ type: 'PLAYER_RETURN_AFK' }, actorId);
  };

  $('#copyInviteBtn').onclick = () => {
    const url = $('#inviteUrlInput').value;
    navigator.clipboard?.writeText(url).then(() => showToast('Invite URL copied!')).catch(() => showToast('Copy the URL from the box above.'));
  };

  $('#startGameBtn').onclick = startNewMatch;

  $('#resumeGameBtn').onclick = () => {
    try {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return;
      aiBot.cancel();
      turnTimer.destroy();
      boardRenderer.cancelAnimations();
      minigameRenderer.closeAll();
      hudRenderer.closeModal();
      hudRenderer.resetTracking();
      engine.state = GameEngine.normalizeState(JSON.parse(raw));
      stateUI.localPlayerId = null;
      stateUI.lastAnimatedRollId = engine.state.lastRollEvent?.id || 0;
      stateUI.lastShownRentEventId = engine.state.lastRentEvent?.id || 0;
      stateUI.lastShownMilestoneId = engine.state.lastMilestoneEvent?.id || 0;
      stateUI.lastShownBoardPopId = engine.state.lastBoardPopEvent?.id || 0;
      stateUI.lastAnnouncedEventSig = engine.state.activeEvent
        ? `${engine.state.activeEvent.id}:${engine.state.round - (2 - engine.state.activeEvent.turnsLeft)}`
        : null;
      stateUI.lastSeenTradeSig = null;
      enterGameScreen();
      turnTimer.sync(engine.state);
      renderAll();
      aiBot.scheduleNext();
    } catch {
      showToast('Could not load saved game.');
    }
  };

  $('#discardSaveBtn').onclick = () => {
    localStorage.removeItem(SAVE_STORAGE_KEY);
    checkSavedGame();
    showToast('Saved game discarded.');
  };

  $('#joinRoomBtn').onclick = () => {
    const code = ($('#joinCodeInput').value || '').trim().toUpperCase();
    const name = ($('#joinNameInput').value || 'Player').trim();
    if (code.length < 4) {
      showToast('Enter a valid room code.');
      return;
    }
    const btn = $('#joinRoomBtn');
    btn.disabled = true;
    btn.innerHTML = `${iconSvg('timer', 'inline-svg')} <span>Connecting...</span>`;
    net.joinRoom(code, { name });
  };

  // Theme & Help & History & Audio & Zoom Controls
  const savedTheme = localStorage.getItem('megacorp_theme') || 'classic';
  applyTheme(savedTheme);
  $('#lobbyThemeBtn').onclick = toggleTheme;
  $('#gameThemeBtn').onclick = toggleTheme;
  $('#lobbyHelpBtn').onclick = showHelpModal;
  $('#gameHelpBtn').onclick = showHelpModal;
  $('#lobbyHistoryBtn').onclick = showMatchHistoryModal;

  const syncAudioUI = () => {
    const btn = $('#soundToggleBtn');
    const slider = $('#volumeSlider');
    const pct = $('#volumePctLabel');
    const effVol = soundFX.muted ? 0 : Math.round(soundFX.volume * 100);
    if (btn) {
      const iconName = soundFX.muted || soundFX.volume === 0 ? 'volumeMute' : soundFX.volume < 0.45 ? 'volumeLow' : 'volumeHigh';
      btn.innerHTML = iconSvg(iconName, 'inline-svg');
    }
    if (slider) slider.value = String(effVol);
    if (pct) pct.textContent = `${effVol}%`;
  };
  syncAudioUI();

  $('#soundToggleBtn').onclick = () => {
    soundFX.unlock();
    soundFX.setMuted(!soundFX.muted);
    syncAudioUI();
  };
  $('#volumeSlider')?.addEventListener('input', (e) => {
    soundFX.unlock();
    soundFX.setVolume(Number(e.target.value) / 100);
    syncAudioUI();
  });

  const applyZoom = (level) => {
    stateUI.zoomLevel = level;
    const wrapper = $('#boardWrapper');
    if (wrapper) {
      wrapper.style.setProperty('--board-zoom', String(level));
      wrapper.classList.toggle('zoomed', level > 1);
    }
    $('#zoomBoardBtn').innerHTML = `${iconSvg('search', 'inline-svg')} <span>${level}×</span>`;
    if (level > 1 && engine.state) {
      const curr = engine.getCurrentPlayer();
      if (curr) requestAnimationFrame(() => boardRenderer.centerViewportOnSpace($('#boardViewport'), curr.pos));
    }
  };

  $('#zoomBoardBtn').onclick = () => {
    const idx = ZOOM_LEVELS.indexOf(stateUI.zoomLevel);
    const next = ZOOM_LEVELS[(idx + 1) % ZOOM_LEVELS.length];
    applyZoom(next);
  };

  // Mouse drag-to-pan when zoomed on desktop
  const viewport = $('#boardViewport');
  if (viewport) {
    let dragState = null;
    let suppressNextClick = false;
    viewport.addEventListener('pointerdown', (e) => {
      if (stateUI.zoomLevel <= 1 || e.pointerType !== 'mouse' || e.button !== 0) return;
      dragState = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        scrollL: viewport.scrollLeft,
        scrollT: viewport.scrollTop,
        moved: false,
      };
    });
    viewport.addEventListener('pointermove', (e) => {
      if (!dragState || e.pointerId !== dragState.id) return;
      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;
      if (!dragState.moved && Math.hypot(dx, dy) > 6) {
        dragState.moved = true;
        viewport.classList.add('is-dragging');
      }
      if (dragState.moved) {
        viewport.scrollLeft = dragState.scrollL - dx;
        viewport.scrollTop = dragState.scrollT - dy;
      }
    });
    const endDrag = (e) => {
      if (!dragState || e.pointerId !== dragState.id) return;
      if (dragState.moved) {
        suppressNextClick = true;
        setTimeout(() => { suppressNextClick = false; }, 60);
      }
      dragState = null;
      viewport.classList.remove('is-dragging');
    };
    viewport.addEventListener('pointerup', endDrag);
    viewport.addEventListener('pointercancel', endDrag);
    viewport.addEventListener('click', (e) => {
      if (suppressNextClick) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
  }

  // PC Keyboard Shortcuts
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable) return;

    const hudModalOpen = !$('#hudModalOverlay').classList.contains('hidden');
    const mgModalOpen = !$('#minigameOverlay').classList.contains('hidden');
    const inGame = !$('#gameScreen').classList.contains('hidden');

    if (e.key === 'Escape') {
      if (hudModalOpen && engine.state?.phase !== 'GAME_OVER') {
        hudRenderer.closeModal();
      } else if (minigameRenderer.donutOpen) {
        minigameRenderer.closeDonutModal();
      }
      return;
    }

    if (!inGame || !engine.state || engine.state.phase === 'GAME_OVER') return;

    if ((e.key === 'p' || e.key === 'P') && engine.state.timer?.active) {
      const actorId = stateUI.localPlayerId || engine.state.timer.targetPlayerId || engine.getCurrentPlayer()?.id;
      if (actorId && engine.canPlayerToggleTimerPause(actorId)) {
        e.preventDefault();
        dispatchGameAction({ type: 'TIMER_TOGGLE_PAUSE' }, actorId);
      }
      return;
    }

    if (e.code === 'Space') {
      if (mgModalOpen && !hudModalOpen) {
        const confirmBtn = $('#minigameOverlay').querySelector('#mgNewsAck, #mgDone, #casDone');
        if (confirmBtn && !confirmBtn.disabled) {
          e.preventDefault();
          confirmBtn.click();
        }
        return;
      }
      if (!hudModalOpen && !mgModalOpen && !boardRenderer.isAnimating) {
        const curr = engine.getCurrentPlayer();
        const canControl = curr && !curr.isBot && (!stateUI.localPlayerId || curr.id === stateUI.localPlayerId);
        if (canControl && engine.state.phase === 'PRE_ROLL' && !engine.state.pendingAction && !engine.state.pendingTrade) {
          e.preventDefault();
          dispatchGameAction({ type: 'ROLL_DICE' });
        }
      }
      return;
    }

    if (e.key === 'Enter' && !hudModalOpen && !mgModalOpen && !boardRenderer.isAnimating) {
      const curr = engine.getCurrentPlayer();
      const canControl = curr && !curr.isBot && (!stateUI.localPlayerId || curr.id === stateUI.localPlayerId);
      if (canControl && engine.state.phase === 'POST_ROLL' && !engine.state.pendingAction && !engine.state.pendingTrade) {
        e.preventDefault();
        dispatchGameAction({ type: 'END_TURN' });
      }
      return;
    }

    if (!hudModalOpen && !mgModalOpen && (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4')) {
      const tabs = ['LOG', 'STOCKS', 'PORTFOLIO', 'MILESTONES'];
      const targetTab = tabs[Number(e.key) - 1];
      document.querySelector(`.hud-tab[data-hud-tab="${targetTab}"]`)?.click();
    }
  });

  $('#menuBackBtn').onclick = () => returnToLobby();

  // Check URL ?room=XXXX
  const params = new URLSearchParams(window.location.search);
  const urlRoom = params.get('room');
  if (urlRoom) {
    switchLobbyMode('JOIN_ONLINE');
    $('#joinCodeInput').value = urlRoom.toUpperCase();
  }
}

function switchLobbyMode(mode) {
  stateUI.lobbyMode = mode;
  document.querySelectorAll('.mode-tab').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));

  if (mode === 'LOCAL') {
    net.destroy();
    for (const r of stateUI.roster) r.peerUuid = null;
    renderRoster();
    $('#hostConfigPane').classList.remove('hidden');
    $('#onlineHostBox').classList.add('hidden');
    $('#joinOnlinePane').classList.add('hidden');
    checkSavedGame();
  } else if (mode === 'CREATE_ONLINE') {
    $('#hostConfigPane').classList.remove('hidden');
    $('#onlineHostBox').classList.remove('hidden');
    $('#joinOnlinePane').classList.add('hidden');
    $('#resumeBanner').classList.add('hidden');

    stateUI.roster[0].isBot = false;
    stateUI.roster[0].peerUuid = getClientUuid();
    renderRoster();

    const base = `${window.location.origin}${window.location.pathname}`;
    const inviteUrl = `${base}?room=${stateUI.roomCode}`;
    $('#hostRoomCode').textContent = stateUI.roomCode;
    $('#inviteUrlInput').value = inviteUrl;
    drawQRCode($('#hostQrCanvas'), inviteUrl);
    net.createRoom(stateUI.roomCode);
  } else if (mode === 'JOIN_ONLINE') {
    net.destroy();
    $('#hostConfigPane').classList.add('hidden');
    $('#joinOnlinePane').classList.remove('hidden');
    $('#resumeBanner').classList.add('hidden');
  }
}

function renderPresets() {
  const html = Object.values(LOBBY_PRESETS)
    .map((p) => `
      <button type="button" class="preset-btn ${stateUI.presetId === p.id ? 'active' : ''}" data-preset="${p.id}">
        <b>${escapeHtml(p.name)}</b>
        <small>${escapeHtml(p.description)}</small>
      </button>
    `)
    .join('');
  $('#presetList').innerHTML = html;
  $('#presetList').querySelectorAll('[data-preset]').forEach((b) => {
    b.onclick = () => {
      stateUI.presetId = b.dataset.preset;
      const pr = LOBBY_PRESETS[stateUI.presetId];
      stateUI.quickBuild = pr.quickBuild;
      stateUI.auctionsEnabled = pr.auctionsEnabled;
      $('#toggleQuickBuild').checked = stateUI.quickBuild;
      $('#toggleAuctions').checked = stateUI.auctionsEnabled;
      renderPresets();
    };
  });
}

function renderRoster() {
  const list = $('#rosterList');
  list.innerHTML = stateUI.roster
    .map((p, idx) => {
      const canDelete = stateUI.roster.length > 2 && !(stateUI.lobbyMode === 'CREATE_ONLINE' && idx === 0);
      const tokenId = normalizeTokenId(p.avatar);
      const tokenTitle = `Token: ${TOKEN_LABELS[tokenId] || 'Piece'} (Click to cycle)`;
      return `
      <div class="roster-row">
        <button type="button" class="avatar-btn" style="border-color:${p.color};background:${p.color}" data-av="${idx}" title="${tokenTitle}">${renderTokenSvg(tokenId, 'roster-token-svg')}</button>
        <button type="button" class="color-swatch-btn" style="background:${p.color}" data-color="${idx}" title="Cycle Color"></button>
        <input type="text" class="roster-name-input" value="${escapeHtml(p.name)}" maxlength="16" data-rname="${idx}">
        <select class="select-sm" data-rtype="${idx}" ${stateUI.lobbyMode === 'CREATE_ONLINE' && idx === 0 ? 'disabled' : ''}>
          <option value="HUMAN" ${!p.isBot ? 'selected' : ''}>Human</option>
          <option value="BOT" ${p.isBot ? 'selected' : ''}>AI Bot</option>
        </select>
        ${canDelete ? `<button type="button" class="btn btn-ghost btn-xs" data-rdel="${idx}" title="Remove Player">${iconSvg('close', 'inline-svg')}</button>` : '<span class="del-spacer"></span>'}
      </div>
    `;
    })
    .join('');

  list.querySelectorAll('[data-av]').forEach((b) => {
    b.onclick = () => {
      const i = Number(b.dataset.av);
      const next = (PLAYER_AVATARS.indexOf(stateUI.roster[i].avatar) + 1) % PLAYER_AVATARS.length;
      stateUI.roster[i].avatar = PLAYER_AVATARS[next];
      renderRoster();
      broadcastLobbyState();
    };
  });
  list.querySelectorAll('[data-color]').forEach((b) => {
    b.onclick = () => {
      const i = Number(b.dataset.color);
      const curIdx = PLAYER_COLORS.findIndex((c) => c.hex === stateUI.roster[i].color);
      const next = PLAYER_COLORS[(curIdx + 1) % PLAYER_COLORS.length];
      stateUI.roster[i].color = next.hex;
      renderRoster();
      broadcastLobbyState();
    };
  });
  list.querySelectorAll('[data-rname]').forEach((inp) => {
    inp.oninput = () => {
      stateUI.roster[Number(inp.dataset.rname)].name = inp.value;
      broadcastLobbyState();
    };
  });
  list.querySelectorAll('[data-rtype]').forEach((sel) => {
    sel.onchange = () => {
      const idx = Number(sel.dataset.rtype);
      stateUI.roster[idx].isBot = sel.value === 'BOT';
      if (stateUI.roster[idx].isBot) {
        stateUI.roster[idx].peerUuid = null;
      }
      broadcastLobbyState();
    };
  });
  list.querySelectorAll('[data-rdel]').forEach((b) => {
    b.onclick = () => {
      stateUI.roster.splice(Number(b.dataset.rdel), 1);
      renderRoster();
      broadcastLobbyState();
    };
  });
}

function broadcastLobbyState() {
  if (stateUI.lobbyMode === 'CREATE_ONLINE' && net.role === 'HOST') {
    net.broadcastFromHost({
      type: 'LOBBY_STATE',
      lobby: { presetId: stateUI.presetId, roster: stateUI.roster },
    });
  }
}

function startNewMatch() {
  soundFX.unlock();
  aiBot.cancel();
  turnTimer.destroy();
  boardRenderer.cancelAnimations();
  minigameRenderer.closeAll();
  hudRenderer.closeModal();
  hudRenderer.resetTracking();

  let filledEmptyHumans = false;
  const playersCfg = stateUI.roster.map((r, i) => {
    let isBot = !!r.isBot;
    if (stateUI.lobbyMode === 'CREATE_ONLINE' && i > 0 && !isBot && !r.peerUuid) {
      isBot = true;
      filledEmptyHumans = true;
    }
    return {
      id: `p${i + 1}`,
      name: (r.name || '').trim() || `Player ${i + 1}`,
      color: r.color,
      avatar: r.avatar,
      isBot,
      peerId: stateUI.lobbyMode === 'CREATE_ONLINE' ? (r.peerUuid || null) : null,
    };
  });
  if (filledEmptyHumans) {
    showToast('Unjoined human slot(s) filled by AI Bot.');
  }

  engine.state = GameEngine.createNewGame({
    presetId: stateUI.presetId,
    quickBuild: stateUI.quickBuild,
    auctionsEnabled: stateUI.auctionsEnabled,
    timerPreset: stateUI.timerPreset,
    worldEventsEnabled: stateUI.worldEventsEnabled,
    players: playersCfg,
  });

  turnTimer.sync(engine.state);

  if (stateUI.lobbyMode === 'CREATE_ONLINE') {
    stateUI.localPlayerId = playersCfg[0].id;
    net.broadcastFromHost({ type: 'GAME_STATE', state: engine.state });
  } else {
    stateUI.localPlayerId = null;
    try {
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(engine.state));
    } catch {}
  }

  stateUI.lastAnimatedRollId = engine.state.lastRollEvent?.id || 0;
  stateUI.lastShownRentEventId = engine.state.lastRentEvent?.id || 0;
  stateUI.lastShownMilestoneId = engine.state.lastMilestoneEvent?.id || 0;
  stateUI.lastShownBoardPopId = engine.state.lastBoardPopEvent?.id || 0;
  stateUI.lastAnnouncedEventSig = null;
  stateUI.lastSeenTradeSig = null;
  enterGameScreen();
  renderAll();
  aiBot.scheduleNext();
}

function enterGameScreen() {
  $('#lobbyScreen').classList.add('hidden');
  $('#gameScreen').classList.remove('hidden');
  boardRenderer.built = false;
}

function returnToLobby() {
  aiBot.cancel();
  turnTimer.destroy();
  boardRenderer.cancelAnimations();
  minigameRenderer.closeAll();
  hudRenderer.closeModal();
  hudRenderer.resetTracking();
  engine.state = null;
  $('#gameScreen').classList.add('hidden');
  $('#lobbyScreen').classList.remove('hidden');
  checkSavedGame();
}

function checkSavedGame() {
  if (stateUI.lobbyMode !== 'LOCAL') {
    $('#resumeBanner').classList.add('hidden');
    return;
  }
  const raw = localStorage.getItem(SAVE_STORAGE_KEY);
  if (!raw) {
    $('#resumeBanner').classList.add('hidden');
    return;
  }
  try {
    const saved = JSON.parse(raw);
    if (!saved || !Array.isArray(saved.players) || saved.phase === 'GAME_OVER') {
      localStorage.removeItem(SAVE_STORAGE_KEY);
      $('#resumeBanner').classList.add('hidden');
      return;
    }
    const names = saved.players.map((p) => p.name).join(', ');
    $('#resumeSummary').innerHTML = `${iconSvg('save', 'inline-svg')} <span>Saved match: ${escapeHtml(names)} · Round ${saved.round || 1}</span>`;
    $('#resumeBanner').classList.remove('hidden');
  } catch {
    localStorage.removeItem(SAVE_STORAGE_KEY);
    $('#resumeBanner').classList.add('hidden');
  }
}

function applyTheme(theme) {
  const normalized = theme === 'dark' || theme === 'deep' ? 'deep' : 'classic';
  document.body.dataset.theme = normalized;
  $('#lobbyThemeBtn').innerHTML =
    normalized === 'deep'
      ? `${iconSvg('feltClassic', 'inline-svg')} <span>Classic Felt</span>`
      : `${iconSvg('feltDeep', 'inline-svg')} <span>Deep Felt</span>`;
  $('#gameThemeBtn').innerHTML = iconSvg(normalized === 'deep' ? 'feltClassic' : 'feltDeep', 'inline-svg');
  localStorage.setItem('megacorp_theme', normalized);
}

function toggleTheme() {
  const next = document.body.dataset.theme === 'deep' ? 'classic' : 'deep';
  applyTheme(next);
}

function showMatchHistoryModal() {
  const store = loadMatchHistory();
  const rec = store.records || {};
  const formatRec = (r, label, iconName) =>
    r
      ? `<div class="rec-card"><span>${iconSvg(iconName, 'inline-svg')} ${label}</span><b>$${r.value.toLocaleString()}</b><small>${renderTokenSvg(r.avatar, 'mini-token-svg')} ${escapeHtml(r.playerName)}</small></div>`
      : `<div class="rec-card empty"><span>${iconSvg(iconName, 'inline-svg')} ${label}</span><b>—</b><small>No games yet</small></div>`;

  const matchesHtml = store.matches.length
    ? store.matches
        .map((m) => {
          const dt = new Date(m.endedAt).toLocaleDateString();
          const chips = (m.rankings || [])
            .map((r, idx) => `<span class="mh-chip">#${idx + 1} ${renderTokenSvg(r.avatar, 'mini-token-svg')} ${escapeHtml(r.name)} (${r.bankrupt ? 'Bust' : `$${(r.netWorth || 0).toLocaleString()}`})</span>`)
            .join('');
          return `
            <div class="mh-row">
              <div class="mh-top">
                <span>${renderTokenSvg(m.winnerAvatar, 'mini-token-svg')} <b style="color:${m.winnerColor}">${escapeHtml(m.winnerName)}</b> won · <b>$${(m.winnerNetWorth || 0).toLocaleString()}</b></span>
                <small>${escapeHtml(m.presetName)} · R${m.rounds} · ${dt}</small>
              </div>
              <div class="mh-chips">${chips}</div>
            </div>
          `;
        })
        .join('')
    : '<p class="empty-msg">Finish a match to record your Hall of Fame &amp; personal records.</p>';

  hudRenderer.openModal(`
    <div class="casino-header">${iconSvg('trophy', 'inline-svg')} HALL OF FAME · ${rec.totalMatches || 0} Matches</div>
    <div class="history-records">
      ${formatRec(rec.highestNetWorth, 'Peak Net Worth', 'crown')}
      ${formatRec(rec.biggestRentCollected, 'Most Rent Collected', 'cash')}
      ${formatRec(rec.biggestCasinoHaul, 'Best Casino Haul', 'slotMachine')}
    </div>
    <div class="history-list">${matchesHtml}</div>
    <div class="modal-actions">
      ${store.matches.length ? '<button type="button" class="btn btn-ghost btn-sm" id="clearHistoryBtn">Clear History</button>' : ''}
      <button type="button" class="btn btn-primary" id="closeHistoryBtn">Close</button>
    </div>
  `);
  $('#hudModalOverlay').querySelector('#closeHistoryBtn').onclick = () => hudRenderer.closeModal();
  $('#hudModalOverlay').querySelector('#clearHistoryBtn')?.addEventListener('click', () => {
    clearMatchHistory();
    showToast('Match history cleared.');
    showMatchHistoryModal();
  });
}

function showHelpModal() {
  hudRenderer.openModal(`
    <h2 class="modal-title">${iconSvg('building', 'inline-svg')} How to Play MegaCorp Monopoly</h2>
    <div style="text-align:left;font-size:0.88rem;line-height:1.5">
      <p><b>1. Acquire &amp; Upgrade Brands:</b> Roll dice around the 48-space board, buy iconic companies, and upgrade them from <b>1–4 Branches</b> up to a <b>Mega-HQ</b>.</p>
      <p><b>2. Live Sector Stock Exchange:</b> Open the <b>Stocks</b> tab anytime on your turn to buy or sell shares in 11 sectors (4% sell spread). Whenever rivals pay rent in a sector, shareholders earn <b>passive dividends</b>.</p>
      <p><b>3. Tabletop Minigames:</b> Land on the <b>Casino</b> (Mega Slots, Rocket Crash, Roulette, Blackjack, Plinko + Spectator Side-Bets), <b>Tax Audit</b>, <b>Mystery Case</b>, <b>Meme Wheel</b>, or <b>Hacker Den</b>.</p>
      <p><b>4. Power-Ups, Credit &amp; Events:</b> Collect 9 Corporate Power-Ups (including <i>Private Jet</i> &amp; <i>Surge Pricing</i>), borrow from your <b>Credit Line</b>, raise cash mid-buy or mid-auction, and race for <b>Tycoon Bounties</b> during rotating <b>Global Market Events</b>.</p>
      <p><b>5. Action Timer &amp; Shortcuts:</b> Active plays extend the timer +5s. PC shortcuts: <b>Space</b> Roll/Continue · <b>Enter</b> End Turn · <b>P</b> Pause Timer · <b>1/2/3/4</b> Switch Ledger Tabs · <b>Esc</b> Close.</p>
    </div>
    <div class="modal-actions"><button class="btn btn-primary" id="closeHelpBtn">Got It</button></div>
  `);
  $('#hudModalOverlay').querySelector('#closeHelpBtn').onclick = () => hudRenderer.closeModal();
}

function showToast(msg, variant = '', iconName = '') {
  const stack = $('#toastStack');
  const el = document.createElement('div');
  el.className = variant ? `toast ${variant}` : 'toast';
  el.innerHTML = `${iconName ? `${iconSvg(iconName, 'inline-svg')} ` : ''}<span>${escapeHtml(msg)}</span>`;
  stack.appendChild(el);
  setTimeout(() => el.remove(), variant === 'celebrate' ? 3800 : 3200);
}

initLobby();
