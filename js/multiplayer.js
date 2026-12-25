/*
 * CPBL Baseball 2026 - Plan A Friend Multiplayer (PeerJS WebRTC P2P + Local BroadcastChannel loopback)
 * Room code format: CPBL-XXXX (4 digits) -> peerId = "cpbl2026-room-XXXX"
 * Zero server required; works natively on Vercel & GitHub Pages!
 */
(function (root) {
  'use strict';

  const ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:global.stun.twilio.com:3478' },
  ];

  const PEERJS_CDNS = [
    'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js',
    'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.4/peerjs.min.js',
  ];

  const MP = {
    active: false,
    role: null,       // 'host' | 'guest'
    roomCode: null,   // 'CPBL-1234'
    connected: false,
    transport: null,  // 'peerjs' | 'local'
    _peer: null,
    _conn: null,
    _bc: null,
    _onEvent: null,
    _gen: 0,
    _timers: [],
    _keepalive: null,
    _sdkPromise: null,
  };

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

  function emit(ev) {
    if (typeof MP._onEvent === 'function') MP._onEvent(ev);
  }

  function trackTimer(id) {
    MP._timers.push(id);
    return id;
  }

  function clearTimers() {
    while (MP._timers.length) clearTimeout(MP._timers.pop());
    if (MP._keepalive) { clearInterval(MP._keepalive); MP._keepalive = null; }
  }

  function loadScript(url, timeoutMs) {
    return new Promise((resolve, reject) => {
      if (typeof root.Peer === 'function') { resolve(); return; }
      const s = document.createElement('script');
      let done = false;
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        s.remove();
        reject(new Error('timeout'));
      }, timeoutMs);
      s.src = url;
      s.async = true;
      s.onload = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (typeof root.Peer === 'function') resolve();
        else reject(new Error('missing Peer'));
      };
      s.onerror = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        s.remove();
        reject(new Error('load error'));
      };
      document.head.appendChild(s);
    });
  }

  function ensurePeerJS() {
    if (typeof root.Peer === 'function') return Promise.resolve();
    if (MP._sdkPromise) return MP._sdkPromise;
    MP._sdkPromise = (async () => {
      // If an existing async tag from index.html is still finishing, wait briefly first.
      const waitEnd = Date.now() + 1200;
      while (typeof root.Peer !== 'function' && Date.now() < waitEnd) {
        await new Promise(r => setTimeout(r, 150));
      }
      if (typeof root.Peer === 'function') return;
      for (const url of PEERJS_CDNS) {
        try {
          await loadScript(url, 6000);
          if (typeof root.Peer === 'function') return;
        } catch (e) {}
      }
      throw new Error('SDK_LOAD_FAILED');
    })().finally(() => {
      if (typeof root.Peer !== 'function') MP._sdkPromise = null;
    });
    return MP._sdkPromise;
  }

  MP.inviteUrl = function (code) {
    const digits = normalizeCode(code || MP.roomCode);
    const full = digits ? ('CPBL-' + digits) : (MP.roomCode || '');
    const base = root.location.origin + root.location.pathname;
    const localFlag = MP.transport === 'local' ? '&localmp=1' : '';
    return `${base}?room=${encodeURIComponent(full)}${localFlag}`;
  };

  function startKeepalive() {
    if (MP._keepalive) clearInterval(MP._keepalive);
    MP._keepalive = setInterval(() => {
      if (MP.connected && MP.transport === 'peerjs' && MP._conn && MP._conn.open) {
        try { MP._conn.send({ __ping: 1 }); } catch (e) {}
      }
    }, 10000);
  }

  function bindConn(conn, gen) {
    MP._conn = conn;
    let openTimer = null;
    const clearOpenTimer = () => {
      if (openTimer) { clearTimeout(openTimer); openTimer = null; }
    };
    const markOpen = () => {
      if (gen !== MP._gen || MP.connected) return;
      clearOpenTimer();
      MP.connected = true;
      startKeepalive();
      emit({ type: 'connected', role: MP.role, code: MP.roomCode, transport: MP.transport });
    };

    openTimer = trackTimer(setTimeout(() => {
      if (gen !== MP._gen || MP.connected) return;
      emit({ type: 'error', error: 'NAT_TIMEOUT' });
    }, 15000));

    const pc = conn.peerConnection;
    if (pc && typeof pc.addEventListener === 'function') {
      pc.addEventListener('iceconnectionstatechange', () => {
        if (gen !== MP._gen) return;
        if (pc.iceConnectionState === 'failed' && !MP.connected) {
          clearOpenTimer();
          emit({ type: 'error', error: 'NAT_TIMEOUT' });
        }
      });
    }

    if (conn.open) markOpen();
    conn.on('open', markOpen);
    conn.on('data', data => {
      if (gen !== MP._gen) return;
      if (data && typeof data === 'object' && !data.__ping) emit({ type: 'msg', data });
    });
    conn.on('close', () => {
      if (gen !== MP._gen) return;
      clearOpenTimer();
      if (MP._keepalive) { clearInterval(MP._keepalive); MP._keepalive = null; }
      const was = MP.connected;
      MP.connected = false;
      if (was && MP.active) emit({ type: 'disconnected' });
    });
    conn.on('error', err => {
      if (gen !== MP._gen) return;
      clearOpenTimer();
      emit({ type: 'error', error: (err && err.message) || String(err || 'Connection error') });
    });
  }

  function startLocalHost(digits, gen) {
    if (typeof BroadcastChannel !== 'function') {
      emit({ type: 'error', error: 'Offline: PeerJS & BroadcastChannel unavailable' });
      return;
    }
    MP.transport = 'local';
    const bc = new BroadcastChannel('cpbl2026_mp_' + digits);
    MP._bc = bc;
    bc.onmessage = ev => {
      if (gen !== MP._gen) return;
      const m = ev.data;
      if (!m || m.from === 'host') return;
      if (m.kind === 'join_req') {
        bc.postMessage({ from: 'host', kind: 'join_ack' });
        if (!MP.connected) {
          MP.connected = true;
          emit({ type: 'connected', role: 'host', code: MP.roomCode, transport: 'local' });
        }
      } else if (m.kind === 'bye') {
        MP.connected = false;
        emit({ type: 'disconnected' });
      } else if (m.kind === 'data') {
        emit({ type: 'msg', data: m.payload });
      }
    };
    emit({ type: 'hosting', code: MP.roomCode, shareUrl: MP.inviteUrl(MP.roomCode), transport: 'local' });
  }

  function startLocalGuest(digits, gen) {
    if (typeof BroadcastChannel !== 'function') {
      emit({ type: 'error', error: 'Offline: PeerJS & BroadcastChannel unavailable' });
      return;
    }
    MP.transport = 'local';
    const bc = new BroadcastChannel('cpbl2026_mp_' + digits);
    MP._bc = bc;
    let acked = false;
    bc.onmessage = ev => {
      if (gen !== MP._gen) return;
      const m = ev.data;
      if (!m || m.from === 'guest') return;
      if (m.kind === 'join_ack') {
        if (!acked) {
          acked = true;
          MP.connected = true;
          emit({ type: 'connected', role: 'guest', code: MP.roomCode, transport: 'local' });
        }
      } else if (m.kind === 'bye') {
        MP.connected = false;
        emit({ type: 'disconnected' });
      } else if (m.kind === 'data') {
        emit({ type: 'msg', data: m.payload });
      }
    };
    bc.postMessage({ from: 'guest', kind: 'join_req' });
    trackTimer(setTimeout(() => {
      if (gen !== MP._gen) return;
      if (!acked && MP.active && MP.role === 'guest') {
        emit({ type: 'error', error: 'ROOM_NOT_FOUND' });
      }
    }, 2500));
  }

  MP.hostRoom = function (onEvent, triesLeft) {
    MP.disconnect();
    const gen = MP._gen;
    MP._onEvent = onEvent;
    MP.active = true;
    MP.role = 'host';
    const digits = String(Math.floor(1000 + Math.random() * 9000));
    MP.roomCode = 'CPBL-' + digits;
    if (wantLocalLoopback()) {
      startLocalHost(digits, gen);
      return;
    }
    emit({ type: 'creating' });
    const needSdk = typeof root.Peer !== 'function';
    if (needSdk) emit({ type: 'loading_sdk' });

    ensurePeerJS().then(() => {
      if (gen !== MP._gen) return;
      MP.transport = 'peerjs';
      const peerId = 'cpbl2026-room-' + digits;
      let opened = false;
      const openTimer = trackTimer(setTimeout(() => {
        if (gen !== MP._gen || opened) return;
        emit({ type: 'error', error: 'SERVER_TIMEOUT' });
      }, 12000));
      const peer = new root.Peer(peerId, {
        pingInterval: 5000,
        config: { iceServers: ICE_SERVERS },
      });
      MP._peer = peer;
      peer.on('open', () => {
        if (gen !== MP._gen) return;
        opened = true;
        clearTimeout(openTimer);
        emit({ type: 'hosting', code: MP.roomCode, shareUrl: MP.inviteUrl(MP.roomCode), transport: 'peerjs' });
      });
      peer.on('connection', conn => {
        if (gen !== MP._gen) return;
        if (MP.connected) { conn.close(); return; }
        bindConn(conn, gen);
      });
      peer.on('disconnected', () => {
        if (gen !== MP._gen || MP.connected) return;
        try { if (!peer.destroyed) peer.reconnect(); } catch (e) {}
      });
      peer.on('error', err => {
        if (gen !== MP._gen) return;
        clearTimeout(openTimer);
        const type = err && err.type;
        if (type === 'unavailable-id' && (triesLeft == null ? 3 : triesLeft) > 0) {
          MP.hostRoom(onEvent, (triesLeft == null ? 3 : triesLeft) - 1);
          return;
        }
        if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed') {
          emit({ type: 'error', error: 'SERVER_TIMEOUT' });
          return;
        }
        emit({ type: 'error', error: (err && err.message) || type || 'PeerJS error' });
      });
    }).catch(() => {
      if (gen !== MP._gen) return;
      emit({ type: 'error', error: 'SDK_LOAD_FAILED' });
    });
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
    MP.roomCode = 'CPBL-' + digits;
    emit({ type: 'connecting', code: MP.roomCode });
    if (wantLocalLoopback()) {
      startLocalGuest(digits, gen);
      return true;
    }
    if (typeof root.Peer !== 'function') emit({ type: 'loading_sdk' });

    ensurePeerJS().then(() => {
      if (gen !== MP._gen) return;
      MP.transport = 'peerjs';
      const targetId = 'cpbl2026-room-' + digits;
      let opened = false;
      const openTimer = trackTimer(setTimeout(() => {
        if (gen !== MP._gen || opened) return;
        emit({ type: 'error', error: 'SERVER_TIMEOUT' });
      }, 12000));
      const peer = new root.Peer(undefined, {
        pingInterval: 5000,
        config: { iceServers: ICE_SERVERS },
      });
      MP._peer = peer;
      peer.on('open', () => {
        if (gen !== MP._gen) return;
        opened = true;
        clearTimeout(openTimer);
        const conn = peer.connect(targetId, { reliable: true, serialization: 'json' });
        bindConn(conn, gen);
      });
      peer.on('error', err => {
        if (gen !== MP._gen) return;
        clearTimeout(openTimer);
        const type = err && err.type;
        if (type === 'peer-unavailable') emit({ type: 'error', error: 'ROOM_NOT_FOUND' });
        else if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed') {
          emit({ type: 'error', error: 'SERVER_TIMEOUT' });
        } else {
          emit({ type: 'error', error: (err && err.message) || type || 'PeerJS error' });
        }
      });
    }).catch(() => {
      if (gen !== MP._gen) return;
      emit({ type: 'error', error: 'SDK_LOAD_FAILED' });
    });
    return true;
  };

  MP.send = function (payload) {
    if (!MP.active || !MP.connected) return false;
    if (MP.transport === 'local' && MP._bc) {
      MP._bc.postMessage({ from: MP.role, kind: 'data', payload });
      return true;
    }
    if (MP._conn && MP._conn.open) {
      MP._conn.send(payload);
      return true;
    }
    return false;
  };

  MP.disconnect = function () {
    MP._gen++;
    clearTimers();
    const wasLocal = MP.transport === 'local' && MP._bc;
    if (wasLocal) {
      try { MP._bc.postMessage({ from: MP.role, kind: 'bye' }); } catch (e) {}
      try { MP._bc.close(); } catch (e) {}
    }
    if (MP._conn) { try { MP._conn.close(); } catch (e) {} }
    if (MP._peer) { try { MP._peer.destroy(); } catch (e) {} }
    MP._peer = null;
    MP._conn = null;
    MP._bc = null;
    MP.active = false;
    MP.role = null;
    MP.roomCode = null;
    MP.connected = false;
    MP.transport = null;
  };

  root.MP = MP;
})(window);
