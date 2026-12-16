import { LOBBY_PRESETS, PLAYER_AVATARS, PLAYER_COLORS } from './data/boardData.js';
import { getFallbackLogoSvg } from './data/brandLogos.js';
import { GameEngine, SAVE_STORAGE_KEY } from './engine/gameEngine.js';
import { AIBotController } from './engine/aiBot.js';
import { MultiplayerManager, generateRoomCode, getClientUuid } from './net/multiplayer.js';
import { BoardRenderer, escapeHtml } from './ui/boardRenderer.js';
import { MinigameRenderer } from './ui/minigameRenderer.js';
import { HudRenderer } from './ui/hudRenderer.js';
import { soundFX } from './utils/audio.js';
import { drawQRCode } from './utils/qrcode.js';

const $ = (sel) => document.querySelector(sel);

const stateUI = {
  lobbyMode: 'LOCAL', // LOCAL | CREATE_ONLINE | JOIN_ONLINE
  presetId: 'party20',
  quickBuild: true,
  auctionsEnabled: true,
  roomCode: generateRoomCode(),
  localPlayerId: null, // null in LOCAL pass-and-play; player.id in ONLINE
  zoomed: false,
  lastAnimatedRollId: 0,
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
    if (curr && !curr.isBot) hudRenderer.showTradeComposer(engine.state, curr);
  },
  onOpenDonut: () => minigameRenderer.openDonutModal(),
});

const minigameRenderer = new MinigameRenderer($('#minigameOverlay'), engine, (action, explicitActorId) => {
  dispatchGameAction(action, explicitActorId);
});

const hudRenderer = new HudRenderer(
  {
    hudBody: $('#hudBody'),
    tabBtns: document.querySelectorAll('.hud-tab'),
    modalEl: $('#hudModalOverlay'),
    confettiCanvas: $('#confettiCanvas'),
  },
  engine,
  {
    onAction: (action, explicitActorId) => dispatchGameAction(action, explicitActorId),
    onBackToLobby: () => returnToLobby(),
  }
);

const net = new MultiplayerManager({
  onStatus: (msg) => {
    $('#hostNetStatus').textContent = msg;
    $('#joinNetStatus').textContent = msg;
  },
  onError: (msg) => showToast(msg),
  onPeerJoined: (clientUuid, profile) => {
    if (stateUI.lobbyMode !== 'CREATE_ONLINE') return;
    // Check if already in roster
    let slot = stateUI.roster.find((r) => r.peerUuid === clientUuid);
    if (!slot) {
      // Replace first AI bot or open human slot (skip slot 0 which belongs to Host)
      slot = stateUI.roster.find((r, idx) => idx > 0 && !r.peerUuid && r.isBot);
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
      }
    }
    if (engine.state) {
      const gp = engine.state.players.find((p) => p.peerId === clientUuid);
      if (gp) net.broadcastFromHost({ type: 'GAME_STATE', state: engine.state });
    } else {
      renderRoster();
      broadcastLobbyState();
    }
    showToast(`${slot?.name || 'A friend'} joined the room!`);
  },
  onActionIntent: (clientUuid, action) => {
    if (!engine.state) return;
    const player = engine.state.players.find((p) => p.peerId === clientUuid);
    if (!player) return;
    const res = engine.dispatch(action, player.id);
    if (!res.ok && res.error) {
      net.broadcastFromHost({ type: 'ERROR_MSG', message: res.error });
    } else {
      afterStateMutated();
    }
  },
  onLobbyState: (lobby) => {
    $('#guestWaitingBox').classList.remove('hidden');
    $('#guestRosterPreview').innerHTML = lobby.roster
      .map((r) => `<span class="preview-chip" style="background:${r.color}">${r.avatar} ${escapeHtml(r.name)} ${r.isBot ? '🤖' : ''}</span>`)
      .join('');
  },
  onGameState: (remoteState, myUuid) => {
    const firstEnter = $('#gameScreen').classList.contains('hidden');
    engine.state = remoteState;
    const me = remoteState.players.find((p) => p.peerId === myUuid);
    stateUI.localPlayerId = me ? me.id : null;
    if (firstEnter) {
      stateUI.lastAnimatedRollId = remoteState.lastRollEvent?.id || 0;
      enterGameScreen();
    }
    handleStatePresentation(false);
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
  if (net.role === 'GUEST') {
    net.sendToHost({ type: 'ACTION_INTENT', action });
    return;
  }
  const actorId = explicitActorId || stateUI.localPlayerId || engine.getCurrentPlayer()?.id;
  const res = engine.dispatch(action, actorId);
  if (!res.ok) {
    if (res.error) showToast(res.error);
    return;
  }
  afterStateMutated();
}

function afterStateMutated() {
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
    hudRenderer.render(s, stateUI.localPlayerId);
    boardRenderer.playDiceAndHopAnimation(rollEv, s, stateUI.localPlayerId, !!roller?.isBot, () => {
      renderAll();
      if (isHostOrLocal) aiBot.scheduleNext();
    });
    return;
  }

  renderAll();
  if (isHostOrLocal && !boardRenderer.isAnimating) {
    aiBot.scheduleNext();
  }
}

function updateTopPills(s) {
  const roundLabel =
    s.settings.winMode === 'ROUNDS'
      ? `Round ${Math.min(s.round, s.settings.maxRounds)} / ${s.settings.maxRounds}`
      : `Round ${s.round}`;
  $('#roundPill').textContent = roundLabel;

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
    stateUI.roster.push({
      id: `p${idx + 1}`,
      name: `Player ${idx + 1}`,
      color: PLAYER_COLORS[idx % PLAYER_COLORS.length].hex,
      avatar: PLAYER_AVATARS[idx % PLAYER_AVATARS.length],
      isBot: true,
      peerUuid: null,
    });
    renderRoster();
    broadcastLobbyState();
  };

  $('#toggleQuickBuild').onchange = (e) => { stateUI.quickBuild = e.target.checked; };
  $('#toggleAuctions').onchange = (e) => { stateUI.auctionsEnabled = e.target.checked; };

  $('#copyInviteBtn').onclick = () => {
    const url = $('#inviteUrlInput').value;
    navigator.clipboard?.writeText(url).then(() => showToast('Invite URL copied!')).catch(() => showToast('Copy the URL from the box above.'));
  };

  $('#startGameBtn').onclick = startNewMatch;

  $('#resumeGameBtn').onclick = () => {
    try {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return;
      engine.state = JSON.parse(raw);
      stateUI.localPlayerId = null;
      stateUI.lastAnimatedRollId = engine.state.lastRollEvent?.id || 0;
      enterGameScreen();
      renderAll();
      aiBot.scheduleNext();
    } catch {
      showToast('Could not load saved game.');
    }
  };

  $('#joinRoomBtn').onclick = () => {
    const code = ($('#joinCodeInput').value || '').trim().toUpperCase();
    const name = ($('#joinNameInput').value || 'Player').trim();
    if (code.length < 4) {
      showToast('Enter a valid room code.');
      return;
    }
    net.joinRoom(code, { name });
  };

  // Theme & Help & Controls
  const savedTheme = localStorage.getItem('megacorp_theme') || 'light';
  applyTheme(savedTheme);
  $('#lobbyThemeBtn').onclick = toggleTheme;
  $('#gameThemeBtn').onclick = toggleTheme;
  $('#lobbyHelpBtn').onclick = showHelpModal;
  $('#gameHelpBtn').onclick = showHelpModal;

  $('#soundToggleBtn').onclick = () => {
    soundFX.setMuted(!soundFX.muted);
    $('#soundToggleBtn').textContent = soundFX.muted ? '🔇' : '🔊';
  };

  $('#zoomBoardBtn').onclick = () => {
    stateUI.zoomed = !stateUI.zoomed;
    $('#boardWrapper').classList.toggle('zoomed', stateUI.zoomed);
    $('#zoomBoardBtn').textContent = stateUI.zoomed ? '🔍 1.4×' : '🔍 1×';
  };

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
    .map((p, idx) => `
      <div class="roster-row">
        <button type="button" class="avatar-btn" style="background:${p.color}" data-av="${idx}" title="Cycle Avatar">${p.avatar}</button>
        <input type="text" class="roster-name-input" value="${escapeHtml(p.name)}" maxlength="16" data-rname="${idx}">
        <select class="select-sm" data-rtype="${idx}" ${stateUI.lobbyMode === 'CREATE_ONLINE' && idx === 0 ? 'disabled' : ''}>
          <option value="HUMAN" ${!p.isBot ? 'selected' : ''}>Human</option>
          <option value="BOT" ${p.isBot ? 'selected' : ''}>AI Bot</option>
        </select>
        ${stateUI.roster.length > 2 && idx > 1 ? `<button type="button" class="btn btn-ghost btn-xs" data-rdel="${idx}">✕</button>` : '<span></span>'}
      </div>
    `)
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
  list.querySelectorAll('[data-rname]').forEach((inp) => {
    inp.oninput = () => {
      stateUI.roster[Number(inp.dataset.rname)].name = inp.value;
      broadcastLobbyState();
    };
  });
  list.querySelectorAll('[data-rtype]').forEach((sel) => {
    sel.onchange = () => {
      stateUI.roster[Number(sel.dataset.rtype)].isBot = sel.value === 'BOT';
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
  const playersCfg = stateUI.roster.map((r, i) => ({
    id: `p${i + 1}`,
    name: r.name || `Player ${i + 1}`,
    color: r.color,
    avatar: r.avatar,
    isBot: r.isBot,
    peerId: r.peerUuid || null,
  }));

  engine.state = GameEngine.createNewGame({
    presetId: stateUI.presetId,
    quickBuild: stateUI.quickBuild,
    auctionsEnabled: stateUI.auctionsEnabled,
    players: playersCfg,
  });

  if (stateUI.lobbyMode === 'CREATE_ONLINE') {
    stateUI.localPlayerId = playersCfg[0].id;
    net.broadcastFromHost({ type: 'GAME_STATE', state: engine.state });
  } else {
    stateUI.localPlayerId = null;
  }

  stateUI.lastAnimatedRollId = engine.state.lastRollEvent?.id || 0;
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
  boardRenderer.cancelAnimations();
  minigameRenderer.closeAll();
  hudRenderer.closeModal();
  $('#gameScreen').classList.add('hidden');
  $('#lobbyScreen').classList.remove('hidden');
  checkSavedGame();
}

function checkSavedGame() {
  const hasSave = stateUI.lobbyMode === 'LOCAL' && !!localStorage.getItem(SAVE_STORAGE_KEY);
  $('#resumeBanner').classList.toggle('hidden', !hasSave);
}

function applyTheme(theme) {
  document.body.dataset.theme = theme;
  const label = theme === 'dark' ? '☀️ Light Table' : '🌙 Dark Table';
  $('#lobbyThemeBtn').textContent = label;
  $('#gameThemeBtn').textContent = theme === 'dark' ? '☀️' : '🌙';
  localStorage.setItem('megacorp_theme', theme);
}

function toggleTheme() {
  const next = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
}

function showHelpModal() {
  hudRenderer.openModal(`
    <h2 class="modal-title">🏢 How to Play MegaCorp Monopoly</h2>
    <div style="text-align:left;font-size:0.88rem;line-height:1.5">
      <p><b>1. Acquire &amp; Upgrade Brands:</b> Roll dice around the 48-space board, buy iconic companies, and upgrade them from <b>1–4 Branches (★)</b> up to a <b>Mega-HQ (🏢)</b>.</p>
      <p><b>2. Live Sector Stock Exchange:</b> Open the <b>📈 Stocks</b> tab anytime on your turn to buy or sell shares in 11 sectors. Whenever rivals pay rent in a sector, shareholders earn <b>passive dividends</b>!</p>
      <p><b>3. Chaotic Minigames:</b> Land on the <b>🎰 Casino</b> (Mega Slots, Rocket Crash, Roulette), <b>📋 Tax Audit</b> (Bribe timing slider!), <b>💼 Mystery Case</b>, <b>🪙 Meme Wheel</b>, or <b>&gt;_ Hacker Den</b> (sabotage rivals!).</p>
      <p><b>4. Corporate Power-Ups:</b> Collect <i>Hostile Takeover</i>, <i>Insider Pump</i>, <i>Short Attack</i>, <i>Rent Shield</i>, and <i>Tax Haven</i> cards from Breaking News <code>?</code> and jackpots.</p>
      <p><b>5. Online Play on GitHub Pages:</b> Choose <b>Create Online Room</b> and send your friends the invite link or let them scan the QR code on their iPad/PC!</p>
    </div>
    <div class="modal-actions"><button class="btn btn-primary" id="closeHelpBtn">Got It!</button></div>
  `);
  $('#hudModalOverlay').querySelector('#closeHelpBtn').onclick = () => hudRenderer.closeModal();
}

function showToast(msg) {
  const stack = $('#toastStack');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  stack.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

initLobby();
