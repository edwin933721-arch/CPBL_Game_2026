/* CPBL Baseball 2026 - Traditional Chinese / English i18n */
(function (root) {
  'use strict';

  const STR = {
    zh: {
      pageTitle: 'CPBL Baseball 2026 · 中華職棒',
      logoZh: '中華職棒 · 熱血對決',
      playBall: '⚾ 開始比賽',
      watchCpu: '📺 觀戰模式（電腦對決）',
      howtoBtn: '❓ 操作說明',
      footerHtml: '粉絲自製遊戲 · 球員能力值為推估數據，可於 <code>js/rosters.js</code> 自行修改',

      setupTitle: '友誼賽設定',
      watchTitle: '觀戰模式（電腦 vs 電腦）',
      awayLabel: '客隊',
      homeLabel: '主隊',
      iControl: '我方操作',
      spLabel: '先發投手',
      inningsLabel: '局數',
      diffLabel: '難度',
      diffRookie: '新秀',
      diffVeteran: '老將',
      diffAllstar: '明星',
      diffLegend: '傳奇',
      back: '← 返回',
      startBtn: '開打！',

      howtoTitle: '操作說明',
      howtoBatTitle: '🏏 打擊',
      howtoBatList: [
        '移動<b>滑鼠</b>（或 <b>WASD / 方向鍵</b>）來調整<b>打擊框（PCI）</b>，對準球進壘的位置。',
        '<b>滑鼠左鍵</b> 或 <b>空白鍵</b>：一般揮棒',
        '<b>滑鼠右鍵</b> 或 <b>Shift+空白鍵</b>：強力揮棒（打擊框縮小、擊球更有力）',
        '<b>B</b> 鍵：觸擊短打',
        '揮棒時機決定方向：太早＝拉打、太晚＝推打；球在打擊框上方→飛球、下方→滾地球。',
        '選掉壞球！四壞球可獲得保送。',
      ],
      howtoPitchTitle: '⚾ 投球',
      howtoPitchList: [
        '按 <b>1–5</b>（或點擊球種按鈕）選擇要投的球種。',
        '移動滑鼠瞄準位置，<b>點擊</b>（或按空白鍵）鎖定目標。',
        '控球條開始上下移動，在游標進入<b style="color:#5f5">綠色區域</b>時<b>再次點擊</b>，時機越準、進壘越精準。',
        '投手會疲勞，請留意體力條，隨時透過 <b>牛棚（Esc 選單）</b> 換投。',
      ],
      howtoOtherTitle: '其他操作',
      howtoOtherList: [
        '<b>Esc</b>：暫停 / 牛棚換投 / 模擬至結束',
        '<b>Enter</b> 或點擊畫面：跳過重播 / 加速',
        '<b>M</b>：靜音 · <b>N</b>：開關應援鼓聲',
        '<b>L</b>：切換中文 / English',
      ],

      paused: '比賽暫停',
      resume: '▶ 繼續比賽',
      bullpen: '🔄 牛棚換投',
      simToEnd: '⏩ 模擬至結束',
      mainMenu: '🏠 返回主選單',
      bullpenTitle: '牛棚換投',
      bullpenEmpty: '沒有其他可用投手',
      currentPitcher: '目前投手',
      energy: '體力',
      pitchesCount: '球數',

      finalTitle: '比賽結束',
      tieSuffix: '（和局）',
      rematch: '🔁 再戰一場',
      mvpBat: '打擊之星',
      mvpPitch: '投球之星',
      winTeam: '獲勝',
      hits: '安',
      errors: '失',
      runs: '分',
      totalR: 'R',
      totalH: 'H',
      totalE: 'E',

      batterRole: '打者',
      pitcherRole: '投手',
      onDeck: '準備打擊',
      meterLbl: '控球',
      choosePitch: '選擇球種',
      pitchLockHint: '點擊鎖定進壘點 · 1-5 切換球種',
      pitchMeterHint: '游標進入綠色區域時點擊（或空白鍵）放球！',
      batHint: '滑鼠 / WASD 移動打擊框 · 左鍵/空白鍵 一般 · 右鍵/Shift+空白鍵 強力 · B 觸擊',
      watchHint: '觀戰模式 · Enter 加速 / 跳過 · Esc 選單',
      skipHint: '點擊或 Enter 跳過',
      top: '上',
      bottom: '下',
      inningFmt: (n, half) => `${n}局${half === 0 ? '上' : '下'}`,
      halfBanner: (n, half) => `第 ${n} 局${half === 0 ? '上半' : '下半'}`,
      pitchChange: (name) => `更換投手：${name}`,
      walkoff: '再見安打！比賽結束！',
      walkoffHR: '再見全壘打！',
      walkoffBB: '再見保送！',
      inningWord: '局',
      statLineH: (g) => `${g.h}-${g.ab}${g.hr ? ` · ${g.hr}全` : ''}${g.rbi ? ` · ${g.rbi}打點` : ''}${g.bb ? ` · ${g.bb}保` : ''}`,
      statLineP: (g, ip) => `${ip}局 · ${g.pitches}球 · ${g.pk}K · ${g.pr}失分`,
      statCON: '打擊',
      statPOW: '力量',
      statEYE: '選球',
      statSPD: '速度',
      statVELO: '球速',
      statCTRL: '控球',
      statSTAM: '體力',
      pitchSpeedUnit: 'km/h',
      roleSP: '先發',
      roleRP: '中繼',
      roleCL: '終結',
      batsMap: { R: '右打', L: '左打', S: '左右開弓' },
      throwsMap: { R: '右投', L: '左投' },
      meterGood: '完美控球！',
      meterOk: '控球尚可',
      meterEarly: '太早放球',
      meterLate: '太晚放球',
      swingEarly: '揮棒太早',
      swingLate: '揮棒太晚',
      swingMiss: '揮空',
      evLabel: '初速',
      laLabel: '仰角',
      distLabel: '距離',
      ftUnit: '呎',
      mUnit: '公尺',
      switchBat: '先攻',
      switchPitch: '先守',
      langToggleTitle: '切換語言 (L)',
      langBtnLabel: 'EN',
      muteTitle: '靜音 (M)',
      drumTitle: '應援鼓 (N)',
      menuTitle: '選單 (Esc)',
      simRunning: '模擬中…',
      noRuns: '無得分',
      pitchCall: (pt, kmh, resZh) => `${pt.zh} ${kmh} km/h · ${resZh}`,
      inningCap: (i) => i,
      // Play-by-play zh formatter
      playText: (ev) => ev.zh || ev.text || '',
    },
    en: {
      pageTitle: 'CPBL Baseball 2026',
      logoZh: 'Chinese Professional Baseball League',
      playBall: '⚾ Play Ball',
      watchCpu: '📺 Watch CPU vs CPU',
      howtoBtn: '❓ How to Play',
      footerHtml: 'Fan-made game · Ratings are estimates &amp; editable in <code>js/rosters.js</code>',

      setupTitle: 'Exhibition Setup',
      watchTitle: 'Watch Mode (CPU vs CPU)',
      awayLabel: 'AWAY',
      homeLabel: 'HOME',
      iControl: 'I control',
      spLabel: 'Starting pitcher',
      inningsLabel: 'Innings',
      diffLabel: 'Difficulty',
      diffRookie: 'Rookie',
      diffVeteran: 'Veteran',
      diffAllstar: 'All-Star',
      diffLegend: 'Legend',
      back: '← Back',
      startBtn: 'Play Ball!',

      howtoTitle: 'How to Play',
      howtoBatTitle: '🏏 Batting',
      howtoBatList: [
        'Move the <b>mouse</b> (or <b>WASD / Arrows</b>) to position the <b>PCI</b> over where the pitch crosses the plate.',
        '<b>Left-click</b> or <b>Space</b>: normal swing',
        '<b>Right-click</b> or <b>Shift+Space</b>: power swing (smaller PCI, harder contact)',
        '<b>B</b>: bunt',
        'Timing controls direction: early = pull, late = opposite field. Ball above PCI center → fly ball, below → grounder.',
        'Lay off balls! 4 balls = walk.',
      ],
      howtoPitchTitle: '⚾ Pitching',
      howtoPitchList: [
        'Press <b>1–5</b> (or click a pitch button) to select your pitch.',
        'Move the mouse to aim, <b>click</b> (or Space) to lock the target.',
        'The meter rises &amp; falls — <b>click again</b> inside the <b style="color:#5f5">green zone</b>. Better timing = sharper command.',
        'Pitchers tire — watch the energy bar and use the <b>Bullpen</b> (Esc menu).',
      ],
      howtoOtherTitle: 'Other Controls',
      howtoOtherList: [
        '<b>Esc</b>: pause / bullpen / sim to end',
        '<b>Enter</b> or click: skip replay',
        '<b>M</b>: mute · <b>N</b>: toggle cheer drums',
        '<b>L</b>: switch 中文 / English',
      ],

      paused: 'Paused',
      resume: '▶ Resume',
      bullpen: '🔄 Bullpen',
      simToEnd: '⏩ Sim to End',
      mainMenu: '🏠 Main Menu',
      bullpenTitle: 'Bullpen',
      bullpenEmpty: 'No pitchers available',
      currentPitcher: 'Current',
      energy: 'STA',
      pitchesCount: 'PC',

      finalTitle: 'Final',
      tieSuffix: ' (Tie)',
      rematch: '🔁 Rematch',
      mvpBat: 'Batting Star',
      mvpPitch: 'Pitching Star',
      winTeam: 'WIN',
      hits: 'H',
      errors: 'E',
      runs: 'R',
      totalR: 'R',
      totalH: 'H',
      totalE: 'E',

      batterRole: 'BATTER',
      pitcherRole: 'PITCHER',
      onDeck: 'On Deck',
      meterLbl: 'PITCH',
      choosePitch: 'Select Pitch',
      pitchLockHint: 'Click to lock target · 1-5 switch pitch',
      pitchMeterHint: 'Click (or Space) in the green zone to release!',
      batHint: 'Mouse / WASD move PCI · Click/Space normal · Right-click/Shift+Space power · B bunt',
      watchHint: 'Watch Mode · Enter skip · Esc menu',
      skipHint: 'Click or Enter to skip',
      top: '▲',
      bottom: '▼',
      inningFmt: (n, half) => `${half === 0 ? '▲' : '▼'}${n}`,
      halfBanner: (n, half) => `${half === 0 ? 'Top' : 'Bottom'} of the ${ord(n)}`,
      pitchChange: (name) => `Pitching Change: ${name}`,
      walkoff: 'Walk-off! Ballgame!',
      walkoffHR: 'WALK-OFF HOME RUN!',
      walkoffBB: 'Walk-off walk!',
      inningWord: 'IP',
      statLineH: (g) => `${g.h}-for-${g.ab}${g.hr ? ` · ${g.hr} HR` : ''}${g.rbi ? ` · ${g.rbi} RBI` : ''}${g.bb ? ` · ${g.bb} BB` : ''}`,
      statLineP: (g, ip) => `${ip} IP · ${g.pitches} P · ${g.pk} K · ${g.pr} R`,
      statCON: 'CON',
      statPOW: 'POW',
      statEYE: 'EYE',
      statSPD: 'SPD',
      statVELO: 'VELO',
      statCTRL: 'CTRL',
      statSTAM: 'STAM',
      pitchSpeedUnit: 'km/h',
      roleSP: 'SP',
      roleRP: 'RP',
      roleCL: 'CL',
      batsMap: { R: 'R', L: 'L', S: 'S' },
      throwsMap: { R: 'RHP', L: 'LHP' },
      meterGood: 'Perfect!',
      meterOk: 'Good',
      meterEarly: 'Early',
      meterLate: 'Late',
      swingEarly: 'Too early',
      swingLate: 'Too late',
      swingMiss: 'Whiff',
      evLabel: 'EV',
      laLabel: 'LA',
      distLabel: 'Dist',
      ftUnit: 'ft',
      mUnit: 'm',
      switchBat: 'Bat',
      switchPitch: 'Pitch',
      langToggleTitle: 'Switch Language (L)',
      langBtnLabel: '中文',
      muteTitle: 'Mute (M)',
      drumTitle: 'Cheer drums (N)',
      menuTitle: 'Menu (Esc)',
      simRunning: 'Simulating…',
      noRuns: 'No runs',
      pitchCall: (pt, kmh, res) => `${pt.en} ${kmh} km/h · ${res}`,
      inningCap: (i) => i,
      playText: (ev) => ev.text || ev.zh || '',
    },
  };

  function ord(n) {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  let lang = 'zh';
  try {
    const saved = localStorage.getItem('cpbl_lang');
    if (saved === 'en' || saved === 'zh') lang = saved;
  } catch (e) {}

  const listeners = [];
  const I = {
    get lang() { return lang; },
    setLang(l) {
      if (l !== 'zh' && l !== 'en') return;
      lang = l;
      try { localStorage.setItem('cpbl_lang', l); } catch (e) {}
      document.documentElement.lang = l === 'zh' ? 'zh-Hant' : 'en';
      document.title = STR[lang].pageTitle;
      I.applyDOM();
      listeners.forEach(fn => fn(lang));
    },
    toggle() { I.setLang(lang === 'zh' ? 'en' : 'zh'); },
    onChange(fn) { listeners.push(fn); },
    t(key, ...args) {
      const v = STR[lang][key];
      return typeof v === 'function' ? v(...args) : (v !== undefined ? v : key);
    },
    pName(p) {
      if (!p) return '';
      if (lang === 'en') return p.en || p.name;
      return p.name;
    },
    pSub(p) {
      if (!p) return '';
      if (lang === 'en') return p.en ? p.name : '';
      return p.en || '';
    },
    tName(team) {
      if (!team) return '';
      return lang === 'en' ? team.en : team.name;
    },
    tShort(team) {
      if (!team) return '';
      return lang === 'en' ? team.abbr : team.short;
    },
    tSub(team) {
      if (!team) return '';
      return lang === 'en' ? team.name : team.en;
    },
    pitchName(type) {
      const pt = root.Engine.PITCHES[type];
      if (!pt) return type;
      return lang === 'en' ? pt.en : pt.zh;
    },
    pitchSub(type) {
      const pt = root.Engine.PITCHES[type];
      if (!pt) return '';
      return lang === 'en' ? pt.zh : pt.en;
    },
    applyDOM() {
      document.querySelectorAll('[data-i18n]').forEach(el => {
        const k = el.getAttribute('data-i18n');
        el.textContent = I.t(k);
      });
      document.querySelectorAll('[data-i18n-html]').forEach(el => {
        const k = el.getAttribute('data-i18n-html');
        el.innerHTML = I.t(k);
      });
      document.querySelectorAll('[data-i18n-list]').forEach(el => {
        const k = el.getAttribute('data-i18n-list');
        const arr = STR[lang][k];
        if (Array.isArray(arr)) el.innerHTML = arr.map(s => `<li>${s}</li>`).join('');
      });
      document.querySelectorAll('.lang-toggle').forEach(btn => {
        btn.textContent = I.t('langBtnLabel');
        btn.title = I.t('langToggleTitle');
      });
      const muteBtn = document.getElementById('muteBtn');
      const drumBtn = document.getElementById('drumBtn');
      const menuBtn = document.getElementById('menuBtn');
      if (muteBtn) muteBtn.title = I.t('muteTitle');
      if (drumBtn) drumBtn.title = I.t('drumTitle');
      if (menuBtn) menuBtn.title = I.t('menuTitle');
      document.title = STR[lang].pageTitle;
    },
  };

  root.I18N = I;
})(window);
