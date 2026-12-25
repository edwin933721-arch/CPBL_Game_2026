/*
 * CPBL Baseball - game engine (pure logic, no DOM). Runs in browser and Node.
 * Coordinates (feet): x -> 1B side, y -> up, z -> toward pitcher / center field. Home plate = (0,0,0).
 */
(function (root) {
  'use strict';
  const E = {};
  const G = 32.17, MPH = 1.4667, DEG = Math.PI / 180;
  let rng = Math.random;
  E.setRng = f => { rng = f; };
  E.mulberry32 = function (a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  E.seedRng = seed => { E.setRng(E.mulberry32(seed >>> 0)); };
  E.resetRng = () => { E.setRng(Math.random); };
  const rand = () => rng();
  const gauss = () => { let u = 0, v = 0; while (!u) u = rand(); while (!v) v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hyp = Math.hypot;
  E.rand = rand; E.gauss = gauss; E.clamp = clamp;

  E.ZONE = { x0: -0.83, x1: 0.83, y0: 1.55, y1: 3.45 };
  E.PITCHES = {
    FF: { zh: '四縫線速球', en: '4-Seam', speed: 1.00, bx: -0.55, by: -1.0, color: '#ff5252' },
    SI: { zh: '伸卡球', en: 'Sinker', speed: 0.97, bx: -1.35, by: -2.0, color: '#ff9800' },
    FC: { zh: '卡特球', en: 'Cutter', speed: 0.93, bx: 0.5, by: -1.6, color: '#ffd740' },
    SL: { zh: '滑球', en: 'Slider', speed: 0.88, bx: 1.3, by: -2.5, color: '#69f0ae' },
    CU: { zh: '曲球', en: 'Curveball', speed: 0.81, bx: 0.85, by: -4.2, color: '#40c4ff' },
    CH: { zh: '變速球', en: 'Changeup', speed: 0.86, bx: -1.15, by: -2.9, color: '#e040fb' },
    FS: { zh: '指叉球', en: 'Splitter', speed: 0.88, bx: -0.5, by: -3.4, color: '#b388ff' },
  };
  E.FASTBALLS = { FF: 1, SI: 1, FC: 1 };
  E.BASES = [{ x: 0, z: 0 }, { x: 63.64, z: 63.64 }, { x: 0, z: 127.28 }, { x: -63.64, z: 63.64 }];
  E.DRAG = 0.00112;
  E.FENCE_H = 10;
  E.fenceDist = s => 400 - 75 * Math.pow(Math.min(1, Math.abs(s) / 45), 1.6);
  const OF = { LF: 1, CF: 1, RF: 1 };
  E.POSNUM = { P: 1, C: 2, '1B': 3, '2B': 4, '3B': 5, SS: 6, LF: 7, CF: 8, RF: 9 };
  const POLAR = { '1B': [36, 110], '2B': [14, 150], SS: [-14, 150], '3B': [-34, 110], LF: [-27, 285], CF: [0, 310], RF: [27, 285] };
  E.defPos = function (pos) {
    if (pos === 'P') return { x: 0, z: 60.5 };
    if (pos === 'C') return { x: 0, z: -4 };
    const [a, d] = POLAR[pos];
    return { x: d * Math.sin(a * DEG), z: d * Math.cos(a * DEG) };
  };
  E.DIFF = {
    rookie: { label: 'Rookie 新秀', time: 1.95, pci: 1.3, win: 1.5, cpu: -12 },
    veteran: { label: 'Veteran 老將', time: 1.68, pci: 1.15, win: 1.25, cpu: -4 },
    allstar: { label: 'All-Star 明星', time: 1.38, pci: 1.0, win: 1.0, cpu: 4 },
    legend: { label: 'Legend 傳奇', time: 1.12, pci: 0.9, win: 0.85, cpu: 10 },
  };
  E.fieldName = s => (s < -15 ? 'left' : s > 15 ? 'right' : 'center');
  E.fieldZh = s => (s < -15 ? '左外野' : s > 15 ? '右外野' : '中外野');

  // ------------------------------------------------------------------ Power Pros helpers
  E.grade = function (v) {
    if (v >= 90) return { g: 'S', col: '#ff4081' };
    if (v >= 80) return { g: 'A', col: '#ff5252' };
    if (v >= 70) return { g: 'B', col: '#ff9100' };
    if (v >= 60) return { g: 'C', col: '#ffd740' };
    if (v >= 50) return { g: 'D', col: '#69f0ae' };
    if (v >= 40) return { g: 'E', col: '#40c4ff' };
    if (v >= 30) return { g: 'F', col: '#7c4dff' };
    return { g: 'G', col: '#9e9e9e' };
  };
  E.trajectory = pow => (pow >= 80 ? 4 : pow >= 66 ? 3 : pow >= 52 ? 2 : 1);
  E.breakLevel = r => clamp(Math.round((r - 45) / 8), 1, 7);

  // ------------------------------------------------------------------ teams
  function hitter(a) {
    return { name: a[0], en: a[1] || '', pos: a[2], bats: a[3], con: a[4], pow: a[5], eye: a[6], spd: a[7], fld: a[8], arm: a[9], isP: false };
  }
  E.hitter = hitter;
  function pitcher(a) {
    return {
      name: a[0], en: a[1] || '', role: a[2], throws: a[3], velo: a[4], ctrl: a[5], stam: a[6],
      pitches: a[7].trim().split(/\s+/).map(s => ({ type: s.slice(0, 2), r: +s.slice(2) })),
      isP: true, pos: 'P', bats: a[3], spd: 45, fld: 62, arm: 75, con: 30, pow: 30, eye: 30,
    };
  }
  E.buildTeam = function (def, customLineup, customBench) {
    const t = {
      id: def.id, name: def.name, en: def.en, short: def.short, abbr: def.abbr,
      color: def.color, color2: def.color2, text: def.text || '#fff',
      homeUni: def.homeUni || null, awayUni: def.awayUni || null,
      lineup: (customLineup || def.lineup).map(hitter), bench: (customBench || def.bench || []).map(hitter),
      rotation: def.sp.map(pitcher), bullpen: def.rp.map(pitcher),
      usedHitters: [],
    };
    return t;
  };

  // ------------------------------------------------------------------ physics
  E.pitchPos = function (pc, u) {
    return {
      x: pc.release.x + (pc.loc.x - pc.brk.x - pc.release.x) * u + pc.brk.x * u * u,
      y: pc.release.y + (pc.loc.y - pc.brk.y - pc.release.y) * u + pc.brk.y * u * u,
      z: pc.release.z * (1 - u),
    };
  };

  E.simBall = function (ev, la, spray) {
    const pts = [];
    const v = ev * MPH;
    let vh = v * Math.cos(la * DEG), vy = v * Math.sin(la * DEG);
    const sx = Math.sin(spray * DEG), sz = Math.cos(spray * DEG);
    const fd = E.fenceDist(spray), foul = Math.abs(spray) > 45;
    let h = 0, y = 3, t = 0, air = true, hr = false, wall = false, landT = null, landDist = null, apex = 3, beyond = false;
    const dt = 1 / 60, K = E.DRAG * (1 + Math.max(0, la - 30) * 0.03);
    for (let n = 0; n < 1200; n++) {
      pts.push({ t, x: h * sx, y, z: h * sz, air, beyond });
      if (y > 0 || vy > 0) {
        const sp = hyp(vh, vy);
        vh -= K * sp * vh * dt;
        vy -= (G + K * sp * vy) * dt;
        h += vh * dt; y += vy * dt;
        apex = Math.max(apex, y);
        if (y <= 0) {
          y = 0;
          if (air) { air = false; landT = t + dt; landDist = h; }
          if (-vy > 5) { vy = -vy * 0.4; vh *= 0.85; } else { vy = 0; vh *= 0.9; }
        }
      } else {
        const dec = 10 * dt;
        vh = Math.abs(vh) <= dec ? 0 : vh - Math.sign(vh) * dec;
        h += vh * dt;
      }
      if (!foul && !wall && !hr && h >= fd) {
        if (air && y > E.FENCE_H) { hr = true; beyond = true; }
        else { h = fd - 0.5; vh = -Math.abs(vh) * 0.3; wall = true; }
      }
      t += dt;
      if (hr && !air) break;
      if (vh === 0 && y === 0 && vy === 0) break;
    }
    return { pts, hr, foul, fd, wall, landT: landT == null ? t : landT, landDist: landDist == null ? h : landDist, apex };
  };

  // ------------------------------------------------------------------ game
  class Game {
    constructor(awayDef, homeDef, opt) {
      this.opt = Object.assign({ innings: 9, userSide: 1, role: 'both', batMode: 'zone', local2p: false, difficulty: 'veteran', awaySP: 0, homeSP: 0 }, opt || {});
      this.teams = [
        E.buildTeam(awayDef, this.opt.awayLineup, this.opt.awayBench),
        E.buildTeam(homeDef, this.opt.homeLineup, this.opt.homeBench),
      ];
      this.teams.forEach((t, i) => {
        t.side = i; t.order = 0; t.runs = 0; t.hits = 0; t.errors = 0; t.line = [];
        t.uni = (i === 1 ? t.homeUni : t.awayUni) || { jersey: t.color, accent: t.color2, cap: t.color2, pants: i === 1 ? '#F2F2EE' : '#CFD4DC', text: t.text || '#fff', stripe: null };
        t.pitcher = t.rotation[(i === 0 ? this.opt.awaySP : this.opt.homeSP) || 0];
        t.usedPitchers = [t.pitcher];
        t.all = [...t.lineup, ...t.bench, ...t.rotation, ...t.bullpen];
        t.all.forEach(p => {
          p.g = { ab: 0, h: 0, d: 0, t: 0, hr: 0, rbi: 0, bb: 0, k: 0, r: 0, outs: 0, ph: 0, pr: 0, pbb: 0, pk: 0, phr: 0, pitches: 0 };
          p.energy = 100;
        });
      });
      this.inning = 1; this.half = 0; this.outs = 0; this.balls = 0; this.strikes = 0;
      this.bases = [null, null, null];
      this.pickoffs = [0, 0, 0];
      this.over = false; this.tie = false; this.needHalfEnd = false;
      this.paFresh = true; this.newHalf = true;
      this.teams[0].line.push(0);
      this.log = [];
    }
    get bat() { return this.teams[this.half]; }
    get fld() { return this.teams[1 - this.half]; }
    get batter() { const t = this.bat; return t.lineup[t.order % 9]; }
    get pitcher() { return this.fld.pitcher; }
    get onDeck() { const t = this.bat; return t.lineup[(t.order + 1) % 9]; }
    isUserBatting() { return this.opt.local2p || (this.opt.userSide === this.half && this.opt.role !== 'pitch'); }
    isUserPitching() { return this.opt.local2p || (this.opt.userSide === 1 - this.half && this.opt.role !== 'bat'); }
    batSide(b) { b = b || this.batter; if (b.bats === 'S') return this.pitcher.throws === 'L' ? 'R' : 'L'; return b.bats; }
    cpuSkill(side) { if (this.opt.userSide == null || this.opt.userSide === side) return 0; return E.DIFF[this.opt.difficulty].cpu; }

    fielders() {
      const t = this.fld;
      const arr = [{ pos: 'P', player: t.pitcher, ...E.defPos('P') }];
      t.lineup.forEach(p => { if (p.pos !== 'DH') arr.push({ pos: p.pos, player: p, ...E.defPos(p.pos) }); });
      return arr;
    }
    homeToFirst(b) { return 4.35 - (b.spd - 50) * 0.009 - (this.batSide(b) === 'L' ? 0.1 : 0); }
    baseTime(r) { return 3.95 - (r.spd - 50) * 0.013; }
    armSpd(f, of) { return (of ? 92 : 95) + f.player.arm * (of ? 0.4 : 0.35); }

    // ---------------------------------------------------------- PA / pitcher mgmt
    startPA() {
      let change = null;
      if (this.paFresh) { change = this.managePitching(); this.paFresh = false; this.newHalf = false; }
      return change;
    }
    managePitching() {
      const t = this.fld, p = t.pitcher, user = this.opt.mp || this.opt.local2p || (this.opt.userSide === t.side && this.opt.role !== 'bat');
      const lead = t.runs - this.bat.runs;
      let need = false, closer = false;
      if (user) need = p.energy <= 0.5;
      else {
        need = p.energy < 18 || (p.role === 'SP' && p.g.pr >= 6) || (p.role !== 'SP' && p.g.pr >= 4) ||
          (p.role !== 'SP' && p.g.outs >= 6 && this.newHalf);
        closer = this.newHalf && this.inning >= this.opt.innings && lead > 0 && lead <= 3 && p.role !== 'CL';
      }
      if (!need && !closer) return null;
      const avail = t.bullpen.filter(x => !t.usedPitchers.includes(x));
      let np = closer ? avail.find(x => x.role === 'CL') : null;
      if (!np && need) np = avail.find(x => x.role !== 'CL') || avail[0];
      if (!np) return null;
      this.changePitcher(np);
      return np;
    }
    changePitcher(np) { const t = this.fld; t.pitcher = np; if (!t.usedPitchers.includes(np)) t.usedPitchers.push(np); }
    subPitcher(side, np) {
      const t = this.teams[side];
      if (!t || !np) return null;
      t.pitcher = np;
      if (!t.usedPitchers.includes(np)) t.usedPitchers.push(np);
      return np;
    }
    swapOrder(side, i, j) {
      const t = this.teams[side];
      if (!t || i < 0 || j < 0 || i >= t.lineup.length || j >= t.lineup.length || i === j) return false;
      const tmp = t.lineup[i]; t.lineup[i] = t.lineup[j]; t.lineup[j] = tmp;
      return true;
    }
    subHitter(side, lineupIdx, benchIdx) {
      const t = this.teams[side];
      if (!t || lineupIdx < 0 || lineupIdx >= t.lineup.length || benchIdx < 0 || benchIdx >= t.bench.length) return null;
      const oldP = t.lineup[lineupIdx];
      const newP = t.bench.splice(benchIdx, 1)[0];
      // Preserve the outgoing starter's defensive position so fielding always keeps all 9 positions valid
      newP.pos = oldP.pos;
      t.lineup[lineupIdx] = newP;
      t.usedHitters.push(oldP);
      for (let b = 0; b < 3; b++) {
        if (this.bases[b] === oldP) this.bases[b] = newP;
      }
      return { out: oldP, in: newP, pos: newP.pos, slot: lineupIdx + 1 };
    }
    pinchRun(side, baseIdx, benchIdx) {
      if (baseIdx < 0 || baseIdx > 2) return null;
      const runner = this.bases[baseIdx];
      if (!runner) return null;
      const t = this.teams[side];
      const lineupIdx = t.lineup.indexOf(runner);
      if (lineupIdx < 0) return null;
      const res = this.subHitter(side, lineupIdx, benchIdx);
      if (res) res.base = baseIdx + 1;
      return res;
    }
    canSteal() {
      if (this.bases[1] && !this.bases[2]) return { from: 2, to: 3, runner: this.bases[1] };
      if (this.bases[0] && !this.bases[1]) return { from: 1, to: 2, runner: this.bases[0] };
      return null;
    }
    canPickoff() {
      const res = [];
      for (let b = 1; b <= 3; b++) if (this.bases[b - 1]) res.push(b);
      return res;
    }
    stealSuccessProb(from, pitch) {
      const runner = this.bases[from - 1];
      if (!runner) return 0;
      const fielders = this.fielders();
      const catcher = (fielders.find(f => f.pos === 'C') || {}).player || { fld: 75, arm: 75 };
      const cDef = (catcher.fld != null ? catcher.fld : 75) * 0.55 + (catcher.arm != null ? catcher.arm : 75) * 0.45;
      // Unchecked steal probability purely driven by runner speed vs catcher defense (FLD + ARM)
      let prob = 0.72 + (runner.spd - 70) * 0.0115 - (cDef - 75) * 0.0125;
      if (from === 2) prob -= 0.05; // stealing 3B slightly harder
      if (pitch && pitch.mph < 86) prob += 0.06; // off-speed pitch advantage
      // Pickoff hold penalty (zero penalty when unchecked!)
      const pk = (this.pickoffs && this.pickoffs[from - 1]) || 0;
      if (pk === 1) prob -= 0.10;
      else if (pk >= 2) prob -= 0.16;
      return clamp(prob, 0.10, 0.94);
    }
    attemptSteal(pitch) {
      const target = this.canSteal();
      if (!target) return null;
      const { from, to, runner } = target;
      const pk = (this.pickoffs && this.pickoffs[from - 1]) || 0;
      const prob = this.stealSuccessProb(from, pitch);
      const safe = rand() < prob;
      const fielders = this.fielders();
      const catcher = fielders.find(f => f.pos === 'C') || { player: { arm: 72, fld: 72 } };
      const runBase = 3.18 - (runner.spd - 50) * 0.012 + (to === 3 ? -0.12 : 0) + pk * 0.08;
      const thrBase = 2.15 + (100 - catcher.player.arm) * 0.008 + (100 - (catcher.player.fld || 72)) * 0.006;
      const margin = 0.18 + rand() * 0.28;
      const runT = safe ? Math.min(runBase, thrBase - margin) : Math.max(runBase, thrBase + margin);
      const thrT = Math.max(1.35, thrBase);
      this.bases[from - 1] = null;
      if (this.pickoffs) { this.pickoffs[from - 1] = 0; this.pickoffs[to - 1] = 0; }
      if (safe) {
        this.bases[to - 1] = runner;
      } else {
        this.outs++;
        this.pitcher.g.outs++;
      }
      let halfOver = false;
      if (this.outs >= 3) {
        this.outs = 3;
        this.bases = [null, null, null];
        this.pickoffs = [0, 0, 0];
        halfOver = true;
        this.needHalfEnd = true;
      }
      const coverPos = to === 2 ? 'SS' : '3B';
      const anim = { ball: [{ t: 0, x: 0, y: 3.5, z: -2 }, { t: 0.55, x: 0, y: 4.5, z: 0 }], fielders: {}, runners: [], throws: [], dur: Math.max(runT, thrT) + 1.15, catchT: thrT, fielder: coverPos, field: fielders.map(f => ({ pos: f.pos, x: f.x, z: f.z })) };
      fielders.forEach(f => { anim.fielders[f.pos] = [{ t: 0, x: f.x, z: f.z }]; });
      const moveStealF = (pos, t0, x, z, spd) => {
        const arr = anim.fielders[pos]; if (!arr) return;
        const last = arr[arr.length - 1];
        const d = hyp(x - last.x, z - last.z);
        if (d < 2) return;
        const ts = Math.max(t0, last.t);
        arr.push({ t: ts, x: last.x, z: last.z }, { t: ts + d / spd, x, z });
      };
      moveStealF('C', 0.1, 0, 1.5, 16);
      moveStealF(coverPos, 0.15, E.BASES[to].x, E.BASES[to].z, 22);
      if (to === 2) {
        moveStealF('2B', 0.25, 10, 138, 20);
        moveStealF('CF', 0.35, 0, 225, 22);
      } else {
        moveStealF('LF', 0.35, -108, 128, 22);
        moveStealF('SS', 0.25, -45, 92, 20);
      }
      anim.throws.push({ t0: 0.55, t1: thrT, from: { x: 0, z: 0 }, to: { x: E.BASES[to].x, z: E.BASES[to].z }, fromPos: 'C', toPos: coverPos });
      anim.runners.push({ p: runner, keys: runKeys(from, to, 0.05, Math.max(1.2, runT)), out: !safe, slide: true });
      [1, 2, 3].forEach(b => {
        if (b !== from && this.bases[b - 1]) {
          anim.runners.push({ p: this.bases[b - 1], keys: [{ t: 0, ...E.BASES[b] }] });
        }
      });
      const pct = Math.round(prob * 100);
      const heldTagEn = pk > 0 ? ', held' : '';
      const heldTagZh = pk > 0 ? '，牽制後' : '';
      return {
        type: 'steal', safe, from, to, runner, halfOver, anim, big: true, prob: pct, held: pk > 0,
        text: safe ? `Stolen base! (${to}B · ${pct}%${heldTagEn})` : `Caught stealing at ${to}B! (${pct}%${heldTagEn})`,
        zh: safe ? `盜壘成功！（${to}壘 · 成功率 ${pct}%${heldTagZh}）` : `盜壘刺殺！（${to}壘 · 成功率 ${pct}%${heldTagZh}）`,
      };
    }
    attemptPickoff(baseNum, runnerArmedSteal) {
      const idx = baseNum - 1;
      if (idx < 0 || idx > 2 || !this.bases[idx]) return null;
      const runner = this.bases[idx];
      const p = this.pitcher;
      if (!this.pickoffs) this.pickoffs = [0, 0, 0];
      const prevPk = this.pickoffs[idx] || 0;
      this.pickoffs[idx] = prevPk + 1;
      p.energy = Math.max(0, p.energy - 0.8);

      let outProb = 0.09
        + (p.throws === 'L' && baseNum === 1 ? 0.06 : 0)
        + ((p.fld != null ? p.fld : 62) - 62) * 0.0015
        + (p.ctrl - 65) * 0.001
        - (runner.spd - 65) * 0.0015
        - Math.min(prevPk, 2) * 0.025;
      if (runnerArmedSteal) outProb += 0.22;
      outProb = clamp(outProb, 0.03, 0.45);
      const errProb = clamp(0.012 + (100 - p.ctrl) * 0.0003 + (p.energy < 30 ? 0.015 : 0), 0.008, 0.045);

      const roll = rand();
      let out = false, error = false, safe = false, halfOver = false, scored = [];
      if (roll < outProb) {
        out = true;
        this.bases[idx] = null;
        this.pickoffs[idx] = 0;
        this.outs++;
        p.g.outs++;
        if (this.outs >= 3) {
          this.outs = 3;
          this.bases = [null, null, null];
          this.pickoffs = [0, 0, 0];
          halfOver = true;
          this.needHalfEnd = true;
        }
      } else if (roll < outProb + errProb) {
        error = true;
        this.fld.errors++;
        this.bases[idx] = null;
        this.pickoffs[idx] = 0;
        if (baseNum === 3) {
          scored = [runner];
          this.scoreRuns(scored, null);
        } else {
          // Advance runner 1 base on wild pickoff throw (clear destination if empty)
          const dst = baseNum;
          if (!this.bases[dst]) {
            this.bases[dst] = runner;
            this.pickoffs[dst] = 0;
          } else {
            this.bases[idx] = runner;
          }
        }
      } else {
        safe = true;
      }

      const fielders = this.fielders();
      const coverPos = baseNum === 1 ? '1B' : (baseNum === 2 ? 'SS' : '3B');
      const bag = E.BASES[baseNum];
      const nextBag = E.BASES[(baseNum + 1) % 4];
      const leadDist = runnerArmedSteal ? 11.5 : Math.max(4.0, 6.2 - prevPk * 1.4);
      const lx = bag.x + (baseNum === 1 ? -leadDist * 0.65 : (baseNum === 2 ? -leadDist * 0.65 : leadDist * 0.65));
      const lz = bag.z + (baseNum === 1 ? leadDist * 0.65 : (baseNum === 2 ? -leadDist * 0.45 : -leadDist * 0.65));
      const thrT = baseNum === 2 ? 0.92 : 0.78;
      const anim = {
        ball: [{ t: 0, x: 0, y: 5.5, z: 60.5 }, { t: 0.25, x: 0, y: 5.2, z: 60.5 }],
        fielders: {}, runners: [], throws: [],
        dur: error ? 2.85 : 2.15,
        catchT: error ? 0 : thrT,
        fielder: coverPos,
        field: fielders.map(f => ({ pos: f.pos, x: f.x, z: f.z })),
      };
      fielders.forEach(f => { anim.fielders[f.pos] = [{ t: 0, x: f.x, z: f.z }]; });
      const moveF = (pos, t0, x, z, spd) => {
        const arr = anim.fielders[pos]; if (!arr) return;
        const last = arr[arr.length - 1];
        const d = hyp(x - last.x, z - last.z);
        if (d < 1.5) return;
        arr.push({ t: t0, x: last.x, z: last.z }, { t: t0 + d / spd, x, z });
      };
      moveF(coverPos, 0.05, bag.x, bag.z, 22);
      if (baseNum === 1) moveF('RF', 0.2, 138, 128, 22);
      else if (baseNum === 2) moveF('CF', 0.2, 0, 210, 22);
      else moveF('LF', 0.2, -138, 128, 22);

      const errTo = error ? { x: bag.x + (bag.x - 0) * 0.48 + (baseNum === 2 ? 12 : 0), z: bag.z + (bag.z - 60.5) * 0.48 } : bag;
      anim.throws.push({ t0: 0.25, t1: error ? thrT + 0.35 : thrT, from: { x: 0, z: 60.5 }, to: errTo, fromPos: 'P', toPos: error ? 'OF' : coverPos });

      if (error && (scored.length || this.bases[baseNum] === runner)) {
        anim.runners.push({ p: runner, keys: [{ t: 0, x: lx, z: lz }, { t: 0.55, x: bag.x, z: bag.z }, { t: 2.35, x: nextBag.x, z: nextBag.z }], slide: true });
      } else {
        anim.runners.push({ p: runner, keys: [{ t: 0, x: lx, z: lz }, { t: out ? thrT + 0.1 : thrT - 0.12, x: bag.x, z: bag.z }], out, slide: true });
      }
      [1, 2, 3].forEach(b => {
        if (b !== baseNum && this.bases[b - 1]) {
          anim.runners.push({ p: this.bases[b - 1], keys: [{ t: 0, ...E.BASES[b] }] });
        }
      });

      const baseZh = ['', '一', '二', '三'][baseNum];
      let text, zh;
      if (out) {
        text = `Picked off at ${baseNum}B!${runnerArmedSteal ? ' (Caught leaning)' : ''}`;
        zh = `牽制${baseZh}壘出局！${runnerArmedSteal ? '（抓到離壘過遠）' : ''}`;
      } else if (error) {
        text = `Pickoff throwing error! Runner advances${scored.length ? ' (run scores)' : ''}`;
        zh = `牽制暴傳失誤！跑者進壘${scored.length ? '（得分）' : ''}`;
      } else {
        text = `Pickoff attempt to ${baseNum}B · Safe`;
        zh = `牽制${baseZh}壘 · 回壘安全`;
      }
      return { type: 'pickoff', base: baseNum, runner, out, error, safe, halfOver, scored, anim, big: out || error, text, zh, pickCount: this.pickoffs[idx] || prevPk + 1 };
    }
    cpuWantSteal() {
      const target = this.canSteal();
      if (!target || this.outs >= 2 && target.from === 2) return false;
      const prob = this.stealSuccessProb(target.from, null);
      if (prob < 0.56 || target.runner.spd < 62) return false;
      const p = clamp((prob - 0.50) * 0.42 + (target.runner.spd - 62) * 0.004, 0.03, 0.28);
      return rand() < p;
    }
    cpuWantPickoff(userStealArmed) {
      const occ = this.canPickoff();
      if (!occ.length) return null;
      const target = this.canSteal();
      const b = target ? target.from : occ[0];
      if ((this.pickoffs && this.pickoffs[b - 1]) >= 2) return null;
      const runner = this.bases[b - 1];
      let p = 0.03 + (runner.spd >= 76 ? 0.10 : (runner.spd >= 66 ? 0.05 : 0));
      if (userStealArmed && b === (target && target.from)) p += 0.22;
      if (this.pitcher.throws === 'L' && b === 1) p += 0.06;
      return rand() < clamp(p, 0, 0.38) ? b : null;
    }
    availablePitchers() { const t = this.fld; return t.bullpen.concat(t.rotation).filter(x => !t.usedPitchers.includes(x)); }
    registerPitch() { const p = this.pitcher; p.g.pitches++; p.energy = Math.max(0, p.energy - 100 / (15 + p.stam)); }

    // ---------------------------------------------------------- pitching
    cpuChoosePitch() {
      const p = this.pitcher, b = this.balls, s = this.strikes;
      const ws = p.pitches.map(pt => {
        let w = Math.pow(pt.r / 100, 2);
        if (E.FASTBALLS[pt.type]) { if (b > s) w *= 1.8; if (b === 3) w *= 1.5; } else if (s === 2) w *= 1.5;
        return w;
      });
      let r = rand() * ws.reduce((a, c) => a + c, 0), i = 0;
      while (i < ws.length - 1 && r > ws[i]) { r -= ws[i]; i++; }
      const type = p.pitches[i].type;
      const zoneP = b === 3 ? 0.68 : (s === 2 ? 0.36 : (b > s ? 0.6 : 0.47));
      const Z = E.ZONE;
      let target;
      if (rand() < zoneP) target = { x: (rand() * 2 - 1) * 0.62, y: Z.y0 + 0.2 + rand() * (Z.y1 - Z.y0 - 0.4) };
      else {
        const fb = E.FASTBALLS[type], roll = rand();
        if (!fb && roll < 0.6) target = { x: (rand() * 2 - 1) * 0.7, y: Z.y0 - 0.25 - rand() * 0.6 };
        else if (fb && roll < 0.35) target = { x: (rand() * 2 - 1) * 0.6, y: Z.y1 + 0.2 + rand() * 0.5 };
        else { const side = rand() < 0.5 ? -1 : 1; target = { x: side * (0.98 + rand() * 0.5), y: Z.y0 + rand() * (Z.y1 - Z.y0) }; }
      }
      const skill = this.cpuSkill(1 - this.half);
      return { type, target, quality: clamp(0.72 + rand() * 0.28 + skill * 0.01, 0.3, 1), power: 0.9 };
    }
    makePitch(type, target, quality, power) {
      const p = this.pitcher, pt = E.PITCHES[type];
      const rating = (p.pitches.find(x => x.type === type) || { r: 50 }).r;
      const fat = p.energy < 40 ? (40 - p.energy) / 40 : 0;
      const mph = p.velo / 1.609 * pt.speed - fat * 4 + gauss() * 0.7 + (power - 0.9) * 5;
      const sd = 0.09 + (100 - p.ctrl) * 0.004 + fat * 0.25 + (1 - quality) * 0.5;
      const loc = { x: target.x + gauss() * sd, y: target.y + gauss() * sd };
      const hand = p.throws === 'L' ? -1 : 1;
      const bs = 0.7 + rating / 100 * 0.55;
      const brk = { x: pt.bx * bs * hand, y: pt.by < -2 ? pt.by * bs : pt.by };
      const release = { x: -1.8 * hand, y: 5.8, z: 54 };
      const flight = 56 / (mph * MPH * 0.92);
      const Z = E.ZONE;
      const strike = loc.x >= Z.x0 && loc.x <= Z.x1 && loc.y >= Z.y0 && loc.y <= Z.y1;
      return { type, rating, mph, kmh: Math.round(mph * 1.609), target, loc, brk, release, flight, strike };
    }

    // ---------------------------------------------------------- batting
    cpuSwing(pitch) {
      const b = this.batter, Z = E.ZONE, bl = this.balls, s = this.strikes;
      const ox = Math.max(0, Z.x0 - pitch.loc.x, pitch.loc.x - Z.x1), oy = Math.max(0, Z.y0 - pitch.loc.y, pitch.loc.y - Z.y1);
      const out = hyp(ox, oy);
      const skill = this.cpuSkill(this.half);
      let p;
      if (pitch.strike) p = 0.68 + (s === 2 ? 0.22 : 0) - (bl === 3 && s < 2 ? 0.4 : 0) - (bl === 2 && s === 0 ? 0.1 : 0) + (b.eye - 60) * 0.002;
      else p = 0.46 - out * 0.55 + (s === 2 ? 0.15 : 0) - (b.eye - 60) * 0.006 + (pitch.rating - 60) * 0.004 - (bl === 3 ? 0.12 : 0) - skill * 0.004;
      if (rand() > clamp(p, 0.01, 0.97)) return null;
      const st = (pitch.rating - 60) / 100, velo = (pitch.mph - 88) / 10;
      const sdO = clamp(0.68 + (60 - b.con) * 0.006 + st * 0.35 + velo * 0.07 + out * 1.0 - skill * 0.006, 0.3, 1.3);
      const sdT = clamp(0.5 + (60 - b.con) * 0.004 + st * 0.3 + (E.FASTBALLS[pitch.type] ? 0 : 0.08) - skill * 0.004, 0.25, 0.9);
      const type = (b.pow >= 75 && bl > s && rand() < 0.5) ? 'power' : 'normal';
      const m = type === 'power' ? 1.15 : 1;
      return { off: gauss() * sdO * m, dx: gauss() * sdO * 0.75 * m, tn: gauss() * sdT, type };
    }
    cpuContact(pitch, sw) {
      if (hyp(sw.off, sw.dx) > 1 || Math.abs(sw.tn) > 1) return { miss: true };
      return this.battedBall(pitch, sw.off, sw.tn, sw.dx, sw.type);
    }
    pciSize(type) {
      const b = this.batter, d = E.DIFF[this.opt.difficulty];
      const rx = 0.40 * (0.8 + b.con * 0.004) * d.pci * (type === 'power' ? 0.8 : 1);
      return { rx, ry: rx * 0.8 };
    }
    userTimingContact(pitch, tn, type) {
      const b = this.batter, Z = E.ZONE, d = E.DIFF[this.opt.difficulty];
      const ox = Math.max(0, Z.x0 - pitch.loc.x, pitch.loc.x - Z.x1);
      const oy = Math.max(0, Z.y0 - pitch.loc.y, pitch.loc.y - Z.y1);
      const out = hyp(ox, oy);
      if (type === 'bunt') {
        if (out > 0.65) return { miss: true, reason: 'missed' };
        const sdO = 0.28 + out * 0.65;
        const off = gauss() * sdO, dx = gauss() * sdO * 0.7;
        if (hyp(off, dx) > 1) return { miss: true, reason: 'missed' };
        return this.battedBall(pitch, off, 0, dx, 'bunt');
      }
      if (Math.abs(tn) > 1) return { miss: true, reason: tn < 0 ? 'early' : 'late' };
      if (out > 0.90) return { miss: true, reason: 'missed' };
      const zx = (Z.x0 + Z.x1) / 2, zy = (Z.y0 + Z.y1) / 2;
      const edgeDist = hyp((pitch.loc.x - zx) / ((Z.x1 - Z.x0) / 2), (pitch.loc.y - zy) / ((Z.y1 - Z.y0) / 2));
      let sdO = clamp(0.56 + (65 - b.con) * 0.0055 + (pitch.rating - 65) * 0.003 + edgeDist * 0.16 - (d.pci - 1) * 0.25, 0.30, 0.90);
      if (Math.abs(tn) <= 0.25 && out === 0) sdO *= 0.80;
      else if (Math.abs(tn) > 0.65) sdO *= 1.38;
      if (type === 'power') sdO *= 1.24;
      if (out > 0) {
        const eyeHelp = clamp((b.eye - 55) * 0.003, -0.08, 0.12);
        sdO += out * (1.35 - eyeHelp);
      }
      const off = gauss() * sdO, dx = gauss() * sdO * 0.72;
      if (hyp(off, dx) > 1) return { miss: true, reason: 'missed' };
      return this.battedBall(pitch, off, tn, dx, type);
    }
    userContact(pitch, pci, tn, type, batMode) {
      if ((batMode || this.opt.batMode) === 'timing') return this.userTimingContact(pitch, tn, type);
      if (type === 'bunt') {
        const { rx, ry } = this.pciSize('normal');
        const dx = (pitch.loc.x - pci.x) / (rx * 1.2), dy = (pitch.loc.y - pci.y) / (ry * 1.2);
        if (hyp(dx, dy) > 1) return { miss: true, reason: 'missed' };
        return this.battedBall(pitch, dy, 0, dx, 'bunt');
      }
      if (Math.abs(tn) > 1) return { miss: true, reason: tn < 0 ? 'early' : 'late' };
      const { rx, ry } = this.pciSize(type);
      const dx = (pitch.loc.x - pci.x) / rx, dy = (pitch.loc.y - pci.y) / ry;
      if (hyp(dx, dy) > 1) return { miss: true, reason: 'missed' };
      return this.battedBall(pitch, dy, tn, dx, type);
    }
    battedBall(pitch, off, tn, dx, type) {
      const b = this.batter;
      if (type === 'bunt') {
        if (off > 0.55) return { ev: 45 + rand() * 15, la: 55 + rand() * 15, spray: gauss() * 20, bunt: true, foul: false };
        return { ev: 20 + rand() * 18, la: -20 + rand() * 18, spray: clamp(gauss() * 22, -42, 42), bunt: true, foul: false };
      }
      if (Math.abs(off) > 0.6 && rand() < 0.8) {
        return { foul: true, back: true, ev: 60, la: off > 0 ? 70 : -30, spray: (rand() < 0.5 ? -1 : 1) * (50 + rand() * 40) };
      }
      const side = this.batSide() === 'L' ? -1 : 1;
      const la = 10 + off * 52 + gauss() * 4;
      const spray = side * tn * 72 + pitch.loc.x * 10 + gauss() * 7;
      const qf = clamp(1 - 0.5 * off * off - 0.35 * tn * tn - 0.25 * dx * dx, 0, 1);
      const base = 71 + b.pow * 0.4 + (type === 'power' ? 5 : 0);
      const ev = clamp(base * (0.6 + 0.4 * qf) + (pitch.mph - 88) * 0.15 + gauss() * 3, 30, 118);
      return { ev, la, spray, foul: Math.abs(spray) > 45 };
    }

    // ---------------------------------------------------------- results
    resolvePitch(pitch, contact, swung) {
      if (!swung) {
        const inside = this.batSide() === 'R' ? pitch.loc.x < -1.7 : pitch.loc.x > 1.7;
        if (inside && pitch.loc.y > 0.8 && pitch.loc.y < 5.5) return this.hbp();
        return pitch.strike ? this.applyStrike(false) : this.applyBall();
      }
      if (!contact || contact.miss) return this.applyStrike(true);
      if (contact.foul) {
        if (contact.la > 50 && rand() < 0.3) return this.foulOut();
        return this.applyFoul();
      }
      const traj = E.simBall(contact.ev, contact.la, contact.spray);
      const play = this.resolvePlay(contact, traj);
      return this.applyPlay(play);
    }
    applyBall() {
      this.balls++;
      if (this.balls >= 4) return this.walk('walk');
      return { type: 'ball', text: 'Ball', zh: '壞球' };
    }
    applyStrike(swing) {
      this.strikes++;
      if (this.strikes >= 3) {
        const b = this.batter, p = this.pitcher;
        b.g.ab++; b.g.k++; p.g.pk++; p.g.outs++; this.outs++;
        return this.endPA({ type: 'k', text: swing ? 'STRIKEOUT swinging' : 'STRIKEOUT looking', zh: '三振', big: true, out: true });
      }
      return { type: 'strike', text: swing ? 'Swinging strike' : 'Called strike', zh: swing ? '揮空' : '好球' };
    }
    applyFoul() { if (this.strikes < 2) this.strikes++; return { type: 'foul', text: 'Foul ball', zh: '界外球' }; }
    foulOut() {
      const b = this.batter, p = this.pitcher; b.g.ab++; p.g.outs++; this.outs++;
      return this.endPA({ type: 'out', text: 'Foul pop out', zh: '界外飛球接殺', out: true });
    }
    hbp() {
      const ev = this.walk('hbp'); ev.text = 'Hit by pitch'; ev.zh = '觸身球'; return ev;
    }
    walk(kind) {
      const b = this.batter, p = this.pitcher;
      if (kind === 'walk') { b.g.bb++; p.g.pbb++; }
      const adv = advanceForced(this.bases, b);
      this.bases = adv.bases;
      this.pickoffs = [0, 0, 0];
      this.scoreRuns(adv.scored, b);
      return this.endPA({ type: 'walk', text: 'Walk', zh: '四壞球保送', big: true });
    }
    scoreRuns(list, rbiBatter) {
      if (!list.length) return;
      const t = this.bat, p = this.pitcher;
      list.forEach(r => { r.g.r++; t.runs++; p.g.pr++; t.line[this.inning - 1] = (t.line[this.inning - 1] || 0) + 1; });
      if (rbiBatter) rbiBatter.g.rbi += list.length;
    }
    applyPlay(pl) {
      const b = this.batter, p = this.pitcher;
      if (pl.ab) b.g.ab++;
      if (pl.hit) {
        b.g.h++; p.g.ph++; this.bat.hits++;
        if (pl.kind === '2B') b.g.d++; else if (pl.kind === '3B') b.g.t++; else if (pl.kind === 'HR') { b.g.hr++; p.g.phr++; }
      }
      if (pl.error) this.fld.errors++;
      p.g.outs += pl.outs; this.outs += pl.outs;
      let scored = pl.scored;
      if (this.outs >= 3 && pl.noRunsOn3) scored = [];
      if (this.outs >= 3) this.outs = 3;
      this.bases = this.outs >= 3 ? [null, null, null] : pl.bases;
      this.pickoffs = [0, 0, 0];
      this.scoreRuns(scored, pl.rbi ? b : null);
      pl.runs = scored.length;
      return this.endPA(pl);
    }
    endPA(ev) {
      this.balls = 0; this.strikes = 0; this.bat.order++; this.paFresh = true;
      ev.pa = true;
      this.log.push({ inning: this.inning, half: this.half, text: ev.text });
      if (this.half === 1 && this.inning >= this.opt.innings && this.teams[1].runs > this.teams[0].runs) {
        this.over = true; ev.gameOver = true; ev.walkoff = true; return ev;
      }
      if (this.outs >= 3) { ev.halfOver = true; this.needHalfEnd = true; }
      return ev;
    }
    finishHalf() {
      if (!this.needHalfEnd) return;
      this.needHalfEnd = false;
      this.outs = 0; this.bases = [null, null, null]; this.pickoffs = [0, 0, 0]; this.balls = 0; this.strikes = 0; this.newHalf = true; this.paFresh = true;
      if (this.half === 0) {
        if (this.inning >= this.opt.innings && this.teams[1].runs > this.teams[0].runs) { this.over = true; this.teams[1].line.push('X'); return; }
        this.half = 1; this.teams[1].line.push(0);
      } else {
        if (this.inning >= this.opt.innings && this.teams[0].runs !== this.teams[1].runs) { this.over = true; return; }
        if (this.inning >= this.opt.innings + 3) { this.over = true; this.tie = true; return; }
        this.inning++; this.half = 0; this.teams[0].line.push(0);
      }
    }

    // ---------------------------------------------------------- fielding
    resolvePlay(bb, traj, opts) {
      const iOpts = opts || {};
      const reqThrowBase = (iOpts.throwBase >= 1 && iOpts.throwBase <= 4) ? iOpts.throwBase : null;
      const runMode = iOpts.runMode === 'advance' ? 'advance' : (iOpts.runMode === 'hold' ? 'hold' : 'auto');
      const bat = this.batter, pts = traj.pts, fielders = this.fielders();
      const play = { type: 'inplay', bb, traj, ab: true, hit: false, outs: 0, scored: [], bases: [null, null, null], rbi: true, kind: '', text: '', zh: '', error: false, noRunsOn3: false, canRunCtrl: false, canThrowCtrl: false, throwReleaseT: 99, defaultThrowBase: 1, throwBase: reqThrowBase, runMode };
      const anim = { ball: [], fielders: {}, runners: [], throws: [], dur: 0, catchT: null, field: fielders.map(f => ({ pos: f.pos, x: f.x, z: f.z })) };
      play.anim = anim;
      fielders.forEach(f => { anim.fielders[f.pos] = [{ t: 0, x: f.x, z: f.z }]; });
      const moveF = (pos, t0, x, z, spd) => {
        const arr = anim.fielders[pos]; if (!arr) return;
        const last = arr[arr.length - 1];
        const d = hyp(x - last.x, z - last.z);
        if (d < 2) return;
        const ts = Math.max(t0, last.t);
        arr.push({ t: ts, x: last.x, z: last.z }, { t: ts + d / spd, x, z });
      };
      const t1 = this.homeToFirst(bat);
      const runners = [3, 2, 1].filter(b => this.bases[b - 1]).map(b => ({ p: this.bases[b - 1], from: b }));
      const fieldName = E.fieldName(bb.spray), fieldZh = E.fieldZh(bb.spray);

      // ---- home run
      if (traj.hr) {
        play.kind = 'HR'; play.hit = true;
        play.scored = runners.map(r => r.p).concat([bat]);
        anim.ball = pts;
        // Outfielders chase toward the warning track & infielders jog near the diamond!
        const last = pts[pts.length - 1];
        fielders.forEach(fl => {
          if (OF[fl.pos]) {
            const dx = last.x - fl.x, dz = last.z - fl.z, dd = Math.max(1, hyp(dx, dz));
            const runD = Math.min(82, dd * 0.62);
            moveF(fl.pos, 0.25, fl.x + (dx / dd) * runD, fl.z + (dz / dd) * runD, 22);
          } else if (fl.pos !== 'C') {
            moveF(fl.pos, 0.45, fl.x * 0.86, fl.z * 0.88 + 6, 13);
          } else {
            moveF('C', 0.4, 0, 2, 12);
          }
        });
        runners.forEach(r => anim.runners.push({ p: r.p, keys: runKeys(r.from, 4, 0.6, 2.4) }));
        anim.runners.push({ p: bat, keys: runKeys(0, 4, 0.9, 2.4) });
        anim.dur = Math.min(pts[pts.length - 1].t + 2.6, 9);
        const n = play.scored.length;
        play.dist = Math.round(traj.landDist);
        play.text = n === 4 ? `GRAND SLAM! ${play.dist} ft to ${fieldName}` : `HOME RUN! ${play.dist} ft to ${fieldName}` + (n > 1 ? ` (${n} RBI)` : '');
        play.zh = n === 4 ? '滿貫全壘打！' : (n > 1 ? `${n}分砲！` : '全壘打！');
        play.big = true; play.bases = [null, null, null];
        return play;
      }

      // ---- find the fielder who gets to the ball first
      let best = null;
      for (const f of fielders) {
        const isOF = !!OF[f.pos];
        if (f.pos === 'C' && !(bb.la > 40 && traj.landDist < 90)) continue;
        const spd = isOF ? 19 + f.player.spd * 0.08 : 14 + f.player.spd * 0.06;
        const react = isOF ? 0.78 : (f.pos === 'P' ? 0.5 : 0.4);
        const reach = isOF ? 4 : (f.pos === 'P' ? 1.5 : 3.5);
        for (let i = 0; i < pts.length; i++) {
          const q = pts[i];
          if (q.t < react) continue;
          if (q.beyond) break;
          if (!isOF && hyp(q.x, q.z) > (q.air ? 200 : 158)) continue;
          const ok = q.air ? q.y <= (isOF ? 9.5 : 8.5) : q.y <= 3.5;
          if (!ok) continue;
          const d = Math.max(0, hyp(q.x - f.x, q.z - f.z) - reach);
          const need = react + d / spd;
          if (need <= q.t) {
            if (!best || q.t < best.t) best = { f, i, t: q.t, air: q.air, x: q.x, z: q.z, need, react };
            break;
          }
        }
      }
      if (!best) { // should be rare - ball dies somewhere unreachable; nearest OF gets it late
        const last = pts[pts.length - 1];
        let f = fielders.filter(x => OF[x.pos]).sort((a, b) => hyp(a.x - last.x, a.z - last.z) - hyp(b.x - last.x, b.z - last.z))[0];
        const need = 0.55 + hyp(f.x - last.x, f.z - last.z) / 26;
        best = { f, i: pts.length - 1, t: Math.max(last.t, need), air: false, x: last.x, z: last.z, need, react: 0.55 };
      }
      const f = best.f, pf = { x: best.x, z: best.z }, tf = best.t, isOF = !!OF[f.pos];
      anim.ball = pts.slice(0, best.i + 1);
      if (best.t > pts[best.i].t) anim.ball.push({ ...pts[best.i], t: best.t });
      anim.catchT = tf;
      anim.fielder = f.pos;
      anim.fielders[f.pos].push({ t: best.react, x: f.x, z: f.z }, { t: Math.max(best.react + 0.05, Math.min(best.need, tf)), x: pf.x, z: pf.z });

      // Multi-fielder choreography: EVERY fielder reacts, covers bags, cuts off, or backs up!
      // Returns exact cutoff/relay info for deep outfield throws.
      const choreographSupport = (targetBasePos) => {
        if (f.pos !== '1B') moveF('1B', 0.25, 62.5, 63.6, 20);
        else moveF('P', 0.30, 62.5, 63.6, 21);
        if (f.pos !== '3B') moveF('3B', 0.28, -62.5, 63.6, 20);
        let cutoffInfo = null;
        if (isOF) {
          // Authentic baseball relay assignment: LF/LCF -> SS relay (2B covers 2B); RF/RCF -> 2B relay (SS covers 2B)
          const cutoffPos = pf.x <= 15 ? 'SS' : '2B';
          const midCover = cutoffPos === 'SS' ? '2B' : 'SS';
          moveF(midCover, 0.25, 0, 126.5, 22);
          const tb = targetBasePos || E.BASES[2];
          const cx = pf.x * 0.48 + tb.x * 0.52;
          const cz = Math.max(75, pf.z * 0.48 + tb.z * 0.52);
          moveF(cutoffPos, 0.25, cx, cz, 24);
          const cutObj = fielders.find(x => x.pos === cutoffPos) || f;
          cutoffInfo = { pos: cutoffPos, x: cx, z: cz, player: cutObj.player };
          // Other outfielders sprint to back up deep ball
          ['LF', 'CF', 'RF'].forEach(op => {
            if (op === f.pos) return;
            const ofObj = fielders.find(x => x.pos === op);
            if (!ofObj) return;
            const dx = pf.x - ofObj.x, dz = pf.z - ofObj.z, dd = Math.max(1, hyp(dx, dz));
            const moveD = Math.min(72, dd * 0.42);
            moveF(op, 0.25, ofObj.x + (dx / dd) * moveD, ofObj.z + (dz / dd) * moveD + 10, 23);
          });
        } else {
          const midCover = f.pos === 'SS' ? '2B' : (f.pos === '2B' ? 'SS' : (pf.x < 0 ? '2B' : 'SS'));
          const midOther = midCover === 'SS' ? '2B' : 'SS';
          if (f.pos !== midCover) moveF(midCover, 0.25, 0, 126.5, 22);
          if (f.pos !== midOther) {
            const bx = pf.x >= 0 ? -18 : 18;
            moveF(midOther, 0.32, bx, 138, 19);
          }
          // Outfielders charge inward to back up infield throws!
          ['LF', 'CF', 'RF'].forEach(op => {
            const ofObj = fielders.find(x => x.pos === op);
            if (!ofObj) return;
            const ang = Math.atan2(ofObj.x, ofObj.z);
            const dist = hyp(ofObj.x, ofObj.z);
            const inD = Math.max(185, dist - (pf.x * ofObj.x >= 0 ? 48 : 28));
            moveF(op, 0.30, Math.sin(ang) * inD, Math.cos(ang) * inD, 21);
          });
        }
        if (f.pos !== 'P' && f.pos !== '1B') {
          moveF('P', 0.42, pf.x >= 0 ? -22 : 22, 52, 16);
        }
        if (f.pos !== 'C') {
          moveF('C', 0.35, isOF ? 0 : 20, isOF ? 2.5 : 18, 17);
        }
        return cutoffInfo;
      };

      const pn = E.POSNUM[f.pos];
      const addThrow = (from, to, t0, spd, fromPos, toPos, extra) => {
        const d = hyp(to.x - from.x, to.z - from.z);
        const t1x = t0 + d / spd;
        anim.throws.push(Object.assign({ t0, t1: t1x, from: { x: from.x, z: from.z }, to: { x: to.x, z: to.z }, fromPos: fromPos || f.pos, toPos: toPos || '' }, extra || {}));
        return t1x;
      };
      const addOFThrow = (targetBaseIdx, tStart, arm, cutoff, tgtPosLabel, relayThreshold) => {
        const tb = E.BASES[targetBaseIdx];
        const d = hyp(tb.x - pf.x, tb.z - pf.z);
        const thresh = relayThreshold != null ? relayThreshold : 190;
        if (d > thresh && cutoff) {
          const tMid = addThrow(pf, { x: cutoff.x, z: cutoff.z }, tStart, arm, f.pos, cutoff.pos, { relay: 1 });
          const transfer = 0.34 + (100 - (cutoff.player ? cutoff.player.fld : 70)) * 0.002;
          const relayArm = this.armSpd({ player: cutoff.player || f.player }, false) + 6;
          const tEnd = addThrow({ x: cutoff.x, z: cutoff.z }, tb, tMid + transfer, relayArm, cutoff.pos, tgtPosLabel, { relay: 2 });
          return { tEnd, relayed: true, relayPos: cutoff.pos };
        }
        const tEnd = addThrow(pf, tb, tStart, arm, f.pos, tgtPosLabel);
        return { tEnd, relayed: false, relayPos: null };
      };
      const nb = [...this.bases];
      const lead = this.outs === 2 ? 0.8 : 0.3;

      // ---- caught in the air
      if (best.air) {
        const tough = (tf - best.need) < 0.12;
        const err = rand() < 0.012 * (1.6 - f.player.fld / 100) * (tough ? 2.5 : 1);
        if (!err) {
          play.outs = 1; play.noRunsOn3 = true;
          const kind = bb.la > 50 ? 'PO' : (bb.la < 18 ? 'LO' : 'FO');
          play.kind = kind;
          play.text = kind === 'PO' ? `Pop out to ${f.pos}` : kind === 'LO' ? `Line out to ${f.pos}` : `Fly out to ${f.pos}`;
          play.zh = kind === 'LO' ? '平飛球接殺' : '飛球接殺';
          play.bases = nb;
          const flyCutoff = choreographSupport(E.BASES[0]);
          runners.forEach(r => anim.runners.push({ p: r.p, keys: [{ t: 0, ...E.BASES[r.from] }] }));
          anim.runners.push({ p: bat, keys: runKeys(0, 1, 0.3, 0, t1 * 0.6).map((k, i) => i ? { ...k, x: k.x * 0.6, z: k.z * 0.6 } : k), fade: tf + 0.5 });
          const outsAfter = this.outs + 1;
          play.throwReleaseT = tf + 0.45;
          play.canRunCtrl = isOF && outsAfter < 3 && (!!nb[2] || (!!nb[1] && !nb[2]));
          play.canThrowCtrl = isOF && (!!nb[2] || !!nb[1] || !!nb[0]);
          play.defaultThrowBase = nb[2] ? 4 : (nb[1] ? 3 : 2);
          if (outsAfter < 3 && isOF && runMode !== 'hold') {
            const wantThrowBase = reqThrowBase || play.defaultThrowBase;
            if (nb[2]) { // tag from third
              const r = nb[2];
              const tr = tf + this.baseTime(r);
              const thrT = tf + 0.45 + hyp(pf.x, pf.z) / this.armSpd(f, true);
              const margin = thrT - tr;
              const tryHome = runMode === 'advance' ? true : (margin > 0.15 || (margin > -0.3 && rand() < 0.45));
              if (tryHome) {
                const threwHome = wantThrowBase === 4;
                const safe = threwHome ? (margin + gauss() * 0.2 > 0) : true;
                const tgtIdx = wantThrowBase % 4;
                const tgtPos = wantThrowBase === 4 ? 'C' : (wantThrowBase === 3 ? '3B' : (wantThrowBase === 2 ? (pf.x <= 15 ? '2B' : 'SS') : '1B'));
                const sfRel = addOFThrow(tgtIdx, tf + 0.45, this.armSpd(f, true), flyCutoff, tgtPos, 205);
                const rk = anim.runners.find(x => x.p === r);
                rk.keys = [{ t: 0, ...E.BASES[3] }, { t: tf, ...E.BASES[3] }, { t: tr, ...E.BASES[0] }];
                rk.slide = true;
                nb[2] = null;
                if (safe) {
                  play.scored.push(r); play.ab = false;
                  play.text += threwHome ? ' - sacrifice fly, run scores' : ` - sacrifice fly, run scores (throw to ${wantThrowBase}B)`;
                  play.zh = '高飛犧牲打，跑者得分';
                  play.noRunsOn3 = false;
                } else {
                  play.outs++; rk.out = true;
                  if (sfRel.relayed) {
                    const chain = `${pn}-${E.POSNUM[sfRel.relayPos]}-2`;
                    play.text += ` - runner out at home on relay (${chain})! Double play`;
                    play.zh = `飛球接殺，轉傳本壘觸殺雙殺（${chain}）！`;
                  } else {
                    play.text += ' - runner out at home! Double play';
                    play.zh = '飛球接殺，本壘觸殺雙殺！';
                  }
                }
              }
            }
            if (nb[1] && !nb[2] && this.outs + play.outs < 3) {
              const r = nb[1];
              const d3 = hyp(pf.x - E.BASES[3].x, pf.z - E.BASES[3].z);
              const try3 = runMode === 'advance' ? (d3 > 175) : (d3 > 230);
              if (try3) {
                const tr3 = tf + this.baseTime(r);
                const thr3 = tf + 0.45 + d3 / this.armSpd(f, true);
                const threw3 = reqThrowBase === 3;
                const safe3 = threw3 ? (thr3 - tr3 + gauss() * 0.2 > 0) : true;
                if (threw3 && anim.throws.length === 0) addOFThrow(3, tf + 0.45, this.armSpd(f, true), flyCutoff, '3B', 195);
                const rk = anim.runners.find(x => x.p === r);
                rk.keys = [{ t: 0, ...E.BASES[2] }, { t: tf, ...E.BASES[2] }, { t: tr3, ...E.BASES[3] }];
                nb[1] = null;
                if (safe3) { nb[2] = r; }
                else { play.outs++; rk.out = true; rk.slide = true; play.text += ' - runner out at 3B!'; play.zh = '飛球接殺，傳三壘觸殺！'; }
              }
            }
            if (reqThrowBase && anim.throws.length === 0 && play.canThrowCtrl) {
              const tgtPos = reqThrowBase === 4 ? 'C' : (reqThrowBase === 3 ? '3B' : (reqThrowBase === 2 ? (pf.x <= 15 ? '2B' : 'SS') : '1B'));
              addOFThrow(reqThrowBase % 4, tf + 0.45, this.armSpd(f, true), flyCutoff, tgtPos, 200);
            }
          } else if (isOF && reqThrowBase && play.canThrowCtrl) {
            const tgtPos = reqThrowBase === 4 ? 'C' : (reqThrowBase === 3 ? '3B' : (reqThrowBase === 2 ? (pf.x <= 15 ? '2B' : 'SS') : '1B'));
            addOFThrow(reqThrowBase % 4, tf + 0.45, this.armSpd(f, true), flyCutoff, tgtPos, 200);
          }
          play.bases = nb;
          anim.dur = Math.min(Math.max(tf + 1.4, ...anim.throws.map(x => x.t1 + 0.8), ...anim.runners.map(x => x.keys[x.keys.length - 1].t + 0.5)), 9);
          return play;
        }
        // dropped -> error, everyone moves up one
        choreographSupport(E.BASES[1]);
        return this.errorPlay(play, anim, runners, bat, f, tf, t1, `Dropped fly ball! Error on ${f.pos}`, '失誤！飛球漏接');
      }

      // ---- ground ball fielded by an infielder
      if (!isOF) {
        choreographSupport(E.BASES[1]);
        const arm = this.armSpd(f, false) - 5;
        const slack = tf - best.need;
        const transfer = ((f.pos === 'P' || f.pos === 'C') ? 0.75 : 0.6) + Math.abs(gauss()) * 0.25 + (slack < 0.3 ? 0.6 * (1 - slack / 0.3) : 0) + (bb.bunt ? 0.3 : 0);
        const throwTo = base => {
          const B = E.BASES[base], d = hyp(B.x - pf.x, B.z - pf.z);
          if (d < 16) return { t: tf + 0.1 + d / 20, run: true };
          return { t: tf + transfer + d / arm, run: false };
        };
        const err = rand() < 0.018 * (1.6 - f.player.fld / 100);
        if (err) return this.errorPlay(play, anim, runners, bat, f, tf, t1, `Error on ${f.pos}! Batter reaches`, '守備失誤！打者上壘');
        const forced1 = !!nb[0], forced2 = forced1 && !!nb[1], forced3 = forced2 && !!nb[2];
        const bunt = !!bb.bunt;
        play.throwReleaseT = tf + transfer;
        play.canThrowCtrl = true;
        play.canRunCtrl = runners.some(r => r.from >= 2);
        play.defaultThrowBase = (this.outs < 2 && forced1 && !bunt) ? 2 : 1;
        let done = false;
        // User chose throw HOME (4) with runner on 3B
        if (reqThrowBase === 4 && nb[2]) {
          const r3 = nb[2], tHomeR = this.baseTime(r3) - lead;
          const thH = throwTo(0);
          if (!thH.run) addThrow(pf, E.BASES[0], tf + transfer, arm, f.pos, 'C');
          const outH = thH.t < tHomeR + gauss() * 0.12;
          const adv = advanceForced(nb, bat);
          if (outH) {
            play.outs = 1;
            if (!forced3) adv.bases[2] = null; else adv.scored = adv.scored.filter(x => x !== r3);
            play.kind = 'FC'; play.text = `Fielder's choice, out at home (${pn}-2)`; play.zh = '野手選擇，本壘封殺/觸殺！';
          } else {
            if (!forced3) { adv.scored.push(r3); adv.bases[2] = null; }
            play.hit = true; play.kind = 'FC'; play.text = `Throw home late, run scores!`; play.zh = '傳本壘不及，跑者安全得分！';
          }
          play.bases = adv.bases; play.scored = adv.scored; play.noRunsOn3 = true;
          this.groundRunnerAnim(anim, runners, bat, play, t1, { lead });
          done = true;
        }
        // User chose throw to 3B (3) with runner on 2B
        if (!done && reqThrowBase === 3 && nb[1]) {
          const r2 = nb[1], t3r = this.baseTime(r2) - lead;
          const th3 = throwTo(3);
          if (!th3.run) addThrow(pf, E.BASES[3], tf + transfer, arm, f.pos, '3B');
          const out3 = th3.t < t3r + gauss() * 0.12;
          const adv = advanceForced(nb, bat);
          if (out3) {
            play.outs = 1;
            adv.bases[2] = null;
            play.kind = 'FC'; play.text = `Fielder's choice, out at 3B (${pn}-5)`; play.zh = '野手選擇，三壘封殺！';
          } else {
            if (!forced2) { adv.bases[2] = r2; adv.bases[1] = null; }
            play.hit = true; play.kind = 'FC'; play.text = `Throw to 3B late, runner safe!`; play.zh = '傳三壘不及，跑者安全上壘！';
          }
          play.bases = adv.bases; play.scored = adv.scored; play.noRunsOn3 = true;
          this.groundRunnerAnim(anim, runners, bat, play, t1, { lead });
          done = true;
        }
        const want2B = reqThrowBase === 2 || (reqThrowBase == null && this.outs < 2 && forced1 && !bunt);
        if (!done && want2B && forced1 && (reqThrowBase === 2 || !bunt)) {
          const r1 = nb[0], t2r = this.baseTime(r1) - lead;
          const th2 = throwTo(2);
          if (th2.t < t2r || reqThrowBase === 2) {
            const cover = (f.pos === 'SS' || f.pos === '3B') ? 4 : 6;
            const coverPos = cover === 4 ? '2B' : 'SS';
            if (!th2.run) addThrow(pf, E.BASES[2], tf + transfer, arm, f.pos, coverPos);
            const out2 = th2.t < t2r + gauss() * 0.08;
            const relayT = th2.t + 0.7 + 90 / 120;
            const dp = out2 && relayT < t1 + gauss() * 0.12;
            if (out2) addThrow(E.BASES[2], E.BASES[1], th2.t + 0.7, 120, coverPos, '1B');
            const adv = advanceForced(nb, bat);
            const outs = out2 ? (dp ? 2 : 1) : 0;
            if (out2) adv.bases[1] = null;
            if (dp) adv.bases[0] = null;
            play.outs = outs; play.bases = adv.bases; play.scored = adv.scored; play.noRunsOn3 = true; play.rbi = !dp;
            if (!out2) play.hit = true;
            // non-forced runner on 3rd may score on a DP/FC with less than 2 outs after
            const send3 = runMode === 'advance' ? true : (runMode === 'hold' ? false : rand() < 0.5);
            if (nb[2] && !forced3 && this.outs + outs < 3 && send3) { play.scored.push(nb[2]); play.bases[2] = null; }
            play.kind = dp ? 'DP' : 'FC';
            play.text = dp ? `Double play! ${pn}-${cover}-3` : (out2 ? `Fielder's choice, out at 2B (${pn}-${cover})` : `Throw to 2B late, all safe!`);
            play.zh = dp ? '雙殺打！' : (out2 ? '野手選擇，二壘封殺' : '傳二壘不及，全員安全！');
            if (dp) play.big = true;
            this.groundRunnerAnim(anim, runners, bat, play, t1, { r1Out: out2 ? th2.t : null, batterOut: dp ? relayT : null, lead });
            done = true;
          }
        }
        if (!done) {
          const th1 = throwTo(1);
          if (!th1.run) addThrow(pf, E.BASES[1], tf + transfer, arm, f.pos, f.pos === '1B' ? 'P' : '1B');
          else anim.fielders[f.pos].push({ t: th1.t, x: E.BASES[1].x, z: E.BASES[1].z });
          const out = th1.t < t1 + gauss() * 0.08;
          if (out) {
            const adv = advanceForced(nb, null); adv.bases[0] = null;
            play.outs = 1; play.noRunsOn3 = true; play.scored = adv.scored; play.bases = adv.bases;
            const send2 = runMode === 'advance' ? true : (runMode === 'hold' ? false : (pf.x > 0 || rand() < 0.35));
            const send3 = runMode === 'advance' ? true : (runMode === 'hold' ? false : rand() < 0.55);
            if (nb[1] && !forced2 && !play.bases[2] && send2) { play.bases[2] = nb[1]; play.bases[1] = null; }
            if (nb[2] && !forced3 && this.outs + 1 < 3 && send3) {
              play.scored.push(nb[2]); if (play.bases[2] === nb[2]) play.bases[2] = null;
            }
            play.kind = bunt && runners.length ? 'SAC' : 'GO';
            if (play.kind === 'SAC') { play.ab = false; play.text = 'Sacrifice bunt'; play.zh = '犧牲觸擊成功'; }
            else { play.text = th1.run ? `Ground out to ${f.pos} unassisted` : `Ground out, ${pn}-3`; play.zh = '滾地球出局'; }
            this.groundRunnerAnim(anim, runners, bat, play, t1, { batterOut: th1.t, lead });
          } else {
            const adv = advanceForced(nb, bat);
            play.hit = true; play.kind = 'IH'; play.bases = adv.bases; play.scored = adv.scored;
            play.text = bunt ? 'Bunt single!' : `Infield single to ${f.pos}`; play.zh = bunt ? '觸擊安打！' : '內野安打！';
            this.groundRunnerAnim(anim, runners, bat, play, t1, { lead });
          }
        }
        anim.dur = Math.min(Math.max(tf + 1.2, ...anim.throws.map(x => x.t1 + 0.7), ...anim.runners.map(x => x.keys[x.keys.length - 1].t + 0.4)), 9);
        return play;
      }

      // ---- base hit to the outfield
      const arm = this.armSpd(f, true);
      const pickup = 0.8 + (traj.wall ? 0.5 + rand() * 1.5 : 0) + (tf - best.need < 0.3 ? 0.4 : 0);
      const thr = base => { const d = hyp(E.BASES[base % 4].x - pf.x, E.BASES[base % 4].z - pf.z); return tf + pickup + d / arm + (d > 170 ? 0.6 : 0); };
      const bt = 3.6 - (bat.spd - 50) * 0.012;
      const tb = k => t1 + (k - 1) * bt;
      let n = 1;
      while (n < 3 && tb(n + 1) + 0.35 < thr(n + 1)) n++;
      if (n === 3 && tb(4) + 0.6 < thr(4)) n = 4;
      let batStretchOut = false;
      if (runMode === 'advance' && n < 3 && tb(n + 1) - thr(n + 1) < 0.55) {
        n++;
        const threwAtBat = !reqThrowBase || reqThrowBase === n;
        if (threwAtBat && thr(n) < tb(n) + gauss() * 0.14) batStretchOut = true;
      }
      play.hit = true;
      play.kind = ['', '1B', '2B', '3B', 'HR'][n];
      play.throwReleaseT = tf + pickup;
      play.canThrowCtrl = true;
      play.canRunCtrl = true;
      const delay = (bb.la > 15 && this.outs < 2) ? Math.max(0, traj.landT - 1.2) * 0.7 : 0;
      const nbb = [null, null, null];
      let limit = 5, throwUsed = null;
      for (const r of runners) {
        const rt = 3.6 - (r.p.spd - 50) * 0.012;
        let to = Math.min(4, r.from + n);
        let out = false;
        if (to < 4 && runMode !== 'hold') {
          const arrive = delay + rt * (to + 1 - r.from) - lead;
          const margin = thr(to + 1) - arrive;
          if (margin > 0.25) to++;
          else if (runMode === 'advance' && margin > -0.55 && !throwUsed) {
            to++; throwUsed = { base: to, t: thr(to) };
            const threwHere = !reqThrowBase || reqThrowBase === to;
            if (threwHere && margin + gauss() * 0.18 < 0) out = true;
          } else if (runMode === 'auto' && margin > -0.3 && !throwUsed && r.p.spd > 55 && rand() < 0.45) {
            to++; throwUsed = { base: to, t: thr(to) };
            const threwHere = !reqThrowBase || reqThrowBase === to;
            if (threwHere && margin + gauss() * 0.2 < 0) out = true;
          }
        }
        if (to < 4 && to >= limit) { to = limit - 1; if (throwUsed && throwUsed.base > to) { throwUsed = null; out = false; } }
        const keys = runKeys(r.from, to, delay - lead, rt);
        anim.runners.push({ p: r.p, keys, out });
        if (out) { play.outs++; limit = to; }
        else if (to >= 4) play.scored.push(r.p);
        else { nbb[to - 1] = r.p; limit = to; }
      }
      if (batStretchOut) play.outs++;
      else if (n < 4) nbb[n - 1] = bat; else play.scored.push(bat);
      anim.runners.push({ p: bat, keys: runKeys(0, n, 0.3, bt, t1 - 0.3), slide: n >= 2, out: batStretchOut });
      const defaultTgt = throwUsed ? throwUsed.base : Math.min(n + 1, 4);
      const tgtBase = reqThrowBase || defaultTgt;
      play.defaultThrowBase = defaultTgt;
      const tgtPos = tgtBase % 4 === 0 ? 'C' : (tgtBase === 3 ? '3B' : (tgtBase === 1 ? '1B' : (pf.x <= 15 ? '2B' : 'SS')));
      const cutoff = choreographSupport(E.BASES[tgtBase % 4]);
      const rel = addOFThrow(tgtBase % 4, tf + pickup, arm, cutoff, tgtPos, 190);
      play.bases = nbb;
      const kindTxt = { '1B': 'Single', '2B': 'Double', '3B': 'Triple', HR: 'Inside-the-park HOME RUN' }[play.kind];
      const chain = rel.relayed ? `${pn}-${E.POSNUM[rel.relayPos]}-${E.POSNUM[tgtPos]}` : '';
      play.text = `${kindTxt} to ${fieldName}` + (play.scored.length ? ` - ${play.scored.length} run${play.scored.length > 1 ? 's' : ''} score` : '') + (play.outs ? (rel.relayed ? `, runner thrown out on relay (${chain})!` : ', runner thrown out!') : '');
      play.zh = { '1B': fieldZh + '一壘安打', '2B': fieldZh + '二壘安打', '3B': fieldZh + '三壘安打', HR: '場內全壘打！' }[play.kind] + (play.outs && rel.relayed ? `，外野轉傳觸殺（${chain}）！` : (play.outs ? '，跑者遭觸殺！' : ''));
      play.big = n >= 2 || play.scored.length > 0;
      anim.dur = Math.min(Math.max(tf + 1.5, ...anim.throws.map(x => x.t1 + 0.7), ...anim.runners.map(x => x.keys[x.keys.length - 1].t + 0.4)), 12);
      return play;
    }
    errorPlay(play, anim, runners, bat, f, tf, t1, text, zh) {
      play.error = true; play.rbi = false; play.kind = 'E';
      const nbb = [null, null, null];
      runners.forEach(r => {
        const to = r.from + 1;
        anim.runners.push({ p: r.p, keys: runKeys(r.from, to, 0, this.baseTime(r.p)) });
        if (to >= 4) play.scored.push(r.p); else nbb[to - 1] = r.p;
      });
      nbb[0] = bat;
      anim.runners.push({ p: bat, keys: runKeys(0, 1, 0.3, 0, t1 - 0.3) });
      play.bases = nbb; play.text = text; play.zh = zh;
      anim.dur = Math.min(Math.max(tf + 1.5, t1 + 0.6), 9);
      return play;
    }
    groundRunnerAnim(anim, runners, bat, play, t1, o) {
      runners.forEach(r => {
        const end = play.bases.indexOf(r.p);
        let to = end >= 0 ? end + 1 : (play.scored.includes(r.p) ? 4 : r.from + 1);
        const out = end < 0 && !play.scored.includes(r.p);
        anim.runners.push({ p: r.p, keys: runKeys(r.from, to, -o.lead, this.baseTime(r.p)), out });
      });
      anim.runners.push({ p: bat, keys: runKeys(0, 1, 0.3, 0, t1 - 0.3), out: o.batterOut != null });
    }

    // ---------------------------------------------------------- auto play
    simPitch() {
      this.startPA();
      const c = this.cpuChoosePitch();
      const pitch = this.makePitch(c.type, c.target, c.quality, c.power);
      this.registerPitch();
      const sw = this.cpuSwing(pitch);
      const contact = sw ? this.cpuContact(pitch, sw) : null;
      const ev = this.resolvePitch(pitch, contact, !!sw);
      if (ev.halfOver) this.finishHalf();
      return ev;
    }
    simPA() {
      if (this.needHalfEnd) this.finishHalf();
      if (this.over) return null;
      let ev = null, n = 0;
      while (!this.over && n++ < 30) {
        ev = this.simPitch();
        if (ev.pa || ev.halfOver || this.over) break;
      }
      return ev;
    }
    simHalf() {
      if (this.needHalfEnd) this.finishHalf();
      if (this.over) return { inning: this.inning, half: this.half, team: this.bat, runs: 0, hits: 0, over: true };
      const startInning = this.inning, startHalf = this.half, team = this.bat;
      const startRuns = team.runs, startHits = team.hits;
      let n = 0;
      while (!this.over && this.inning === startInning && this.half === startHalf && n++ < 300) {
        this.simPitch();
      }
      return {
        inning: startInning,
        half: startHalf,
        team,
        runs: team.runs - startRuns,
        hits: team.hits - startHits,
        over: this.over,
      };
    }
    simToEnd() { let n = 0; while (!this.over && n++ < 20000) this.simPitch(); }
  }

  function advanceForced(bases, batter) {
    const out = [null, null, null], scored = [];
    if (bases[0]) {
      if (bases[1]) { if (bases[2]) scored.push(bases[2]); out[2] = bases[1]; } else out[2] = bases[2];
      out[1] = bases[0];
    } else { out[1] = bases[1]; out[2] = bases[2]; }
    out[0] = batter;
    return { bases: out, scored };
  }
  function runKeys(from, to, t0, per, first) {
    const k = [{ t: Math.min(0, t0), ...E.BASES[from % 4] }];
    let t = t0;
    if (t0 > 0) k.push({ t: t0, ...E.BASES[from % 4] });
    for (let b = from + 1; b <= to; b++) {
      t += (b === from + 1 && first != null) ? first : per;
      k.push({ t, ...E.BASES[b % 4] });
    }
    return k;
  }
  E.advanceForced = advanceForced;
  E.Game = Game;

  if (typeof module !== 'undefined') module.exports = E;
  else root.Engine = E;
})(typeof window !== 'undefined' ? window : globalThis);
