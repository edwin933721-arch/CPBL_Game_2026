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
    _seq: 0,
  };

  function normalizeCode(input) {
    const digits = String(input || '').replace(/[^0-9]/g, '').slice(-4);
    if (digits.length !== 4) return null;
    return digits;
  }

  function wantLocalLoopback() {
    try {
      const q = new URLSearchParams(root.location.search);
      if (q.get('localmp') === '1') return true;
    } catch (e) {}
    return typeof root.Peer !== 'function';
  }

  function emit(ev) {
    if (typeof MP._onEvent === 'function') MP._onEvent(ev);
  }

  MP.inviteUrl = function (code) {
    const digits = normalizeCode(code || MP.roomCode);
    const full = digits ? ('CPBL-' + digits) : (MP.roomCode || '');
    const base = root.location.origin + root.location.pathname;
    const localFlag = MP.transport === 'local' ? '&localmp=1' : '';
    return `${base}?room=${encodeURIComponent(full)}${localFlag}`;
  };

  function bindConn(conn) {
    MP._conn = conn;
    const markOpen = () => {
      if (MP.connected) return;
      MP.connected = true;
      emit({ type: 'connected', role: MP.role, code: MP.roomCode, transport: MP.transport });
    };
    if (conn.open) markOpen();
    conn.on('open', markOpen);
    conn.on('data', data => {
      if (data && typeof data === 'object') emit({ type: 'msg', data });
    });
    conn.on('close', () => {
      const was = MP.connected;
      MP.connected = false;
      if (was && MP.active) emit({ type: 'disconnected' });
    });
    conn.on('error', err => {
      emit({ type: 'error', error: (err && err.message) || String(err || 'Connection error') });
    });
  }

  function startLocalHost(digits) {
    if (typeof BroadcastChannel !== 'function') {
      emit({ type: 'error', error: 'Offline: PeerJS & BroadcastChannel unavailable' });
      return;
    }
    MP.transport = 'local';
    const bc = new BroadcastChannel('cpbl2026_mp_' + digits);
    MP._bc = bc;
    bc.onmessage = ev => {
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

  function startLocalGuest(digits) {
    if (typeof BroadcastChannel !== 'function') {
      emit({ type: 'error', error: 'Offline: PeerJS & BroadcastChannel unavailable' });
      return;
    }
    MP.transport = 'local';
    const bc = new BroadcastChannel('cpbl2026_mp_' + digits);
    MP._bc = bc;
    let acked = false;
    bc.onmessage = ev => {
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
    setTimeout(() => {
      if (!acked && MP.active && MP.role === 'guest') {
        emit({ type: 'error', error: 'ROOM_NOT_FOUND' });
      }
    }, 2500);
  }

  MP.hostRoom = function (onEvent, triesLeft) {
    MP.disconnect();
    MP._onEvent = onEvent;
    MP.active = true;
    MP.role = 'host';
    const digits = String(Math.floor(1000 + Math.random() * 9000));
    MP.roomCode = 'CPBL-' + digits;
    if (wantLocalLoopback()) {
      startLocalHost(digits);
      return;
    }
    MP.transport = 'peerjs';
    const peerId = 'cpbl2026-room-' + digits;
    try {
      const peer = new root.Peer(peerId, { config: { iceServers: ICE_SERVERS } });
      MP._peer = peer;
      peer.on('open', () => {
        emit({ type: 'hosting', code: MP.roomCode, shareUrl: MP.inviteUrl(MP.roomCode), transport: 'peerjs' });
      });
      peer.on('connection', conn => {
        if (MP.connected) { conn.close(); return; }
        bindConn(conn);
      });
      peer.on('error', err => {
        const type = err && err.type;
        if (type === 'unavailable-id' && (triesLeft == null ? 3 : triesLeft) > 0) {
          MP.hostRoom(onEvent, (triesLeft == null ? 3 : triesLeft) - 1);
          return;
        }
        emit({ type: 'error', error: (err && err.message) || type || 'PeerJS error' });
      });
    } catch (e) {
      startLocalHost(digits);
    }
  };

  MP.joinRoom = function (codeInput, onEvent) {
    const digits = normalizeCode(codeInput);
    if (!digits) {
      if (typeof onEvent === 'function') onEvent({ type: 'error', error: 'INVALID_CODE' });
      return false;
    }
    MP.disconnect();
    MP._onEvent = onEvent;
    MP.active = true;
    MP.role = 'guest';
    MP.roomCode = 'CPBL-' + digits;
    emit({ type: 'connecting', code: MP.roomCode });
    if (wantLocalLoopback()) {
      startLocalGuest(digits);
      return true;
    }
    MP.transport = 'peerjs';
    const targetId = 'cpbl2026-room-' + digits;
    try {
      const peer = new root.Peer(undefined, { config: { iceServers: ICE_SERVERS } });
      MP._peer = peer;
      peer.on('open', () => {
        const conn = peer.connect(targetId, { reliable: true });
        bindConn(conn);
      });
      peer.on('error', err => {
        const type = err && err.type;
        if (type === 'peer-unavailable') emit({ type: 'error', error: 'ROOM_NOT_FOUND' });
        else emit({ type: 'error', error: (err && err.message) || type || 'PeerJS error' });
      });
    } catch (e) {
      startLocalGuest(digits);
    }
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
