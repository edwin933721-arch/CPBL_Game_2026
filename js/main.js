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
  const TOD_MODES = ['day', 'dusk', 'night'];
  const TOD_ICONS = ['☀️', '🌅', '🌙'];
  let lastTime = 0;

  // keyboard movement for PCI
  const keys = {};

  // ------------------------------------------------------------------ scaling & coords
  function fitStage() {
    const s = Math.min(window.innerWidth / R.W, window.innerHeight / R.H);
    $('stage').style.transform = `translate(-50%, -50%) scale(${s})`;
  }
  window.addEventListener('resize', fitStage);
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
    ['title', 'setup', 'howto', 'pause', 'bullpen', 'final'].forEach(s => {
      $(s).classList.toggle('hidden', s !== id);
    });
  }
  function showHud(on) {
    $('hud').classList.toggle('hidden', !on);
  }

  function renderTeamStrip() {
    const el = $('teamStrip');
    el.innerHTML = TEAMS.map((t, i) =>
      `<div class="team-chip" data-idx="${i}" style="background:${t.color};color:${t.text}">
        ${I.tShort(t)}<small>${I.tSub(t)}</small>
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
    $('setupTitle').textContent = I.t(mode === 'watch' ? 'watchTitle' : 'setupTitle');
    $('diffLabel').classList.toggle('hidden', mode === 'watch');
    document.querySelectorAll('.you').forEach(el => el.classList.toggle('hidden', mode === 'watch'));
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
    showHud(false);
    showScreen('setup');
    renderSetupGrids();
  }

  function openTitle() {
    state = 'menu';
    pausedFrom = null;
    S.stopDrums();
    drumsOn = false;
    $('drumBtn').classList.add('off');
    showHud(false);
    showScreen('title');
    renderTeamStrip();
  }

  // ------------------------------------------------------------------ game flow
  function startNewGame() {
    S.init(); S.click();
    const awaySP = +$('awaySP').value || 0;
    const homeSP = +$('homeSP').value || 0;
    const innings = +$('optInnings').value || 9;
    const difficulty = $('optDiff').value || 'veteran';
    if (mode === 'watch') {
      userSide = null;
    } else {
      const checked = document.querySelector('input[name="userSide"]:checked');
      userSide = checked ? +checked.value : 1;
    }
    game = new E.Game(TEAMS[awayIdx], TEAMS[homeIdx], { innings, userSide, difficulty, awaySP, homeSP });
    pausedFrom = null;
    pitchMarks = [];
    lastEv = null;
    lastPitchCall = null;
    activePlay = null;
    lastBanner = null;
    lastMsg = null;
    showScreen(null);
    showHud(true);
    updateHud();
    if (drumsOn) S.startDrums();
    beginHalf();
  }

  function beginHalf() {
    pitchMarks = [];
    clearMsg();
    clearPitchInfo();
    hidePitchUI();
    ballPos = null;
    ballTrail = [];
    mittPos = null;
    pitcherPhase = 0;
    swingAnim = null;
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
    updateHud();

    if (game.isUserPitching()) {
      const ps = game.pitcher.pitches;
      if (!ps.some(p => p.type === curPitchType)) curPitchType = ps[0].type;
      curTarget = { x: 0, y: 2.5 };
      mittPos = { ...curTarget };
      state = 'pitch_aim';
      renderPitchPanel();
      $('pitchPanel').classList.remove('hidden');
      $('meter').classList.add('hidden');
      setHint(I.t('pitchLockHint'));
    } else if (game.isUserBatting()) {
      hidePitchUI();
      const cpu = game.cpuChoosePitch();
      mittPos = { x: E.clamp(cpu.target.x, -1.1, 1.1), y: E.clamp(cpu.target.y, 1.2, 3.8) };
      curPitch = game.makePitch(cpu.type, cpu.target, cpu.quality, cpu.power);
      flightScale = E.DIFF[game.opt.difficulty].time;
      state = 'bat_wait';
      timer = 0.75 + Math.random() * 0.45;
      setHint(I.t('batHint'));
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
  }

  function startWindup() {
    hidePitchUI();
    state = 'windup';
    pitcherPhase = 0;
    flightU = 0;
    ballPos = null;
    ballTrail = [];
    if (game.isUserPitching()) {
      curPitch = game.makePitch(curPitchType, curTarget, meterQuality, 0.9);
      flightScale = 1.05;
      setHint('');
    }
    game.registerPitch();
    updatePitcherCard();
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
    swingTaken = true;
    pciSwingType = type;
    swingAnim = 0;
    S.whoosh(type === 'power');
    const win = E.DIFF[game.opt.difficulty].win;
    const tn = (flightU - 1.0) / (0.20 * win);
    const contact = game.userContact(curPitch, pci, tn, type);
    swingPendingResult = { contact, swung: true, tn };
    // If very close to plate, resolve immediately for crisp feedback
    if (flightU >= 0.88) {
      finishPitch(contact, true, tn);
    }
  }

  function finishPitch(contact, swung, tn) {
    if (!curPitch) return;
    const ev = game.resolvePitch(curPitch, contact, swung);
    lastEv = ev;
    swingPendingResult = null;
    const pt = E.PITCHES[curPitch.type];

    // pitch location mark
    if (ev.type !== 'inplay') {
      pitchMarks.push({ x: curPitch.loc.x, y: curPitch.loc.y, color: pt.color });
      if (pitchMarks.length > 10) pitchMarks.shift();
    }

    lastPitchCall = { type: curPitch.type, pt, kmh: curPitch.kmh, ev, swung, contact, tn };
    renderPitchInfo();
    updateHud();

    if (ev.type === 'inplay') {
      const pwr = E.clamp((ev.bb.ev - 45) / 65, 0.25, 1);
      S.crack(pwr, false);
      camShake = ev.kind === 'HR' ? 16 : (ev.hit ? 7 : 3);
      flash = { x: curPitch.loc.x, y: curPitch.loc.y, a: 1 };
      activePlay = ev;
      fieldT = 0;
      catchSoundPlayed = false;
      state = 'field';
      timer = ev.anim.dur;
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
        if (game.over) showFinal();
        else if (ev.halfOver) { game.finishHalf(); updateHud(); if (game.over) showFinal(); else beginHalf(); }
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
    // dynamic crowd excitement based on runners, late innings, and 2 strikes
    const runnersN = game.bases.filter(Boolean).length;
    const late = game.inning >= game.opt.innings - 1 ? 0.3 : 0;
    const tense = game.strikes === 2 ? 0.15 : 0;
    S.setBaseCrowd(Math.min(1, runnersN * 0.22 + late + tense));
  }

  function statBar(label, val, col) {
    return `<span>${label}</span><div class="bar"><i style="width:${E.clamp(val, 5, 100)}%;background:${col}"></i></div><span>${Math.round(val)}</span>`;
  }

  function updateBatterCard() {
    if (!game) return;
    const b = game.batter, t = game.bat, deck = game.onDeck;
    const card = $('batterCard');
    card.style.borderLeftColor = t.color;
    const bs = I.t('batsMap')[b.bats] || b.bats;
    const sub = I.pSub(b);
    card.innerHTML = `
      <div class="role">${I.t('batterRole')} · ${b.pos} · ${bs} · ${I.tShort(t)}</div>
      <div class="nm">${I.pName(b)}</div>
      ${sub ? `<div class="en">${sub}</div>` : ''}
      <div class="line">${I.t('statLineH', b.g)}</div>
      <div class="bars">
        ${statBar(I.t('statCON'), b.con, '#4fc3f7')}
        ${statBar(I.t('statPOW'), b.pow, '#ff7043')}
        ${statBar(I.t('statEYE'), b.eye, '#aed581')}
        ${statBar(I.t('statSPD'), b.spd, '#ffd54f')}
      </div>
      <div class="en" style="margin-top:5px">${I.t('onDeck')}: ${I.pName(deck)}</div>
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
      return `<span><i class="dot" style="background:${def.color}"></i> ${I.pitchName(pt.type)} ${pt.r}</span>`;
    }).join('');
    card.innerHTML = `
      <div class="role">${I.t('pitcherRole')} · ${I.t('role' + p.role)} · ${th} · ${I.tShort(t)}</div>
      <div class="nm">${I.pName(p)}</div>
      ${sub ? `<div class="en">${sub}</div>` : ''}
      <div class="line">${I.t('statLineP', p.g, ip)}</div>
      <div class="bars">
        ${statBar(I.t('energy'), p.energy, enCol)}
        ${statBar(I.t('statCTRL'), p.ctrl, '#80cbc4')}
      </div>
      <div class="pitches-mini">${chips}</div>
    `;
  }

  function renderPitchPanel() {
    if (!game) return;
    const p = game.pitcher;
    const el = $('pitchPanel');
    let h = `<h4>${I.t('choosePitch')}</h4>`;
    p.pitches.forEach((pt, i) => {
      const def = E.PITCHES[pt.type];
      const kmh = Math.round(p.velo * def.speed);
      h += `<button class="pbtn ${curPitchType === pt.type ? 'sel' : ''}" data-type="${pt.type}">
        <span class="k">${i + 1}</span>
        <span class="dot" style="background:${def.color}"></span>
        <span class="pn">${I.pitchName(pt.type)}<small>${I.pitchSub(pt.type)}</small></span>
        <span class="pr">${kmh} ${I.t('pitchSpeedUnit')}<br/>${pt.r}</span>
      </button>`;
    });
    el.innerHTML = h;
    el.querySelectorAll('.pbtn').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        S.click();
        curPitchType = btn.dataset.type;
        renderPitchPanel();
      });
    });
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

  function showBanner(main, sub, dur, cb) {
    lastBanner = { main, sub };
    $('banner').innerHTML = `${main}${sub ? `<small>${sub}</small>` : ''}`;
    $('banner').classList.remove('hidden');
    state = 'banner';
    timer = dur;
    setHint(I.t('skipHint'));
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
    $('pauseLine').innerHTML = buildLinescoreTable();
    $('bullpenBtn').classList.toggle('hidden', userSide === null);
    showScreen('pause');
  }

  function resumeGame() {
    if (!pausedFrom) return;
    state = pausedFrom;
    pausedFrom = null;
    showScreen(null);
  }

  function openBullpen() {
    if (!game) return;
    const el = $('bullpenList');
    const fldSide = userSide != null ? userSide : game.fld.side;
    const t = game.teams[fldSide];
    const cur = t.pitcher;
    const avail = t.bullpen.concat(t.rotation).filter(x => !t.usedPitchers.includes(x));
    let h = `<div class="bp-row" style="opacity:.75;cursor:default">
      <div class="nm">${I.pName(cur)} (${I.t('currentPitcher')})</div>
      <div>${I.t('role' + cur.role)} · ${I.t('throwsMap')[cur.throws]}</div>
      <div class="bar"><i style="width:${cur.energy}%;background:${cur.energy > 50 ? '#69f0ae' : cur.energy > 25 ? '#ffd740' : '#ff5252'}"></i></div>
      <div>${cur.g.pitches} ${I.t('pitchesCount')}</div>
    </div>`;
    if (!avail.length) {
      h += `<div style="text-align:center;padding:16px;opacity:.7">${I.t('bullpenEmpty')}</div>`;
    } else {
      avail.forEach((p, idx) => {
        const sub = I.pSub(p);
        h += `<div class="bp-row" data-idx="${idx}">
          <div class="nm">${I.pName(p)}${sub ? `<div style="font-size:11px;font-weight:400;opacity:.7">${sub}</div>` : ''}</div>
          <div>${I.t('role' + p.role)} · ${I.t('throwsMap')[p.throws]} · ${p.velo} km/h</div>
          <div class="bar"><i style="width:100%;background:#69f0ae"></i></div>
          <div>${I.t('statCTRL')} ${p.ctrl}</div>
        </div>`;
      });
    }
    el.innerHTML = h;
    el.querySelectorAll('[data-idx]').forEach(row => {
      row.addEventListener('click', () => {
        const np = avail[+row.dataset.idx];
        t.pitcher = np;
        if (!t.usedPitchers.includes(np)) t.usedPitchers.push(np);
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
    showScreen('bullpen');
  }

  function simToEndGame() {
    if (!game) return;
    game.simToEnd();
    pausedFrom = null;
    updateHud();
    showFinal();
  }

  function showFinal() {
    state = 'final';
    pausedFrom = null;
    hidePitchUI();
    clearMsg();
    setHint('');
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
    } else if (game && game.isUserBatting() && ['bat_wait', 'windup', 'flight'].includes(state)) {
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

  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'KeyL') {
      I.toggle();
      return;
    }
    if (e.code === 'KeyM') {
      muted = !muted;
      S.setMuted(muted);
      $('muteBtn').classList.toggle('off', muted);
      $('muteBtn').textContent = muted ? '🔇' : '🔊';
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
    if (e.code === 'Escape') {
      if (!$('bullpen').classList.contains('hidden')) showScreen('pause');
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
        }
      } else if (e.code === 'Space') {
        e.preventDefault();
        lockPitchTarget();
      }
      return;
    }
    if (state === 'pitch_meter' && e.code === 'Space') {
      e.preventDefault();
      releasePitchMeter();
      return;
    }
    if (game && game.isUserBatting()) {
      if (e.code === 'Space') {
        e.preventDefault();
        userSwing(e.shiftKey ? 'power' : 'normal');
      } else if (e.code === 'KeyB') {
        userSwing('bunt');
      }
    }
  });

  window.addEventListener('keyup', e => {
    keys[e.code] = false;
  });

  function cycleTimeOfDay() {
    todIdx = (todIdx + 1) % TOD_MODES.length;
    const mode = TOD_MODES[todIdx];
    const btn = $('todBtn');
    if (btn) btn.textContent = TOD_ICONS[todIdx];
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
      else if (go === 'watch') { mode = 'watch'; openSetup(); }
      else if (go === 'howto') { showScreen('howto'); }
    });
  });
  document.querySelectorAll('.lang-toggle').forEach(btn => {
    btn.addEventListener('click', () => { S.init(); S.click(); I.toggle(); });
  });
  $('startBtn').addEventListener('click', startNewGame);
  if ($('todBtn')) $('todBtn').addEventListener('click', () => { S.init(); cycleTimeOfDay(); });
  $('drumBtn').addEventListener('click', toggleDrums);
  $('muteBtn').addEventListener('click', () => {
    S.init();
    muted = !muted;
    S.setMuted(muted);
    $('muteBtn').classList.toggle('off', muted);
    $('muteBtn').textContent = muted ? '🔇' : '🔊';
  });
  $('menuBtn').addEventListener('click', () => { S.init(); togglePause(); });
  $('resumeBtn').addEventListener('click', () => { S.click(); resumeGame(); });
  $('bullpenBtn').addEventListener('click', () => { S.click(); openBullpen(); });
  $('bullpenBack').addEventListener('click', () => { S.click(); showScreen('pause'); });
  $('simBtn').addEventListener('click', () => { S.click(); simToEndGame(); });
  $('quitBtn').addEventListener('click', () => { S.click(); openTitle(); });
  $('againBtn').addEventListener('click', startNewGame);

  // refresh dynamic UI when language changes
  I.onChange(() => {
    renderTeamStrip();
    if (!$('setup').classList.contains('hidden')) renderSetupGrids();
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
      else if (state === 'pitch_aim') setHint(I.t('pitchLockHint'));
      else if (state === 'pitch_meter') setHint(I.t('pitchMeterHint'));
      else if (game.isUserBatting() && ['bat_wait', 'windup', 'flight'].includes(state)) setHint(I.t('batHint'));
      else if (mode === 'watch') setHint(I.t('watchHint'));
      else if (['banner', 'result', 'field'].includes(state)) setHint(I.t('skipHint'));
      else setHint('');
      if (pausedFrom) $('pauseLine').innerHTML = buildLinescoreTable();
      if (!$('bullpen').classList.contains('hidden')) openBullpen();
      if (state === 'final') showFinal();
    }
  });

  // ------------------------------------------------------------------ update & draw loop
  function step(dt) {
    if (pausedFrom || state === 'menu' || state === 'final') return;

    // keyboard PCI movement when batting
    if (game && game.isUserBatting() && ['bat_wait', 'windup', 'flight'].includes(state)) {
      const spd = 2.6 * dt;
      if (keys.KeyA || keys.ArrowLeft) pci.x -= spd;
      if (keys.KeyD || keys.ArrowRight) pci.x += spd;
      if (keys.KeyW || keys.ArrowUp) pci.y += spd;
      if (keys.KeyS || keys.ArrowDown) pci.y -= spd;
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
        finishPitch(swingPendingResult.contact, swingPendingResult.swung, swingPendingResult.tn);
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
        finishPitch(null, false, 0);
      }
    } else if (state === 'field') {
      fieldT += dt;
      if (!catchSoundPlayed && activePlay && activePlay.anim.catchT && fieldT >= activePlay.anim.catchT && activePlay.kind !== 'HR') {
        catchSoundPlayed = true;
        S.catchThud();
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
        ctx.clearRect(0, 0, R.W, R.H);
      } else {
        R.drawField(ctx, stField);
      }
      return;
    }
    const isBatting = game.isUserBatting();
    const isPitching = game.isUserPitching();
    const showPci = isBatting && ['bat_wait', 'windup', 'flight'].includes(state);
    const showTarget = isPitching && (state === 'pitch_aim' || state === 'pitch_meter');
    const stCatch = {
      game,
      mode: 'catcher',
      pitcherPhase,
      mitt: mittPos,
      marks: pitchMarks,
      showZone: true,
      ball: (state === 'flight') ? ballPos : null,
      ballTrail: (state === 'flight') ? ballTrail : null,
      ballTrailColor: curPitch ? (E.PITCHES[curPitch.type]?.color || '#ffffff') : '#ffffff',
      radarKmh: lastPitchCall ? lastPitchCall.kmh : null,
      shake: camShake,
      swing: swingAnim,
      pci: showPci ? pci : null,
      pciSize: showPci ? game.pciSize(pciSwingType) : null,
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
  renderTeamStrip();
  requestAnimationFrame(loop);
})();
