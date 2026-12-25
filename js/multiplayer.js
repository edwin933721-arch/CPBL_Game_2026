/*
 * CPBL Baseball 2026 - Zero-Dependency Multiplayer Relay
 * Uses Port-443 Secure WebSocket (wss://) MQTT 3.1.1 pub/sub (works across 4G/5G CGNAT,
 * symmetric NAT, campus/office Wi-Fi, Safari/iOS/Android & ad-blockers with zero external CDNs).
 * Also supports ?localmp=1 BroadcastChannel loopback for offline 2-tab testing.
 */
(function (root) {
  'use strict';

  const BROKERS = [
    'wss://mqtt.eclipseprojects.io/mqtt', // Port 443 (standard HTTPS/WSS)
    'wss://broker.emqx.io:8084/mqtt',     // Backup WSS broker
    'wss://broker.hivemq.com:8884/mqtt',  // Backup WSS broker
  ];

  const enc = new TextEncoder();
  const dec = new TextDecoder();

  // ------------------------------------------------------------------ MQTT 3.1.1 codec
  function encodeRemLen(len) {
    const out = [];
    do {
      let b = len % 128;
      len = Math.floor(len / 128);
      if (len > 0) b |= 0x80;
      out.push(b);
    } while (len > 0);
    return out;
  }

  function encodeUtf8Str(s) {
    const bytes = enc.encode(String(s));
    const out = new Uint8Array(2 + bytes.length);
    out[0] = (bytes.length >>> 8) & 0xff;
    out[1] = bytes.length & 0xff;
    out.set(bytes, 2);
    return out;
  }

  function concatBytes(parts) {
    let total = 0;
    for (let i = 0; i < parts.length; i++) total += parts[i].length;
    const out = new Uint8Array(total);
    let off = 0;
    for (let i = 0; i < parts.length; i++) {
      out.set(parts[i], off);
      off += parts[i].length;
    }
    return out;
  }

  function buildPacket(headerByte, bodyParts) {
    const body = bodyParts ? concatBytes(bodyParts) : new Uint8Array(0);
    const rem = encodeRemLen(body.length);
    const head = new Uint8Array(1 + rem.length);
    head[0] = headerByte;
    for (let i = 0; i < rem.length; i++) head[i + 1] = rem[i];
    return concatBytes([head, body]);
  }

  function pktConnect(clientId) {
    // Variable header: Protocol Name "MQTT", Level 4 (3.1.1), Clean Session (0x02), KeepAlive 60s
    const vh = new Uint8Array([0x00, 0x04, 0x4d, 0x51, 0x54, 0x54, 0x04, 0x02, 0x00, 0x3c]);
    return buildPacket(0x10, [vh, encodeUtf8Str(clientId)]);
  }

  function pktSubscribe(topic, packetId) {
    const pid = packetId || 1;
    const vh = new Uint8Array([(pid >>> 8) & 0xff, pid & 0xff]);
    return buildPacket(0x82, [vh, encodeUtf8Str(topic), new Uint8Array([0x00])]);
  }

  function pktPublish(topic, text) {
    return buildPacket(0x30, [encodeUtf8Str(topic), enc.encode(String(text))]);
  }

  function pktPingReq() { return new Uint8Array([0xc0, 0x00]); }
  function pktDisconnect() { return new Uint8Array([0xe0, 0x00]); }

  function createRxParser(onPacket) {
    let buf = new Uint8Array(0);
    return {
      push(chunk) {
        const bytes = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
        if (!bytes.length) return;
        buf = buf.length ? concatBytes([buf, bytes]) : bytes.slice();
        while (buf.length >= 2) {
          const header = buf[0];
          const type = header >>> 4;
          let mul = 1, remLen = 0, idx = 1, completeLen = false;
          while (idx < buf.length) {
            const b = buf[idx++];
            remLen += (b & 0x7f) * mul;
            if ((b & 0x80) === 0) { completeLen = true; break; }
            mul *= 128;
            if (mul > 128 * 128 * 128) {
              // Malformed frame: reset buffer safely
              buf = new Uint8Array(0);
              return;
            }
          }
          if (!completeLen || buf.length < idx + remLen) break;
          const body = buf.subarray(idx, idx + remLen);
          buf = buf.length === idx + remLen ? new Uint8Array(0) : buf.slice(idx + remLen);
          if (type === 2) {
            onPacket({ type: 'connack', rc: body.length >= 2 ? body[1] : 1 });
          } else if (type === 9) {
            onPacket({ type: 'suback' });
          } else if (type === 13) {
            onPacket({ type: 'pingresp' });
          } else if (type === 3 && body.length >= 2) {
            const qos = (header & 0x06) >>> 1;
            const tLen = (body[0] << 8) | body[1];
            let pOff = 2 + tLen;
            if (qos > 0) pOff += 2;
            if (pOff <= body.length) {
              const topic = dec.decode(body.subarray(2, 2 + tLen));
              const payload = dec.decode(body.subarray(pOff));
              onPacket({ type: 'publish', topic, payload });
            }
          }
        }
      },
      reset() { buf = new Uint8Array(0); },
    };
  }

  // ------------------------------------------------------------------ MP state & helpers
  const MP = {
    active: false,
    role: null,       // 'host' | 'guest'
    roomCode: null,   // 'CPBL-1234'
    connected: false,
    transport: null,  // 'wss' | 'local'
    brokerIdx: 0,
    _ws: null,
    _bc: null,
    _onEvent: null,
    _gen: 0,
    _sid: null,
    _peerSid: null,
    _seq: 0,
    _lastPeerSeq: 0,
    _topic: null,
    _timers: [],
    _intervals: [],
    _mqtt: { pktConnect, pktSubscribe, pktPublish, pktPingReq, pktDisconnect, createRxParser },
  };

  function makeSid() {
    return 's' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  }

  function normalizeCode(input) {
    const digits = String(input || '').replace(/[^0-9]/g, '').slice(-4);
    if (digits.length !== 4) return null;
    return digits;
  }

  function wantLocalLoopback() {
    try {
      const q = new URLSearchParams(root.location.search);
      return q.get('localmp') === '1';
    } catch (e) {}
    return false;
  }

  function readSrvHint() {
    try {
      const q = new URLSearchParams(root.location.search);
      const s = parseInt(q.get('srv'), 10);
      if (s >= 0 && s < BROKERS.length) return s;
    } catch (e) {}
    return 0;
  }

  function emit(ev) {
    if (typeof MP._onEvent === 'function') MP._onEvent(ev);
  }

  function trackTimer(id) { MP._timers.push(id); return id; }
  function trackInterval(id) { MP._intervals.push(id); return id; }
  function clearTimers() {
    while (MP._timers.length) clearTimeout(MP._timers.pop());
    while (MP._intervals.length) clearInterval(MP._intervals.pop());
  }

  function closeWsOnly() {
    const ws = MP._ws;
    MP._ws = null;
    if (ws) {
      try { if (ws.readyState === 1) ws.send(pktDisconnect()); } catch (e) {}
      try { ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null; ws.close(); } catch (e) {}
    }
  }

  MP.inviteUrl = function (code) {
    const digits = normalizeCode(code || MP.roomCode);
    const full = digits ? ('CPBL-' + digits) : (MP.roomCode || '');
    const base = root.location.origin + root.location.pathname;
    const localFlag = MP.transport === 'local' ? '&localmp=1' : '';
    const srvFlag = (MP.transport === 'wss' && MP.brokerIdx > 0) ? `&srv=${MP.brokerIdx}` : '';
    return `${base}?room=${encodeURIComponent(full)}${srvFlag}${localFlag}`;
  };

  function sendEnvelope(env) {
    if (MP.transport === 'local' && MP._bc) {
      MP._bc.postMessage(env);
      return true;
    }
    if (MP.transport === 'wss' && MP._ws && MP._ws.readyState === 1 && MP._topic) {
      try {
        MP._ws.send(pktPublish(MP._topic, JSON.stringify(env)));
        return true;
      } catch (e) {
        return false;
      }
    }
    return false;
  }

  function startWssKeepalive(gen) {
    trackInterval(setInterval(() => {
      if (gen !== MP._gen || !MP._ws || MP._ws.readyState !== 1) return;
      try { MP._ws.send(pktPingReq()); } catch (e) {}
    }, 25000));
    trackInterval(setInterval(() => {
      if (gen !== MP._gen || !MP.connected || MP.transport !== 'wss') return;
      sendEnvelope({ sid: MP._sid, from: MP.role, kind: 'ping' });
    }, 15000));
  }

  function handleEnvelope(m, gen) {
    if (gen !== MP._gen || !m || typeof m !== 'object') return;
    if (m.sid && m.sid === MP._sid) return;
    if (m.from === MP.role) return;

    if (MP.role === 'host') {
      if (m.kind === 'join_req') {
        if (MP.connected && MP._peerSid && MP._peerSid !== m.sid) return;
        MP._peerSid = m.sid;
        MP._lastPeerSeq = 0;
        sendEnvelope({ sid: MP._sid, from: 'host', kind: 'join_ack', to: m.sid });
        if (!MP.connected) {
          MP.connected = true;
          emit({ type: 'connected', role: 'host', code: MP.roomCode, transport: MP.transport });
        }
        return;
      }
      if (!MP.connected || (MP._peerSid && m.sid && m.sid !== MP._peerSid)) return;
    } else {
      if (m.kind === 'join_ack') {
        if (m.to && m.to !== MP._sid) return;
        if (!MP.connected) {
          MP._peerSid = m.sid;
          MP._lastPeerSeq = 0;
          MP.connected = true;
          emit({ type: 'connected', role: 'guest', code: MP.roomCode, transport: MP.transport });
        }
        return;
      }
      if (!MP.connected || (MP._peerSid && m.sid && m.sid !== MP._peerSid)) return;
    }

    if (m.kind === 'ping') return;
    if (m.kind === 'bye') {
      const was = MP.connected;
      MP.connected = false;
      if (was && MP.active) emit({ type: 'disconnected' });
      return;
    }
    if (m.kind === 'data' && m.payload && typeof m.payload === 'object') {
      if (typeof m.seq === 'number') {
        if (m.seq <= MP._lastPeerSeq) return;
        MP._lastPeerSeq = m.seq;
      }
      emit({ type: 'msg', data: m.payload });
    }
  }

  function openMqttBroker(idx, topic, gen, onReady, onFail) {
    closeWsOnly();
    const url = BROKERS[idx];
    if (!url || typeof WebSocket !== 'function') { onFail(); return; }
    let settled = false;
    let ws;
    const failOnce = () => {
      if (settled || gen !== MP._gen) return;
      settled = true;
      clearTimeout(tId);
      closeWsOnly();
      onFail();
    };
    const tId = trackTimer(setTimeout(failOnce, 5000));
    try {
      ws = new WebSocket(url, 'mqtt');
      ws.binaryType = 'arraybuffer';
    } catch (e) {
      failOnce();
      return;
    }
    MP._ws = ws;
    const parser = createRxParser(pkt => {
      if (gen !== MP._gen) return;
      if (pkt.type === 'connack') {
        if (pkt.rc !== 0) { failOnce(); return; }
        try { ws.send(pktSubscribe(topic, 1)); } catch (e) { failOnce(); }
      } else if (pkt.type === 'suback') {
        if (!settled) {
          settled = true;
          clearTimeout(tId);
          MP.brokerIdx = idx;
          MP.transport = 'wss';
          MP._topic = topic;
          onReady(idx);
        }
      } else if (pkt.type === 'publish') {
        try {
          const parsed = JSON.parse(pkt.payload);
          handleEnvelope(parsed, gen);
        } catch (e) {}
      }
    });
    ws.onopen = () => {
      if (gen !== MP._gen) return;
      try { ws.send(pktConnect('cpbl26_' + MP._sid)); } catch (e) { failOnce(); }
    };
    ws.onmessage = ev => {
      if (gen !== MP._gen || !(ev.data instanceof ArrayBuffer)) return;
      parser.push(ev.data);
    };
    ws.onerror = () => {
      if (!settled) failOnce();
    };
    ws.onclose = () => {
      if (gen !== MP._gen) return;
      if (!settled) { failOnce(); return; }
      if (MP.connected && MP.active) {
        MP.connected = false;
        emit({ type: 'disconnected' });
      }
    };
  }

  // ------------------------------------------------------------------ local BroadcastChannel loopback
  function startLocalHost(digits, gen) {
    if (typeof BroadcastChannel !== 'function') {
      emit({ type: 'error', error: 'SERVER_TIMEOUT' });
      return;
    }
    MP.transport = 'local';
    const bc = new BroadcastChannel('cpbl2026_mp_' + digits);
    MP._bc = bc;
    bc.onmessage = ev => handleEnvelope(ev.data, gen);
    emit({ type: 'hosting', code: MP.roomCode, shareUrl: MP.inviteUrl(MP.roomCode), transport: 'local' });
  }

  function startLocalGuest(digits, gen) {
    if (typeof BroadcastChannel !== 'function') {
      emit({ type: 'error', error: 'SERVER_TIMEOUT' });
      return;
    }
    MP.transport = 'local';
    const bc = new BroadcastChannel('cpbl2026_mp_' + digits);
    MP._bc = bc;
    bc.onmessage = ev => handleEnvelope(ev.data, gen);
    sendEnvelope({ sid: MP._sid, from: 'guest', kind: 'join_req' });
    trackTimer(setTimeout(() => {
      if (gen !== MP._gen) return;
      if (!MP.connected && MP.active && MP.role === 'guest') {
        emit({ type: 'error', error: 'ROOM_NOT_FOUND' });
      }
    }, 2500));
  }

  // ------------------------------------------------------------------ public API
  MP.hostRoom = function (onEvent) {
    MP.disconnect();
    const gen = MP._gen;
    MP._onEvent = onEvent;
    MP.active = true;
    MP.role = 'host';
    MP._sid = makeSid();
    MP._peerSid = null;
    MP._seq = 0;
    MP._lastPeerSeq = 0;
    const digits = String(Math.floor(1000 + Math.random() * 9000));
    MP.roomCode = 'CPBL-' + digits;
    const topic = 'cpbl2026/v1/room/' + digits;

    if (wantLocalLoopback()) {
      startLocalHost(digits, gen);
      return;
    }

    emit({ type: 'creating' });
    const tryBroker = idx => {
      if (gen !== MP._gen) return;
      if (idx >= BROKERS.length) {
        emit({ type: 'error', error: 'SERVER_TIMEOUT' });
        return;
      }
      openMqttBroker(idx, topic, gen, () => {
        startWssKeepalive(gen);
        emit({ type: 'hosting', code: MP.roomCode, shareUrl: MP.inviteUrl(MP.roomCode), transport: 'wss' });
      }, () => tryBroker(idx + 1));
    };
    tryBroker(0);
  };

  MP.joinRoom = function (codeInput, onEvent) {
    const digits = normalizeCode(codeInput);
    if (!digits) {
      if (typeof onEvent === 'function') onEvent({ type: 'error', error: 'INVALID_CODE' });
      return false;
    }
    MP.disconnect();
    const gen = MP._gen;
    MP._onEvent = onEvent;
    MP.active = true;
    MP.role = 'guest';
    MP._sid = makeSid();
    MP._peerSid = null;
    MP._seq = 0;
    MP._lastPeerSeq = 0;
    MP.roomCode = 'CPBL-' + digits;
    const topic = 'cpbl2026/v1/room/' + digits;
    emit({ type: 'connecting', code: MP.roomCode });

    if (wantLocalLoopback()) {
      startLocalGuest(digits, gen);
      return true;
    }

    const hint = readSrvHint();
    const order = [hint];
    for (let i = 0; i < BROKERS.length; i++) {
      if (i !== hint) order.push(i);
    }

    let anyBrokerReachable = false;
    const tryOrder = pos => {
      if (gen !== MP._gen || MP.connected) return;
      if (pos >= order.length) {
        emit({ type: 'error', error: anyBrokerReachable ? 'ROOM_NOT_FOUND' : 'SERVER_TIMEOUT' });
        return;
      }
      const bIdx = order[pos];
      openMqttBroker(bIdx, topic, gen, () => {
        anyBrokerReachable = true;
        startWssKeepalive(gen);
        let reqTimer = null;
        const sendReq = () => {
          if (gen !== MP._gen || MP.connected) return;
          sendEnvelope({ sid: MP._sid, from: 'guest', kind: 'join_req' });
        };
        sendReq();
        reqTimer = trackInterval(setInterval(() => {
          if (gen !== MP._gen || MP.connected) { clearInterval(reqTimer); return; }
          sendReq();
        }, 1100));
        trackTimer(setTimeout(() => {
          clearInterval(reqTimer);
          if (gen !== MP._gen || MP.connected) return;
          // No ack from this broker — try next broker in case host connected to a backup
          closeWsOnly();
          tryOrder(pos + 1);
        }, 4500));
      }, () => tryOrder(pos + 1));
    };
    tryOrder(0);
    return true;
  };

  MP.send = function (payload) {
    if (!MP.active || !MP.connected) return false;
    MP._seq += 1;
    return sendEnvelope({ sid: MP._sid, from: MP.role, kind: 'data', seq: MP._seq, payload });
  };

  MP.disconnect = function () {
    if (MP.active && MP.connected && MP._sid) {
      try { sendEnvelope({ sid: MP._sid, from: MP.role, kind: 'bye' }); } catch (e) {}
    }
    MP._gen++;
    clearTimers();
    if (MP._bc) {
      try { MP._bc.close(); } catch (e) {}
    }
    closeWsOnly();
    MP._bc = null;
    MP._topic = null;
    MP._peerSid = null;
    MP._seq = 0;
    MP._lastPeerSeq = 0;
    MP.active = false;
    MP.role = null;
    MP.roomCode = null;
    MP.connected = false;
    MP.transport = null;
  };

  if (typeof root.addEventListener === 'function') {
    root.addEventListener('beforeunload', () => {
      try { MP.disconnect(); } catch (e) {}
    });
  }

  root.MP = MP;
})(typeof window !== 'undefined' ? window : globalThis);
