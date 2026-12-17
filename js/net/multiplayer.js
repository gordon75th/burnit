/**
 * Serverless GitHub Pages Multiplayer Manager
 * Primary: PeerJS WebRTC DataChannels (Host-authoritative star topology)
 * Secondary: BroadcastChannel for same-browser multi-tab testing / offline play
 */

const PEER_PREFIX = 'megacorp-monopoly-v1-';
const PEER_FALLBACK_CDN = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
const PEER_CONFIG = {
  debug: 1,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
    ],
  },
};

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
    if (this._openTimer) {
      clearTimeout(this._openTimer);
      this._openTimer = null;
    }
    if (this._connTimer) {
      clearTimeout(this._connTimer);
      this._connTimer = null;
    }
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

  async ensurePeerJsLoaded() {
    if (this.isPeerJsAvailable()) return true;
    // Wait briefly in case deferred script is still finishing
    for (let i = 0; i < 15; i++) {
      await new Promise((r) => setTimeout(r, 150));
      if (this.isPeerJsAvailable()) return true;
      if (window.__peerLoadErr) break;
    }
    // Try fallback CDN if primary unpkg script failed or timed out
    return new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = PEER_FALLBACK_CDN;
      s.async = true;
      const done = () => resolve(this.isPeerJsAvailable());
      s.onload = done;
      s.onerror = done;
      document.head.appendChild(s);
    });
  }

  async createRoom(roomCode, useBroadcast = false) {
    this.destroy();
    this.role = 'HOST';
    const targetCode = roomCode.toUpperCase();
    this.roomCode = targetCode;

    if (!useBroadcast) {
      this.cb.onStatus?.('Loading online multiplayer...');
      await this.ensurePeerJsLoaded();
    }

    if (useBroadcast || !this.isPeerJsAvailable()) {
      this.transport = 'broadcast';
      this.startBroadcastHost();
      return;
    }

    this.transport = 'webrtc';
    this.cb.onStatus?.('Connecting to online signaling server...');
    const peerId = `${PEER_PREFIX}${targetCode}`;
    const peer = new window.Peer(peerId, PEER_CONFIG);
    this.peer = peer;

    this._openTimer = setTimeout(() => {
      if (this.peer === peer && !peer.open) {
        this.cb.onStatus?.('Online signaling timed out. Check internet/adblocker or switch tabs to retry.');
        this.cb.onError?.('Could not reach online signaling server.');
        try { peer.destroy(); } catch {}
        if (this.peer === peer) this.peer = null;
      }
    }, 12000);

    peer.on('open', () => {
      if (this.peer !== peer) return;
      clearTimeout(this._openTimer);
      this._openTimer = null;
      this.cb.onStatus?.(`Room ${targetCode} live! Share link or QR code.`);
    });

    peer.on('disconnected', () => {
      if (this.peer === peer && !peer.destroyed) {
        setTimeout(() => {
          if (this.peer === peer && !peer.destroyed && peer.disconnected) {
            try { peer.reconnect(); } catch {}
          }
        }, 1000);
      }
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
      if (this.peer !== peer) return;
      clearTimeout(this._openTimer);
      this._openTimer = null;
      if (err.type === 'unavailable-id') {
        this.cb.onError?.('Room code was taken — generating a new code...');
        this.cb.onRoomCodeConflict?.();
      } else {
        this.cb.onStatus?.(`Online room error (${err.type || 'network'}).`);
        this.cb.onError?.(`Could not create online room (${err.type || 'network'}).`);
      }
    });
  }

  startBroadcastHost() {
    if (typeof BroadcastChannel === 'undefined') {
      this.cb.onStatus?.('Online multiplayer unavailable (PeerJS blocked or offline).');
      return;
    }
    this.bc = new BroadcastChannel(`${PEER_PREFIX}${this.roomCode}`);
    this.bc.onmessage = (ev) => {
      const msg = ev.data;
      if (msg && msg._from !== this.clientUuid) {
        this.handleHostIncoming(msg, null);
      }
    };
    this.cb.onStatus?.(`Same-Browser Tab Sync only (${this.roomCode}) — PeerJS was blocked/offline.`);
  }

  async joinRoom(roomCode, profile, useBroadcast = false) {
    this.destroy();
    this.role = 'GUEST';
    const targetCode = roomCode.toUpperCase();
    this.roomCode = targetCode;

    if (!useBroadcast) {
      this.cb.onStatus?.('Loading online multiplayer...');
      await this.ensurePeerJsLoaded();
    }

    if (useBroadcast) {
      this.transport = 'broadcast';
      this.startBroadcastGuest(profile);
      return;
    }

    if (!this.isPeerJsAvailable()) {
      const msg = 'Online multiplayer library (PeerJS) could not load. Disable adblocker or check internet.';
      this.cb.onStatus?.(msg);
      this.cb.onError?.(msg);
      this.cb.onJoinFailed?.();
      return;
    }

    this.transport = 'webrtc';
    this.cb.onStatus?.(`Joining room ${targetCode}...`);
    const peer = new window.Peer(undefined, PEER_CONFIG);
    this.peer = peer;

    this._openTimer = setTimeout(() => {
      if (this.peer === peer && !peer.open) {
        const msg = 'Signaling server timed out. Check your connection and try again.';
        this.cb.onStatus?.(msg);
        this.cb.onError?.(msg);
        this.cb.onJoinFailed?.();
        try { peer.destroy(); } catch {}
        if (this.peer === peer) this.peer = null;
      }
    }, 12000);

    peer.on('open', () => {
      if (this.peer !== peer) return;
      clearTimeout(this._openTimer);
      this._openTimer = null;
      this.cb.onStatus?.(`Connecting to host ${targetCode}...`);

      const conn = peer.connect(`${PEER_PREFIX}${targetCode}`, { reliable: true });
      this.hostConn = conn;

      this._connTimer = setTimeout(() => {
        if (this.peer === peer && (!conn.open)) {
          const msg = `Timed out connecting to room ${targetCode}. Ask host to keep Create Online Room open, or check firewall/NAT.`;
          this.cb.onStatus?.(msg);
          this.cb.onError?.(msg);
          this.cb.onJoinFailed?.();
          try { conn.close(); } catch {}
          try { peer.destroy(); } catch {}
          if (this.peer === peer) this.peer = null;
        }
      }, 15000);

      conn.on('open', () => {
        if (this.peer !== peer) return;
        clearTimeout(this._connTimer);
        this._connTimer = null;
        this.cb.onStatus?.(`Connected to room ${targetCode}! Syncing lobby...`);
        this.sendToHost({
          type: 'JOIN_REQUEST',
          clientUuid: this.clientUuid,
          profile,
        });
      });
      conn.on('data', (msg) => this.handleGuestIncoming(msg));
      conn.on('close', () => {
        clearTimeout(this._connTimer);
        this._connTimer = null;
        this.cb.onStatus?.('Disconnected from host. Tap Join Room to rejoin.');
        this.cb.onJoinFailed?.();
      });
      conn.on('error', () => {
        clearTimeout(this._connTimer);
        this._connTimer = null;
        this.cb.onStatus?.('Could not reach room host.');
        this.cb.onError?.('Could not reach room host.');
        this.cb.onJoinFailed?.();
      });
    });

    peer.on('error', (err) => {
      if (this.peer !== peer) return;
      clearTimeout(this._openTimer);
      clearTimeout(this._connTimer);
      this._openTimer = null;
      this._connTimer = null;
      const msg =
        err.type === 'peer-unavailable'
          ? `Room ${targetCode} not found. Ask the Host to keep Create Online Room open and verify the code.`
          : `Connection error (${err.type || 'network'}). Please try again.`;
      this.cb.onStatus?.(msg);
      this.cb.onError?.(msg);
      this.cb.onJoinFailed?.();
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
