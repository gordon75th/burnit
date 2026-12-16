/**
 * Serverless GitHub Pages Multiplayer Manager
 * Primary: PeerJS WebRTC DataChannels (Host-authoritative star topology)
 * Secondary: BroadcastChannel for same-browser multi-tab testing / offline play
 */

const PEER_PREFIX = 'megacorp-monopoly-v1-';

export function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function getClientUuid() {
  let id = sessionStorage.getItem('megacorp_client_uuid');
  if (!id) {
    id = `c_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem('megacorp_client_uuid', id);
  }
  return id;
}

export class MultiplayerManager {
  constructor(callbacks) {
    this.cb = callbacks; // { onStatus, onLobbyState, onGameState, onActionIntent, onError, onPeerJoined }
    this.role = null; // 'HOST' | 'GUEST' | null
    this.transport = 'webrtc'; // 'webrtc' | 'broadcast'
    this.roomCode = null;
    this.peer = null;
    this.connections = new Map(); // clientUuid -> conn
    this.hostConn = null;
    this.bc = null;
    this.clientUuid = getClientUuid();
  }

  destroy() {
    for (const conn of this.connections.values()) {
      try { conn.close(); } catch {}
    }
    this.connections.clear();
    if (this.hostConn) {
      try { this.hostConn.close(); } catch {}
      this.hostConn = null;
    }
    if (this.peer) {
      try { this.peer.destroy(); } catch {}
      this.peer = null;
    }
    if (this.bc) {
      try { this.bc.close(); } catch {}
      this.bc = null;
    }
    this.role = null;
    this.roomCode = null;
  }

  isPeerJsAvailable() {
    return typeof window.Peer === 'function';
  }

  createRoom(roomCode, useBroadcast = false) {
    this.destroy();
    this.role = 'HOST';
    this.roomCode = roomCode.toUpperCase();
    this.transport = useBroadcast || !this.isPeerJsAvailable() ? 'broadcast' : 'webrtc';

    if (this.transport === 'broadcast') {
      this.startBroadcastHost();
      return;
    }

    this.cb.onStatus?.('Connecting to signaling server...');
    const peerId = `${PEER_PREFIX}${this.roomCode}`;
    const peer = new window.Peer(peerId, { debug: 1 });
    this.peer = peer;

    const timeout = setTimeout(() => {
      if (this.peer === peer && !peer.open) {
        this.cb.onStatus?.('Signaling unreachable — switched to Same-Browser Tab Sync.');
        this.transport = 'broadcast';
        try { peer.destroy(); } catch {}
        this.peer = null;
        this.startBroadcastHost();
      }
    }, 6000);

    peer.on('open', () => {
      clearTimeout(timeout);
      this.cb.onStatus?.(`Room ${this.roomCode} live! Share link or QR code.`);
    });

    peer.on('connection', (conn) => {
      conn.on('data', (msg) => this.handleHostIncoming(msg, conn));
      conn.on('close', () => {
        for (const [cid, c] of this.connections.entries()) {
          if (c === conn) this.connections.delete(cid);
        }
      });
    });

    peer.on('error', (err) => {
      clearTimeout(timeout);
      if (err.type === 'unavailable-id') {
        this.cb.onError?.('That room code is already in use. Generating a new one...');
      } else {
        this.cb.onStatus?.(`WebRTC offline (${err.type || 'network'}) — Same-Browser Tab Sync ready.`);
        this.transport = 'broadcast';
        this.startBroadcastHost();
      }
    });
  }

  startBroadcastHost() {
    if (typeof BroadcastChannel === 'undefined') {
      this.cb.onStatus?.('Local mode ready (WebRTC & BroadcastChannel unavailable).');
      return;
    }
    this.bc = new BroadcastChannel(`${PEER_PREFIX}${this.roomCode}`);
    this.bc.onmessage = (ev) => {
      const msg = ev.data;
      if (msg && msg._from !== this.clientUuid) {
        this.handleHostIncoming(msg, null);
      }
    };
    this.cb.onStatus?.(`Room ${this.roomCode} ready (Same-Browser Tab Sync active).`);
  }

  joinRoom(roomCode, profile, useBroadcast = false) {
    this.destroy();
    this.role = 'GUEST';
    this.roomCode = roomCode.toUpperCase();
    this.transport = useBroadcast || !this.isPeerJsAvailable() ? 'broadcast' : 'webrtc';

    if (this.transport === 'broadcast') {
      this.startBroadcastGuest(profile);
      return;
    }

    this.cb.onStatus?.(`Joining room ${this.roomCode}...`);
    const peer = new window.Peer(undefined, { debug: 1 });
    this.peer = peer;

    const timeout = setTimeout(() => {
      if (this.peer === peer && (!this.hostConn || !this.hostConn.open)) {
        this.cb.onStatus?.('WebRTC server unreachable — trying Same-Browser Tab Sync...');
        this.transport = 'broadcast';
        try { peer.destroy(); } catch {}
        this.peer = null;
        this.startBroadcastGuest(profile);
      }
    }, 6500);

    peer.on('open', () => {
      const conn = peer.connect(`${PEER_PREFIX}${this.roomCode}`, { reliable: true });
      this.hostConn = conn;
      conn.on('open', () => {
        clearTimeout(timeout);
        this.cb.onStatus?.(`Connected to room ${this.roomCode}!`);
        this.sendToHost({
          type: 'JOIN_REQUEST',
          clientUuid: this.clientUuid,
          profile,
        });
      });
      conn.on('data', (msg) => this.handleGuestIncoming(msg));
      conn.on('close', () => {
        this.cb.onStatus?.('Disconnected from host. Tap Rejoin if needed.');
      });
      conn.on('error', () => {
        clearTimeout(timeout);
        this.cb.onError?.('Could not reach room host.');
      });
    });

    peer.on('error', () => {
      clearTimeout(timeout);
      this.transport = 'broadcast';
      this.startBroadcastGuest(profile);
    });
  }

  startBroadcastGuest(profile) {
    if (typeof BroadcastChannel === 'undefined') {
      this.cb.onError?.('Cannot join online room while offline.');
      return;
    }
    this.bc = new BroadcastChannel(`${PEER_PREFIX}${this.roomCode}`);
    this.bc.onmessage = (ev) => {
      const msg = ev.data;
      if (msg && msg._from !== this.clientUuid) {
        this.handleGuestIncoming(msg);
      }
    };
    this.cb.onStatus?.(`Connected via Same-Browser Tab Sync (${this.roomCode}).`);
    this.sendToHost({
      type: 'JOIN_REQUEST',
      clientUuid: this.clientUuid,
      profile,
    });
  }

  handleHostIncoming(msg, conn) {
    if (!msg) return;
    if (msg.type === 'JOIN_REQUEST') {
      if (conn) this.connections.set(msg.clientUuid, conn);
      this.cb.onPeerJoined?.(msg.clientUuid, msg.profile);
      return;
    }
    if (msg.type === 'ACTION_INTENT') {
      this.cb.onActionIntent?.(msg.clientUuid, msg.action);
    }
  }

  handleGuestIncoming(msg) {
    if (!msg) return;
    if (msg.type === 'LOBBY_STATE') {
      this.cb.onLobbyState?.(msg.lobby, this.clientUuid);
    } else if (msg.type === 'GAME_STATE') {
      this.cb.onGameState?.(msg.state, this.clientUuid);
    } else if (msg.type === 'ERROR_MSG') {
      this.cb.onError?.(msg.message);
    }
  }

  sendToHost(payload) {
    const packet = { ...payload, _from: this.clientUuid };
    if (this.transport === 'broadcast' && this.bc) {
      this.bc.postMessage(packet);
    } else if (this.hostConn && this.hostConn.open) {
      this.hostConn.send(packet);
    }
  }

  broadcastFromHost(payload) {
    const packet = { ...payload, _from: this.clientUuid };
    if (this.transport === 'broadcast' && this.bc) {
      this.bc.postMessage(packet);
    }
    for (const conn of this.connections.values()) {
      if (conn.open) {
        try { conn.send(packet); } catch {}
      }
    }
  }
}
