/**
 * Lightweight, zero-dependency MQTT 3.1.1 over WebSocket (WSS) client.
 * Supports CONNECT, CONNACK, SUBSCRIBE, PUBLISH (QoS 0), PINGREQ/PINGRESP,
 * multi-packet frame reassembly, keepalive, and automatic reconnect.
 */

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function encodeRemainingLength(len) {
  const bytes = [];
  let x = len;
  do {
    let d = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) d |= 0x80;
    bytes.push(d);
  } while (x > 0);
  return bytes;
}

function decodeRemainingLength(buf, offset) {
  let multiplier = 1;
  let value = 0;
  let idx = offset;
  let encodedByte;
  do {
    if (idx >= buf.length) return null; // need more bytes
    encodedByte = buf[idx++];
    value += (encodedByte & 127) * multiplier;
    multiplier *= 128;
    if (multiplier > 128 * 128 * 128 * 128) return { error: true };
  } while ((encodedByte & 128) !== 0);
  return { length: value, nextOffset: idx };
}

function encodeMqttString(str) {
  const utf8 = textEncoder.encode(str);
  const out = new Uint8Array(2 + utf8.length);
  out[0] = (utf8.length >> 8) & 0xff;
  out[1] = utf8.length & 0xff;
  out.set(utf8, 2);
  return out;
}

function concatUint8(parts) {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

function buildPacket(headerByte, bodyParts) {
  const body = concatUint8(bodyParts);
  const rem = new Uint8Array(encodeRemainingLength(body.length));
  const pkt = new Uint8Array(1 + rem.length + body.length);
  pkt[0] = headerByte;
  pkt.set(rem, 1);
  pkt.set(body, 1 + rem.length);
  return pkt;
}

export class MqttWsClient {
  constructor(url, { clientId, keepAliveSec = 25, onConnect, onMessage, onDisconnect } = {}) {
    this.url = url;
    this.clientId = clientId || `mc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    this.keepAliveSec = keepAliveSec;
    this.onConnect = onConnect;
    this.onMessage = onMessage;
    this.onDisconnect = onDisconnect;

    this.ws = null;
    this.connected = false;
    this.closedManually = false;
    this.subscriptions = new Set();
    this.packetId = 1;
    this.rxBuf = new Uint8Array(0);
    this.pingTimer = null;
    this.reconnectTimer = null;
    this.reconnectAttempts = 0;
  }

  connect() {
    if (this.closedManually) return;
    this.clearTimers();
    this.rxBuf = new Uint8Array(0);

    try {
      const ws = new WebSocket(this.url, ['mqtt']);
      ws.binaryType = 'arraybuffer';
      this.ws = ws;

      ws.onopen = () => {
        if (this.ws !== ws || this.closedManually) {
          try { ws.close(); } catch {}
          return;
        }
        const protoName = encodeMqttString('MQTT');
        const protoLevelAndFlags = new Uint8Array([
          4, // MQTT 3.1.1
          0x02, // Clean Session
          (this.keepAliveSec >> 8) & 0xff,
          this.keepAliveSec & 0xff,
        ]);
        const cid = encodeMqttString(this.clientId);
        ws.send(buildPacket(0x10, [protoName, protoLevelAndFlags, cid]));
      };

      ws.onmessage = (ev) => {
        if (this.ws !== ws || this.closedManually) return;
        const chunk = ev.data instanceof ArrayBuffer ? new Uint8Array(ev.data) : null;
        if (!chunk || chunk.length === 0) return;
        this.rxBuf = concatUint8([this.rxBuf, chunk]);
        this.processBuffer();
      };

      ws.onerror = () => {
        // onclose handles reconnect cleanly
      };

      ws.onclose = () => {
        if (this.ws !== ws) return;
        const wasConnected = this.connected;
        this.connected = false;
        this.ws = null;
        this.clearPing();
        if (wasConnected) {
          this.onDisconnect?.(this.url);
        }
        if (!this.closedManually) {
          this.scheduleReconnect();
        }
      };
    } catch {
      if (!this.closedManually) this.scheduleReconnect();
    }
  }

  processBuffer() {
    while (this.rxBuf.length >= 2) {
      const header = this.rxBuf[0];
      const rem = decodeRemainingLength(this.rxBuf, 1);
      if (!rem) return; // wait for more bytes
      if (rem.error) {
        this.rxBuf = new Uint8Array(0);
        return;
      }
      const totalLen = rem.nextOffset + rem.length;
      if (this.rxBuf.length < totalLen) return; // incomplete packet

      const body = this.rxBuf.slice(rem.nextOffset, totalLen);
      this.rxBuf = this.rxBuf.slice(totalLen);
      this.handlePacket(header, body);
    }
  }

  handlePacket(header, body) {
    const type = (header >> 4) & 0x0f;

    if (type === 2) {
      // CONNACK
      const returnCode = body[1];
      if (returnCode === 0) {
        this.connected = true;
        this.reconnectAttempts = 0;
        this.startPing();
        for (const topic of this.subscriptions) {
          this.sendSubscribe(topic);
        }
        this.onConnect?.(this.url);
      } else {
        try { this.ws?.close(); } catch {}
      }
    } else if (type === 3) {
      // PUBLISH
      if (body.length < 2) return;
      const qos = (header >> 1) & 0x03;
      const topicLen = (body[0] << 8) | body[1];
      let pos = 2 + topicLen;
      if (pos > body.length) return;
      const topic = textDecoder.decode(body.subarray(2, pos));
      if (qos > 0) pos += 2; // skip packet identifier if QoS > 0
      const payloadStr = textDecoder.decode(body.subarray(pos));
      this.onMessage?.(topic, payloadStr, this.url);
    }
  }

  subscribe(topic) {
    this.subscriptions.add(topic);
    if (this.connected) {
      this.sendSubscribe(topic);
    }
  }

  sendSubscribe(topic) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const pid = (this.packetId = (this.packetId % 65535) + 1);
    const pidBytes = new Uint8Array([(pid >> 8) & 0xff, pid & 0xff]);
    const topicBytes = encodeMqttString(topic);
    const qosByte = new Uint8Array([0]);
    try {
      this.ws.send(buildPacket(0x82, [pidBytes, topicBytes, qosByte]));
    } catch {}
  }

  publish(topic, payloadStr) {
    if (!this.connected || !this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    const topicBytes = encodeMqttString(topic);
    const payloadBytes = textEncoder.encode(payloadStr);
    try {
      this.ws.send(buildPacket(0x30, [topicBytes, payloadBytes]));
      return true;
    } catch {
      return false;
    }
  }

  startPing() {
    this.clearPing();
    this.pingTimer = setInterval(() => {
      if (this.connected && this.ws && this.ws.readyState === WebSocket.OPEN) {
        try {
          this.ws.send(new Uint8Array([0xc0, 0x00])); // PINGREQ
        } catch {}
      }
    }, Math.max(10000, (this.keepAliveSec - 5) * 1000));
  }

  clearPing() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  scheduleReconnect() {
    if (this.reconnectTimer || this.closedManually) return;
    const delay = Math.min(6000, 1000 * Math.pow(1.6, this.reconnectAttempts));
    this.reconnectAttempts += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  reconnectNow() {
    if (this.connected || this.closedManually || this.ws) return;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.connect();
  }

  clearTimers() {
    this.clearPing();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  close() {
    this.closedManually = true;
    this.connected = false;
    this.clearTimers();
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(new Uint8Array([0xe0, 0x00])); // DISCONNECT
        }
        this.ws.close();
      } catch {}
      this.ws = null;
    }
  }
}
