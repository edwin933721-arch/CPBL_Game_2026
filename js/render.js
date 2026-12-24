/* CPBL Baseball 2026 - enhanced Canvas 2D broadcast renderer */
(function (root) {
  'use strict';
  const E = root.Engine;
  const W = 1280, H = 720, DEG = Math.PI / 180;

  class Cam {
    constructor(f) { this.f = f; }
    set(pos, look) {
      this.pos = pos;
      const fx = look.x - pos.x, fy = look.y - pos.y, fz = look.z - pos.z, fl = Math.hypot(fx, fy, fz);
      this.fw = { x: fx / fl, y: fy / fl, z: fz / fl };
      const rl = Math.hypot(this.fw.z, this.fw.x) || 1;
      this.rt = { x: this.fw.z / rl, y: 0, z: -this.fw.x / rl };
      const a = this.fw, b = this.rt;
      this.up = { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
      return this;
    }
    proj(x, y, z) {
      const dx = x - this.pos.x, dy = y - this.pos.y, dz = z - this.pos.z;
      const cz = dx * this.fw.x + dy * this.fw.y + dz * this.fw.z;
      if (cz < 0.5) return null;
      const cx = dx * this.rt.x + dy * this.rt.y + dz * this.rt.z;
      const cy = dx * this.up.x + dy * this.up.y + dz * this.up.z;
      return { x: W / 2 + this.f * cx / cz, y: H / 2 - this.f * cy / cz, s: this.f / cz, d: cz };
    }
    unproj(sx, sy, planeZ) {
      const u = (sx - W / 2) / this.f, v = -(sy - H / 2) / this.f;
      const d = {
        x: this.fw.x + this.rt.x * u + this.up.x * v,
        y: this.fw.y + this.rt.y * u + this.up.y * v,
        z: this.fw.z + this.rt.z * u + this.up.z * v,
      };
      const t = (planeZ - this.pos.z) / d.z;
      return { x: this.pos.x + d.x * t, y: this.pos.y + d.y * t };
    }
  }

  const R = {};
  R.W = W; R.H = H;
  R.catcherCam = new Cam(1500).set({ x: 0, y: 4.35, z: -16 }, { x: 0, y: 2.6, z: 60 });
  R.fieldCam = new Cam(820).set({ x: 0, y: 118, z: -168 }, { x: 0, y: 0, z: 192 });

  function poly(ctx, cam, pts, fill, stroke, lw) {
    ctx.beginPath();
    let started = false;
    for (const p of pts) {
      const q = cam.proj(p[0], p[1], p[2]);
      if (!q) continue;
      if (!started) { ctx.moveTo(q.x, q.y); started = true; } else ctx.lineTo(q.x, q.y);
    }
    if (!started) return;
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
  }
  function line3(ctx, cam, a, b, color, lw) {
    const p = cam.proj(a[0], a[1], a[2]), q = cam.proj(b[0], b[1], b[2]);
    if (!p || !q) return;
    ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
  }
  const polar = (a, d, y = 0) => [d * Math.sin(a * DEG), y, d * Math.cos(a * DEG)];
  function circlePts(cx, cz, r, y = 0, n = 40) {
    const a = [];
    for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; a.push([cx + r * Math.cos(t), y, cz + r * Math.sin(t)]); }
    return a;
  }

  function makeCrowdTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 0, 128);
    bg.addColorStop(0, '#0d1220'); bg.addColorStop(0.5, '#171f33'); bg.addColorStop(1, '#1d263a');
    g.fillStyle = bg; g.fillRect(0, 0, 256, 128);
    g.fillStyle = 'rgba(255,255,255,0.06)';
    for (let y = 0; y < 128; y += 10) g.fillRect(0, y, 256, 1);
    for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 4, 128);
    const cols = ['#f2c200', '#e53935', '#ffffff', '#3d6fd1', '#f37021', '#1a9a6c', '#d0d0d0', '#8e1b3a', '#26324a', '#f2d4b0'];
    for (let i = 0; i < 3400; i++) {
      g.fillStyle = cols[(Math.random() * cols.length) | 0];
      g.globalAlpha = 0.42 + Math.random() * 0.55;
      g.fillRect(Math.random() * 256, Math.random() * 128, 2.2, 2.6);
    }
    g.globalAlpha = 1;
    return c;
  }

  function makeGrainTexture(baseA, baseB, alpha) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    for (let i = 0; i < 2400; i++) {
      g.fillStyle = Math.random() < 0.5 ? baseA : baseB;
      g.globalAlpha = Math.random() * alpha;
      g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
    }
    return c;
  }

  function drawLightTower(ctx, cam, angle, dist) {
    const base = cam.proj(...polar(angle, dist, 85));
    const top = cam.proj(...polar(angle, dist, 165));
    if (!base || !top) return;
    const h = base.y - top.y;
    const w = Math.max(20, Math.abs(h) * 0.52);
    ctx.strokeStyle = '#313a4d'; ctx.lineWidth = Math.max(3, w * 0.08);
    ctx.beginPath(); ctx.moveTo(base.x, base.y + 40); ctx.lineTo(top.x, top.y); ctx.stroke();
    const cone = ctx.createRadialGradient(top.x, top.y, 4, top.x, top.y + 180, 290);
    cone.addColorStop(0, 'rgba(255,250,225,0.48)');
    cone.addColorStop(0.25, 'rgba(255,244,210,0.13)');
    cone.addColorStop(1, 'rgba(255,244,210,0)');
    ctx.fillStyle = cone;
    ctx.beginPath(); ctx.arc(top.x, top.y + 40, 290, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1b2232';
    ctx.fillRect(top.x - w / 2, top.y - 16, w, 28);
    const rows = 3, cols = 6;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const bx = top.x - w / 2 + (c + 0.5) * (w / cols);
        const by = top.y - 12 + r * 8;
        ctx.fillStyle = '#fffde7';
        ctx.beginPath(); ctx.arc(bx, by, Math.max(2.1, w * 0.05), 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  const ADS = [
    { bg: '#0c2340', fg: '#ffd740', txt: 'CPBL 2026' },
    { bg: '#8e1b3a', fg: '#ffffff', txt: '中華職棒' },
    { bg: '#0e5a44', fg: '#f5d061', txt: 'TAIWAN BASEBALL' },
    { bg: '#163870', fg: '#ffffff', txt: 'ALL-STAR' },
    { bg: '#202633', fg: '#ff6e6e', txt: 'PLAY BALL' },
  ];

  function drawStadium(ctx, cam, opt) {
    // 1. Twilight sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.56);
    sky.addColorStop(0, '#040814');
    sky.addColorStop(0.35, '#0b1838');
    sky.addColorStop(0.68, '#1e3264');
    sky.addColorStop(0.88, '#4a355d');
    sky.addColorStop(1, '#8c5347');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (let i = 0; i < 42; i++) {
      const sx = (i * 97.3) % W, sy = (i * 41.7) % (H * 0.22);
      ctx.globalAlpha = 0.2 + (i % 5) * 0.14;
      ctx.fillRect(sx, sy, (i % 3 === 0) ? 2 : 1.2, (i % 3 === 0) ? 2 : 1.2);
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < 6; i++) {
      const cx = 120 + i * 210, cy = 80 + (i % 2) * 34;
      const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 160);
      g.addColorStop(0, 'rgba(255,190,150,0.09)');
      g.addColorStop(1, 'rgba(255,190,150,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(cx, cy, 160, 26, 0, 0, Math.PI * 2); ctx.fill();
    }

    // 2. Ground base
    const hz = cam.proj(0, 0, 2000);
    const turfBg = ctx.createLinearGradient(0, hz ? hz.y : 0, 0, H);
    turfBg.addColorStop(0, '#1e4f27');
    turfBg.addColorStop(1, '#2d6e35');
    ctx.fillStyle = turfBg;
    ctx.fillRect(0, hz ? hz.y - 420 : 0, W, H);

    // 3. Multi-tiered seating bowl
    const pat = ctx.createPattern(R.crowd, 'repeat');
    const lowerDeck = [];
    for (let a = -72; a <= 72; a += 2) lowerDeck.push(polar(a, E.fenceDist(Math.min(45, Math.abs(a))) + 8, 10));
    for (let a = 72; a >= -72; a -= 2) lowerDeck.push(polar(a, E.fenceDist(Math.min(45, Math.abs(a))) + 58, 52));
    poly(ctx, cam, lowerDeck, pat);

    const ribbon = [];
    for (let a = -72; a <= 72; a += 2) ribbon.push(polar(a, E.fenceDist(Math.min(45, Math.abs(a))) + 58, 52));
    for (let a = 72; a >= -72; a -= 2) ribbon.push(polar(a, E.fenceDist(Math.min(45, Math.abs(a))) + 61, 60));
    poly(ctx, cam, ribbon, '#0b1936', '#ffd740', 1.5);

    const upperDeck = [];
    for (let a = -72; a <= 72; a += 2) upperDeck.push(polar(a, E.fenceDist(Math.min(45, Math.abs(a))) + 61, 60));
    for (let a = 72; a >= -72; a -= 2) upperDeck.push(polar(a, E.fenceDist(Math.min(45, Math.abs(a))) + 115, 108));
    poly(ctx, cam, upperDeck, pat);

    const roof = [];
    for (let a = -72; a <= 72; a += 2) roof.push(polar(a, E.fenceDist(Math.min(45, Math.abs(a))) + 115, 108));
    for (let a = 72; a >= -72; a -= 2) roof.push(polar(a, E.fenceDist(Math.min(45, Math.abs(a))) + 128, 126));
    poly(ctx, cam, roof, '#0a0f1d', '#24304d', 1.5);

    if (opt.towers) {
      drawLightTower(ctx, cam, -36, 480);
      drawLightTower(ctx, cam, -13, 510);
      drawLightTower(ctx, cam, 13, 510);
      drawLightTower(ctx, cam, 36, 480);
    }

    // 4. Outfield mowing stripes
    const stripes = 14;
    for (let i = 0; i < stripes; i++) {
      const a0 = -45 + i * 90 / stripes, a1 = a0 + 90 / stripes;
      const pts = [[0, 0, 0]];
      for (let a = a0; a <= a1 + 0.01; a += 1.5) pts.push(polar(a, E.fenceDist(a), 0));
      poly(ctx, cam, pts, i % 2 ? '#3e9240' : '#317a36');
    }
    for (let r = 160; r < 380; r += 44) {
      const band = [];
      for (let a = -45; a <= 45; a += 2) band.push(polar(a, Math.min(r + 22, E.fenceDist(a)), 0));
      for (let a = 45; a >= -45; a -= 2) band.push(polar(a, Math.min(r, E.fenceDist(a)), 0));
      ctx.save(); ctx.globalAlpha = 0.09;
      poly(ctx, cam, band, '#d7ffd9');
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = 0.28;
    const fullField = [[0, 0, 0]];
    for (let a = -45; a <= 45; a += 1.5) fullField.push(polar(a, E.fenceDist(a), 0));
    poly(ctx, cam, fullField, ctx.createPattern(R.grassGrain, 'repeat'));
    ctx.restore();

    // 5. Warning track
    const wt = [];
    for (let a = -45; a <= 45; a += 1.5) wt.push(polar(a, E.fenceDist(a), 0));
    for (let a = 45; a >= -45; a -= 1.5) wt.push(polar(a, E.fenceDist(a) - 16, 0));
    poly(ctx, cam, wt, '#96613a');

    // 6. Outfield wall with ad panels
    const wallN = 10;
    for (let i = 0; i < wallN; i++) {
      const a0 = -45 + i * (90 / wallN), a1 = a0 + (90 / wallN);
      const ad = ADS[i % ADS.length];
      const panel = [];
      for (let a = a0; a <= a1 + 0.05; a += 1.5) panel.push(polar(a, E.fenceDist(a), 0));
      for (let a = a1; a >= a0 - 0.05; a -= 1.5) panel.push(polar(a, E.fenceDist(a), E.FENCE_H));
      poly(ctx, cam, panel, ad.bg, 'rgba(0,0,0,0.35)', 1);
      const midA = (a0 + a1) / 2;
      const mp = cam.proj(...polar(midA, E.fenceDist(midA), E.FENCE_H * 0.5));
      if (mp && mp.s > 0.5) {
        ctx.save();
        ctx.fillStyle = ad.fg;
        ctx.font = `900 ${Math.max(7, Math.min(18, Math.round(mp.s * 3.1)))}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.globalAlpha = 0.85;
        ctx.fillText(ad.txt, mp.x, mp.y);
        ctx.restore();
      }
    }
    const topPts = [];
    for (let a = -45; a <= 45; a += 1.5) topPts.push(polar(a, E.fenceDist(a), E.FENCE_H));
    ctx.beginPath();
    topPts.forEach((p, i) => { const q = cam.proj(p[0], p[1], p[2]); if (q) (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); });
    ctx.strokeStyle = '#ffdf22'; ctx.lineWidth = opt.wallLine || 3; ctx.stroke();

    // Tall yellow foul poles
    [-45, 45].forEach(ang => {
      const d = E.fenceDist(45);
      line3(ctx, cam, polar(ang, d, 0), polar(ang, d, 58), '#ffd700', opt.poleW || 4);
      line3(ctx, cam, polar(ang, d - 1.2, 10), polar(ang, d - 1.2, 56), 'rgba(255,215,0,0.45)', 1.5);
    });

    const hzPt = cam.proj(0, 10, 390);
    if (hzPt) {
      const haze = ctx.createLinearGradient(0, hzPt.y - 60, 0, hzPt.y + 45);
      haze.addColorStop(0, 'rgba(180,200,255,0)');
      haze.addColorStop(0.5, 'rgba(180,205,255,0.08)');
      haze.addColorStop(1, 'rgba(180,200,255,0)');
      ctx.fillStyle = haze;
      ctx.fillRect(0, hzPt.y - 60, W, 105);
    }

    // Center Field Jumbotron Frame (raised slightly so pitcher cap never touches radar text)
    poly(ctx, cam, [[-72, 22, 448], [72, 22, 448], [72, 76, 448], [-72, 76, 448]], '#080c14', '#384666', 3);
    poly(ctx, cam, [[-68, 26, 447.8], [68, 26, 447.8], [68, 72, 447.8], [-68, 72, 447.8]], '#071124');

    // 7. Infield dirt with clay grain
    const dirt = [[0, 0, -2]];
    for (let a = -45; a <= 45; a += 2.5) {
      const sx = Math.sin(a * DEG), sz = Math.cos(a * DEG);
      const b = -2 * 60.5 * sz, c = 60.5 * 60.5 - 95 * 95;
      const d = (-b + Math.sqrt(b * b - 4 * c)) / 2;
      dirt.push([d * sx, 0, d * sz]);
    }
    poly(ctx, cam, dirt, '#b97c47');
    ctx.save();
    ctx.globalAlpha = 0.25;
    poly(ctx, cam, dirt, ctx.createPattern(R.dirtGrain, 'repeat'));
    ctx.restore();

    const inset = 9, B = E.BASES;
    const ig = [[0, 0, 13], [B[1].x - inset * 0.9, 0, B[1].z], [0, 0, B[2].z - inset * 1.3], [B[3].x + inset * 0.9, 0, B[3].z]];
    poly(ctx, cam, ig, '#3b8c3b', '#2b6a2c', 1.5);
    poly(ctx, cam, [[0, 0, 13], [18, 0, 31], [-18, 0, 96], [-36, 0, 78]], 'rgba(255,255,255,0.06)');

    poly(ctx, cam, circlePts(0, 0, 13, 0, 36).filter(p => p[2] > -10), '#b97c47');
    poly(ctx, cam, circlePts(0, 59, 9.6, 0.01, 36), '#9e6637');
    poly(ctx, cam, circlePts(0, 59, 8.2, 0.14, 36), '#be824c');
    poly(ctx, cam, [[-1.08, 0.82, 60.25], [1.08, 0.82, 60.25], [1.08, 0.82, 60.85], [-1.08, 0.82, 60.85]], '#5c3c22');
    poly(ctx, cam, [[-1, 0.85, 60.3], [1, 0.85, 60.3], [1, 0.85, 60.8], [-1, 0.85, 60.8]], '#f8f8f8');

    const lw = opt.lineW || 2.5;
    line3(ctx, cam, [0, 0, 0], polar(45, E.fenceDist(45)), '#f6f6f6', lw);
    line3(ctx, cam, [0, 0, 0], polar(-45, E.fenceDist(45)), '#f6f6f6', lw);

    const bs = 1.3;
    for (let i = 1; i <= 3; i++) {
      poly(ctx, cam, [[B[i].x - bs + 0.15, 0.01, B[i].z - 0.1], [B[i].x + 0.15, 0.01, B[i].z + bs - 0.1], [B[i].x + bs + 0.15, 0.01, B[i].z - 0.1], [B[i].x + 0.15, 0.01, B[i].z - bs - 0.1]], 'rgba(0,0,0,0.3)');
      poly(ctx, cam, [[B[i].x - bs, 0.07, B[i].z], [B[i].x, 0.07, B[i].z + bs], [B[i].x + bs, 0.07, B[i].z], [B[i].x, 0.07, B[i].z - bs]], '#fcfcfc', '#d0d0d0', 1);
    }

    poly(ctx, cam, [[-0.708, 0.02, 0.708], [0.708, 0.02, 0.708], [0.708, 0.02, 0], [0, 0.02, -0.708], [-0.708, 0.02, 0]], '#fff', '#ccc', 1);

    if (opt.boxes) {
      ctx.globalAlpha = 0.85;
      poly(ctx, cam, [[-1.2, 0.02, -2.5], [-5.2, 0.02, -2.5], [-5.2, 0.02, 3.5], [-1.2, 0.02, 3.5]], null, '#f4f4f4', 2.2);
      poly(ctx, cam, [[1.2, 0.02, -2.5], [5.2, 0.02, -2.5], [5.2, 0.02, 3.5], [1.2, 0.02, 3.5]], null, '#f4f4f4', 2.2);
      poly(ctx, cam, [[-1.8, 0.02, -2.8], [1.8, 0.02, -2.8], [1.8, 0.02, -7.8], [-1.8, 0.02, -7.8]], null, 'rgba(255,255,255,0.45)', 1.5);
      ctx.globalAlpha = 1;
    }

    const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, W * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(3,6,14,0.45)');
    ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
  }

  function drawJumbotron(ctx, cam, game, radarKmh) {
    if (!game) return;
    const tl = cam.proj(-66, 70, 447.5);
    const br = cam.proj(66, 28, 447.5);
    if (!tl || !br) return;
    const w = br.x - tl.x, h = br.y - tl.y;
    if (w < 40) return;
    const away = game.teams[0], home = game.teams[1];
    ctx.save();
    ctx.fillStyle = '#071226';
    ctx.fillRect(tl.x, tl.y, w, h);
    ctx.fillStyle = '#f5c400';
    ctx.fillRect(tl.x, tl.y, w, Math.max(3, h * 0.14));
    ctx.fillStyle = '#000';
    ctx.font = `900 ${Math.max(7, Math.round(h * 0.12))}px sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('CPBL 2026', tl.x + w / 2, tl.y + h * 0.08);
    // vertical divider
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(tl.x + w / 2, tl.y + h * 0.2); ctx.lineTo(tl.x + w / 2, tl.y + h * 0.72); ctx.stroke();
    const midY = tl.y + h * 0.50;
    const fsz = Math.max(9, Math.round(h * 0.27));
    ctx.font = `900 ${fsz}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = away.color;
    ctx.fillText(`${away.abbr} ${away.runs}`, tl.x + w * 0.26, midY);
    ctx.fillStyle = home.color;
    ctx.fillText(`${home.abbr} ${home.runs}`, tl.x + w * 0.74, midY);
    ctx.font = `800 ${Math.max(7, Math.round(h * 0.18))}px sans-serif`;
    ctx.fillStyle = '#80e5ff'; ctx.textAlign = 'center';
    const foot = radarKmh ? `${radarKmh} KM/H` : `${game.half === 0 ? 'TOP' : 'BOT'} ${game.inning}`;
    ctx.fillText(foot, tl.x + w / 2, tl.y + h * 0.85);
    ctx.restore();
  }

  R.init = function () {
    R.crowd = makeCrowdTexture();
    R.grassGrain = makeGrainTexture('#ffffff', '#000000', 0.14);
    R.dirtGrain = makeGrainTexture('#ffe3c2', '#522f14', 0.22);
    R.bgCatcher = document.createElement('canvas'); R.bgCatcher.width = W; R.bgCatcher.height = H;
    drawStadium(R.bgCatcher.getContext('2d'), R.catcherCam, { boxes: true, lineW: 3, wallLine: 3.5, towers: true, poleW: 5 });
    R.bgField = document.createElement('canvas'); R.bgField.width = W; R.bgField.height = H;
    drawStadium(R.bgField.getContext('2d'), R.fieldCam, { lineW: 1.8, wallLine: 2.5, towers: false, poleW: 3 });
  };

  const POSES = {
    set: { hip: [0, 3.1], neck: [0, 5.05], head: [0, 5.65], lE: [-0.55, 4.2], lH: [-0.15, 4.4], rE: [0.55, 4.2], rH: [0.1, 4.4], lK: [-0.4, 1.6], lF: [-0.5, 0], rK: [0.4, 1.6], rF: [0.5, 0] },
    lift: { hip: [-0.1, 3.25], neck: [-0.1, 5.1], head: [-0.1, 5.7], lE: [-0.52, 4.35], lH: [-0.1, 4.6], rE: [0.42, 4.3], rH: [0, 4.6], lK: [-0.32, 1.6], lF: [-0.35, 0], rK: [0.4, 3.45], rF: [0.25, 2.05] },
    stride: { hip: [0.1, 2.75], neck: [0.22, 4.65], head: [0.26, 5.25], lE: [-1.05, 4.95], lH: [-1.45, 5.65], rE: [0.95, 4.6], rH: [1.25, 4.3], lK: [-0.72, 1.3], lF: [-1.02, 0.1], rK: [0.92, 1.4], rF: [1.32, 0] },
    release: { hip: [0.16, 2.62], neck: [0.32, 4.32], head: [0.36, 4.92], lE: [-1.02, 5.0], lH: [-1.28, 5.5], rE: [0.92, 3.92], rH: [0.62, 3.52], lK: [-0.62, 1.4], lF: [-1.02, 0.4], rK: [0.88, 1.3], rF: [1.22, 0] },
    follow: { hip: [0.22, 2.5], neck: [0.52, 3.92], head: [0.62, 4.42], lE: [0.3, 3.6], lH: [0.7, 2.8], rE: [1.02, 3.9], rH: [1.12, 3.4], lK: [-0.42, 1.8], lF: [-0.92, 1.0], rK: [0.82, 1.2], rF: [1.12, 0] },
  };
  const KEYS = [[0, 'set'], [0.35, 'lift'], [0.7, 'stride'], [0.85, 'release'], [1, 'follow']];
  function poseAt(ph) {
    ph = Math.max(0, Math.min(1, ph));
    let i = 0; while (i < KEYS.length - 2 && ph > KEYS[i + 1][0]) i++;
    const [t0, a] = KEYS[i], [t1, b] = KEYS[i + 1];
    let u = (ph - t0) / (t1 - t0); u = u * u * (3 - 2 * u);
    const A = POSES[a], B = POSES[b], out = {};
    for (const k in A) out[k] = [A[k][0] + (B[k][0] - A[k][0]) * u, A[k][1] + (B[k][1] - A[k][1]) * u];
    return out;
  }

  function shadeHex(hex, amt) {
    if (!hex || hex[0] !== '#') return hex || '#888';
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amt));
    const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    const b = Math.max(0, Math.min(255, (n & 255) + amt));
    return `rgb(${r},${g},${b})`;
  }

  function drawPitcher(ctx, cam, phase, hand, team) {
    const base = cam.proj(0, 0.83, 60.5 - Math.max(0, phase - 0.5) * 6);
    if (!base) return;
    const s = base.s, P = poseAt(phase);
    const X = j => base.x + P[j][0] * hand * s, Y = j => base.y - P[j][1] * s;
    const limb = (a, b, c, col, w) => {
      ctx.strokeStyle = col; ctx.lineWidth = w * s;
      ctx.beginPath(); ctx.moveTo(X(a), Y(a)); ctx.lineTo(X(b), Y(b)); if (c) ctx.lineTo(X(c), Y(c)); ctx.stroke();
    };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    const sh = ctx.createRadialGradient(base.x, base.y, 1, base.x, base.y, 1.5 * s);
    sh.addColorStop(0, 'rgba(0,0,0,0.45)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh;
    ctx.beginPath(); ctx.ellipse(base.x, base.y, 1.5 * s, 0.34 * s, 0, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#191919';
    ['lF', 'rF'].forEach(f => { ctx.beginPath(); ctx.ellipse(X(f), Y(f), 0.24 * s, 0.12 * s, 0, 0, Math.PI * 2); ctx.fill(); });

    limb('hip', 'lK', 'lF', '#d8d8d8', 0.45);
    limb('hip', 'rK', 'rF', '#efefef', 0.45);
    ctx.strokeStyle = team.color2; ctx.lineWidth = 0.28 * s;
    ctx.beginPath(); ctx.moveTo((X('lK') + X('lF')) / 2, (Y('lK') + Y('lF')) / 2); ctx.lineTo(X('lF'), Y('lF') - 0.1 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo((X('rK') + X('rF')) / 2, (Y('rK') + Y('rF')) / 2); ctx.lineTo(X('rF'), Y('rF') - 0.1 * s); ctx.stroke();

    const hx = X('hip'), hy = Y('hip'), nx = X('neck'), ny = Y('neck');
    const jGrad = ctx.createLinearGradient(hx - 0.7 * s, 0, hx + 0.7 * s, 0);
    jGrad.addColorStop(0, shadeHex(team.color, -35));
    jGrad.addColorStop(0.5, team.color);
    jGrad.addColorStop(1, shadeHex(team.color, 25));
    ctx.fillStyle = jGrad;
    ctx.beginPath();
    ctx.moveTo(hx - 0.48 * s, hy + 0.1 * s);
    ctx.lineTo(hx + 0.48 * s, hy + 0.1 * s);
    ctx.lineTo(nx + 0.62 * s, ny + 0.15 * s);
    ctx.lineTo(nx - 0.62 * s, ny + 0.15 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = team.color2;
    ctx.fillRect(hx - 0.48 * s, hy - 0.08 * s, 0.96 * s, 0.16 * s);
    ctx.strokeStyle = team.color2; ctx.lineWidth = 0.08 * s;
    ctx.beginPath(); ctx.moveTo((hx + nx) / 2, hy); ctx.lineTo(nx, ny + 0.18 * s); ctx.stroke();

    limb('neck', 'lE', 'lH', shadeHex(team.color, -15), 0.34);
    limb('neck', 'rE', 'rH', shadeHex(team.color, 10), 0.34);
    ctx.fillStyle = '#5c3618'; ctx.beginPath(); ctx.arc(X('rH'), Y('rH'), 0.3 * s, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#381e0c'; ctx.lineWidth = 0.05 * s; ctx.stroke();
    ctx.fillStyle = '#e0b48a'; ctx.beginPath(); ctx.arc(X('lH'), Y('lH'), 0.14 * s, 0, Math.PI * 2); ctx.fill();
    if (phase < 0.85) {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(X('lH'), Y('lH'), 0.12 * s, 0, Math.PI * 2); ctx.fill();
    }

    const fx = X('head'), fy = Y('head');
    ctx.fillStyle = '#e0b48a'; ctx.beginPath(); ctx.arc(fx, fy, 0.35 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.beginPath(); ctx.arc(fx, fy + 0.06 * s, 0.34 * s, 0, Math.PI); ctx.fill();
    ctx.fillStyle = team.color2; ctx.beginPath(); ctx.arc(fx, fy - 0.08 * s, 0.39 * s, Math.PI, 0); ctx.fill();
    ctx.fillRect(fx - 0.44 * s, fy - 0.12 * s, 0.88 * s, 0.11 * s);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.arc(fx - 0.12 * s, fy - 0.25 * s, 0.14 * s, 0, Math.PI * 2); ctx.fill();

    if (phase > 0.68 && phase < 0.96) {
      const u = (phase - 0.68) / 0.28;
      ctx.fillStyle = `rgba(215,175,130,${(1 - u) * 0.45})`;
      ctx.beginPath(); ctx.ellipse(X('lF'), base.y, (0.5 + u * 1.4) * s, (0.2 + u * 0.35) * s, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawBatter(ctx, cam, side, swing, team, alpha) {
    const sx = side === 'R' ? -1 : 1;
    const base = cam.proj(sx * 3.05, 0, 0.65);
    if (!base) return;
    const s = base.s;
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const bx = base.x, by = base.y;
    const P = (x, y) => [bx + x * sx * s, by - y * s];

    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath(); ctx.ellipse(bx, by, 1.3 * s, 0.28 * s, 0, 0, Math.PI * 2); ctx.fill();

    let [hx, hy] = P(0, 3.0), [lfX, lfY] = P(-0.78, 0), [rfX, rfY] = P(0.82, 0);
    let [lkX, lkY] = P(-0.42, 1.55), [rkX, rkY] = P(0.45, 1.55);
    ctx.strokeStyle = '#d4d4d4'; ctx.lineWidth = 0.54 * s;
    ctx.beginPath(); ctx.moveTo(lfX, lfY); ctx.lineTo(lkX, lkY); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = '#f2f2f2';
    ctx.beginPath(); ctx.moveTo(rfX, rfY); ctx.lineTo(rkX, rkY); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.fillStyle = '#181818';
    ctx.beginPath(); ctx.ellipse(lfX, lfY, 0.3 * s, 0.14 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(rfX, rfY, 0.3 * s, 0.14 * s, 0, 0, Math.PI * 2); ctx.fill();

    // sculpted athletic torso jersey with rounded shoulders, trim, & collar
    const tw = swing == null ? 0 : Math.min(1, swing * 1.4);
    const [nx, ny] = P(0.18 + tw * 0.32, 5.05);
    const tGrad = ctx.createLinearGradient(hx - 0.65 * s, 0, hx + 0.65 * s, 0);
    tGrad.addColorStop(0, shadeHex(team.color, -40));
    tGrad.addColorStop(0.45, team.color);
    tGrad.addColorStop(1, shadeHex(team.color, 28));
    ctx.fillStyle = tGrad;
    ctx.beginPath();
    ctx.moveTo(hx - 0.44 * s, hy + 0.14 * s);
    ctx.quadraticCurveTo(hx - 0.55 * s, (hy + ny) / 2, nx - 0.56 * s, ny + 0.16 * s);
    ctx.quadraticCurveTo(nx, ny - 0.05 * s, nx + 0.62 * s, ny + 0.16 * s);
    ctx.quadraticCurveTo(hx + 0.6 * s, (hy + ny) / 2, hx + 0.46 * s, hy + 0.14 * s);
    ctx.closePath();
    ctx.fill();
    // center jersey placket / trim stripe & team collar
    ctx.strokeStyle = team.color2; ctx.lineWidth = 0.08 * s;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(nx, ny + 0.08 * s); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = alpha * 0.55; ctx.lineWidth = 0.04 * s;
    ctx.beginPath(); ctx.moveTo(hx + 0.1 * s, hy); ctx.lineTo(nx + 0.1 * s, ny + 0.08 * s); ctx.stroke();
    ctx.globalAlpha = alpha;
    // belt
    ctx.fillStyle = team.color2;
    ctx.fillRect(hx - 0.44 * s, hy - 0.05 * s, 0.88 * s, 0.16 * s);
    ctx.fillStyle = '#e5e5e5'; ctx.fillRect(hx - 0.1 * s, hy - 0.04 * s, 0.2 * s, 0.14 * s);

    let ang, handsX, handsY;
    if (swing == null) { ang = -2.2; handsX = -0.55; handsY = 5.05; }
    else {
      const u = Math.min(1, swing);
      ang = -2.2 + u * 4.0;
      handsX = -0.55 + u * 1.5; handsY = 5.05 - Math.sin(u * Math.PI) * 1.05;
      if (u > 0.12 && u < 0.92) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,248,210,0.42)';
        ctx.lineWidth = 0.72 * s;
        ctx.beginPath();
        for (let i = 0; i <= 6; i++) {
          const tu = Math.max(0, u - i * 0.055);
          const ta = -2.2 + tu * 4.0;
          const [thx, thy] = P(-0.55 + tu * 1.5, 5.05 - Math.sin(tu * Math.PI) * 1.05);
          const tex = thx + Math.cos(ta) * 2.8 * s * sx;
          const tey = thy + Math.sin(ta) * 2.8 * s * 0.36;
          if (i === 0) ctx.moveTo(tex, tey); else ctx.lineTo(tex, tey);
        }
        ctx.stroke();
        ctx.restore();
      }
    }
    const [hX, hY] = P(handsX, handsY);
    ctx.strokeStyle = shadeHex(team.color, 12); ctx.lineWidth = 0.38 * s;
    ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(hX, hY); ctx.stroke();
    const len = 2.95;
    const ex = hX + Math.cos(ang) * len * s * sx;
    const ey = hY + Math.sin(ang) * len * s * (swing == null ? 1 : 0.36);
    const batGrad = ctx.createLinearGradient(hX, hY, ex, ey);
    batGrad.addColorStop(0, '#222'); batGrad.addColorStop(0.28, '#9e6c38'); batGrad.addColorStop(1, '#e6be8a');
    ctx.strokeStyle = batGrad; ctx.lineWidth = 0.25 * s;
    ctx.beginPath(); ctx.moveTo(hX, hY); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.fillStyle = '#eee'; ctx.beginPath(); ctx.arc(hX, hY, 0.16 * s, 0, Math.PI * 2); ctx.fill();

    const [hdx, hdy] = P(0.22 + tw * 0.32, 5.66);
    ctx.fillStyle = team.color2; ctx.beginPath(); ctx.arc(hdx, hdy, 0.44 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d4a373'; ctx.beginPath(); ctx.arc(hdx - 0.18 * sx * s, hdy + 0.12 * s, 0.2 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.34)'; ctx.beginPath(); ctx.ellipse(hdx + 0.1 * sx * s, hdy - 0.18 * s, 0.2 * s, 0.1 * s, -0.3 * sx, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawCatcherMitt(ctx, cam, target, alpha) {
    const p = cam.proj(target.x, target.y, -1.5);
    if (!p) return;
    ctx.save(); ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(p.x - 0.1 * p.s, p.y - 0.1 * p.s, 0.05 * p.s, p.x, p.y, 0.52 * p.s);
    g.addColorStop(0, '#8a5528'); g.addColorStop(1, '#3d220d');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 0.48 * p.s, 0.52 * p.s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#241206'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#2a1608';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 0.24 * p.s, 0.29 * p.s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawForegroundCatcher(ctx, team) {
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = team.color2;
    ctx.beginPath(); ctx.ellipse(W * 0.5, H + 55, 165, 95, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.ellipse(W * 0.5, H - 15, 58, 38, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  R.drawCatcher = function (ctx, st) {
    const cam = R.catcherCam, g = st.game, Z = E.ZONE;
    const shake = st.shake || 0;
    ctx.save();
    if (shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }
    ctx.drawImage(R.bgCatcher, 0, 0);
    drawJumbotron(ctx, cam, g, st.radarKmh);

    const fldTeam = g.fld, batTeam = g.bat;
    drawPitcher(ctx, cam, st.pitcherPhase, g.pitcher.throws === 'L' ? -1 : 1, fldTeam);
    if (st.mitt) drawCatcherMitt(ctx, cam, st.mitt, 0.85);

    if (st.marks) st.marks.forEach((m, i) => {
      const p = cam.proj(m.x, m.y, 0); if (!p) return;
      ctx.fillStyle = m.color; ctx.globalAlpha = 0.88;
      ctx.beginPath(); ctx.arc(p.x, p.y, 11.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(i + 1, p.x, p.y + 0.5);
    });

    if (st.showZone) {
      const a = cam.proj(Z.x0, Z.y1, 0), b = cam.proj(Z.x1, Z.y0, 0);
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
      ctx.strokeStyle = 'rgba(255,255,255,0.68)'; ctx.lineWidth = 2.2;
      ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1;
      for (let i = 1; i < 3; i++) {
        const xx = a.x + (b.x - a.x) * i / 3, yy = a.y + (b.y - a.y) * i / 3;
        ctx.beginPath(); ctx.moveTo(xx, a.y); ctx.lineTo(xx, b.y); ctx.moveTo(a.x, yy); ctx.lineTo(b.x, yy); ctx.stroke();
      }
    }

    const side = g.batSide();
    const drawBall = () => {
      if (!st.ball) return;
      if (st.ballTrail && st.ballTrail.length > 1) {
        const tc = st.ballTrailColor || '#ffffff';
        for (let i = 1; i < st.ballTrail.length; i++) {
          const p0 = cam.proj(st.ballTrail[i - 1].x, st.ballTrail[i - 1].y, st.ballTrail[i - 1].z);
          const p1 = cam.proj(st.ballTrail[i].x, st.ballTrail[i].y, st.ballTrail[i].z);
          if (!p0 || !p1) continue;
          const a = i / st.ballTrail.length;
          ctx.strokeStyle = tc;
          ctx.globalAlpha = a * 0.42;
          ctx.lineWidth = Math.max(1.5, 0.14 * p1.s * a);
          ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      const bp = st.ball, p = cam.proj(bp.x, bp.y, bp.z);
      if (!p) return;
      const sh = cam.proj(bp.x, 0, bp.z);
      if (sh) {
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath(); ctx.ellipse(sh.x, sh.y, 0.22 * sh.s + 1, 0.06 * sh.s + 0.5, 0, 0, Math.PI * 2); ctx.fill();
      }
      const r = Math.max(2.4, 0.125 * p.s);
      const grd = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.3, r * 0.1, p.x, p.y, r);
      grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.7, '#f0f0f0'); grd.addColorStop(1, '#bcbcbc');
      ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
      if (r > 5.5) {
        ctx.strokeStyle = '#d32f2f'; ctx.lineWidth = Math.max(1, r * 0.13);
        ctx.beginPath(); ctx.arc(p.x - r * 0.9, p.y, r * 0.72, -0.88, 0.88); ctx.stroke();
        ctx.beginPath(); ctx.arc(p.x + r * 0.9, p.y, r * 0.72, Math.PI - 0.88, Math.PI + 0.88); ctx.stroke();
      }
    };

    if (st.ball && st.ball.z < 0.65) { drawBatter(ctx, cam, side, st.swing, batTeam, 0.94); drawBall(); }
    else { drawBall(); drawBatter(ctx, cam, side, st.swing, batTeam, 0.94); }

    drawForegroundCatcher(ctx, fldTeam);

    if (st.pci) {
      const c = cam.proj(st.pci.x, st.pci.y, 0);
      const ex = cam.proj(st.pci.x + st.pciSize.rx, st.pci.y, 0), ey = cam.proj(st.pci.x, st.pci.y + st.pciSize.ry, 0);
      const rx = ex.x - c.x, ry = c.y - ey.y;
      ctx.strokeStyle = 'rgba(255,255,255,0.96)'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,230,128,0.68)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(c.x, c.y, rx * 0.44, ry * 0.44, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.moveTo(c.x - rx, c.y); ctx.lineTo(c.x - rx * 0.56, c.y);
      ctx.moveTo(c.x + rx * 0.56, c.y); ctx.lineTo(c.x + rx, c.y);
      ctx.moveTo(c.x, c.y - ry); ctx.lineTo(c.x, c.y - ry * 0.56);
      ctx.moveTo(c.x, c.y + ry * 0.56); ctx.lineTo(c.x, c.y + ry);
      ctx.stroke();
      ctx.fillStyle = '#ffd740'; ctx.beginPath(); ctx.arc(c.x, c.y, 3.2, 0, Math.PI * 2); ctx.fill();
    }

    if (st.target) {
      const c = cam.proj(st.target.x, st.target.y, 0);
      const col = st.targetColor || '#ffd740';
      ctx.strokeStyle = col; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(c.x, c.y, 17, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(c.x - 26, c.y); ctx.lineTo(c.x - 9, c.y);
      ctx.moveTo(c.x + 9, c.y); ctx.lineTo(c.x + 26, c.y);
      ctx.moveTo(c.x, c.y - 26); ctx.lineTo(c.x, c.y - 9);
      ctx.moveTo(c.x, c.y + 9); ctx.lineTo(c.x, c.y + 26);
      ctx.stroke();
      if (st.targetLocked) {
        ctx.fillStyle = col; ctx.globalAlpha = 0.35;
        ctx.beginPath(); ctx.arc(c.x, c.y, 17, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    if (st.flash) {
      const c = cam.proj(st.flash.x, st.flash.y, 0);
      const u = 1 - st.flash.a;
      ctx.strokeStyle = `rgba(255,245,190,${st.flash.a})`;
      ctx.lineWidth = 4 * st.flash.a;
      ctx.beginPath(); ctx.arc(c.x, c.y, 18 + u * 68, 0, Math.PI * 2); ctx.stroke();
      const gr = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, 55 * (0.4 + u));
      gr.addColorStop(0, `rgba(255,250,210,${st.flash.a * 0.85})`);
      gr.addColorStop(1, 'rgba(255,215,64,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(c.x, c.y, 55 * (0.4 + u), 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + u * 0.4;
        const r0 = 12 + u * 40, r1 = r0 + 18 * st.flash.a;
        ctx.strokeStyle = `rgba(255,220,90,${st.flash.a})`; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(c.x + Math.cos(ang) * r0, c.y + Math.sin(ang) * r0);
        ctx.lineTo(c.x + Math.cos(ang) * r1, c.y + Math.sin(ang) * r1); ctx.stroke();
      }
    }
    ctx.restore();
  };

  function keyAt(keys, t) {
    if (t <= keys[0].t) return keys[0];
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i].t) {
        const a = keys[i - 1], b = keys[i], u = (t - a.t) / Math.max(1e-6, b.t - a.t);
        return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, y: a.y != null ? a.y + (b.y - a.y) * u : 0 };
      }
    }
    return keys[keys.length - 1];
  }
  function ballAt(anim, t) {
    const pts = anim.ball;
    const last = pts[pts.length - 1];
    if (t <= last.t) {
      let i = Math.min(pts.length - 1, Math.max(1, Math.floor(t * 60)));
      while (i < pts.length - 1 && pts[i].t < t) i++;
      while (i > 1 && pts[i - 1].t > t) i--;
      const a = pts[i - 1], b = pts[i], u = (t - a.t) / Math.max(1e-6, b.t - a.t);
      return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u };
    }
    let pos = { x: last.x, y: 4, z: last.z };
    for (const th of anim.throws) {
      if (t < th.t0) break;
      if (t <= th.t1) {
        const u = (t - th.t0) / (th.t1 - th.t0);
        const d = Math.hypot(th.to.x - th.from.x, th.to.z - th.from.z);
        return { x: th.from.x + (th.to.x - th.from.x) * u, z: th.from.z + (th.to.z - th.from.z) * u, y: 5 + Math.sin(u * Math.PI) * d * 0.055 };
      }
      pos = { x: th.to.x, y: 4, z: th.to.z };
    }
    return pos;
  }

  function drawDude(ctx, cam, x, z, team, label, alpha, hl, stride) {
    const p = cam.proj(x, 0, z); if (!p) return;
    const h = Math.max(17, 6.2 * p.s * 2.25), w = h * 0.36;
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, w * 0.9, w * 0.32, 0, 0, Math.PI * 2); ctx.fill();
    if (hl) {
      ctx.strokeStyle = '#ffd740'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, w * 1.4, w * 0.52, 0, 0, Math.PI * 2); ctx.stroke();
    }
    const swing = stride ? Math.sin(stride * 16) * w * 0.32 : 0;
    ctx.strokeStyle = '#efefef'; ctx.lineWidth = Math.max(2.2, w * 0.32); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x - w * 0.16, p.y - h * 0.42); ctx.lineTo(p.x - w * 0.18 - swing, p.y - 1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p.x + w * 0.16, p.y - h * 0.42); ctx.lineTo(p.x + w * 0.18 + swing, p.y - 1); ctx.stroke();
    ctx.fillStyle = team.color;
    ctx.fillRect(p.x - w * 0.52, p.y - h * 0.84, w * 1.04, h * 0.45);
    ctx.fillStyle = '#e0b48a'; ctx.beginPath(); ctx.arc(p.x, p.y - h * 0.93, w * 0.34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = team.color2; ctx.beginPath(); ctx.arc(p.x, p.y - h * 0.97, w * 0.36, Math.PI, 0); ctx.fill();
    if (label) {
      ctx.fillStyle = 'rgba(8,12,24,0.85)';
      ctx.fillRect(p.x - 22, p.y - h - 22, 44, 16);
      ctx.fillStyle = '#ff5252'; ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, p.x, p.y - h - 14);
    }
    ctx.restore();
  }

  function drawFireworks(ctx, t, team) {
    const bursts = [
      { cx: W * 0.25, cy: 135, t0: 0.4, col: '#ffd740' },
      { cx: W * 0.5, cy: 105, t0: 0.85, col: team.color || '#ff5252' },
      { cx: W * 0.75, cy: 140, t0: 1.3, col: '#40c4ff' },
      { cx: W * 0.38, cy: 120, t0: 1.9, col: '#ff6e6e' },
      { cx: W * 0.62, cy: 125, t0: 2.35, col: '#69f0ae' },
    ];
    for (const b of bursts) {
      const dt = t - b.t0;
      if (dt < 0 || dt > 1.4) continue;
      const u = dt / 1.4;
      const alpha = Math.max(0, 1 - u * u);
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        const r = u * 98 + (i % 3) * 14 * u;
        const px = b.cx + Math.cos(a) * r;
        const py = b.cy + Math.sin(a) * r + u * u * 36;
        ctx.fillStyle = i % 2 === 0 ? b.col : '#ffffff';
        ctx.globalAlpha = alpha;
        ctx.beginPath(); ctx.arc(px, py, Math.max(1.2, 3.6 * (1 - u)), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  R.drawField = function (ctx, st) {
    const cam = R.fieldCam, play = st.play, anim = play.anim, t = st.t;
    const b = ballAt(anim, t);
    const isHR = play.kind === 'HR';
    const trackX = E.clamp(-b.x * 0.22, -48, 48);
    const trackY = E.clamp((b.z - 140) * 0.08 + b.y * 0.14, -10, 32);
    const zoom = isHR ? 1.07 : (b.z > 220 ? 1.045 : 1.01);
    const shake = st.shake || 0;
    const sx = shake ? (Math.random() - 0.5) * shake : 0;
    const sy = shake ? (Math.random() - 0.5) * shake : 0;

    ctx.save();
    ctx.fillStyle = '#040814'; ctx.fillRect(0, 0, W, H);
    ctx.translate(W / 2 + trackX + sx, H / 2 + trackY + sy);
    ctx.scale(zoom, zoom);
    ctx.translate(-W / 2, -H / 2);

    ctx.drawImage(R.bgField, 0, 0);
    drawJumbotron(ctx, cam, st.game, null);

    const lastB = anim.ball[anim.ball.length - 1];
    if (!isHR && anim.catchT && t < anim.catchT && Math.hypot(lastB.x, lastB.z) > 130) {
      const lp = cam.proj(lastB.x, 0, lastB.z);
      if (lp) {
        const pulse = 1 + Math.sin(t * 14) * 0.18;
        ctx.strokeStyle = 'rgba(255,215,64,0.85)'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(lp.x, lp.y, 13 * pulse, 5.5 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }

    const fld = st.fldTeam, bat = st.batTeam;
    for (const f of anim.field) {
      const k = keyAt(anim.fielders[f.pos], t);
      const isActive = f.pos === anim.fielder && t > 0.15;
      const moving = isActive && anim.catchT && t < anim.catchT;
      drawDude(ctx, cam, k.x, k.z, fld, null, 1, isActive, moving ? t : 0);
    }
    for (const r of anim.runners) {
      const k = keyAt(r.keys, t);
      const end = r.keys[r.keys.length - 1].t;
      const start = r.keys[0].t;
      let a = 1;
      if (r.out && t > end) a = Math.max(0, 1 - (t - end) * 1.15);
      if (r.fade != null && t > r.fade) a = Math.max(0, 1 - (t - r.fade) * 1.4);
      const scored = r.keys[r.keys.length - 1].x === 0 && r.keys[r.keys.length - 1].z === 0 && r.keys.length > 1;
      if (scored && t > end + 0.4) a = Math.max(0, 1 - (t - end - 0.4) * 2);
      const moving = t > start && t < end;
      if (a > 0) drawDude(ctx, cam, k.x, k.z, bat, r.out && t > end ? (st.outLabel || 'OUT') : null, a, false, moving ? t : 0);
    }

    const sh = cam.proj(b.x, 0, b.z), p = cam.proj(b.x, b.y, b.z);
    if (sh) {
      const sRad = Math.max(3, 6 - b.y * 0.03);
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath(); ctx.ellipse(sh.x, sh.y, sRad, sRad * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (p) {
      const trailCol = isHR ? '#ffd740' : '#ffffff';
      ctx.lineCap = 'round';
      for (let i = 1; i <= 14; i++) {
        const t0 = Math.max(0, t - i * 0.045), t1 = Math.max(0, t - (i - 1) * 0.045);
        const q0 = ballAt(anim, t0), q1 = ballAt(anim, t1);
        const p0 = cam.proj(q0.x, q0.y, q0.z), p1 = cam.proj(q1.x, q1.y, q1.z);
        if (!p0 || !p1) continue;
        ctx.strokeStyle = trailCol;
        ctx.globalAlpha = (1 - i / 15) * (isHR ? 0.65 : 0.42);
        ctx.lineWidth = Math.max(1.2, (isHR ? 5 : 3.2) * (1 - i / 16));
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      const r = Math.max(4, 3.4 + b.y * 0.05);
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
      if (isHR) {
        ctx.strokeStyle = 'rgba(255,215,64,0.75)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, r + 3, 0, Math.PI * 2); ctx.stroke();
      }
    }

    ctx.restore();
    if (isHR) drawFireworks(ctx, t, bat);
  };

  // Transparent 2D broadcast overlay drawn on top of WebGL 3D canvas
  R.drawOverlay = function (ctx, st) {
    const cam = R.catcherCam, Z = E.ZONE;
    ctx.clearRect(0, 0, W, H);
    if (!st.game) return;

    // ---------------------------------------------------------- Live 2D Power Pros Mini-Diamond Radar (Field mode)
    if (st.mode === 'field' && st.play) {
      const anim = st.play.anim, t = st.t;
      const rx = 1084, ry = 66, rw = 178, rh = 178;
      const cx = rx + rw / 2, cy = ry + rh - 20;
      const sc = 0.36; // feet -> px
      const mp = (x, z) => ({ x: cx + x * sc, y: cy - z * sc });

      ctx.save();
      ctx.fillStyle = 'rgba(7, 13, 28, 0.80)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(rx, ry, rw, rh, 12) : ctx.rect(rx, ry, rw, rh);
      ctx.fill(); ctx.stroke();

      // Outfield fan
      ctx.beginPath();
      const homeP = mp(0, 0);
      ctx.moveTo(homeP.x, homeP.y);
      for (let a = -46; a <= 46; a += 2) {
        const d = E.fenceDist(Math.min(45, Math.abs(a)));
        const p = mp(d * Math.sin(a * Math.PI / 180), d * Math.cos(a * Math.PI / 180));
        ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.fillStyle = '#1f5a29'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();

      // Infield dirt diamond
      ctx.beginPath();
      const b0 = mp(0, 0), b1 = mp(E.BASES[1].x, E.BASES[1].z), b2 = mp(E.BASES[2].x, E.BASES[2].z), b3 = mp(E.BASES[3].x, E.BASES[3].z);
      ctx.moveTo(b0.x, b0.y); ctx.lineTo(b1.x, b1.y); ctx.lineTo(b2.x, b2.y); ctx.lineTo(b3.x, b3.y); ctx.closePath();
      ctx.fillStyle = 'rgba(155, 96, 48, 0.72)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1; ctx.stroke();
      [b0, b1, b2, b3].forEach(bp => {
        ctx.fillStyle = '#fff';
        ctx.fillRect(bp.x - 2.5, bp.y - 2.5, 5, 5);
      });

      // Throw legs (completed subtle trail + active bright dashed cyan + relay highlight rings!)
      anim.throws.forEach(th => {
        const p0 = mp(th.from.x, th.from.z), p1 = mp(th.to.x, th.to.z);
        if (t > th.t1 + 0.08) {
          ctx.strokeStyle = 'rgba(64,196,255,0.32)'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        } else if (t >= th.t0 - 0.18) {
          ctx.strokeStyle = '#40c4ff'; ctx.lineWidth = 2.4; ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
          ctx.setLineDash([]);
        }
      });

      // All 9 live fielders
      anim.field.forEach(f => {
        const k = keyAt(anim.fielders[f.pos], t);
        const p = mp(k.x, k.z);
        const active = f.pos === anim.fielder;
        const relayActive = anim.throws.some(th => (th.fromPos === f.pos || th.toPos === f.pos) && t >= th.t0 - 0.25 && t <= th.t1 + 0.22);
        if (active) {
          ctx.strokeStyle = '#ffd740'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(p.x, p.y, 7 + Math.sin(t * 14) * 1.5, 0, Math.PI * 2); ctx.stroke();
        } else if (relayActive) {
          ctx.strokeStyle = '#40c4ff'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(p.x, p.y, 7 + Math.sin(t * 14) * 1.2, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.fillStyle = st.fldTeam.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, 4.4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
      });

      // All live runners
      anim.runners.forEach(r => {
        const end = r.keys[r.keys.length - 1].t;
        if ((r.out && t > end + 0.35) || (r.fade != null && t > r.fade + 0.25)) return;
        const k = keyAt(r.keys, t);
        const p = mp(k.x, k.z);
        ctx.fillStyle = '#ffd740';
        ctx.beginPath(); ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#111'; ctx.lineWidth = 1.2; ctx.stroke();
      });

      // Live ball dot with halo
      const bl = ballAt(anim, t);
      const bp = mp(bl.x, bl.z);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(bp.x, bp.y, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = st.play.kind === 'HR' ? '#ffd740' : '#ffffff';
      ctx.beginPath(); ctx.arc(bp.x, bp.y, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }

    if (st.mode !== 'catcher') return;

    // previous pitch markers
    if (st.marks) st.marks.forEach((m, i) => {
      const p = cam.proj(m.x, m.y, 0); if (!p) return;
      ctx.fillStyle = m.color; ctx.globalAlpha = 0.88;
      ctx.beginPath(); ctx.arc(p.x, p.y, 11.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(i + 1, p.x, p.y + 0.5);
    });

    // ultra-clean non-obstructing strike zone
    if (st.showZone) {
      const a = cam.proj(Z.x0, Z.y1, 0), b = cam.proj(Z.x1, Z.y0, 0);
      ctx.strokeStyle = 'rgba(255,255,255,0.38)'; ctx.lineWidth = 1.6;
      ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
      ctx.strokeStyle = 'rgba(255,255,255,0.09)'; ctx.lineWidth = 1;
      for (let i = 1; i < 3; i++) {
        const xx = a.x + (b.x - a.x) * i / 3, yy = a.y + (b.y - a.y) * i / 3;
        ctx.beginPath(); ctx.moveTo(xx, a.y); ctx.lineTo(xx, b.y); ctx.moveTo(a.x, yy); ctx.lineTo(b.x, yy); ctx.stroke();
      }
    }

    // Bold high-contrast converging pitch target indicator (dark backdrop + glowing ring + 4 outer ticks!)
    if (st.landingRing) {
      const lr = st.landingRing;
      const p = cam.proj(lr.x, lr.y, 0);
      if (p) {
        const prog = E.clamp(lr.p != null ? lr.p : lr.u, 0, 1);
        const sweet = lr.u >= 0.84 && lr.u <= 1.08;
        const ringCol = sweet ? '#ffd740' : (lr.color || '#00e5ff');
        const rInner = 16;
        const rOuter = rInner + (1 - prog) * 30;
        ctx.save();
        // Inner bullseye ring (always crisp with dark backing so it pops against dark AND turf)
        ctx.globalAlpha = 0.35 + prog * 0.6;
        ctx.fillStyle = sweet ? 'rgba(255,215,64,0.22)' : 'rgba(255,255,255,0.20)';
        ctx.beginPath(); ctx.arc(p.x, p.y, rInner, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(p.x, p.y, rInner, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = sweet ? '#ffd740' : '#ffffff'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(p.x, p.y, rInner, 0, Math.PI * 2); ctx.stroke();
        // 4 sharp N/S/E/W bullseye ticks
        const t0 = rInner + 2, t1 = rInner + 9;
        ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(p.x - t1, p.y); ctx.lineTo(p.x - t0, p.y);
        ctx.moveTo(p.x + t0, p.y); ctx.lineTo(p.x + t1, p.y);
        ctx.moveTo(p.x, p.y - t1); ctx.lineTo(p.x, p.y - t0);
        ctx.moveTo(p.x, p.y + t0); ctx.lineTo(p.x, p.y + t1);
        ctx.stroke();
        ctx.strokeStyle = sweet ? '#ffd740' : '#ffffff'; ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(p.x - t1, p.y); ctx.lineTo(p.x - t0, p.y);
        ctx.moveTo(p.x + t0, p.y); ctx.lineTo(p.x + t1, p.y);
        ctx.moveTo(p.x, p.y - t1); ctx.lineTo(p.x, p.y - t0);
        ctx.moveTo(p.x, p.y + t0); ctx.lineTo(p.x, p.y + t1);
        ctx.stroke();
        // Outer shrinking timing ring
        ctx.globalAlpha = 0.45 + prog * 0.55;
        ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.lineWidth = sweet ? 6.4 : 5.2;
        ctx.beginPath(); ctx.arc(p.x, p.y, rOuter, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = ringCol; ctx.lineWidth = sweet ? 4.2 : 3.2;
        ctx.beginPath(); ctx.arc(p.x, p.y, rOuter, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }

    // Optimized Hollow-Center Translucent PCI: 'bat' (glass bat silhouette) or 'frame' (minimalist arcs)
    if (st.pci) {
      const c = cam.proj(st.pci.x, st.pci.y, 0);
      const ex = cam.proj(st.pci.x + st.pciSize.rx, st.pci.y, 0), ey = cam.proj(st.pci.x, st.pci.y + st.pciSize.ry, 0);
      const rx = ex.x - c.x, ry = c.y - ey.y;
      const pwr = !!st.powerMode;
      const style = st.pciStyle || 'bat';
      const handleDir = st.batSide === 'L' ? 1 : -1;
      ctx.save();
      // Ultra-light outer contact oval
      ctx.strokeStyle = pwr ? 'rgba(255, 105, 50, 0.85)' : 'rgba(255, 255, 255, 0.38)';
      ctx.lineWidth = pwr ? 2.0 : 1.3;
      ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();

      if (style === 'frame') {
        // Minimalist MLB The Show style hollow bracket arcs
        ctx.strokeStyle = pwr ? 'rgba(255, 185, 85, 0.90)' : 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 2.2;
        const irx = rx * 0.48, iry = ry * 0.48;
        ctx.beginPath(); ctx.ellipse(c.x, c.y, irx, iry, 0, -0.75, 0.75); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(c.x, c.y, irx, iry, 0, Math.PI - 0.75, Math.PI + 0.75); ctx.stroke();
      } else {
        // Ultra-clear glass bat barrel silhouette with hollow sweet-spot ring
        const bLen = rx * 0.92;
        const barrelR = Math.max(7, ry * 0.32);
        const handleR = Math.max(3, barrelR * 0.40);
        const tipX = c.x - handleDir * bLen;
        const endX = c.x + handleDir * (bLen * 0.88);
        const midX = c.x + handleDir * (bLen * 0.16);
        ctx.beginPath();
        ctx.moveTo(tipX, c.y - barrelR);
        ctx.lineTo(c.x - handleDir * (bLen * 0.12), c.y - barrelR);
        ctx.quadraticCurveTo(midX, c.y - handleR * 1.15, endX, c.y - handleR);
        ctx.lineTo(endX, c.y + handleR);
        ctx.quadraticCurveTo(midX, c.y + handleR * 1.15, c.x - handleDir * (bLen * 0.12), c.y + barrelR);
        ctx.lineTo(tipX, c.y + barrelR);
        ctx.quadraticCurveTo(tipX - handleDir * barrelR * 0.55, c.y, tipX, c.y - barrelR);
        ctx.closePath();
        ctx.fillStyle = pwr ? 'rgba(255, 110, 50, 0.14)' : 'rgba(255, 255, 255, 0.11)';
        ctx.fill();
        ctx.strokeStyle = pwr ? 'rgba(255, 180, 90, 0.92)' : 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // HOLLOW open center sweet-spot ring (no solid dot covering the white ball!)
      ctx.strokeStyle = pwr ? '#ffea00' : 'rgba(255, 236, 150, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(c.x, c.y, 6, 0, Math.PI * 2); ctx.stroke();

      if (pwr) {
        ctx.fillStyle = 'rgba(255, 65, 20, 0.86)';
        ctx.fillRect(c.x - 22, c.y + ry + 5, 44, 15);
        ctx.fillStyle = '#fff'; ctx.font = '900 10px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(st.pwrLabel || '強振', c.x, c.y + ry + 13);
      }
      ctx.restore();
    }

    // Steal armed glowing indicator
    if (st.stealArmed) {
      ctx.save();
      const pulse = 0.8 + Math.sin(performance.now() * 0.012) * 0.2;
      ctx.globalAlpha = pulse;
      ctx.fillStyle = 'rgba(255, 193, 7, 0.92)';
      ctx.fillRect(280, 560, 146, 26);
      ctx.fillStyle = '#111'; ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(st.stealLabel || '🏃 STEAL ARMED', 353, 573);
      ctx.restore();
    }

    // Razor-sharp 2D broadcast baseball + spinning crimson seams + release flash + tapered trail (ALWAYS on top!)
    if (st.ball) {
      const bp = cam.proj(st.ball.x, st.ball.y, st.ball.z);
      const sh = cam.proj(st.ball.x, 0, st.ball.z);
      if (sh && st.ball.z < 58) {
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        const srx = E.clamp(5 + (1 - st.ball.z / 56) * 8, 4, 14);
        ctx.beginPath(); ctx.ellipse(sh.x, sh.y, srx, srx * 0.36, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      if (bp) {
        const tc = st.ballTrailColor || '#00e5ff';
        const trail = st.ballTrail || [];
        // Luminous tapered comet trail showing exact pitch break arc
        if (trail.length > 0) {
          ctx.save();
          ctx.lineCap = 'round';
          const pts = trail.concat([st.ball]);
          for (let i = 1; i < pts.length; i++) {
            const p0 = cam.proj(pts[i - 1].x, pts[i - 1].y, pts[i - 1].z);
            const p1 = cam.proj(pts[i].x, pts[i].y, pts[i].z);
            if (!p0 || !p1) continue;
            const a = i / (pts.length - 1);
            ctx.globalAlpha = a * 0.45;
            ctx.strokeStyle = tc;
            ctx.lineWidth = Math.max(2, a * 12);
            ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
            ctx.globalAlpha = a * 0.65;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = Math.max(1, a * 4.5);
            ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
          }
          ctx.restore();
        }
        // Release flash out of pitcher's hand so eye locks on immediately!
        if (st.flightU != null && st.flightU < 0.22) {
          const fu = st.flightU / 0.22;
          ctx.save();
          ctx.globalAlpha = (1 - fu) * 0.85;
          ctx.strokeStyle = '#fff5c0';
          ctx.lineWidth = 3.2 * (1 - fu * 0.5);
          ctx.beginPath(); ctx.arc(bp.x, bp.y, 12 + fu * 26, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        // Pure luminous white baseball + dark contrast rim + animated crimson seams!
        const r = E.clamp(7.5 + (1 - st.ball.z / 56) * 13.5, 7.5, 21.5);
        ctx.save();
        // Outer white halo
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        ctx.beginPath(); ctx.arc(bp.x, bp.y, r + 4.5, 0, Math.PI * 2); ctx.fill();
        // Sphere body with dark contrast rim
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(bp.x, bp.y, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.72)'; ctx.lineWidth = 1.6;
        ctx.stroke();
        // Spinning crimson seams clipped cleanly to ball sphere
        ctx.beginPath(); ctx.arc(bp.x, bp.y, r - 0.8, 0, Math.PI * 2); ctx.clip();
        const spin = (st.flightU || 0) * Math.PI * 7;
        ctx.translate(bp.x, bp.y);
        ctx.rotate(spin);
        ctx.strokeStyle = '#d32f2f';
        ctx.lineWidth = Math.max(1.4, r * 0.14);
        ctx.beginPath();
        ctx.arc(-r * 0.72, 0, r * 0.65, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(r * 0.72, 0, r * 0.65, Math.PI * 0.58, Math.PI * 1.42);
        ctx.stroke();
        ctx.restore();
      }
    }

    // pitching target reticle
    if (st.target) {
      const c = cam.proj(st.target.x, st.target.y, 0);
      const col = st.targetColor || '#ffd740';
      ctx.strokeStyle = col; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(c.x, c.y, 17, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(c.x - 26, c.y); ctx.lineTo(c.x - 9, c.y);
      ctx.moveTo(c.x + 9, c.y); ctx.lineTo(c.x + 26, c.y);
      ctx.moveTo(c.x, c.y - 26); ctx.lineTo(c.x, c.y - 9);
      ctx.moveTo(c.x, c.y + 9); ctx.lineTo(c.x, c.y + 26);
      ctx.stroke();
      if (st.targetLocked) {
        ctx.fillStyle = col; ctx.globalAlpha = 0.35;
        ctx.beginPath(); ctx.arc(c.x, c.y, 17, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    // contact shockwave + Power Pros 12-ray starburst
    if (st.flash) {
      const c = cam.proj(st.flash.x, st.flash.y, 0);
      const u = 1 - st.flash.a;
      ctx.save();
      ctx.fillStyle = `rgba(255,255,220,${st.flash.a * 0.55})`;
      ctx.beginPath(); ctx.arc(c.x, c.y, 16 + u * 34, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(255,245,190,${st.flash.a})`;
      ctx.lineWidth = 4.5 * st.flash.a;
      ctx.beginPath(); ctx.arc(c.x, c.y, 18 + u * 78, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2 + u * 0.35;
        const r0 = 10 + u * 44, r1 = r0 + (i % 2 === 0 ? 28 : 16) * st.flash.a;
        ctx.strokeStyle = i % 2 === 0 ? `rgba(255,215,64,${st.flash.a})` : `rgba(255,255,255,${st.flash.a})`;
        ctx.lineWidth = i % 2 === 0 ? 3 : 2;
        ctx.beginPath(); ctx.moveTo(c.x + Math.cos(ang) * r0, c.y + Math.sin(ang) * r0);
        ctx.lineTo(c.x + Math.cos(ang) * r1, c.y + Math.sin(ang) * r1); ctx.stroke();
      }
      ctx.restore();
    }
  };

  R.Cam = Cam;
  root.Renderer = R;
})(window);
