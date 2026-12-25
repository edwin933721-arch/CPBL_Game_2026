/* CPBL Baseball 2026 - game controller, UI, input, loop */
(function () {
  'use strict';

  const TEAMS = window.CPBL_TEAMS;
  const E = window.Engine;
  const R = window.Renderer;
  const R3 = window.Renderer3D;
  const RT = window.RendererThree;
  const S = window.Sound;
  const I = window.I18N;
  const MP = window.MP;

  const $ = id => document.getElementById(id);
  const cv3d = $('cv3d');
  const cv = $('cv');
  const ctx = cv.getContext('2d');
  cv.width = R.W;
  cv.height = R.H;
  let active3D = null; // RT (Three.js PBR) or R3 (built-in WebGL) or null (2D)

  // ------------------------------------------------------------------ state
  let mode = 'play'; // 'play' | 'watch'
  let awayIdx = 1;   // Uni-Lions
  let homeIdx = 0;   // CTBC Brothers
  let userSide = 1;  // 0 = away, 1 = home, null = watch
  let game = null;

  // scene state: 'menu' | 'banner' | 'bat_wait' | 'pitch_aim' | 'pitch_meter' | 'windup' | 'flight' | 'result' | 'field' | 'final'
  let state = 'menu';
  let pausedFrom = null;
  let timer = 0;
  let nextAction = null;

  // active pitch / play state
  let curPitch = null;
  let curPitchType = 'FF';
  let curTarget = { x: 0, y: 2.5 };
  let targetLocked = false;
  let pci = { x: 0, y: 2.5 };
  let pciSwingType = 'normal';
  let meterVal = 0;
  let meterDir = 1;
  let meterZone = { lo: 0.66, hi: 0.84 };
  let meterQuality = 0.8;
  let meterSpeed = 1.65;
  let pitcherPhase = 0;
  let flightU = 0;
  let flightScale = 1;
  let swingAnim = null;
  let swingTaken = false;
  let swingPendingResult = null;
  let ballPos = null;
  let ballTrail = [];
  let mittPos = null;
  let flash = null;
  let camShake = 0;
  let catchSoundPlayed = false;
  let throwsCaughtCount = 0;
  let activePlay = null;
  let fieldT = 0;
  let pitchMarks = [];
  let lastEv = null;
  let lastPitchCall = null;
  let lastBanner = null;
  let lastMsg = null;
  let drumsOn = false;
  let muted = false;
  let todIdx = 0;
  const TOD_MODES = ['bright', 'warm', 'show'];
  const TOD_LABELS_ZH = ['標準', '暖光', '聚光'];
  const TOD_LABELS_EN = ['STD', 'WARM', 'SHOW'];
  let lastTime = 0;

  // Custom pre-game lineups (cloned arrays; never mutate CPBL_TEAMS originals)
  const customRosters = {}; // teamId -> { lineup: [...], bench: [...] }
  let editingTeamIdx = null;
  let selectedStarterIdx = null;

  // In-game roster manager state
  let rosterTab = 'lineup';
  let inGameSelLineup = null;
  let inGameSelBase = null;

  // Power Pros batting feel state
  let powerMode = false;
  let shiftHeld = false;
  let stealArmed = false;
  let cpuStealArmed = false;
  let cpuPickoffDoneThisPitch = false;
  let pciStyle = 'bat'; // 'bat' | 'frame'
  let pendingPlay = null;
  let stealthAim = true;
  let batMode = 'zone'; // 'zone' | 'timing'
  try {
    const savedBm = localStorage.getItem('cpbl_bat_mode');
    if (savedBm === 'timing' || savedBm === 'zone') batMode = savedBm;
  } catch (e) {}
  let hitStop = 0;
  let lastTimingTn = null;
  let touchMode = ('ontouchstart' in window) || ((navigator.maxTouchPoints || 0) > 0);
  let lastTouchBtnMs = 0;

  // Plan A PeerJS Multiplayer state
  let mpWaitSwing = false;
  let mpPendingPitch = null;
  let mpPendingSwing = null;
  let mpAwaySPIdx = 0;
  let mpHomeSPIdx = 0;
  let mpInningsVal = 9;
  let mpToastTimer = null;
  const randSeed = () => (Math.floor(Math.random() * 4294967295) >>> 0);

  // keyboard movement for PCI
  const keys = {};

  function gradeBadge(v) {
    const gr = E.grade(v);
    return `<span class="pp-badge" style="background:${gr.col}">${gr.g}</span>`;
  }
  function trajBadge(pow) {
    const tr = E.trajectory(pow);
    const arrows = ['', '→', '↗', '↗', '⬆'];
    return `<span class="pp-traj">${I.t('trajLbl')} ${tr} ${arrows[tr]}</span>`;
  }
  function buildPitchCompassSVG(p, selType, size) {
    const s = size || 84, cx = s / 2, cy = s / 2, maxR = s * 0.42;
    const hand = p.throws === 'L' ? -1 : 1;
    let svg = `<svg class="pitch-compass" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">`;
    // Center cross axes
    svg += `<line x1="${cx}" y1="6" x2="${cx}" y2="${s - 6}" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>`;
    svg += `<line x1="6" y1="${cy}" x2="${s - 6}" y2="${cy}" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>`;
    svg += `<circle cx="${cx}" cy="${cy}" r="3.2" fill="#fff" opacity="0.8"/>`;
    p.pitches.forEach(pt => {
      const def = E.PITCHES[pt.type];
      if (!def) return;
      const lv = E.breakLevel(pt.r);
      const isSel = selType && selType === pt.type;
      if (E.FASTBALLS[pt.type] && pt.type === 'FF') {
        svg += `<circle cx="${cx}" cy="${cy - (maxR * 0.32 * lv) / 7}" r="${isSel ? 5 : 3.2}" fill="${def.color}" opacity="${isSel ? 1 : 0.8}"/>`;
        return;
      }
      const vx = def.bx * hand;
      const vy = -def.by; // positive downward on SVG
      const mag = Math.max(0.1, Math.hypot(vx, vy));
      const nx = vx / mag, ny = vy / mag;
      const len = 8 + (maxR - 8) * (lv / 7);
      const ex = cx + nx * len, ey = cy + ny * len;
      svg += `<line x1="${cx}" y1="${cy}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${def.color}" stroke-width="${isSel ? 4.2 : 2.6}" stroke-linecap="round" opacity="${isSel ? 1 : 0.78}"/>`;
      svg += `<circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="${isSel ? 4.2 : 2.8}" fill="${def.color}"/>`;
      if (isSel) {
        svg += `<circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="7" fill="none" stroke="#ffd740" stroke-width="1.6"/>`;
      }
    });
    svg += `</svg>`;
    return svg;
  }
  function setBatMode(m) {
    batMode = m === 'timing' ? 'timing' : 'zone';
    try { localStorage.setItem('cpbl_bat_mode', batMode); } catch (e) {}
    if (game) game.opt.batMode = batMode;
    if ($('optBatMode')) $('optBatMode').value = batMode;
    updateBatActionsUI();
    if (game && game.isUserBatting() && ['bat_wait', 'windup', 'flight'].includes(state)) {
      setHint(I.t(batMode === 'timing' ? 'batTimingHint' : 'batHint'));
    }
  }

  function updateBatActionsUI() {
    const bar = $('batActions');
    if (!bar) return;
    const batStates = mode === 'local2p' ? ['windup', 'flight'] : ['bat_wait', 'mp_wait_pitch', 'windup', 'flight'];
    const show = game && game.isUserBatting() && batStates.includes(state);
    bar.classList.toggle('hidden', !show);
    if (!show) return;
    const pwrBtn = $('pwrToggleBtn');
    const stBtn = $('stealBtn');
    if (pwrBtn) {
      pwrBtn.classList.toggle('active-pwr', powerMode || shiftHeld);
      pwrBtn.textContent = I.t('powerSwingBtn');
    }
    if (stBtn) {
      const canSt = game.canSteal();
      stBtn.disabled = !canSt;
      stBtn.classList.toggle('active-steal', stealArmed && !!canSt);
      if (canSt) {
        const pct = Math.round(game.stealSuccessProb(canSt.from, null) * 100);
        const held = ((game.pickoffs && game.pickoffs[canSt.from - 1]) || 0) > 0;
        stBtn.textContent = I.t('stealProbFmt', pct, held);
      } else {
        stBtn.textContent = I.t('stealBtn');
      }
    }
    const bmBtn = $('batModeBtn');
    if (bmBtn) {
      bmBtn.classList.toggle('active-timing', batMode === 'timing');
      bmBtn.textContent = I.t(batMode === 'timing' ? 'batModeTimingBtn' : 'batModeZoneBtn');
    }
    const pciBtn = $('pciToggleBtn');
    if (pciBtn) {
      pciBtn.classList.toggle('hidden', batMode === 'timing');
      pciBtn.textContent = I.t(pciStyle === 'bat' ? 'pciBatBtn' : 'pciFrameBtn');
    }
  }

  // ------------------------------------------------------------------ scaling & coords
  function fitStage() {
    const s = Math.min(window.innerWidth / R.W, window.innerHeight / R.H);
    $('stage').style.transform = `translate(-50%, -50%) scale(${s})`;
  }
  window.addEventListener('resize', fitStage);
  window.addEventListener('orientationchange', () => setTimeout(fitStage, 120));
  fitStage();

  function clientToCanvas(cx, cy) {
    const rect = cv.getBoundingClientRect();
    return {
      x: (cx - rect.left) * (R.W / rect.width),
      y: (cy - rect.top) * (R.H / rect.height),
    };
  }
  function plateCoordsFromCanvas(sx, sy, padX, padY) {
    const p = R.catcherCam.unproj(sx, sy, 0);
    const Z = E.ZONE;
    return {
      x: E.clamp(p.x, Z.x0 - padX, Z.x1 + padX),
      y: E.clamp(p.y, Z.y0 - padY, Z.y1 + padY),
    };
  }

  // ------------------------------------------------------------------ screen helpers
  function showScreen(id) {
    ['title', 'setup', 'howto', 'pause', 'bullpen', 'lineupModal', 'mpModal', 'final'].forEach(s => {
      $(s).classList.toggle('hidden', s !== id);
    });
  }
  function showHud(on) {
    $('hud').classList.toggle('hidden', !on);
  }

  function renderTeamStrip() {
    const el = $('teamStrip');
    el.innerHTML = TEAMS.map((t, i) =>
      `<div class="team-chip" data-idx="${i}" style="--tc:${t.color}">
        ${I.tShort(t)}<small>${I.tSub(t)}</small><span class="tc-city">${t.city || ''}</span>
      </div>`
    ).join('');
    el.querySelectorAll('.team-chip').forEach(ch => {
      ch.addEventListener('click', () => {
        S.init(); S.click();
        homeIdx = +ch.dataset.idx;
        awayIdx = (homeIdx + 1) % TEAMS.length;
        mode = 'play';
        openSetup();
      });
    });
  }

  function renderSetupGrids() {
    const fill = (gridId, selIdx, otherIdx, onPick) => {
      const el = $(gridId);
      el.innerHTML = TEAMS.map((t, i) =>
        `<div class="tcard ${i === selIdx ? 'sel' : ''}" data-i="${i}" style="background:${t.color};color:${t.text}">
          <div class="tn">${I.tShort(t)}</div>
          <div class="te">${I.tSub(t)}</div>
        </div>`
      ).join('');
      el.querySelectorAll('.tcard').forEach(card => {
        card.addEventListener('click', () => {
          const i = +card.dataset.i;
          if (i === otherIdx) return;
          S.init(); S.click();
          onPick(i);
          renderSetupGrids();
        });
      });
    };
    fill('awayGrid', awayIdx, homeIdx, i => { awayIdx = i; });
    fill('homeGrid', homeIdx, awayIdx, i => { homeIdx = i; });
    fillSP('awaySP', TEAMS[awayIdx]);
    fillSP('homeSP', TEAMS[homeIdx]);
    const aBtn = $('awayLineupBtn'), hBtn = $('homeLineupBtn');
    if (aBtn) {
      const has = !!customRosters[TEAMS[awayIdx].id];
      aBtn.classList.toggle('customized', has);
      aBtn.textContent = I.t(has ? 'editLineupCustom' : 'editLineup');
    }
    if (hBtn) {
      const has = !!customRosters[TEAMS[homeIdx].id];
      hBtn.classList.toggle('customized', has);
      hBtn.textContent = I.t(has ? 'editLineupCustom' : 'editLineup');
    }
    $('setupTitle').textContent = I.t(mode === 'watch' ? 'watchTitle' : (mode === 'local2p' ? 'local2pTitle' : 'setupTitle'));
    $('diffLabel').classList.toggle('hidden', mode === 'watch');
    if ($('roleLabel')) $('roleLabel').classList.toggle('hidden', mode === 'watch' || mode === 'local2p');
    if ($('batModeLabel')) $('batModeLabel').classList.toggle('hidden', mode === 'watch');
    if ($('optBatMode')) $('optBatMode').value = batMode;
    document.querySelectorAll('.you').forEach(el => el.classList.toggle('hidden', mode === 'watch' || mode === 'local2p'));
  }

  // ------------------------------------------------------------------ Pre-Game Lineup Editor
  function getDraftRoster(teamDef) {
    if (!customRosters[teamDef.id]) {
      customRosters[teamDef.id] = {
        lineup: teamDef.lineup.map(r => r.slice()),
        bench: (teamDef.bench || []).map(r => r.slice()),
      };
    }
    return customRosters[teamDef.id];
  }
  function openLineupEditor(teamIdx) {
    editingTeamIdx = teamIdx;
    selectedStarterIdx = null;
    renderLineupModal();
    showScreen('lineupModal');
  }
  function renderLineupModal() {
    if (editingTeamIdx == null) return;
    const teamDef = TEAMS[editingTeamIdx];
    const draft = getDraftRoster(teamDef);
    $('lineupTitle').textContent = `${I.tName(teamDef)} · ${I.t('editLineup')}`;
    const pRowName = r => (I.lang === 'en' ? (r[1] || r[0]) : r[0]);
    const pRowSub = r => (I.lang === 'en' ? r[0] : (r[1] || ''));
    const sEl = $('lineupStarters');
    sEl.innerHTML = draft.lineup.map((r, i) => `
      <div class="lrow ${selectedStarterIdx === i ? 'sel' : ''}" data-sidx="${i}">
        <span class="ord">${i + 1}</span>
        <span class="pos">${r[2]}</span>
        <span class="nm">${pRowName(r)}<small>${r[3]} · ${pRowSub(r)}</small></span>
        <span class="grades">${trajBadge(r[5])}${gradeBadge(r[4])}${gradeBadge(r[5])}${gradeBadge(r[7])}${gradeBadge(r[8])}</span>
        <span class="mv">
          <button data-mv="${i}:-1" ${i === 0 ? 'disabled' : ''}>▲</button>
          <button data-mv="${i}:1" ${i === 8 ? 'disabled' : ''}>▼</button>
        </span>
      </div>`).join('');
    sEl.querySelectorAll('[data-sidx]').forEach(row => {
      row.addEventListener('click', e => {
        if (e.target.closest('[data-mv]')) return;
        S.click();
        selectedStarterIdx = +row.dataset.sidx;
        renderLineupModal();
      });
    });
    sEl.querySelectorAll('[data-mv]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const [idxS, dirS] = btn.dataset.mv.split(':');
        const i = +idxS, j = i + (+dirS);
        if (j < 0 || j >= draft.lineup.length) return;
        const tmp = draft.lineup[i]; draft.lineup[i] = draft.lineup[j]; draft.lineup[j] = tmp;
        if (selectedStarterIdx === i) selectedStarterIdx = j;
        else if (selectedStarterIdx === j) selectedStarterIdx = i;
        S.click();
        renderLineupModal();
      });
    });

    const bEl = $('lineupBench');
    bEl.innerHTML = draft.bench.map((r, i) => `
      <div class="lrow" data-bidx="${i}">
        <span class="pos">${r[2]}</span>
        <span class="nm">${pRowName(r)}<small>${r[3]} · ${pRowSub(r)}</small></span>
        <span class="grades">${trajBadge(r[5])}${gradeBadge(r[4])}${gradeBadge(r[5])}${gradeBadge(r[7])}${gradeBadge(r[8])}</span>
      </div>`).join('');
    bEl.querySelectorAll('[data-bidx]').forEach(row => {
      row.addEventListener('click', () => {
        if (selectedStarterIdx == null) {
          selectedStarterIdx = 0;
        }
        const bi = +row.dataset.bidx;
        const st = draft.lineup[selectedStarterIdx];
        const bn = draft.bench[bi];
        const keptPos = st[2];
        const bnPos = bn[2];
        bn[2] = keptPos;
        st[2] = bnPos;
        draft.lineup[selectedStarterIdx] = bn;
        draft.bench[bi] = st;
        S.click();
        renderLineupModal();
      });
    });
  }

  function fillSP(selId, teamDef) {
    const sel = $(selId);
    const prev = sel.selectedIndex >= 0 ? sel.selectedIndex : 0;
    sel.innerHTML = teamDef.sp.map((p, i) => {
      const nm = I.lang === 'en' ? (p[1] || p[0]) : p[0];
      const sub = I.lang === 'en' ? '' : (p[1] ? ` ${p[1]}` : '');
      const th = I.t('throwsMap')[p[3]] || p[3];
      return `<option value="${i}">${nm}${sub} (${th} · ${p[4]} km/h)</option>`;
    }).join('');
    sel.selectedIndex = Math.min(prev, teamDef.sp.length - 1);
  }

  function openSetup() {
    state = 'menu';
    S.setAmbience(false);
    showHud(false);
    showScreen('setup');
    renderSetupGrids();
  }

  function openTitle() {
    if (MP && MP.active) MP.disconnect();
    mode = 'play';
    E.resetRng();
    state = 'menu';
    pausedFrom = null;
    mpWaitSwing = false;
    mpPendingPitch = null;
    mpPendingSwing = null;
    S.setAmbience(false);
    S.stopDrums();
    drumsOn = false;
    $('drumBtn').classList.add('off');
    if ($('mpBadge')) $('mpBadge').classList.add('hidden');
    if ($('mpChatBar')) $('mpChatBar').classList.add('hidden');
    pendingPlay = null;
    updateFieldControlsUI();
    lastTimingTn = null;
    hideTimingFeedback();
    updateTouchPadUI();
    showHud(false);
    showScreen('title');
    renderTeamStrip();
  }

  // ------------------------------------------------------------------ Multiplayer Lobby & Sync
  function showMpToast(txt, dur) {
    const el = $('mpToast');
    if (!el) return;
    el.textContent = txt;
    el.classList.remove('hidden');
    clearTimeout(mpToastTimer);
    mpToastTimer = setTimeout(() => el.classList.add('hidden'), dur || 1800);
  }

  function setMpBusy(busy) {
    if ($('mpHostBtn')) $('mpHostBtn').disabled = !!busy;
    if ($('mpJoinBtn')) $('mpJoinBtn').disabled = !!busy;
  }

  function openMpModal(prefillCode, autoJoin) {
    mode = 'mp';
    state = 'menu';
    S.setAmbience(false);
    showHud(false);
    $('mpConnectView').classList.remove('hidden');
    $('mpLobbyView').classList.add('hidden');
    $('mpHostBox').classList.add('hidden');
    $('mpStatusMsg').textContent = '';
    setMpBusy(false);
    if (prefillCode) $('mpCodeInput').value = prefillCode;
    showScreen('mpModal');
    if (autoJoin && prefillCode) {
      MP.joinRoom(prefillCode, handleMpEvent);
    }
  }

  function renderMpLobby() {
    if (!MP || !MP.active) return;
    const isHost = MP.role === 'host';
    $('mpConnectView').classList.add('hidden');
    $('mpLobbyView').classList.remove('hidden');
    $('mpConnBadge').textContent = I.t('mpConnected', MP.role);
    $('mpLobbyCode').textContent = MP.roomCode || '';
    $('mpAwayRole').textContent = I.t('mpRoleGuest') + (!isHost ? I.t('mpRoleYou') : '');
    $('mpHomeRole').textContent = I.t('mpRoleHost') + (isHost ? I.t('mpRoleYou') : '');

    const fillGrid = (id, sel, other, canEdit, onPick) => {
      const el = $(id);
      el.classList.toggle('locked-col', !canEdit);
      el.innerHTML = TEAMS.map((t, i) =>
        `<div class="tcard ${i === sel ? 'sel' : ''}" data-i="${i}" style="background:${t.color};color:${t.text}">
          <div class="tn">${I.tShort(t)}</div><div class="te">${I.tSub(t)}</div>
        </div>`
      ).join('');
      if (canEdit) {
        el.querySelectorAll('.tcard').forEach(card => {
          card.addEventListener('click', () => {
            const i = +card.dataset.i;
            if (i === other) return;
            S.click();
            onPick(i);
            renderMpLobby();
            sendMpLobby();
          });
        });
      }
    };
    fillGrid('mpAwayGrid', awayIdx, homeIdx, !isHost, i => { awayIdx = i; mpAwaySPIdx = 0; });
    fillGrid('mpHomeGrid', homeIdx, awayIdx, isHost, i => { homeIdx = i; mpHomeSPIdx = 0; });

    fillSP('mpAwaySP', TEAMS[awayIdx]);
    $('mpAwaySP').selectedIndex = Math.min(mpAwaySPIdx, TEAMS[awayIdx].sp.length - 1);
    $('mpAwaySP').disabled = isHost;
    fillSP('mpHomeSP', TEAMS[homeIdx]);
    $('mpHomeSP').selectedIndex = Math.min(mpHomeSPIdx, TEAMS[homeIdx].sp.length - 1);
    $('mpHomeSP').disabled = !isHost;

    $('mpInnings').value = String(mpInningsVal);
    $('mpInnings').disabled = !isHost;
    $('mpAwayLineupBtn').disabled = isHost;
    $('mpHomeLineupBtn').disabled = !isHost;
    $('mpAwayLineupBtn').classList.toggle('customized', !!customRosters[TEAMS[awayIdx].id]);
    $('mpHomeLineupBtn').classList.toggle('customized', !!customRosters[TEAMS[homeIdx].id]);
    $('mpAwayLineupBtn').textContent = I.t(customRosters[TEAMS[awayIdx].id] ? 'editLineupCustom' : 'editLineup');
    $('mpHomeLineupBtn').textContent = I.t(customRosters[TEAMS[homeIdx].id] ? 'editLineupCustom' : 'editLineup');

    $('mpStartBtn').classList.toggle('hidden', !isHost);
    $('mpLobbyWait').textContent = isHost ? '' : I.t('mpWaitHostStart');
  }

  function sendMpLobby() {
    if (!MP || !MP.connected) return;
    if (MP.role === 'host') {
      MP.send({ t: 'lobby', side: 'host', teamIdx: homeIdx, spIdx: mpHomeSPIdx, innings: mpInningsVal, draft: customRosters[TEAMS[homeIdx].id] || null });
    } else {
      MP.send({ t: 'lobby', side: 'guest', teamIdx: awayIdx, spIdx: mpAwaySPIdx, draft: customRosters[TEAMS[awayIdx].id] || null });
    }
  }

  function startMpGame(cfg) {
    mode = 'mp';
    awayIdx = cfg.awayIdx;
    homeIdx = cfg.homeIdx;
    mpAwaySPIdx = cfg.awaySP || 0;
    mpHomeSPIdx = cfg.homeSP || 0;
    mpInningsVal = cfg.innings || 9;
    userSide = MP.role === 'host' ? 1 : 0;
    mpWaitSwing = false;
    mpPendingPitch = null;
    mpPendingSwing = null;
    stealArmed = false;
    powerMode = false;
    hitStop = 0;

    const awayDef = TEAMS[awayIdx], homeDef = TEAMS[homeIdx];
    const awayDraft = cfg.awayDraft || customRosters[awayDef.id] || null;
    const homeDraft = cfg.homeDraft || customRosters[homeDef.id] || null;
    game = new E.Game(awayDef, homeDef, {
      innings: mpInningsVal, userSide, role: 'both', batMode, difficulty: 'veteran', mp: true,
      awaySP: mpAwaySPIdx, homeSP: mpHomeSPIdx,
      awayLineup: awayDraft ? awayDraft.lineup.map(r => r.slice()) : null,
      awayBench: awayDraft ? awayDraft.bench.map(r => r.slice()) : null,
      homeLineup: homeDraft ? homeDraft.lineup.map(r => r.slice()) : null,
      homeBench: homeDraft ? homeDraft.bench.map(r => r.slice()) : null,
    });
    pausedFrom = null;
    pitchMarks = [];
    lastEv = null;
    lastPitchCall = null;
    activePlay = null;
    lastBanner = null;
    lastMsg = null;
    showScreen(null);
    showHud(true);
    S.setAmbience(true);
    if ($('mpBadge')) {
      $('mpBadge').textContent = `${MP.roomCode} · ${MP.role === 'host' ? I.t('mpRoleHost') : I.t('mpRoleGuest')}`;
      $('mpBadge').classList.remove('hidden');
    }
    if ($('mpChatBar')) $('mpChatBar').classList.remove('hidden');
    updateHud();
    if (drumsOn) S.startDrums();
    beginHalf();
  }

  function applyRemoteSub(msg) {
    if (!game) return;
    const t = game.teams[msg.side];
    if (!t) return;
    if (msg.kind === 'hitter') {
      const res = game.subHitter(msg.side, msg.lineupIdx, msg.benchIdx);
      if (res) {
        updateHud();
        showBanner(I.t('subBanner', res.pos, I.pName(res.out), I.pName(res.in)), I.pSub(res.in) || '', 1.4, () => {
          if (state === 'banner') preparePitch();
        });
      }
    } else if (msg.kind === 'pinchrun') {
      const res = game.pinchRun(msg.side, msg.baseIdx, msg.benchIdx);
      if (res) {
        updateHud();
        showBanner(I.t('pinchRunBanner', res.base, I.pName(res.out), I.pName(res.in)), I.pSub(res.in) || '', 1.4, () => {
          if (state === 'banner') preparePitch();
        });
      }
    } else if (msg.kind === 'pitcher') {
      const np = t.bullpen.concat(t.rotation).find(x => x.name === msg.pitcherName);
      if (np) {
        game.subPitcher(msg.side, np);
        updateHud();
        showBanner(I.t('pitchChange', I.pName(np)), I.pSub(np) || I.tName(t), 1.4, () => {
          if (state === 'banner') preparePitch();
        });
      }
    }
  }

  function consumePendingPitch(msg) {
    if (!game || !game.isUserBatting()) return;
    mpPendingPitch = null;
    E.seedRng(msg.pitchSeed);
    curPitch = game.makePitch(msg.type, msg.target, msg.quality, 0.9);
    mittPos = { x: E.clamp(msg.target.x, -1.1, 1.1), y: E.clamp(msg.target.y, 1.2, 3.8) };
    flightScale = 1.55;
    setHint(I.t(batMode === 'timing' ? 'batTimingHint' : 'batHint'));
    startWindup();
  }

  function consumePendingSwing(msg) {
    if (!game || !game.isUserPitching() || !curPitch) return;
    mpPendingSwing = null;
    mpWaitSwing = false;
    swingTaken = true;
    stealArmed = !!msg.steal;
    E.seedRng(msg.resolveSeed);
    const contact = msg.swung ? game.userContact(curPitch, msg.pci, msg.tn, msg.type, msg.batMode || 'zone') : null;
    if (msg.swung) swingAnim = 0;
    finishPitch(contact, msg.swung, msg.tn);
  }

  function handleMpEvent(ev) {
    if (ev.type === 'loading_sdk') {
      setMpBusy(true);
      $('mpStatusMsg').textContent = I.t('mpLoadingSdk');
    } else if (ev.type === 'creating') {
      setMpBusy(true);
      $('mpStatusMsg').textContent = I.t('mpCreating');
    } else if (ev.type === 'hosting') {
      setMpBusy(false);
      $('mpHostBox').classList.remove('hidden');
      $('mpRoomCodeDisp').textContent = ev.code;
      $('mpStatusMsg').textContent = I.t('mpHosting', ev.code, ev.transport);
    } else if (ev.type === 'connecting') {
      setMpBusy(true);
      $('mpStatusMsg').textContent = I.t('mpConnecting', ev.code);
    } else if (ev.type === 'connected') {
      setMpBusy(false);
      S.lock();
      renderMpLobby();
      sendMpLobby();
    } else if (ev.type === 'error') {
      setMpBusy(false);
      const errMap = {
        INVALID_CODE: 'mpInvalidCode',
        ROOM_NOT_FOUND: 'mpNotFound',
        SDK_LOAD_FAILED: 'mpSdkFailed',
        SERVER_TIMEOUT: 'mpServerTimeout',
        NAT_TIMEOUT: 'mpNatTimeout',
      };
      $('mpStatusMsg').textContent = errMap[ev.error] ? I.t(errMap[ev.error]) : ev.error;
    } else if (ev.type === 'disconnected') {
      setMpBusy(false);
      showMpToast(I.t('mpOpponentLeft'), 3200);
      if (state === 'menu') {
        $('mpStatusMsg').textContent = I.t('mpOpponentLeft');
        $('mpConnectView').classList.remove('hidden');
        $('mpLobbyView').classList.add('hidden');
      } else {
        setTimeout(() => openTitle(), 2200);
      }
    } else if (ev.type === 'msg' && ev.data) {
      const m = ev.data;
      if (m.t === 'lobby') {
        if (m.side === 'host') {
          homeIdx = m.teamIdx; mpHomeSPIdx = m.spIdx || 0;
          if (m.innings) mpInningsVal = m.innings;
          if (m.draft) customRosters[TEAMS[homeIdx].id] = m.draft;
        } else {
          awayIdx = m.teamIdx; mpAwaySPIdx = m.spIdx || 0;
          if (m.draft) customRosters[TEAMS[awayIdx].id] = m.draft;
        }
        renderMpLobby();
      } else if (m.t === 'start') {
        startMpGame(m.cfg);
      } else if (m.t === 'rematch') {
        state = 'menu';
        showHud(false);
        showScreen('mpModal');
        renderMpLobby();
      } else if (m.t === 'emoji') {
        showMpToast(m.emoji, 1800);
      } else if (m.t === 'sub') {
        applyRemoteSub(m);
      } else if (m.t === 'pitch') {
        if (state === 'mp_wait_pitch') {
          consumePendingPitch(m);
        } else {
          mpPendingPitch = m;
          if (state === 'banner' || state === 'result' || state === 'field') skipCurrent();
        }
      } else if (m.t === 'swing') {
        if (state === 'flight' && mpWaitSwing) {
          consumePendingSwing(m);
        } else {
          mpPendingSwing = m;
        }
      } else if (m.t === 'pickoff') {
        executePickoff(m.base, true, m.pickSeed);
      }
    }
  }

  // ------------------------------------------------------------------ game flow
  function startNewGame() {
    E.resetRng();
    S.init(); S.click();
    if (mode === 'mp') mode = 'play';
    if ($('mpBadge')) $('mpBadge').classList.add('hidden');
    if ($('mpChatBar')) $('mpChatBar').classList.add('hidden');
    const awaySP = +$('awaySP').value || 0;
    const homeSP = +$('homeSP').value || 0;
    const innings = +$('optInnings').value || 9;
    const difficulty = $('optDiff').value || 'veteran';
    const role = (mode === 'watch' || mode === 'local2p') ? 'both' : ($('optRole') ? $('optRole').value : 'both');
    if (mode !== 'watch' && $('optBatMode')) setBatMode($('optBatMode').value);
    if (mode === 'watch' || mode === 'local2p') {
      userSide = null;
    } else {
      const checked = document.querySelector('input[name="userSide"]:checked');
      userSide = checked ? +checked.value : 1;
    }
    const awayDef = TEAMS[awayIdx], homeDef = TEAMS[homeIdx];
    const awayDraft = customRosters[awayDef.id];
    const homeDraft = customRosters[homeDef.id];
    game = new E.Game(awayDef, homeDef, {
      innings, userSide, role, batMode, local2p: mode === 'local2p', difficulty, awaySP, homeSP,
      awayLineup: awayDraft ? awayDraft.lineup.map(r => r.slice()) : null,
      awayBench: awayDraft ? awayDraft.bench.map(r => r.slice()) : null,
      homeLineup: homeDraft ? homeDraft.lineup.map(r => r.slice()) : null,
      homeBench: homeDraft ? homeDraft.bench.map(r => r.slice()) : null,
    });
    pendingPlay = null;
    stealthAim = mode === 'local2p';
    updateLocal2pBadge();
    stealArmed = false;
    powerMode = false;
    hitStop = 0;
    lastTimingTn = null;
    hideTimingFeedback();
    pausedFrom = null;
    pitchMarks = [];
    lastEv = null;
    lastPitchCall = null;
    activePlay = null;
    lastBanner = null;
    lastMsg = null;
    showScreen(null);
    showHud(true);
    S.setAmbience(true);
    updateHud();
    if (drumsOn) S.startDrums();
    beginHalf();
  }

  function beginHalf() {
    pitchMarks = [];
    clearMsg();
    clearPitchInfo();
    hidePitchUI();
    hideTimingFeedback();
    ballPos = null;
    ballTrail = [];
    mittPos = null;
    pitcherPhase = 0;
    swingAnim = null;
    if (mode === 'play' && !game.isUserBatting() && !game.isUserPitching()) {
      const res = game.simHalf();
      updateHud();
      showBanner(I.t('skippedHalfBanner', res.inning, res.half, I.tShort(res.team), res.runs, res.hits), '', 1.35, () => {
        if (res.over || game.over) showFinal();
        else beginHalf();
      });
      return;
    }
    const batTeam = game.bat;
    S.organCharge();
    showBanner(I.t('halfBanner', game.inning, game.half), `${I.tName(batTeam)} · ${I.t(game.half === 0 ? 'top' : 'bottom')}`, 1.7, () => {
      beginPA();
    });
  }

  function beginPA() {
    if (game.over) { showFinal(); return; }
    if (game.needHalfEnd) {
      game.finishHalf();
      updateHud();
      if (game.over) { showFinal(); return; }
      beginHalf();
      return;
    }
    const changed = game.startPA();
    pitchMarks = [];
    updateHud();
    if (changed) {
      showBanner(I.t('pitchChange', I.pName(changed)), I.pSub(changed) || I.tName(game.fld), 1.6, () => {
        preparePitch();
      });
      return;
    }
    preparePitch();
  }

  function preparePitch() {
    clearMsg();
    hideTimingFeedback();
    ballPos = null;
    pitcherPhase = 0;
    swingAnim = null;
    swingTaken = false;
    swingPendingResult = null;
    curPitch = null;
    flash = null;
    activePlay = null;
    pciSwingType = 'normal';
    targetLocked = false;
    stealArmed = false;
    cpuStealArmed = false;
    cpuPickoffDoneThisPitch = false;
    updateHud();
    updateBatActionsUI();

    if (game.isUserPitching()) {
      const ps = game.pitcher.pitches;
      if (!ps.some(p => p.type === curPitchType)) curPitchType = ps[0].type;
      curTarget = { x: 0, y: 2.5 };
      mittPos = { ...curTarget };
      state = 'pitch_aim';
      mpWaitSwing = false;
      if (mode !== 'mp' && mode !== 'local2p') cpuStealArmed = game.cpuWantSteal();
      renderPitchPanel();
      $('pitchPanel').classList.remove('hidden');
      $('meter').classList.add('hidden');
      updateLocal2pBadge();
      setHint(I.t(mode === 'local2p' ? 'local2pPitchHint' : (game.canPickoff().length ? 'pitchPickHint' : 'pitchLockHint')));
    } else if (game.isUserBatting()) {
      hidePitchUI();
      if (mode === 'mp') {
        state = 'mp_wait_pitch';
        setHint(I.t('mpWaitPitch'));
        if (mpPendingPitch) consumePendingPitch(mpPendingPitch);
      } else {
        const cpu = game.cpuChoosePitch();
        mittPos = { x: E.clamp(cpu.target.x, -1.1, 1.1), y: E.clamp(cpu.target.y, 1.2, 3.8) };
        curPitch = game.makePitch(cpu.type, cpu.target, cpu.quality, cpu.power);
        flightScale = E.DIFF[game.opt.difficulty].time;
        state = 'bat_wait';
        timer = 0.75 + Math.random() * 0.45;
        setHint(I.t(batMode === 'timing' ? 'batTimingHint' : 'batHint'));
      }
    } else {
      // watch mode
      hidePitchUI();
      const cpu = game.cpuChoosePitch();
      mittPos = { x: E.clamp(cpu.target.x, -1.1, 1.1), y: E.clamp(cpu.target.y, 1.2, 3.8) };
      curPitch = game.makePitch(cpu.type, cpu.target, cpu.quality, cpu.power);
      flightScale = 1.15;
      state = 'bat_wait';
      timer = 0.65;
      setHint(I.t('watchHint'));
    }
    updateTouchPadUI();
  }

  function startWindup() {
    hidePitchUI();
    state = 'windup';
    pitcherPhase = 0;
    flightU = 0;
    ballPos = null;
    ballTrail = [];
    if (game.isUserPitching()) {
      if (mode === 'mp') {
        const pitchSeed = randSeed();
        E.seedRng(pitchSeed);
        curPitch = game.makePitch(curPitchType, curTarget, meterQuality, 0.9);
        flightScale = 1.55;
        mpWaitSwing = false;
        mpPendingSwing = null;
        MP.send({ t: 'pitch', type: curPitchType, target: { ...curTarget }, quality: meterQuality, pitchSeed });
      } else {
        curPitch = game.makePitch(curPitchType, curTarget, meterQuality, 0.9);
        flightScale = 1.05;
      }
      setHint(I.t(mode === 'local2p' ? 'local2pBatHint' : (batMode === 'timing' ? 'batTimingHint' : 'batHint')));
    }
    game.registerPitch();
    updatePitcherCard();
    updateBatActionsUI();
    updateTouchPadUI();
  }

  function lockPitchTarget() {
    if (state !== 'pitch_aim') return;
    S.lock();
    targetLocked = true;
    state = 'pitch_meter';
    meterVal = 0;
    meterDir = 1;
    const ctrl = game.pitcher.ctrl;
    const w = 0.11 + (ctrl - 40) * 0.0014;
    meterZone = { lo: 0.76 - w / 2, hi: 0.76 + w / 2 };
    meterSpeed = 1.55 + (game.opt.difficulty === 'legend' ? 0.35 : game.opt.difficulty === 'allstar' ? 0.18 : 0);
    updateMeterDOM();
    $('meter').classList.remove('hidden');
    setHint(I.t('pitchMeterHint'));
    updateTouchPadUI();
  }

  function releasePitchMeter() {
    if (state !== 'pitch_meter') return;
    const mid = (meterZone.lo + meterZone.hi) / 2;
    const halfW = (meterZone.hi - meterZone.lo) / 2;
    const dist = Math.abs(meterVal - mid);
    if (dist <= halfW) {
      meterQuality = 0.88 + 0.12 * (1 - dist / halfW);
      S.meterHit('good');
      showMsg(I.t('meterGood'), '', true, '', 0.55);
    } else if (dist <= halfW * 2.2) {
      meterQuality = 0.62;
      S.meterHit('ok');
      showMsg(I.t('meterOk'), '', true, '', 0.55);
    } else {
      meterQuality = 0.32;
      S.meterHit('bad');
      showMsg(I.t(meterVal < mid ? 'meterEarly' : 'meterLate'), '', true, '', 0.55);
    }
    $('meter').classList.add('hidden');
    startWindup();
  }

  function updateMeterDOM() {
    $('meterZone').style.bottom = (meterZone.lo * 100) + '%';
    $('meterZone').style.height = ((meterZone.hi - meterZone.lo) * 100) + '%';
    $('meterFill').style.height = (meterVal * 100) + '%';
    $('meterMark').style.bottom = `calc(${meterVal * 100}% - 2px)`;
  }

  function userSwing(type) {
    if (!game || !game.isUserBatting()) return;
    if (state !== 'flight' && !(state === 'windup' && pitcherPhase > 0.72)) return;
    if (swingTaken) return;
    const effType = (type === 'normal' && (powerMode || shiftHeld)) ? 'power' : type;
    swingTaken = true;
    pciSwingType = effType;
    swingAnim = 0;
    S.whoosh(effType === 'power');
    const win = E.DIFF[game.opt.difficulty].win;
    const tn = (flightU - 1.0) / (0.20 * win);
    if (mode === 'mp') {
      const resolveSeed = randSeed();
      E.seedRng(resolveSeed);
      const pciSnap = { ...pci };
      const bmSnap = batMode;
      const contact = game.userContact(curPitch, pciSnap, tn, effType, bmSnap);
      MP.send({ t: 'swing', swung: true, type: effType, pci: pciSnap, tn, steal: stealArmed, resolveSeed, batMode: bmSnap });
      swingPendingResult = { contact, swung: true, tn, resolveSeed, pci: pciSnap, effType, batMode: bmSnap };
      if (flightU >= 0.88) finishPitch(contact, true, tn);
      return;
    }
    const contact = game.userContact(curPitch, pci, tn, effType, batMode);
    swingPendingResult = { contact, swung: true, tn };
    // If very close to plate, resolve immediately for crisp feedback
    if (flightU >= 0.88) {
      finishPitch(contact, true, tn);
    }
  }

  function updateLocal2pBadge() {
    const b = $('mpBadge');
    if (!b) return;
    if (mode !== 'local2p' || !game) {
      if (mode !== 'mp') b.classList.add('hidden');
      return;
    }
    const pBat = game.half === 0 ? '1P' : '2P';
    const pPitch = game.half === 0 ? '2P' : '1P';
    b.textContent = I.t('local2pTurn', pBat, I.tShort(game.bat), pPitch, I.tShort(game.fld));
    b.classList.remove('hidden');
  }

  function updateFieldControlsUI() {
    const rEl = $('runCtrl'), fEl = $('fieldCtrl');
    const active = state === 'field' && pendingPlay && !pendingPlay.committed && activePlay;
    const showRun = !!(active && activePlay.canRunCtrl && (mode === 'local2p' || game.isUserBatting()));
    const showFld = !!(active && activePlay.canThrowCtrl && (mode === 'local2p' || game.isUserPitching()));
    if (rEl) {
      rEl.classList.toggle('hidden', !showRun);
      if (showRun) {
        const rm = pendingPlay.opts.runMode;
        if ($('runAdvBtn')) $('runAdvBtn').classList.toggle('sel-adv', rm === 'advance');
        if ($('runHoldBtn')) $('runHoldBtn').classList.toggle('sel-hold', rm === 'hold');
      }
    }
    if (fEl) {
      fEl.classList.toggle('hidden', !showFld);
      if (showFld) {
        const curB = pendingPlay.opts.throwBase || activePlay.defaultThrowBase;
        const locked = fieldT >= (activePlay.throwReleaseT || 99);
        [1, 2, 3, 4].forEach(b => {
          const btn = $('thr' + b + 'Btn');
          if (!btn) return;
          btn.classList.toggle('sel', curB === b);
          btn.disabled = locked;
        });
      }
    }
  }

  function recomputeInteractivePlay() {
    if (!pendingPlay || pendingPlay.committed || !game) return;
    E.seedRng(pendingPlay.seed);
    const ev = game.resolvePlay(pendingPlay.contact, pendingPlay.traj, pendingPlay.opts);
    activePlay = ev;
    lastEv = ev;
    timer = Math.max(0.8, ev.anim.dur - fieldT);
    const main = I.t('playText', ev);
    const sub = I.lang === 'zh' ? ev.text : ev.zh;
    const cls = ev.kind === 'HR' ? 'hr' : (ev.hit ? 'hit' : '');
    showMsg(main, sub, !ev.big, cls, 0);
    updateFieldControlsUI();
  }

  function commitPendingPlay() {
    if (!pendingPlay || pendingPlay.committed || !game || !activePlay) return null;
    pendingPlay.committed = true;
    const ev = game.applyPlay(activePlay);
    E.resetRng();
    lastEv = ev;
    if (lastPitchCall) lastPitchCall.ev = ev;
    pendingPlay = null;
    updateFieldControlsUI();
    updateHud();
    return ev;
  }

  function finishPitch(contact, swung, tn) {
    if (!curPitch) return;
    let ev = null;
    let deferred = false;
    if ((mode === 'play' || mode === 'local2p') && swung && contact && !contact.miss && !contact.foul) {
      const traj = E.simBall(contact.ev, contact.la, contact.spray);
      if (!traj.hr) {
        const playSeed = randSeed();
        E.seedRng(playSeed);
        ev = game.resolvePlay(contact, traj, { throwBase: null, runMode: 'auto' });
        pendingPlay = { contact, traj, seed: playSeed, opts: { throwBase: null, runMode: 'auto' }, committed: false };
        deferred = true;
      }
    }
    if (!ev) ev = game.resolvePitch(curPitch, contact, swung);
    lastEv = ev;
    swingPendingResult = null;
    const pt = E.PITCHES[curPitch.type];

    // pitch location mark
    if (ev.type !== 'inplay') {
      pitchMarks.push({ x: curPitch.loc.x, y: curPitch.loc.y, color: pt.color });
      if (pitchMarks.length > 10) pitchMarks.shift();
    }

    lastPitchCall = { type: curPitch.type, pt, kmh: curPitch.kmh, ev, swung, contact, tn };
    if (game.isUserBatting() && swung && typeof tn === 'number' && isFinite(tn)) {
      showTimingFeedback(tn);
    }
    renderPitchInfo();
    updateHud();
    updateTouchPadUI();

    if (ev.type === 'inplay') {
      stealArmed = false;
      cpuStealArmed = false;
      updateBatActionsUI();
      const pwr = E.clamp((ev.bb.ev - 45) / 65, 0.25, 1);
      S.crack(pwr, false);
      camShake = ev.kind === 'HR' ? 16 : (ev.hit ? 7 : 3);
      flash = { x: curPitch.loc.x, y: curPitch.loc.y, a: 1 };
      if (ev.kind === 'HR' || ev.bb.ev >= 96) hitStop = 0.075;
      activePlay = ev;
      fieldT = 0;
      catchSoundPlayed = false;
      throwsCaughtCount = 0;
      state = 'field';
      timer = ev.anim.dur;
      updateFieldControlsUI();
      if (ev.kind === 'HR') S.homeRun();
      else if (ev.hit) {
        const basesN = ev.kind === '3B' ? 3 : (ev.kind === '2B' ? 2 : 1);
        S.hitFanfare(basesN);
        S.cheer(ev.kind === '2B' || ev.kind === '3B' ? 0.65 : 0.45, 2.5);
      } else if (ev.error) {
        S.groan();
      } else if (ev.kind === 'DP') {
        S.cheer(0.5, 2.0);
      } else {
        S.cheer(0.18, 1.4);
      }
      const main = I.t('playText', ev);
      const sub = ev.walkoff ? I.t(ev.kind === 'HR' ? 'walkoffHR' : 'walkoff') :
                  (I.lang === 'zh' ? ev.text : ev.zh);
      const cls = ev.kind === 'HR' ? 'hr' : (ev.hit ? 'hit' : '');
      showMsg(main, sub, !ev.big, cls, 0);
      setHint(I.t('skipHint'));
      nextAction = () => {
        const fin = deferred ? (commitPendingPlay() || ev) : ev;
        if (game.over) showFinal();
        else if (fin.halfOver) { game.finishHalf(); updateHud(); if (game.over) showFinal(); else beginHalf(); }
        else beginPA();
      };
      return;
    }

    // non-in-play outcomes
    if (ev.type === 'foul') {
      S.crack(0.5, true);
      S.foulOoh();
      flash = { x: curPitch.loc.x, y: curPitch.loc.y, a: 0.7 };
    } else {
      S.pop(curPitch.kmh);
      if (ev.type === 'k') { S.strikeout(); camShake = 6; }
      else if (ev.type === 'walk') S.walk();
    }

    // Check armed base steal (user batting OR CPU baserunner when user pitching) on non-foul, non-walk, non-3rd-out pitches!
    const doSteal = stealArmed || cpuStealArmed;
    if (doSteal && ev.type !== 'foul' && ev.type !== 'walk' && !(ev.type === 'k' && ev.halfOver)) {
      stealArmed = false;
      cpuStealArmed = false;
      const stEv = game.attemptSteal(curPitch);
      updateBatActionsUI();
      if (stEv) {
        activePlay = stEv;
        fieldT = 0;
        catchSoundPlayed = false;
        throwsCaughtCount = 0;
        state = 'field';
        timer = stEv.anim.dur;
        if (stEv.safe) S.cheer(0.45, 2.0); else S.groan();
        const kPrefix = ev.type === 'k' ? (I.lang === 'zh' ? '三振＋' : 'K + ') : '';
        showMsg(kPrefix + I.t('playText', stEv), I.lang === 'zh' ? stEv.text : stEv.zh, false, stEv.safe ? 'hit' : 'k', 0);
        setHint(I.t('skipHint'));
        updateHud();
        nextAction = () => {
          if (game.over) showFinal();
          else if (stEv.halfOver || ev.halfOver) { game.finishHalf(); updateHud(); if (game.over) showFinal(); else beginHalf(); }
          else if (ev.pa) beginPA();
          else preparePitch();
        };
        return;
      }
    }
    stealArmed = false;
    cpuStealArmed = false;
    updateBatActionsUI();

    let sub = I.lang === 'zh' ? ev.text : ev.zh;
    if (swung && contact && contact.miss && contact.reason && game.isUserBatting()) {
      const rKey = contact.reason === 'early' ? 'swingEarly' : (contact.reason === 'late' ? 'swingLate' : 'swingMiss');
      sub = I.t(rKey);
    }
    if (ev.walkoff && ev.type === 'walk') sub = I.t('walkoffBB');
    const cls = ev.type === 'k' ? 'k' : (ev.type === 'walk' ? 'walk' : '');
    showMsg(I.t('playText', ev), sub, !ev.big, cls, 0);
    state = 'result';
    timer = ev.big ? 1.85 : (mode === 'watch' ? 0.75 : 1.05);
    setHint(I.t('skipHint'));
    nextAction = () => {
      if (game.over) showFinal();
      else if (ev.halfOver) { game.finishHalf(); updateHud(); if (game.over) showFinal(); else beginHalf(); }
      else if (ev.pa) beginPA();
      else preparePitch();
    };
  }

  // ------------------------------------------------------------------ HUD rendering
  function updateHud() {
    if (!game) return;
    const away = game.teams[0], home = game.teams[1];
    const sbA = $('sbAway'), sbH = $('sbHome');
    sbA.style.background = away.color; sbA.style.color = away.text;
    sbA.querySelector('.sb-abbr').textContent = I.tShort(away);
    sbA.querySelector('.sb-runs').textContent = away.runs;
    sbA.classList.toggle('batting', game.half === 0);

    sbH.style.background = home.color; sbH.style.color = home.text;
    sbH.querySelector('.sb-abbr').textContent = I.tShort(home);
    sbH.querySelector('.sb-runs').textContent = home.runs;
    sbH.classList.toggle('batting', game.half === 1);

    $('sbInning').textContent = I.t('inningFmt', game.inning, game.half);
    $('sbCount').textContent = `${game.balls}-${game.strikes}`;
    for (let i = 0; i < 3; i++) $('b' + (i + 1)).classList.toggle('on', !!game.bases[i]);
    const dots = $('sbOuts').querySelectorAll('i');
    dots.forEach((d, i) => d.classList.toggle('on', i < game.outs));

    // mini linescore
    const nInn = Math.max(game.inning, away.line.length, home.line.length);
    let h = '<table><tr><td></td>';
    for (let i = 1; i <= nInn; i++) h += `<td>${i}</td>`;
    h += `<td><b>${I.t('totalR')}</b></td><td>${I.t('totalH')}</td><td>${I.t('totalE')}</td></tr>`;
    [away, home].forEach(t => {
      h += `<tr><td style="text-align:left"><b>${I.tShort(t)}</b></td>`;
      for (let i = 0; i < nInn; i++) h += `<td>${t.line[i] != null ? t.line[i] : ''}</td>`;
      h += `<td><b>${t.runs}</b></td><td>${t.hits}</td><td>${t.errors}</td></tr>`;
    });
    h += '</table>';
    $('lineMini').innerHTML = h;

    updateBatterCard();
    updatePitcherCard();
    renderPitchInfo();
    updateBatActionsUI();
    updateTouchPadUI();
    if ($('skipHalfBtn')) $('skipHalfBtn').classList.toggle('hidden', mode === 'mp');
    // dynamic crowd excitement based on runners, late innings, and 2 strikes
    const runnersN = game.bases.filter(Boolean).length;
    const late = game.inning >= game.opt.innings - 1 ? 0.3 : 0;
    const tense = game.strikes === 2 ? 0.15 : 0;
    S.setBaseCrowd(Math.min(1, runnersN * 0.22 + late + tense));
  }

  function statBar(label, val, col) {
    return `<span>${label}</span><div class="bar"><i style="width:${E.clamp(val, 5, 100)}%;background:${col}"></i></div><span>${Math.round(val)}</span>`;
  }
  function statBarPP(label, val, col) {
    return `<span>${label}</span>${gradeBadge(val)}<div class="bar"><i style="width:${E.clamp(val, 5, 100)}%;background:${col}"></i></div><span>${Math.round(val)}</span>`;
  }

  function updateBatterCard() {
    if (!game) return;
    const b = game.batter, t = game.bat, deck = game.onDeck;
    const card = $('batterCard');
    card.style.borderLeftColor = t.color;
    const bs = I.t('batsMap')[b.bats] || b.bats;
    const sub = I.pSub(b);
    card.innerHTML = `
      <div class="role">${I.t('batterRole')} · ${b.pos} · ${bs} · ${I.tShort(t)} ${trajBadge(b.pow)}</div>
      <div class="nm">${I.pName(b)}</div>
      ${sub ? `<div class="en">${sub}</div>` : ''}
      <div class="line">${I.t('statLineH', b.g)}</div>
      <div class="bars pp">
        ${statBarPP(I.t('statCON'), b.con, '#4fc3f7')}
        ${statBarPP(I.t('statPOW'), b.pow, '#ff7043')}
        ${statBarPP(I.t('statEYE'), b.eye, '#aed581')}
        ${statBarPP(I.t('statSPD'), b.spd, '#ffd54f')}
        ${statBarPP(I.t('statFLD'), b.fld, '#ce93d8')}
      </div>
      <div class="en" style="margin-top:4px">${I.t('onDeck')}: ${I.pName(deck)}</div>
    `;
  }

  function updatePitcherCard() {
    if (!game) return;
    const p = game.pitcher, t = game.fld;
    const card = $('pitcherCard');
    card.style.borderLeftColor = t.color;
    const th = I.t('throwsMap')[p.throws] || p.throws;
    const ip = `${Math.floor(p.g.outs / 3)}.${p.g.outs % 3}`;
    const enCol = p.energy > 50 ? '#69f0ae' : (p.energy > 25 ? '#ffd740' : '#ff5252');
    const sub = I.pSub(p);
    const chips = p.pitches.map(pt => {
      const def = E.PITCHES[pt.type];
      return `<span><i class="dot" style="background:${def.color}"></i> ${I.pitchName(pt.type)} Lv.${E.breakLevel(pt.r)}</span>`;
    }).join('');
    card.innerHTML = `
      <div class="role">${I.t('pitcherRole')} · ${I.t('role' + p.role)} · ${th} · ${p.velo} km/h</div>
      <div class="nm">${I.pName(p)}</div>
      ${sub ? `<div class="en">${sub}</div>` : ''}
      <div class="line">${I.t('statLineP', p.g, ip)}</div>
      <div class="pitch-compass-wrap">
        ${buildPitchCompassSVG(p, game.isUserPitching() ? curPitchType : null, 72)}
        <div style="flex:1">
          <div class="bars pp" style="grid-template-columns:28px 18px 1fr 20px">
            ${statBarPP(I.t('energy'), p.energy, enCol)}
            ${statBarPP(I.t('statCTRL'), p.ctrl, '#80cbc4')}
          </div>
        </div>
      </div>
      <div class="pitches-mini">${chips}</div>
    `;
  }

  function renderPitchPanel() {
    if (!game) return;
    const p = game.pitcher;
    const el = $('pitchPanel');
    let h = `<h4>${I.t('choosePitch')}</h4><div class="pitch-compass-wrap" style="margin-bottom:6px">${buildPitchCompassSVG(p, curPitchType, 88)}</div>`;
    p.pitches.forEach((pt, i) => {
      const def = E.PITCHES[pt.type];
      const kmh = Math.round(p.velo * def.speed);
      h += `<button class="pbtn ${curPitchType === pt.type ? 'sel' : ''}" data-type="${pt.type}">
        <span class="k">${i + 1}</span>
        <span class="dot" style="background:${def.color}"></span>
        <span class="pn">${I.pitchName(pt.type)}<small>${I.pitchSub(pt.type)} · Lv.${E.breakLevel(pt.r)}</small></span>
        <span class="pr">${kmh} ${I.t('pitchSpeedUnit')}<br/>${pt.r}</span>
      </button>`;
    });
    const occ = game.canPickoff();
    if (occ.length) {
      const keyMap = { 1: 'Z', 2: 'X', 3: 'C' };
      h += `<div class="pickoff-sec"><h5>${I.t('pickoffTitle')}</h5><div class="pk-row">`;
      occ.forEach(b => {
        const cnt = (game.pickoffs && game.pickoffs[b - 1]) || 0;
        h += `<button class="pkbtn" data-pk="${b}">${I.t('pickoffBase', b, keyMap[b], cnt)}</button>`;
      });
      h += `</div></div>`;
    }
    if (mode === 'local2p') {
      h += `<button class="stealth-btn ${stealthAim ? 'on' : ''}" id="stealthBtn">${I.t(stealthAim ? 'stealthOn' : 'stealthOff')}</button>`;
    }
    el.innerHTML = h;
    if ($('stealthBtn')) {
      $('stealthBtn').addEventListener('click', e => {
        e.stopPropagation();
        S.click();
        stealthAim = !stealthAim;
        renderPitchPanel();
      });
    }
    el.querySelectorAll('.pbtn').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        S.click();
        curPitchType = btn.dataset.type;
        renderPitchPanel();
        updatePitcherCard();
      });
    });
    el.querySelectorAll('.pkbtn').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        S.init();
        executePickoff(+btn.dataset.pk, false);
      });
    });
  }

  function executePickoff(baseNum, isRemote, remoteSeed) {
    if (!game || !game.bases[baseNum - 1]) return;
    if (!isRemote && game.isUserPitching() && state !== 'pitch_aim') return;
    if (mode === 'mp' && !isRemote) {
      const pickSeed = randSeed();
      E.seedRng(pickSeed);
      MP.send({ t: 'pickoff', base: baseNum, pickSeed });
    } else if (mode === 'mp' && isRemote && remoteSeed != null) {
      E.seedRng(remoteSeed);
    }
    const armed = game.isUserBatting() ? stealArmed : cpuStealArmed;
    const pkEv = game.attemptPickoff(baseNum, armed);
    if (!pkEv) return;
    stealArmed = false;
    hidePitchUI();
    activePlay = pkEv;
    fieldT = 0;
    catchSoundPlayed = false;
    throwsCaughtCount = 0;
    state = 'field';
    timer = pkEv.anim.dur;
    if (pkEv.out) S.cheer(0.42, 1.8);
    else if (pkEv.error) S.groan();
    else S.pop(135);
    showMsg(I.t('playText', pkEv), I.lang === 'zh' ? pkEv.text : pkEv.zh, !pkEv.big, pkEv.out ? 'k' : (pkEv.error ? 'hit' : ''), 0);
    setHint(I.t('skipHint'));
    updateHud();
    updateTouchPadUI();
    nextAction = () => {
      if (game.over) showFinal();
      else if (pkEv.halfOver) { game.finishHalf(); updateHud(); if (game.over) showFinal(); else beginHalf(); }
      else preparePitch();
    };
  }

  function hidePitchUI() {
    $('pitchPanel').classList.add('hidden');
    $('meter').classList.add('hidden');
  }

  function renderPitchInfo() {
    const el = $('pitchInfo');
    if (!lastPitchCall) { el.classList.add('hidden'); return; }
    const { type, pt, kmh, ev } = lastPitchCall;
    let txt = '';
    if (ev.type === 'inplay') {
      const distFt = Math.round(ev.traj.landDist);
      const distM = Math.round(distFt * 0.3048);
      const distStr = I.lang === 'zh' ? `${distM}${I.t('mUnit')} (${distFt}${I.t('ftUnit')})` : `${distFt} ${I.t('ftUnit')}`;
      txt = `${I.pitchName(type)} ${kmh} km/h · ${I.t('evLabel')} ${Math.round(ev.bb.ev * 1.609)} km/h · ${I.t('laLabel')} ${Math.round(ev.bb.la)}° · ${I.t('distLabel')} ${distStr}`;
    } else {
      txt = I.t('pitchCall', pt, kmh, I.t('playText', ev));
    }
    el.textContent = txt;
    el.classList.remove('hidden');
  }

  function clearPitchInfo() {
    lastPitchCall = null;
    $('pitchInfo').classList.add('hidden');
  }

  function showMsg(main, sub, small, cls, autoClearSec) {
    lastMsg = { main, sub, small, cls };
    const el = $('msg');
    el.className = (small ? 'small ' : '') + (cls || '');
    $('msgMain').textContent = main;
    $('msgSub').textContent = sub || '';
    el.classList.remove('hidden');
    if (autoClearSec) {
      setTimeout(() => {
        if (lastMsg && lastMsg.main === main) clearMsg();
      }, autoClearSec * 1000);
    }
  }
  function clearMsg() {
    lastMsg = null;
    $('msg').classList.add('hidden');
  }

  function showTimingFeedback(tn) {
    const el = $('timingFeedback');
    const lbl = $('tfLabel');
    const dot = $('tfDot');
    if (!el || !lbl || !dot) return;
    lastTimingTn = tn;
    let key = 'timingPerfect', col = '#69f0ae';
    if (tn < -0.58) { key = 'timingVeryEarly'; col = '#ff5252'; }
    else if (tn < -0.22) { key = 'timingEarly'; col = '#ffb74d'; }
    else if (tn <= 0.22) { key = 'timingPerfect'; col = '#69f0ae'; }
    else if (tn <= 0.58) { key = 'timingLate'; col = '#ffb74d'; }
    else { key = 'timingVeryLate'; col = '#ff5252'; }
    lbl.textContent = I.t(key);
    lbl.style.color = col;
    dot.style.left = E.clamp(50 + tn * 44, 4, 96) + '%';
    dot.style.background = col;
    dot.style.boxShadow = `0 0 10px ${col}`;
    el.classList.remove('hidden');
  }
  function hideTimingFeedback() {
    const el = $('timingFeedback');
    if (el) el.classList.add('hidden');
  }

  function updateTouchPadUI() {
    const toggleBtn = $('touchToggleBtn');
    if (toggleBtn) toggleBtn.classList.toggle('off', !touchMode);
    const hud = $('hud');
    if (hud) hud.classList.toggle('touch-on', !!touchMode);
    const pad = $('touchPad');
    const batDiv = $('touchBat');
    const pitchDiv = $('touchPitch');
    if (!pad || !batDiv || !pitchDiv) return;
    const showBat = !!(touchMode && game && !pausedFrom && game.isUserBatting() && ['bat_wait', 'mp_wait_pitch', 'windup', 'flight'].includes(state));
    const showPitch = !!(touchMode && game && !pausedFrom && game.isUserPitching() && (state === 'pitch_aim' || state === 'pitch_meter'));
    pad.classList.toggle('hidden', !showBat && !showPitch);
    batDiv.classList.toggle('hidden', !showBat);
    pitchDiv.classList.toggle('hidden', !showPitch);
    if (showBat && $('tPowerBtn')) {
      $('tPowerBtn').classList.toggle('active-pwr', powerMode || shiftHeld);
    }
    if (showPitch && $('tPitchBtn')) {
      const isMeter = state === 'pitch_meter';
      $('tPitchBtn').classList.toggle('release', isMeter);
      $('tPitchBtn').textContent = I.t(isMeter ? 'touchRelease' : 'touchLock');
    }
    if ($('tPickBtn')) {
      const showPick = showPitch && state === 'pitch_aim' && game.canPickoff().length > 0;
      $('tPickBtn').classList.toggle('hidden', !showPick);
    }
  }

  function showBanner(main, sub, dur, cb) {
    lastBanner = { main, sub };
    $('banner').innerHTML = `${main}${sub ? `<small>${sub}</small>` : ''}`;
    $('banner').classList.remove('hidden');
    state = 'banner';
    timer = dur;
    setHint(I.t('skipHint'));
    updateTouchPadUI();
    nextAction = () => {
      $('banner').classList.add('hidden');
      lastBanner = null;
      cb();
    };
  }

  function setHint(text) {
    $('hint').textContent = text || '';
  }

  function buildLinescoreTable() {
    const away = game.teams[0], home = game.teams[1];
    const nInn = Math.max(game.opt.innings, away.line.length, home.line.length);
    let h = '<table class="box"><thead><tr><th></th>';
    for (let i = 1; i <= nInn; i++) h += `<th>${i}</th>`;
    h += `<th class="rhe">${I.t('totalR')}</th><th class="rhe">${I.t('totalH')}</th><th class="rhe">${I.t('totalE')}</th></tr></thead><tbody>`;
    [away, home].forEach(t => {
      h += `<tr><td class="tm" style="border-left:5px solid ${t.color}">${I.tName(t)}</td>`;
      for (let i = 0; i < nInn; i++) h += `<td>${t.line[i] != null ? t.line[i] : ''}</td>`;
      h += `<td class="rhe">${t.runs}</td><td class="rhe">${t.hits}</td><td class="rhe">${t.errors}</td></tr>`;
    });
    h += '</tbody></table>';
    return h;
  }

  // ------------------------------------------------------------------ pause / bullpen / final
  function togglePause() {
    if (state === 'menu' || state === 'final') return;
    if (pausedFrom) {
      resumeGame();
      return;
    }
    pausedFrom = state;
    S.setAmbience(false);
    $('pauseLine').innerHTML = buildLinescoreTable();
    $('bullpenBtn').classList.toggle('hidden', userSide === null);
    const isMp = mode === 'mp';
    if ($('simPaBtn')) $('simPaBtn').classList.toggle('hidden', isMp);
    if ($('simHalfBtn')) $('simHalfBtn').classList.toggle('hidden', isMp);
    if ($('simBtn')) $('simBtn').classList.toggle('hidden', isMp);
    updateTouchPadUI();
    showScreen('pause');
  }

  function resumeGame() {
    if (!pausedFrom) return;
    state = pausedFrom;
    pausedFrom = null;
    S.setAmbience(true);
    updateTouchPadUI();
    showScreen(null);
  }

  function openBullpen(tabOverride) {
    if (!game) return;
    if (!pausedFrom && state !== 'menu' && state !== 'final') pausedFrom = state;
    if (tabOverride) rosterTab = tabOverride;
    else if (!tabOverride && $('bullpen').classList.contains('hidden')) {
      rosterTab = game.isUserPitching() ? 'bullpen' : 'lineup';
    }
    const uSide = userSide != null ? userSide : game.bat.side;
    const t = game.teams[uSide];
    if (inGameSelLineup == null) inGameSelLineup = t.order % 9;
    document.querySelectorAll('.rtab').forEach(tb => {
      tb.classList.toggle('sel', tb.dataset.tab === rosterTab);
    });
    $('rosterTitle').textContent = `${I.tName(t)} · ${I.t('rosterTitle')}`;
    const el = $('bullpenList');

    if (rosterTab === 'lineup') {
      const curIdx = t.order % 9;
      const nextIdx = (t.order + 1) % 9;
      const leftHtml = t.lineup.map((p, i) => {
        const tag = (game.bat === t && i === curIdx) ? ` <span class="pp-traj">${I.t('nowBattingTag')}</span>` :
                    ((game.bat === t && i === nextIdx) ? ` <span class="pp-traj" style="opacity:.75">${I.t('onDeckTag')}</span>` : '');
        return `<div class="lrow ${inGameSelLineup === i ? 'sel' : ''} ${game.bat === t && i === curIdx ? 'now' : ''}" data-li="${i}">
          <span class="ord">${i + 1}</span>
          <span class="pos">${p.pos}</span>
          <span class="nm">${I.pName(p)}${tag}<small>${p.g.h}-${p.g.ab}</small></span>
          <span class="grades">${trajBadge(p.pow)}${gradeBadge(p.con)}${gradeBadge(p.pow)}${gradeBadge(p.spd)}</span>
        </div>`;
      }).join('');
      const rightHtml = t.bench.length ? t.bench.map((p, bi) => `
        <div class="lrow" data-bi="${bi}">
          <span class="pos">${p.pos}</span>
          <span class="nm">${I.pName(p)}<small>${I.t('batsMap')[p.bats] || p.bats}</small></span>
          <span class="grades">${trajBadge(p.pow)}${gradeBadge(p.con)}${gradeBadge(p.pow)}${gradeBadge(p.spd)}</span>
        </div>`).join('') : `<div class="roster-note">${I.t('noBenchLeft')}</div>`;
      el.innerHTML = `<div class="lineup-tip">${I.t('swapHintBench')}</div><div class="lineup-cols"><div>${leftHtml}</div><div>${rightHtml}</div></div>`;
      el.querySelectorAll('[data-li]').forEach(row => {
        row.addEventListener('click', () => { S.click(); inGameSelLineup = +row.dataset.li; openBullpen('lineup'); });
      });
      el.querySelectorAll('[data-bi]').forEach(row => {
        row.addEventListener('click', () => {
          const bi = +row.dataset.bi;
          const li = inGameSelLineup != null ? inGameSelLineup : curIdx;
          const res = game.subHitter(uSide, li, bi);
          if (!res) return;
          if (mode === 'mp' && MP.connected) MP.send({ t: 'sub', kind: 'hitter', side: uSide, lineupIdx: li, benchIdx: bi });
          S.click();
          const isPH = game.bat === t && li === curIdx;
          pausedFrom = null;
          updateHud();
          showScreen(null);
          showBanner(isPH ? I.t('pinchHitBanner', I.pName(res.out), I.pName(res.in)) : I.t('subBanner', res.pos, I.pName(res.out), I.pName(res.in)), I.pSub(res.in) || '', 1.5, () => preparePitch());
        });
      });
    } else if (rosterTab === 'pinchrun') {
      const runners = [0, 1, 2].filter(b => game.bat === t && game.bases[b]);
      if (!runners.length) {
        el.innerHTML = `<div class="roster-note">${I.t('noRunnersBase')}</div>`;
      } else {
        if (inGameSelBase == null || !runners.includes(inGameSelBase)) inGameSelBase = runners[0];
        const leftHtml = runners.map(b => {
          const r = game.bases[b];
          return `<div class="lrow ${inGameSelBase === b ? 'sel' : ''}" data-base="${b}">
            <span class="pos">${b + 1}B</span>
            <span class="nm">${I.pName(r)}<small>${I.t('baseRunLabel', b + 1)}</small></span>
            <span class="grades">${I.t('statSPD')} ${gradeBadge(r.spd)} <b>${r.spd}</b></span>
          </div>`;
        }).join('');
        const rightHtml = t.bench.length ? t.bench.map((p, bi) => `
          <div class="lrow" data-pr="${bi}">
            <span class="pos">${p.pos}</span>
            <span class="nm">${I.pName(p)}<small>${I.t('statSPD')} ${p.spd}</small></span>
            <span class="grades">${gradeBadge(p.spd)}</span>
          </div>`).join('') : `<div class="roster-note">${I.t('noBenchLeft')}</div>`;
        el.innerHTML = `<div class="lineup-tip">${I.t('swapHintBase')}</div><div class="lineup-cols"><div>${leftHtml}</div><div>${rightHtml}</div></div>`;
        el.querySelectorAll('[data-base]').forEach(row => {
          row.addEventListener('click', () => { S.click(); inGameSelBase = +row.dataset.base; openBullpen('pinchrun'); });
        });
        el.querySelectorAll('[data-pr]').forEach(row => {
          row.addEventListener('click', () => {
            const bi = +row.dataset.pr;
            const res = game.pinchRun(uSide, inGameSelBase, bi);
            if (!res) return;
            if (mode === 'mp' && MP.connected) MP.send({ t: 'sub', kind: 'pinchrun', side: uSide, baseIdx: inGameSelBase, benchIdx: bi });
            S.click();
            pausedFrom = null;
            updateHud();
            showScreen(null);
            showBanner(I.t('pinchRunBanner', res.base, I.pName(res.out), I.pName(res.in)), I.pSub(res.in) || '', 1.5, () => preparePitch());
          });
        });
      }
    } else {
      const cur = t.pitcher;
      const avail = t.bullpen.concat(t.rotation).filter(x => !t.usedPitchers.includes(x));
      const pChips = p => p.pitches.map(pt => `<span><i class="dot" style="background:${E.PITCHES[pt.type].color}"></i> ${pt.type} Lv.${E.breakLevel(pt.r)}</span>`).join('');
      let h = `<div class="bp-row" style="opacity:.8;cursor:default">
        <div class="nm">${I.pName(cur)}<div style="font-size:11px;opacity:.7">${I.t('currentPitcher')} · ${cur.g.pitches} ${I.t('pitchesCount')}</div></div>
        <div>${I.t('role' + cur.role)} · ${I.t('throwsMap')[cur.throws]} · ${cur.velo}</div>
        <div class="bar"><i style="width:${cur.energy}%;background:${cur.energy > 50 ? '#69f0ae' : cur.energy > 25 ? '#ffd740' : '#ff5252'}"></i></div>
        <div class="bp-pitches">${pChips(cur)}</div>
      </div>`;
      if (!avail.length) {
        h += `<div class="roster-note">${I.t('bullpenEmpty')}</div>`;
      } else {
        avail.forEach((p, idx) => {
          const sub = I.pSub(p);
          h += `<div class="bp-row" data-idx="${idx}">
            <div class="nm">${I.pName(p)}${sub ? `<div style="font-size:11px;font-weight:400;opacity:.7">${sub}</div>` : ''}</div>
            <div>${I.t('role' + p.role)} · ${I.t('throwsMap')[p.throws]} · ${p.velo}</div>
            <div class="bar"><i style="width:100%;background:#69f0ae"></i></div>
            <div>${I.t('statCTRL')} ${gradeBadge(p.ctrl)}</div>
            <div class="bp-pitches">${pChips(p)}</div>
          </div>`;
        });
      }
      el.innerHTML = h;
      el.querySelectorAll('[data-idx]').forEach(row => {
        row.addEventListener('click', () => {
          const np = avail[+row.dataset.idx];
          game.subPitcher(uSide, np);
          if (mode === 'mp' && MP.connected) MP.send({ t: 'sub', kind: 'pitcher', side: uSide, pitcherName: np.name });
          S.click();
          updateHud();
          showScreen(null);
          const prev = pausedFrom;
          pausedFrom = null;
          if (game.fld === t) {
            showBanner(I.t('pitchChange', I.pName(np)), I.pSub(np) || I.tName(t), 1.5, () => {
              preparePitch();
            });
          } else {
            state = prev || state;
          }
        });
      });
    }
    showScreen('bullpen');
  }

  function simToNextPA() {
    if (!game || mode === 'mp' || state === 'menu' || state === 'final') return;
    commitPendingPlay();
    pausedFrom = null;
    showScreen(null);
    S.setAmbience(true);
    hidePitchUI();
    hideTimingFeedback();
    clearMsg();
    const bName = I.pName(game.batter);
    const ev = game.simPA();
    updateHud();
    if (!ev || game.over) { showFinal(); return; }
    const playTxt = I.t('playText', ev);
    const sub = I.lang === 'zh' ? (ev.text || '') : (ev.zh || '');
    showBanner(I.t('skippedPaBanner', bName, playTxt), sub, 1.15, () => {
      if (game.over) showFinal();
      else if (ev.halfOver) beginHalf();
      else beginPA();
    });
  }

  function simToNextHalf() {
    if (!game || mode === 'mp' || state === 'menu' || state === 'final') return;
    commitPendingPlay();
    pausedFrom = null;
    showScreen(null);
    S.setAmbience(true);
    hidePitchUI();
    hideTimingFeedback();
    clearMsg();
    const res = game.simHalf();
    updateHud();
    showBanner(I.t('skippedHalfBanner', res.inning, res.half, I.tShort(res.team), res.runs, res.hits), '', 1.25, () => {
      if (res.over || game.over) showFinal();
      else beginHalf();
    });
  }

  function simToEndGame() {
    if (!game || mode === 'mp') return;
    commitPendingPlay();
    game.simToEnd();
    pausedFrom = null;
    updateHud();
    showFinal();
  }

  function showFinal() {
    state = 'final';
    pausedFrom = null;
    pendingPlay = null;
    updateFieldControlsUI();
    S.setAmbience(false);
    hidePitchUI();
    hideTimingFeedback();
    clearMsg();
    setHint('');
    updateTouchPadUI();
    const away = game.teams[0], home = game.teams[1];
    const winner = away.runs > home.runs ? away : (home.runs > away.runs ? home : null);
    $('finalTitle').textContent = I.t('finalTitle') + (winner ? ` · ${I.tName(winner)} ${I.t('winTeam')}` : I.t('tieSuffix'));
    $('finalLine').innerHTML = buildLinescoreTable();

    // stars of the game
    const allHitters = [...away.lineup, ...home.lineup].map(p => ({ p, t: away.lineup.includes(p) ? away : home, s: p.g.h * 2 + p.g.d + p.g.t * 2 + p.g.hr * 4 + p.g.rbi * 2 + p.g.bb })).sort((a, b) => b.s - a.s);
    const allPitchers = [...away.usedPitchers, ...home.usedPitchers].map(p => ({ p, t: away.usedPitchers.includes(p) ? away : home, s: p.g.outs * 1.5 + p.g.pk * 2 - p.g.pr * 2.5 - p.g.ph * 0.5 })).sort((a, b) => b.s - a.s);
    const hb = allHitters[0], pb = allPitchers[0];
    const ip = pb ? `${Math.floor(pb.p.g.outs / 3)}.${pb.p.g.outs % 3}` : '0.0';
    $('finalStars').innerHTML = `<div class="stars">
      <div class="star" style="border-left:4px solid ${hb.t.color}"><div>${I.t('mvpBat')} · ${I.tShort(hb.t)}</div><b>${I.pName(hb.p)}</b><div>${I.t('statLineH', hb.p.g)}</div></div>
      <div class="star" style="border-left:4px solid ${pb.t.color}"><div>${I.t('mvpPitch')} · ${I.tShort(pb.t)}</div><b>${I.pName(pb.p)}</b><div>${I.t('statLineP', pb.p.g, ip)}</div></div>
    </div>`;
    showScreen('final');
  }

  function skipCurrent() {
    if (pausedFrom) return;
    if ((state === 'banner' || state === 'result' || state === 'field') && nextAction) {
      const fn = nextAction;
      nextAction = null;
      fn();
    }
  }

  // ------------------------------------------------------------------ input handlers
  cv.addEventListener('contextmenu', e => e.preventDefault());

  cv.addEventListener('mousemove', e => {
    const c = clientToCanvas(e.clientX, e.clientY);
    if (state === 'pitch_aim' && game && game.isUserPitching()) {
      curTarget = plateCoordsFromCanvas(c.x, c.y, 0.9, 0.9);
      mittPos = { ...curTarget };
    } else if (game && game.isUserBatting() && ['bat_wait', 'mp_wait_pitch', 'windup', 'flight'].includes(state)) {
      pci = plateCoordsFromCanvas(c.x, c.y, 0.55, 0.55);
    }
  });

  cv.addEventListener('mousedown', e => {
    if (pausedFrom) return;
    S.init();
    if (state === 'banner' || state === 'result' || state === 'field') {
      skipCurrent();
      return;
    }
    if (state === 'pitch_aim' && e.button === 0) {
      lockPitchTarget();
      return;
    }
    if (state === 'pitch_meter' && e.button === 0) {
      releasePitchMeter();
      return;
    }
    if (game && game.isUserBatting()) {
      if (e.button === 2) userSwing('power');
      else if (e.button === 0) userSwing('normal');
    }
  });

  function applyTouchAim(clientX, clientY) {
    if (!game) return;
    const isPitch = state === 'pitch_aim' && game.isUserPitching();
    const isBat = game.isUserBatting() && ['bat_wait', 'mp_wait_pitch', 'windup', 'flight'].includes(state);
    if (!isPitch && !isBat) return;
    const offY = isPitch ? -24 : -28;
    const c = clientToCanvas(clientX, clientY + offY);
    if (isPitch) {
      curTarget = plateCoordsFromCanvas(c.x, c.y, 0.9, 0.9);
      mittPos = { ...curTarget };
    } else if (isBat) {
      pci = plateCoordsFromCanvas(c.x, c.y, 0.55, 0.55);
    }
  }

  cv.addEventListener('touchstart', e => {
    e.preventDefault();
    if (pausedFrom) return;
    S.init();
    if (!e.touches || !e.touches.length) return;
    const t = e.touches[0];
    if (state === 'banner' || state === 'result' || state === 'field') {
      skipCurrent();
      return;
    }
    if (state === 'pitch_meter' && game && game.isUserPitching()) {
      releasePitchMeter();
      return;
    }
    if (game && game.isUserBatting() && batMode === 'timing' && (state === 'flight' || (state === 'windup' && pitcherPhase > 0.72))) {
      userSwing('normal');
      return;
    }
    applyTouchAim(t.clientX, t.clientY);
  }, { passive: false });

  cv.addEventListener('touchmove', e => {
    e.preventDefault();
    if (pausedFrom) return;
    if (!e.touches || !e.touches.length) return;
    const t = e.touches[0];
    applyTouchAim(t.clientX, t.clientY);
  }, { passive: false });

  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    shiftHeld = !!e.shiftKey;
    if (e.code === 'KeyL') {
      I.toggle();
      return;
    }
    if (e.code === 'KeyM') {
      muted = !muted;
      S.setMuted(muted);
      $('muteBtn').classList.toggle('off', muted);
      return;
    }
    if (e.code === 'KeyN') {
      toggleDrums();
      return;
    }
    if (e.code === 'KeyT') {
      cycleTimeOfDay();
      return;
    }
    if (e.code === 'KeyF' && mode !== 'mp' && game && !pausedFrom && state !== 'menu' && state !== 'final') {
      S.init(); S.click();
      simToNextHalf();
      return;
    }
    if (e.code === 'KeyR' && game && state !== 'menu' && state !== 'final') {
      if (!$('bullpen').classList.contains('hidden')) {
        resumeGame();
      } else {
        S.init(); S.click();
        openRosterFromGame();
      }
      return;
    }
    if (e.code === 'Escape') {
      if (!$('lineupModal').classList.contains('hidden')) { showScreen('setup'); renderSetupGrids(); }
      else if (!$('bullpen').classList.contains('hidden')) showScreen('pause');
      else if (state !== 'menu' && state !== 'final') togglePause();
      return;
    }
    if (pausedFrom) return;

    if (e.code === 'Enter') {
      if (state === 'banner' || state === 'result' || state === 'field') {
        skipCurrent();
      }
      return;
    }
    if (state === 'pitch_aim' && game && game.isUserPitching()) {
      if (e.code.startsWith('Digit')) {
        const idx = +e.code.slice(5) - 1;
        const ps = game.pitcher.pitches;
        if (idx >= 0 && idx < ps.length) {
          S.click();
          curPitchType = ps[idx].type;
          renderPitchPanel();
          updatePitcherCard();
        }
      } else if (e.code === 'Space' && mode !== 'local2p') {
        e.preventDefault();
        lockPitchTarget();
      } else if (e.code === 'Enter' && mode === 'local2p') {
        e.preventDefault();
        lockPitchTarget();
      } else if (e.code === 'KeyH' && mode === 'local2p') {
        stealthAim = !stealthAim;
        S.click();
        renderPitchPanel();
      } else if (e.code === 'KeyZ') {
        executePickoff(1, false);
      } else if (e.code === 'KeyX') {
        executePickoff(2, false);
      } else if (e.code === 'KeyC') {
        executePickoff(3, false);
      }
      return;
    }
    if (state === 'pitch_meter' && ((e.code === 'Space' && mode !== 'local2p') || (e.code === 'Enter' && mode === 'local2p'))) {
      e.preventDefault();
      releasePitchMeter();
      return;
    }
    if (state === 'field' && pendingPlay && !pendingPlay.committed && activePlay) {
      const canThrow = (mode === 'local2p' || game.isUserPitching()) && activePlay.canThrowCtrl && fieldT < (activePlay.throwReleaseT || 99);
      const canRun = (mode === 'local2p' || game.isUserBatting()) && activePlay.canRunCtrl;
      if (canThrow) {
        const baseMap = { Digit1: 1, KeyD: 1, Digit2: 2, KeyW: 2, Digit3: 3, KeyA: 3, Digit4: 4, KeyS: 4 };
        if (baseMap[e.code]) {
          pendingPlay.opts.throwBase = baseMap[e.code];
          S.click();
          recomputeInteractivePlay();
          return;
        }
      }
      if (canRun) {
        if (e.code === 'KeyE') { pendingPlay.opts.runMode = 'advance'; S.click(); recomputeInteractivePlay(); return; }
        if (e.code === 'KeyQ') { pendingPlay.opts.runMode = 'hold'; S.click(); recomputeInteractivePlay(); return; }
      }
    }
    if (game && game.isUserBatting()) {
      if (e.code === 'KeyQ') {
        powerMode = !powerMode;
        S.click();
        updateBatActionsUI();
      } else if (e.code === 'KeyP') {
        if (batMode !== 'timing') {
          pciStyle = pciStyle === 'bat' ? 'frame' : 'bat';
          S.click();
          updateBatActionsUI();
        }
      } else if (e.code === 'KeyV') {
        S.click();
        setBatMode(batMode === 'timing' ? 'zone' : 'timing');
      } else if (e.code === 'KeyG') {
        if (game.canSteal()) {
          stealArmed = !stealArmed;
          S.click();
          updateBatActionsUI();
        }
      } else if (e.code === 'Space') {
        e.preventDefault();
        userSwing((e.shiftKey || powerMode) ? 'power' : 'normal');
      } else if (e.code === 'KeyB') {
        userSwing('bunt');
      }
    }
  });

  window.addEventListener('keyup', e => {
    keys[e.code] = false;
    shiftHeld = !!e.shiftKey;
    if (game && game.isUserBatting()) updateBatActionsUI();
  });

  function cycleTimeOfDay() {
    todIdx = (todIdx + 1) % TOD_MODES.length;
    const mode = TOD_MODES[todIdx];
    const btn = $('todBtn');
    if (btn) btn.textContent = (I.lang === 'en' ? TOD_LABELS_EN : TOD_LABELS_ZH)[todIdx];
    if (RT && RT.setTimeOfDay && RT.ready) RT.setTimeOfDay(mode);
    S.click();
  }

  function toggleDrums() {
    S.init();
    drumsOn = !drumsOn;
    if (drumsOn && state !== 'menu') S.startDrums();
    else S.stopDrums();
    $('drumBtn').classList.toggle('off', !drumsOn);
  }

  // UI buttons
  document.querySelectorAll('[data-go]').forEach(btn => {
    btn.addEventListener('click', () => {
      S.init(); S.click();
      const go = btn.dataset.go;
      if (go === 'title') openTitle();
      else if (go === 'play') { mode = 'play'; openSetup(); }
      else if (go === 'local2p') { mode = 'local2p'; setBatMode('timing'); openSetup(); }
      else if (go === 'mp') { openMpModal(); }
      else if (go === 'watch') { mode = 'watch'; openSetup(); }
      else if (go === 'howto') { S.setAmbience(false); showScreen('howto'); }
    });
  });
  document.querySelectorAll('.lang-toggle').forEach(btn => {
    btn.addEventListener('click', () => { S.init(); S.click(); I.toggle(); });
  });
  function openRosterFromGame() {
    if (!game) return;
    inGameSelLineup = null;
    inGameSelBase = null;
    openBullpen();
  }
  $('startBtn').addEventListener('click', startNewGame);
  if ($('awayLineupBtn')) $('awayLineupBtn').addEventListener('click', () => { S.init(); S.click(); openLineupEditor(awayIdx); });
  if ($('homeLineupBtn')) $('homeLineupBtn').addEventListener('click', () => { S.init(); S.click(); openLineupEditor(homeIdx); });
  if ($('lineupDoneBtn')) $('lineupDoneBtn').addEventListener('click', () => {
    S.click();
    if (mode === 'mp') { showScreen('mpModal'); renderMpLobby(); sendMpLobby(); }
    else { showScreen('setup'); renderSetupGrids(); }
  });
  if ($('mpHostBtn')) $('mpHostBtn').addEventListener('click', () => { S.init(); S.click(); MP.hostRoom(handleMpEvent); });
  if ($('mpJoinBtn')) $('mpJoinBtn').addEventListener('click', () => { S.init(); S.click(); MP.joinRoom($('mpCodeInput').value, handleMpEvent); });
  if ($('mpCodeInput')) $('mpCodeInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      S.init(); S.click();
      MP.joinRoom($('mpCodeInput').value, handleMpEvent);
    }
  });
  if ($('mpCopyBtn')) $('mpCopyBtn').addEventListener('click', () => {
    const url = MP.inviteUrl(MP.roomCode);
    const done = () => {
      $('mpCopyBtn').textContent = I.t('mpCopied');
      setTimeout(() => { $('mpCopyBtn').textContent = I.t('mpCopyInvite'); }, 1800);
    };
    const fallbackCopy = () => {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      ta.remove();
      done();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
  });
  if ($('mpBackBtn')) $('mpBackBtn').addEventListener('click', () => { S.click(); openTitle(); });
  if ($('mpLeaveBtn')) $('mpLeaveBtn').addEventListener('click', () => { S.click(); openTitle(); });
  if ($('mpAwaySP')) $('mpAwaySP').addEventListener('change', () => { mpAwaySPIdx = +$('mpAwaySP').value || 0; sendMpLobby(); });
  if ($('mpHomeSP')) $('mpHomeSP').addEventListener('change', () => { mpHomeSPIdx = +$('mpHomeSP').value || 0; sendMpLobby(); });
  if ($('mpInnings')) $('mpInnings').addEventListener('change', () => { mpInningsVal = +$('mpInnings').value || 9; sendMpLobby(); });
  if ($('mpAwayLineupBtn')) $('mpAwayLineupBtn').addEventListener('click', () => { S.click(); openLineupEditor(awayIdx); });
  if ($('mpHomeLineupBtn')) $('mpHomeLineupBtn').addEventListener('click', () => { S.click(); openLineupEditor(homeIdx); });
  if ($('mpStartBtn')) $('mpStartBtn').addEventListener('click', () => {
    if (!MP.connected || MP.role !== 'host') return;
    S.init(); S.click();
    const cfg = {
      awayIdx, homeIdx, awaySP: mpAwaySPIdx, homeSP: mpHomeSPIdx, innings: mpInningsVal,
      awayDraft: customRosters[TEAMS[awayIdx].id] || null,
      homeDraft: customRosters[TEAMS[homeIdx].id] || null,
    };
    MP.send({ t: 'start', cfg });
    startMpGame(cfg);
  });
  document.querySelectorAll('.cbtn').forEach(btn => {
    btn.addEventListener('click', () => {
      S.click();
      const em = btn.dataset.emoji;
      showMpToast(em, 1500);
      if (mode === 'mp' && MP.connected) MP.send({ t: 'emoji', emoji: em });
    });
  });
  if ($('lineupResetBtn')) $('lineupResetBtn').addEventListener('click', () => {
    if (editingTeamIdx != null) delete customRosters[TEAMS[editingTeamIdx].id];
    S.click(); renderLineupModal();
  });
  document.querySelectorAll('.rtab').forEach(tb => {
    tb.addEventListener('click', () => { S.click(); openBullpen(tb.dataset.tab); });
  });
  if ($('rosterBtn')) $('rosterBtn').addEventListener('click', () => { S.init(); S.click(); openRosterFromGame(); });
  if ($('pwrToggleBtn')) $('pwrToggleBtn').addEventListener('click', e => { e.stopPropagation(); S.init(); S.click(); powerMode = !powerMode; updateBatActionsUI(); updateTouchPadUI(); });
  if ($('batModeBtn')) $('batModeBtn').addEventListener('click', e => { e.stopPropagation(); S.init(); S.click(); setBatMode(batMode === 'timing' ? 'zone' : 'timing'); });
  if ($('optBatMode')) $('optBatMode').addEventListener('change', () => { S.init(); S.click(); setBatMode($('optBatMode').value); });
  if ($('pciToggleBtn')) $('pciToggleBtn').addEventListener('click', e => { e.stopPropagation(); S.init(); S.click(); pciStyle = pciStyle === 'bat' ? 'frame' : 'bat'; updateBatActionsUI(); });
  if ($('stealBtn')) $('stealBtn').addEventListener('click', e => { e.stopPropagation(); S.init(); if (game && game.canSteal()) { stealArmed = !stealArmed; S.click(); updateBatActionsUI(); } });
  if ($('todBtn')) $('todBtn').addEventListener('click', () => { S.init(); cycleTimeOfDay(); });
  if ($('skipHalfBtn')) $('skipHalfBtn').addEventListener('click', () => { S.init(); S.click(); simToNextHalf(); });
  if ($('touchToggleBtn')) $('touchToggleBtn').addEventListener('click', () => { S.init(); S.click(); touchMode = !touchMode; updateTouchPadUI(); });
  function bindTouchAction(id, fn) {
    const el = $(id);
    if (!el) return;
    el.addEventListener('touchstart', e => {
      e.preventDefault();
      e.stopPropagation();
      lastTouchBtnMs = Date.now();
      S.init();
      fn();
    }, { passive: false });
    el.addEventListener('mousedown', e => {
      e.stopPropagation();
      if (Date.now() - lastTouchBtnMs < 450) return;
      S.init();
      fn();
    });
  }
  bindTouchAction('tSwingBtn', () => userSwing('normal'));
  bindTouchAction('tPowerBtn', () => { S.click(); powerMode = !powerMode; updateBatActionsUI(); updateTouchPadUI(); });
  bindTouchAction('tBuntBtn', () => userSwing('bunt'));
  bindTouchAction('tPitchBtn', () => {
    if (state === 'pitch_aim') lockPitchTarget();
    else if (state === 'pitch_meter') releasePitchMeter();
  });
  bindTouchAction('tPickBtn', () => {
    if (state !== 'pitch_aim' || !game) return;
    const target = game.canSteal();
    const occ = game.canPickoff();
    const b = target ? target.from : occ[0];
    if (b) executePickoff(b, false);
  });
  if ($('runAdvBtn')) $('runAdvBtn').addEventListener('click', e => {
    e.stopPropagation();
    if (pendingPlay && !pendingPlay.committed) { pendingPlay.opts.runMode = 'advance'; S.click(); recomputeInteractivePlay(); }
  });
  if ($('runHoldBtn')) $('runHoldBtn').addEventListener('click', e => {
    e.stopPropagation();
    if (pendingPlay && !pendingPlay.committed) { pendingPlay.opts.runMode = 'hold'; S.click(); recomputeInteractivePlay(); }
  });
  [1, 2, 3, 4].forEach(b => {
    const btn = $('thr' + b + 'Btn');
    if (btn) btn.addEventListener('click', e => {
      e.stopPropagation();
      if (pendingPlay && !pendingPlay.committed && fieldT < (activePlay.throwReleaseT || 99)) {
        pendingPlay.opts.throwBase = b; S.click(); recomputeInteractivePlay();
      }
    });
  });
  $('drumBtn').addEventListener('click', toggleDrums);
  $('muteBtn').addEventListener('click', () => {
    S.init();
    muted = !muted;
    S.setMuted(muted);
    $('muteBtn').classList.toggle('off', muted);
  });
  $('menuBtn').addEventListener('click', () => { S.init(); togglePause(); });
  $('resumeBtn').addEventListener('click', () => { S.click(); resumeGame(); });
  $('bullpenBtn').addEventListener('click', () => { S.click(); openBullpen(); });
  $('bullpenBack').addEventListener('click', () => { S.click(); showScreen('pause'); });
  if ($('simPaBtn')) $('simPaBtn').addEventListener('click', () => { S.click(); simToNextPA(); });
  if ($('simHalfBtn')) $('simHalfBtn').addEventListener('click', () => { S.click(); simToNextHalf(); });
  $('simBtn').addEventListener('click', () => { S.click(); simToEndGame(); });
  $('quitBtn').addEventListener('click', () => { S.click(); openTitle(); });
  $('againBtn').addEventListener('click', () => {
    if (mode === 'mp' && MP.connected) {
      MP.send({ t: 'rematch' });
      state = 'menu'; showHud(false); showScreen('mpModal'); renderMpLobby();
    } else startNewGame();
  });

  // refresh dynamic UI when language changes
  I.onChange(() => {
    renderTeamStrip();
    if (!$('setup').classList.contains('hidden')) renderSetupGrids();
    if (!$('lineupModal').classList.contains('hidden')) renderLineupModal();
    if (game) {
      updateHud();
      if (state === 'pitch_aim' || state === 'pitch_meter') renderPitchPanel();
      if (lastBanner) $('banner').innerHTML = `${lastBanner.main}${lastBanner.sub ? `<small>${lastBanner.sub}</small>` : ''}`;
      if (lastEv && (state === 'result' || state === 'field')) {
        const sub = lastEv.walkoff ? I.t(lastEv.kind === 'HR' ? 'walkoffHR' : (lastEv.type === 'walk' ? 'walkoffBB' : 'walkoff')) :
                    (I.lang === 'zh' ? lastEv.text : lastEv.zh);
        showMsg(I.t('playText', lastEv), sub, !lastEv.big, lastMsg?.cls || '', 0);
      }
      if (state === 'final') setHint('');
      else if (state === 'pitch_aim') setHint(I.t(game.canPickoff().length ? 'pitchPickHint' : 'pitchLockHint'));
      else if (state === 'pitch_meter') setHint(I.t('pitchMeterHint'));
      else if (state === 'mp_wait_pitch') setHint(I.t('mpWaitPitch'));
      else if (mpWaitSwing) setHint(I.t('mpWaitSwing'));
      else if (game.isUserBatting() && ['bat_wait', 'windup', 'flight'].includes(state)) setHint(I.t(batMode === 'timing' ? 'batTimingHint' : 'batHint'));
      else if (mode === 'watch') setHint(I.t('watchHint'));
      else if (['banner', 'result', 'field'].includes(state)) setHint(I.t('skipHint'));
      else setHint('');
      if (pausedFrom) $('pauseLine').innerHTML = buildLinescoreTable();
      if (!$('bullpen').classList.contains('hidden')) openBullpen();
      if (state === 'final') showFinal();
      if (lastTimingTn != null && $('timingFeedback') && !$('timingFeedback').classList.contains('hidden')) {
        showTimingFeedback(lastTimingTn);
      }
      updateTouchPadUI();
    }
  });

  // ------------------------------------------------------------------ update & draw loop
  function step(dt) {
    if (pausedFrom || state === 'menu' || state === 'final') return;
    if (hitStop > 0) { hitStop = Math.max(0, hitStop - dt); return; }

    // Arrow key pitch target aim in Local 2P mode
    if (mode === 'local2p' && state === 'pitch_aim' && game && game.isUserPitching()) {
      const pSpd = 2.4 * dt;
      if (keys.ArrowLeft) curTarget.x -= pSpd;
      if (keys.ArrowRight) curTarget.x += pSpd;
      if (keys.ArrowUp) curTarget.y += pSpd;
      if (keys.ArrowDown) curTarget.y -= pSpd;
      const Z = E.ZONE;
      curTarget.x = E.clamp(curTarget.x, Z.x0 - 0.9, Z.x1 + 0.9);
      curTarget.y = E.clamp(curTarget.y, Z.y0 - 0.9, Z.y1 + 0.9);
      mittPos = { ...curTarget };
    }
    // keyboard PCI movement when batting
    if (game && game.isUserBatting() && ['bat_wait', 'mp_wait_pitch', 'windup', 'flight'].includes(state)) {
      const spd = 2.6 * dt;
      if (keys.KeyA || (mode !== 'local2p' && keys.ArrowLeft)) pci.x -= spd;
      if (keys.KeyD || (mode !== 'local2p' && keys.ArrowRight)) pci.x += spd;
      if (keys.KeyW || (mode !== 'local2p' && keys.ArrowUp)) pci.y += spd;
      if (keys.KeyS || (mode !== 'local2p' && keys.ArrowDown)) pci.y -= spd;
      const Z = E.ZONE;
      pci.x = E.clamp(pci.x, Z.x0 - 0.55, Z.x1 + 0.55);
      pci.y = E.clamp(pci.y, Z.y0 - 0.55, Z.y1 + 0.55);
    }

    if (flash) {
      flash.a -= dt * 3.5;
      if (flash.a <= 0) flash = null;
    }
    if (camShake > 0) {
      camShake = Math.max(0, camShake - dt * 28);
    }
    if (swingAnim != null) {
      swingAnim += dt * 2.75;
      if (swingAnim > 1.35) swingAnim = null;
    }

    if (state === 'banner' || state === 'result') {
      if (state === 'result') pitcherPhase = Math.min(1, pitcherPhase + dt * 0.85);
      timer -= dt;
      if (timer <= 0 && nextAction) {
        const fn = nextAction;
        nextAction = null;
        fn();
      }
    } else if (state === 'bat_wait') {
      timer -= dt;
      if (!cpuPickoffDoneThisPitch && mode !== 'mp' && game && game.isUserBatting() && timer <= 0.42) {
        cpuPickoffDoneThisPitch = true;
        const pkBase = game.cpuWantPickoff(stealArmed);
        if (pkBase) { executePickoff(pkBase, false); return; }
      }
      if (timer <= 0) startWindup();
    } else if (state === 'pitch_meter') {
      meterVal += meterDir * meterSpeed * dt;
      if (meterVal >= 1) { meterVal = 1; meterDir = -1; }
      else if (meterVal <= 0) {
        meterVal = 0;
        meterQuality = 0.25;
        $('meter').classList.add('hidden');
        startWindup();
      }
      updateMeterDOM();
    } else if (state === 'windup') {
      pitcherPhase += dt / 1.1;
      if (pitcherPhase >= 0.85) {
        pitcherPhase = 0.85;
        // Snap baseball release point right to the live Mixamo throwing hand bone!
        if (RT && RT.getPitcherReleasePos && curPitch) {
          const hp = RT.getPitcherReleasePos();
          if (hp) curPitch.release = hp;
        }
        state = 'flight';
        flightU = 0;
      }
    } else if (state === 'flight') {
      pitcherPhase = Math.min(1, pitcherPhase + dt * 0.6);
      flightU += dt / (curPitch.flight * flightScale);
      ballPos = E.pitchPos(curPitch, Math.min(flightU, 1.3));
      ballTrail.push({ x: ballPos.x, y: ballPos.y, z: ballPos.z });
      if (ballTrail.length > 9) ballTrail.shift();

      if (swingPendingResult && flightU >= 0.96) {
        if (mode === 'mp' && swingPendingResult.resolveSeed != null) {
          E.seedRng(swingPendingResult.resolveSeed);
          const c = swingPendingResult.swung
            ? game.userContact(curPitch, swingPendingResult.pci, swingPendingResult.tn, swingPendingResult.effType, swingPendingResult.batMode || 'zone')
            : null;
          finishPitch(c, swingPendingResult.swung, swingPendingResult.tn);
        } else {
          finishPitch(swingPendingResult.contact, swingPendingResult.swung, swingPendingResult.tn);
        }
        return;
      }
      if (mode === 'mp' && !game.isUserBatting() && flightU >= 0.98 && !swingTaken) {
        if (mpPendingSwing) { consumePendingSwing(mpPendingSwing); return; }
        mpWaitSwing = true;
        flightU = 0.98;
        setHint(I.t('mpWaitSwing'));
        return;
      }
      if (!game.isUserBatting() && flightU >= 0.98 && !swingTaken) {
        swingTaken = true;
        const sw = game.cpuSwing(curPitch);
        if (sw) {
          swingAnim = 0;
          const contact = game.cpuContact(curPitch, sw);
          finishPitch(contact, true, sw.tn);
        } else {
          finishPitch(null, false, 0);
        }
        return;
      }
      if (game.isUserBatting() && !swingTaken && flightU >= 1.24) {
        if (mode === 'mp') {
          const resolveSeed = randSeed();
          E.seedRng(resolveSeed);
          MP.send({ t: 'swing', swung: false, type: 'normal', pci: { ...pci }, tn: 0, steal: stealArmed, resolveSeed });
        }
        finishPitch(null, false, 0);
      }
    } else if (state === 'field') {
      fieldT += dt;
      if (pendingPlay && !pendingPlay.committed) updateFieldControlsUI();
      if (!catchSoundPlayed && activePlay && activePlay.anim.catchT && fieldT >= activePlay.anim.catchT && activePlay.kind !== 'HR') {
        catchSoundPlayed = true;
        S.catchThud();
      }
      if (activePlay && activePlay.anim.throws) {
        const doneCount = activePlay.anim.throws.filter(th => fieldT >= th.t1).length;
        if (doneCount > throwsCaughtCount) {
          throwsCaughtCount = doneCount;
          S.catchThud();
        }
      }
      timer -= dt;
      if (timer <= 0 && nextAction) {
        const fn = nextAction;
        nextAction = null;
        fn();
      }
    }
  }

  function render() {
    if (!game || state === 'menu') {
      if (active3D) {
        active3D.drawCatcher({ game: null, pitcherPhase: 0, mitt: null, ball: null, swing: null });
        ctx.clearRect(0, 0, R.W, R.H);
      } else {
        ctx.drawImage(R.bgCatcher, 0, 0);
      }
      return;
    }
    if (state === 'field' && activePlay) {
      const stField = {
        game,
        play: activePlay,
        t: fieldT,
        fldTeam: game.fld,
        batTeam: game.bat,
        outLabel: I.lang === 'zh' ? '出局' : 'OUT',
        shake: camShake,
      };
      if (active3D) {
        active3D.drawField(stField);
        R.drawOverlay(ctx, { ...stField, mode: 'field' });
      } else {
        R.drawField(ctx, stField);
      }
      return;
    }
    const isBatting = game.isUserBatting();
    const isPitching = game.isUserPitching();
    const showPci = isBatting && batMode !== 'timing' && (mode === 'local2p' ? ['windup', 'flight'] : ['bat_wait', 'mp_wait_pitch', 'windup', 'flight']).includes(state);
    const showTarget = isPitching && (state === 'pitch_aim' || state === 'pitch_meter') && !(mode === 'local2p' && stealthAim);
    const effPower = showPci && (powerMode || shiftHeld);
    // Progressive Power Pros pitch landing prediction (hidden in Local 2P so batter reads the real ball!)
    let landingRing = null;
    if (isBatting && mode !== 'local2p' && state === 'flight' && curPitch) {
      const revMap = { rookie: 0.18, veteran: 0.25, allstar: 0.36, legend: 0.48 };
      const lockMap = { rookie: 0.84, veteran: 0.90, allstar: 0.95, legend: 0.98 };
      const revU = revMap[game.opt.difficulty] != null ? revMap[game.opt.difficulty] : 0.25;
      const lockU = lockMap[game.opt.difficulty] != null ? lockMap[game.opt.difficulty] : 0.90;
      if (flightU >= revU && flightU <= 1.12) {
        const p = E.clamp((flightU - revU) / Math.max(0.05, lockU - revU), 0, 1);
        const c = p * p * (3 - 2 * p);
        const pred0x = curPitch.loc.x - curPitch.brk.x * 0.72;
        const pred0y = curPitch.loc.y - curPitch.brk.y * 0.62;
        landingRing = {
          x: pred0x + (curPitch.loc.x - pred0x) * c,
          y: pred0y + (curPitch.loc.y - pred0y) * c,
          u: flightU,
          p,
          color: E.PITCHES[curPitch.type]?.color || '#ffffff',
        };
      }
    }
    const stCatch = {
      game,
      mode: 'catcher',
      batSide: game.batSide(),
      pitcherPhase,
      mitt: mittPos,
      marks: pitchMarks,
      showZone: true,
      ball: (state === 'flight') ? ballPos : null,
      ballTrail: (state === 'flight') ? ballTrail : null,
      ballTrailColor: curPitch ? (E.PITCHES[curPitch.type]?.color || '#ffffff') : '#ffffff',
      flightU: (state === 'flight') ? flightU : null,
      radarKmh: lastPitchCall ? lastPitchCall.kmh : null,
      shake: camShake,
      swing: swingAnim,
      pci: showPci ? pci : null,
      pciSize: showPci ? game.pciSize(effPower ? 'power' : pciSwingType) : null,
      pciStyle,
      powerMode: effPower,
      pwrLabel: I.t('pwrCursorLabel'),
      stealArmed,
      stealLabel: I.t('stealArmedLabel'),
      landingRing,
      target: showTarget ? curTarget : null,
      targetColor: E.PITCHES[curPitchType]?.color || '#ffd740',
      targetLocked,
      flash,
    };
    if (active3D) {
      active3D.drawCatcher(stCatch);
      R.drawOverlay(ctx, stCatch);
    } else {
      R.drawCatcher(ctx, stCatch);
    }
  }

  function loop(ts) {
    if (!lastTime) lastTime = ts;
    const dt = Math.min(0.05, (ts - lastTime) / 1000);
    lastTime = ts;
    step(dt);
    render();
    requestAnimationFrame(loop);
  }

  // ------------------------------------------------------------------ boot
  R.init();
  if (RT && RT.init && RT.init(cv3d)) {
    active3D = RT;
  } else if (R3 && R3.init && R3.init(cv3d)) {
    active3D = R3;
  }
  I.setLang(I.lang);
  $('drumBtn').classList.add('off');
  updateTouchPadUI();
  renderTeamStrip();
  try {
    const qRoom = new URLSearchParams(window.location.search).get('room');
    if (qRoom) openMpModal(qRoom, true);
  } catch (e) {}
  requestAnimationFrame(loop);
})();
