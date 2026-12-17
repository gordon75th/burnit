import { MqttWsClient } from './mqttClient.js?v=4';

/**
 * Serverless GitHub Pages Multiplayer Manager
 * Uses dual redundant MQTT-over-WSS relays (EMQX + HiveMQ) for rock-solid
 * cross-device / cross-NAT / iPad-safe play, plus BroadcastChannel for same-browser tabs.
 */

const TOPIC_PREFIX = 'megacorp/monopoly/v2/';
const BC_PREFIX = 'megacorp-monopoly-v2-';
const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];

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
    // { onStatus, onLobbyState, onGameState, onActionIntent, onError, onPeerJoined, onSyncRequest, onJoinFailed }
    this.cb = callbacks;
    this.role = null; // 'HOST' | 'GUEST' | null
    this.roomCode = null;
    this.clients = [];
    this.bc = null;
    this.clientUuid = getClientUuid();
    this.sessionId = 0;
    this.midSeq = 0;
    this.seenMids = new Set();
    this.joined = false;
    this.receivedViaMqtt = false;
    this._connectTimer = null;
    this._hostReplyTimer = null;
    this._joinRetryTimer = null;
    this._onResume = () => this.handleNetworkResume();
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this._onResume);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this._onResume);
    }
  }

  nextMid() {
    this.midSeq += 1;
    return `${this.clientUuid}_${this.midSeq}_${Math.random().toString(36).slice(2, 6)}`;
  }

  markSeen(mid) {
    if (!mid) return true;
    if (this.seenMids.has(mid)) return false;
    this.seenMids.add(mid);
    if (this.seenMids.size > 250) {
      const oldest = this.seenMids.values().next().value;
      this.seenMids.delete(oldest);
    }
    return true;
  }

  clearTimers() {
    if (this._connectTimer) {
      clearTimeout(this._connectTimer);
      this._connectTimer = null;
    }
    if (this._hostReplyTimer) {
      clearTimeout(this._hostReplyTimer);
      this._hostReplyTimer = null;
    }
    if (this._joinRetryTimer) {
      clearInterval(this._joinRetryTimer);
      this._joinRetryTimer = null;
    }
  }

  destroy() {
    this.sessionId += 1;
    this.clearTimers();
    for (const c of this.clients) {
      try { c.close(); } catch {}
    }
    this.clients = [];
    if (this.bc) {
      try { this.bc.close(); } catch {}
      this.bc = null;
    }
    this.role = null;
    this.roomCode = null;
    this.joined = false;
    this.receivedViaMqtt = false;
    this.seenMids.clear();
  }

  ensureConnected() {
    for (const c of this.clients) {
      c.reconnectNow?.();
    }
  }

  handleNetworkResume() {
    if (!this.roomCode) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    this.ensureConnected();
    if (this.role === 'GUEST' && this.joined && this.clients.some((c) => c.connected)) {
      this.sendToHost({ type: 'STATE_SYNC_REQUEST', clientUuid: this.clientUuid });
    }
  }

  topicsFor(code) {
    return {
      toHost: `${TOPIC_PREFIX}${code}/to-host`,
      fromHost: `${TOPIC_PREFIX}${code}/from-host`,
    };
  }

  openBroadcast(code, onMsg) {
    if (typeof BroadcastChannel === 'undefined') return;
    try {
      this.bc = new BroadcastChannel(`${BC_PREFIX}${code}`);
      this.bc.onmessage = (ev) => {
        const msg = ev.data;
        if (msg && msg._from !== this.clientUuid) {
          onMsg(msg);
        }
      };
    } catch {}
  }

  createRoom(roomCode) {
    this.destroy();
    const sid = this.sessionId;
    const code = roomCode.toUpperCase();
    this.role = 'HOST';
    this.roomCode = code;
    const { toHost } = this.topicsFor(code);

    this.openBroadcast(code, (msg) => this.handleHostIncoming(msg));
    this.cb.onStatus?.('Connecting to online relay...');

    let announcedLive = false;
    this._connectTimer = setTimeout(() => {
      if (this.sessionId !== sid || announcedLive) return;
      this.cb.onStatus?.('Could not reach online relay. Check internet or firewall.');
      this.cb.onError?.('Could not connect to online relay servers.');
    }, 10000);

    BROKERS.forEach((url, idx) => {
      const client = new MqttWsClient(url, {
        clientId: `mc_h_${code}_${this.clientUuid.slice(-6)}_${idx}`,
        onConnect: () => {
          if (this.sessionId !== sid) return;
          if (!announcedLive) {
            announcedLive = true;
            if (this._connectTimer) {
              clearTimeout(this._connectTimer);
              this._connectTimer = null;
            }
            this.cb.onStatus?.(`Room ${code} live! Share link or QR code.`);
          }
        },
        onMessage: (_topic, payloadStr) => {
          if (this.sessionId !== sid) return;
          this.receivedViaMqtt = true;
          try {
            const msg = JSON.parse(payloadStr);
            if (msg && msg._from !== this.clientUuid) {
              this.handleHostIncoming(msg);
            }
          } catch {}
        },
        onDisconnect: () => {
          if (this.sessionId !== sid) return;
          const anyUp = this.clients.some((c) => c.connected);
          if (!anyUp) {
            this.cb.onStatus?.(`Reconnecting room ${code}...`);
          }
        },
      });
      client.subscribe(toHost);
      client.connect();
      this.clients.push(client);
    });
  }

  joinRoom(roomCode, profile) {
    this.destroy();
    const sid = this.sessionId;
    const code = roomCode.toUpperCase();
    this.role = 'GUEST';
    this.roomCode = code;
    this.joined = false;
    const { fromHost } = this.topicsFor(code);

    this.openBroadcast(code, (msg) => this.handleGuestIncoming(msg));
    this.cb.onStatus?.(`Connecting to room ${code}...`);

    let anyConnected = false;

    const sendJoin = () => {
      if (this.sessionId !== sid || this.joined) return;
      this.sendToHost({
        type: 'JOIN_REQUEST',
        clientUuid: this.clientUuid,
        profile,
      });
    };

    this._connectTimer = setTimeout(() => {
      if (this.sessionId !== sid || anyConnected || this.joined) return;
      const msg = 'Could not reach online relay. Check your internet connection or firewall.';
      this.cb.onStatus?.(msg);
      this.cb.onError?.(msg);
      this.cb.onJoinFailed?.();
      this.destroy();
    }, 10000);

    BROKERS.forEach((url, idx) => {
      const client = new MqttWsClient(url, {
        clientId: `mc_g_${code}_${this.clientUuid.slice(-6)}_${idx}`,
        onConnect: () => {
          if (this.sessionId !== sid) return;
          const firstConnect = !anyConnected;
          anyConnected = true;

          if (this._connectTimer) {
            clearTimeout(this._connectTimer);
            this._connectTimer = null;
          }

          if (this.joined) {
            setTimeout(() => {
              if (this.sessionId === sid) {
                this.sendToHost({ type: 'STATE_SYNC_REQUEST', clientUuid: this.clientUuid });
              }
            }, 150);
            return;
          }

          if (firstConnect) {
            this.cb.onStatus?.(`Finding room ${code}...`);
            if (!this._hostReplyTimer) {
              this._hostReplyTimer = setTimeout(() => {
                if (this.sessionId !== sid || this.joined) return;
                const msg = `Room ${code} did not respond. Ask the Host to keep Create Online Room open and verify the code.`;
                this.cb.onStatus?.(msg);
                this.cb.onError?.(msg);
                this.cb.onJoinFailed?.();
                this.destroy();
              }, 12000);
            }
            if (!this._joinRetryTimer) {
              this._joinRetryTimer = setInterval(sendJoin, 2000);
            }
          }

          setTimeout(sendJoin, 150);
        },
        onMessage: (_topic, payloadStr) => {
          if (this.sessionId !== sid) return;
          this.receivedViaMqtt = true;
          try {
            const msg = JSON.parse(payloadStr);
            if (msg && msg._from !== this.clientUuid) {
              this.handleGuestIncoming(msg);
            }
          } catch {}
        },
        onDisconnect: () => {
          if (this.sessionId !== sid) return;
          const anyUp = this.clients.some((c) => c.connected);
          if (!anyUp && this.joined) {
            this.cb.onStatus?.('Reconnecting to room...');
          }
        },
      });
      client.subscribe(fromHost);
      client.connect();
      this.clients.push(client);
    });
  }

  handleHostIncoming(msg) {
    if (!msg || !this.markSeen(msg._mid)) return;
    const senderUuid = msg.clientUuid || msg._from;
    if (msg.type === 'JOIN_REQUEST') {
      this.cb.onPeerJoined?.(senderUuid, msg.profile);
    } else if (msg.type === 'ACTION_INTENT') {
      this.cb.onActionIntent?.(senderUuid, msg.action);
    } else if (msg.type === 'STATE_SYNC_REQUEST') {
      this.cb.onSyncRequest?.(senderUuid);
    }
  }

  handleGuestIncoming(msg) {
    if (!msg) return;
    if (msg._to && msg._to !== this.clientUuid) return;
    if (!this.markSeen(msg._mid)) return;

    if (msg.type === 'LOBBY_STATE' || msg.type === 'GAME_STATE') {
      this.joined = true;
      if (this._connectTimer) {
        clearTimeout(this._connectTimer);
        this._connectTimer = null;
      }
      if (this._hostReplyTimer) {
        clearTimeout(this._hostReplyTimer);
        this._hostReplyTimer = null;
      }
      if (this._joinRetryTimer) {
        clearInterval(this._joinRetryTimer);
        this._joinRetryTimer = null;
      }
    }

    if (msg.type === 'LOBBY_STATE') {
      this.cb.onLobbyState?.(msg.lobby, this.clientUuid);
    } else if (msg.type === 'GAME_STATE') {
      this.cb.onGameState?.(msg.state, this.clientUuid);
    } else if (msg.type === 'ERROR_MSG') {
      this.cb.onError?.(msg.message);
      if (!this.joined) {
        this.cb.onStatus?.(msg.message);
        this.cb.onJoinFailed?.();
        this.destroy();
      }
    }
  }

  sendToHost(payload) {
    if (!this.roomCode) return { sentRemote: false, sentLocal: false };
    const packet = {
      ...payload,
      clientUuid: payload.clientUuid || this.clientUuid,
      _from: this.clientUuid,
      _mid: this.nextMid(),
    };
    const raw = JSON.stringify(packet);
    const { toHost } = this.topicsFor(this.roomCode);
    let sentRemote = false;
    for (const c of this.clients) {
      if (c.connected && c.publish(toHost, raw)) {
        sentRemote = true;
      }
    }
    let sentLocal = false;
    if (this.bc) {
      try {
        this.bc.postMessage(packet);
        sentLocal = true;
      } catch {}
    }
    if (!sentRemote && this.clients.length > 0) {
      this.ensureConnected();
    }
    return { sentRemote, sentLocal };
  }

  broadcastFromHost(payload) {
    if (!this.roomCode) return;
    const packet = { ...payload, _from: this.clientUuid, _mid: this.nextMid() };
    const raw = JSON.stringify(packet);
    const { fromHost } = this.topicsFor(this.roomCode);
    for (const c of this.clients) {
      if (c.connected) c.publish(fromHost, raw);
    }
    if (this.bc) {
      try { this.bc.postMessage(packet); } catch {}
    }
  }
}
