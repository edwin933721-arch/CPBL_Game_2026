/* CPBL Baseball 2026 - Traditional Chinese / English i18n */
(function (root) {
  'use strict';

  const STR = {
    zh: {
      pageTitle: 'CPBL Baseball 2026 · 中華職棒 臺北大巨蛋',
      editionBadge: '🏟️ TAIPEI DOME EDITION · 臺北大巨蛋實況版',
      logoZh: '中華職棒 · 熱血對決',
      playBall: '⚾ 開始比賽',
      watchCpu: '📺 觀戰模式',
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
      roleLabel: '遊玩方式',
      roleBoth: '投打皆操作',
      roleBat: '只玩打擊',
      rolePitch: '只玩投球',
      batModeLabel: '打擊模式',
      batModeZone: '瞄準打擊 (Zone)',
      batModeTiming: '時機打擊 (Timing)',
      batModeZoneBtn: '🎯 瞄準 (V)',
      batModeTimingBtn: '⏱️ 時機 (V)',
      simNextPa: '⏭️ 快轉至下個打席',
      simNextHalf: '⏩ 快轉至下個半局 (F)',
      skipHalfTip: '快轉至下個半局 (F)',
      touchTip: '切換手機觸控按鈕',
      skippedHalfBanner: (inn, half, short, runs, hits) => `已快轉 ${inn}局${half === 0 ? '上' : '下'}（${short} ${runs}分 ${hits}安）`,
      skippedPaBanner: (name, play) => `${name}：${play}`,
      timingVeryEarly: '揮棒過早！',
      timingEarly: '稍微偏早',
      timingPerfect: '完美時機！',
      timingLate: '稍微偏晚',
      timingVeryLate: '揮棒過晚！',
      timingEarlyLbl: '早',
      timingLateLbl: '晚',
      touchSwing: '揮棒',
      touchPower: '🔥 強振',
      touchBunt: '短打',
      touchLock: '鎖定',
      touchRelease: '放球！',
      back: '← 返回',
      startBtn: '開打！',
      editLineup: '📋 自訂先發打序',
      editLineupCustom: '✅ 已自訂打序（點擊編輯）',
      lineupTip: '點選左側先發與右側板凳即可互換（保留守備位置），按 ▲/▼ 調整棒次',
      startingLineup: '先發打序 (1–9)',
      benchPlayers: '板凳替補',
      resetDefault: '↺ 恢復預設',
      doneBtn: '✔ 完成',
      rosterManage: '👥 球員調度',
      rosterTitle: '球員調度',
      tabLineup: '🏏 打序 / 代打',
      tabPinchRun: '🏃 壘上代跑',
      tabBullpen: '⚾ 牛棚換投',
      pinchHitBanner: (outN, inN) => `代打：${inN}（換下 ${outN}）`,
      pinchRunBanner: (base, outN, inN) => `${base}壘代跑：${inN}（換下 ${outN}）`,
      subBanner: (pos, outN, inN) => `守備替換 ${pos}：${inN}`,
      noRunnersBase: '目前壘上無跑者（進攻時有跑者才可代跑）',
      noBenchLeft: '板凳已無可用球員',
      powerSwingBtn: '🔥 強振 (Q)',
      stealBtn: '🏃 盜壘 (G)',
      pciBatBtn: '🎯 球棒 (P)',
      pciFrameBtn: '🎯 簡框 (P)',
      stealArmedLabel: '🏃 盜壘待機',
      pwrCursorLabel: '強振',
      trajLbl: '彈道',
      nowBattingTag: '打擊中',
      onDeckTag: '下一棒',
      baseRunLabel: (b) => `${b}壘跑者`,
      swapHintBench: '請點選右側板凳球員完成替換',
      swapHintBase: '請先點選左側壘上跑者，再選右側板凳球員代跑',
      rosterTitleTip: '球員調度 (R)',
      todTitleTip: '切換大巨蛋燈光模式 (T)',
      statFLD: '守備',
      loadingModels: '⏳ 載入 3D 球員模型中…',
      mpBtn: '🌐 朋友線上對戰',
      mpTitle: '🌐 朋友線上對戰',
      mpHostTitle: '🏠 建立對戰房間',
      mpHostDesc: '產生 4 碼房號或邀請連結傳給朋友，透過 443 加密通道直連，不擋手機 4G/5G 或校網（房主擔任主隊）。',
      mpCreateRoom: '建立房間',
      mpRoomCodeLbl: '房間代碼',
      mpCopyInvite: '📋 複製邀請連結',
      mpCopied: '✅ 已複製邀請連結！',
      mpJoinTitle: '🚀 加入朋友房間',
      mpJoinDesc: '輸入朋友傳來的 4 碼房號（或直接點邀請連結進入），訪客擔任客隊先攻。',
      mpJoinRoom: '加入房間',
      mpLeave: '🚪 離開房間',
      mpHosting: (c, mode) => `等待朋友加入房號 ${c}…${mode === 'local' ? '（本機雙分頁模式）' : ''}`,
      mpConnecting: (c) => `正在連線至 ${c}…`,
      mpConnected: (role) => `🟢 已連線！你是${role === 'host' ? '房主（主隊）' : '訪客（客隊）'}`,
      mpWaitHostStart: '等待房主按下「開打！」…',
      mpWaitPitch: '等待對手投球中…',
      mpWaitSwing: '球已進壘，等待對手揮棒結果…',
      mpOpponentLeft: '對手已離開對戰房間',
      mpInvalidCode: '請輸入有效的 4 碼房號（例：1234 或 CPBL-1234）',
      mpNotFound: '找不到該房間，請確認房號是否正確且房主在線上',
      mpLoadingSdk: '⏳ 正在載入連線模組…',
      mpCreating: '⏳ 正在連線配對伺服器並建立房間…',
      mpSdkFailed: '❌ 無法載入線上對戰模組（請檢查網路連線或關閉廣告阻擋後重試）',
      mpServerTimeout: '❌ 連線中繼伺服器逾時，請檢查網路後重試',
      mpNatTimeout: '❌ 加密通道連線失敗，請稍後重試或切換 Wi-Fi／行動網路',
      mpRoleGuest: '訪客',
      mpRoleHost: '房主',
      mpRoleYou: '（你）',

      howtoTitle: '操作說明',
      howtoBatTitle: '🏏 打擊',
      howtoBatList: [
        '移動<b>滑鼠</b>（或 <b>WASD / 方向鍵</b>）來調整<b>實況野球風打擊框</b>，投球時會出現<b>球落點預測圓環</b>。',
        '<b>滑鼠左鍵</b> 或 <b>空白鍵</b>：一般揮棒',
        '<b>Q 鍵</b>（或按住 Shift / 右鍵）：切換<b>強振</b>（游標變紅縮小、擊球爆發力大增）',
        '<b>G 鍵</b>（或點「盜壘」鈕）：一二壘有人時預約<b>盜壘</b>',
        '<b>B</b> 鍵：觸擊短打',
        '<b>V 鍵</b>（或賽前設定）：切換<b>時機打擊 (Timing)</b>，免移動打擊框，專心抓揮棒時機與選球。',
        '揮棒時機決定方向：太早＝拉打、太晚＝推打；球在框上方→飛球、下方→滾地球。',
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
        '<b>R</b>：球員調度（代打 / 代跑 / 牛棚換投）',
        '<b>T</b>：切換日景 / 黃昏 / 夜景',
        '<b>Esc</b>：暫停 / 調度 / 模擬至結束',
        '<b>Enter</b> 或點擊畫面：跳過重播 / 加速',
        '<b>M</b>：靜音 · <b>N</b>：開關應援鼓聲 · <b>L</b>：切換語言',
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
      batHint: '滑鼠/WASD 移動打擊框 · 左鍵/空白 揮棒 · Q/Shift/右鍵 強振 · G 盜壘 · B 觸擊 · V 時機模式 · R 調度',
      batTimingHint: '時機模式：專心選球與時機 · 左鍵/空白/點畫面 揮棒 · Q/Shift/右鍵 強振 · G 盜壘 · B 觸擊 · V 切換瞄準',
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
      pageTitle: 'CPBL Baseball 2026 · Taipei Dome',
      editionBadge: '🏟️ TAIPEI DOME EDITION',
      logoZh: 'Chinese Professional Baseball League',
      playBall: '⚾ Play Ball',
      watchCpu: '📺 Watch CPU',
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
      roleLabel: 'Mode',
      roleBoth: 'Both (Bat & Pitch)',
      roleBat: 'Batting Only',
      rolePitch: 'Pitching Only',
      batModeLabel: 'Batting',
      batModeZone: 'Zone (Aim PCI)',
      batModeTiming: 'Timing Only',
      batModeZoneBtn: '🎯 Zone (V)',
      batModeTimingBtn: '⏱️ Timing (V)',
      simNextPa: '⏭️ Skip to Next PA',
      simNextHalf: '⏩ Skip to Next Half (F)',
      skipHalfTip: 'Skip to Next Half (F)',
      touchTip: 'Toggle Touch Controls',
      skippedHalfBanner: (inn, half, short, runs, hits) => `Skipped ${half === 0 ? 'Top' : 'Bot'} ${inn} (${short} ${runs}R ${hits}H)`,
      skippedPaBanner: (name, play) => `${name}: ${play}`,
      timingVeryEarly: 'VERY EARLY',
      timingEarly: 'EARLY',
      timingPerfect: 'PERFECT!',
      timingLate: 'LATE',
      timingVeryLate: 'VERY LATE',
      timingEarlyLbl: 'EARLY',
      timingLateLbl: 'LATE',
      touchSwing: 'SWING',
      touchPower: '🔥 PWR',
      touchBunt: 'BUNT',
      touchLock: 'LOCK',
      touchRelease: 'THROW!',
      back: '← Back',
      startBtn: 'Play Ball!',
      editLineup: '📋 Edit Lineup',
      editLineupCustom: '✅ Custom Lineup (Edit)',
      lineupTip: 'Click a starter and a bench player to swap (defensive position preserved). Use ▲/▼ to reorder.',
      startingLineup: 'Starting Lineup (1–9)',
      benchPlayers: 'Bench',
      resetDefault: '↺ Reset Default',
      doneBtn: '✔ Done',
      rosterManage: '👥 Roster',
      rosterTitle: 'Roster Management',
      tabLineup: '🏏 Lineup / PH',
      tabPinchRun: '🏃 Pinch Run',
      tabBullpen: '⚾ Bullpen',
      pinchHitBanner: (outN, inN) => `Pinch Hitter: ${inN} (for ${outN})`,
      pinchRunBanner: (base, outN, inN) => `Pinch Runner at ${base}B: ${inN} (for ${outN})`,
      subBanner: (pos, outN, inN) => `Sub (${pos}): ${inN}`,
      noRunnersBase: 'No runners on base (batting only)',
      noBenchLeft: 'No bench players remaining',
      powerSwingBtn: '🔥 Power (Q)',
      stealBtn: '🏃 Steal (G)',
      pciBatBtn: '🎯 Bat (P)',
      pciFrameBtn: '🎯 Frame (P)',
      stealArmedLabel: '🏃 STEAL ARMED',
      pwrCursorLabel: 'PWR',
      trajLbl: 'TRJ',
      nowBattingTag: 'NOW',
      onDeckTag: 'NEXT',
      baseRunLabel: (b) => `Runner on ${b}B`,
      swapHintBench: 'Select a bench player on the right to swap',
      swapHintBase: 'Select a runner on base, then pick a fast bench player',
      rosterTitleTip: 'Roster (R)',
      todTitleTip: 'Cycle Dome Lighting (T)',
      statFLD: 'FLD',
      loadingModels: '⏳ Loading 3D players…',
      mpBtn: '🌐 Play vs Friend',
      mpTitle: '🌐 Online Friend Versus',
      mpHostTitle: '🏠 Create Room',
      mpHostDesc: 'Generate a 4-digit room code or invite link. Encrypted Port-443 relay — works across mobile 4G/5G & Wi-Fi (Host = Home).',
      mpCreateRoom: 'Create Room',
      mpRoomCodeLbl: 'Room Code',
      mpCopyInvite: '📋 Copy Invite Link',
      mpCopied: '✅ Link Copied!',
      mpJoinTitle: '🚀 Join Room',
      mpJoinDesc: 'Enter your friend\'s 4-digit room code or open their invite link (Guest = Away).',
      mpJoinRoom: 'Join Room',
      mpLeave: '🚪 Leave Room',
      mpHosting: (c, mode) => `Waiting for friend at ${c}…${mode === 'local' ? ' (Local Tab Mode)' : ''}`,
      mpConnecting: (c) => `Connecting to ${c}…`,
      mpConnected: (role) => `🟢 Connected! You are ${role === 'host' ? 'Host (Home)' : 'Guest (Away)'}`,
      mpWaitHostStart: 'Waiting for host to press Play Ball…',
      mpWaitPitch: 'Waiting for opponent to pitch…',
      mpWaitSwing: 'Waiting for batter result…',
      mpOpponentLeft: 'Opponent disconnected',
      mpInvalidCode: 'Enter a valid 4-digit room code (e.g. 1234 or CPBL-1234)',
      mpNotFound: 'Room not found — check code and make sure host is online',
      mpLoadingSdk: '⏳ Loading multiplayer SDK…',
      mpCreating: '⏳ Connecting to matchmaking server…',
      mpSdkFailed: '❌ Failed to load multiplayer SDK (check network or ad-blocker and retry)',
      mpServerTimeout: '❌ Relay server timed out — check network and retry',
      mpNatTimeout: '❌ Encrypted relay failed — retry or switch between Wi-Fi and mobile data',
      mpRoleGuest: 'Guest',
      mpRoleHost: 'Host',
      mpRoleYou: ' (You)',

      howtoTitle: 'How to Play',
      howtoBatTitle: '🏏 Batting',
      howtoBatList: [
        'Move the <b>mouse</b> (or <b>WASD / Arrows</b>) to aim the <b>Meet Cursor</b>; a <b>pitch landing ring</b> shrinks onto the arrival spot.',
        '<b>Left-click</b> or <b>Space</b>: normal swing',
        '<b>Q</b> (or hold Shift / Right-click): toggle <b>Power Swing</b> (red compact cursor, huge exit velo)',
        '<b>G</b> (or click Steal): arm a <b>base steal</b> when 1B/2B is open ahead',
        '<b>B</b>: bunt',
        '<b>V</b> (or Setup): toggle <b>Timing Mode</b> — no aiming needed, just focus on swing timing and plate discipline.',
        'Timing controls direction: early = pull, late = opposite field. Above cursor → fly, below → grounder.',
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
        '<b>R</b>: Roster Management (Pinch Hit / Pinch Run / Bullpen)',
        '<b>T</b>: Cycle Day / Dusk / Night',
        '<b>Esc</b>: pause / roster / sim to end',
        '<b>Enter</b> or click: skip replay',
        '<b>M</b>: mute · <b>N</b>: cheer drums · <b>L</b>: switch language',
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
      batHint: 'Mouse/WASD Meet Cursor · Click/Space swing · Q/Shift/R-Click Power · G Steal · B Bunt · V Timing · R Roster',
      batTimingHint: 'Timing Mode: Focus on timing & eye · Click/Space/Tap swing · Q/Shift/R-Click Power · G Steal · B Bunt · V Zone',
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
      const rosterBtn = document.getElementById('rosterBtn');
      const todBtn = document.getElementById('todBtn');
      const skipHalfBtn = document.getElementById('skipHalfBtn');
      const touchToggleBtn = document.getElementById('touchToggleBtn');
      if (muteBtn) muteBtn.title = I.t('muteTitle');
      if (drumBtn) drumBtn.title = I.t('drumTitle');
      if (menuBtn) menuBtn.title = I.t('menuTitle');
      if (rosterBtn) rosterBtn.title = I.t('rosterTitleTip');
      if (todBtn) todBtn.title = I.t('todTitleTip');
      if (skipHalfBtn) skipHalfBtn.title = I.t('skipHalfTip');
      if (touchToggleBtn) touchToggleBtn.title = I.t('touchTip');
      document.title = STR[lang].pageTitle;
    },
  };

  root.I18N = I;
})(window);
