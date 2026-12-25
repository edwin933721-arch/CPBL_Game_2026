/*
 * CPBL Baseball 2026 - Three.js PBR 3D Renderer (auto-activates when js/vendor/three.min.js is installed).
 * Features:
 *   - Dramatic twilight dusk sky dome shader with clouds & stars
 *   - 2048x2048 PCFSoftShadowMap shadows + ACESFilmicToneMapping (properly sRGB-linearized for r147)
 *   - Backlit outfield ad-wall boards, LED ribbon, live CF Jumbotron radar & score
 *   - Articulated PBR players with natural sideways batting stance, rounded shoulders, earflap helmet & bat
 *   - 3D pitch comet trail, running stride animation, fly-ball landing ring & 3D Home Run fireworks
 *   - Zero-404 manifest-driven .glb auto-loader (assets/models/manifest.json)
 */
(function (root) {
  'use strict';

  const E = root.Engine;
  const W = 1280, H = 720, DEG = Math.PI / 180;
  const STADIUM_SCALE = 1.0;

  const RT = { available: false, ready: false };
  const tx = (x) => -x; // Engine +X (1B) -> Three.js -X (screen right when looking toward +Z)

  function setHexLin(matColor, hex) {
    matColor.set(hex);
    if (matColor.convertSRGBToLinear) matColor.convertSRGBToLinear();
  }

  // ------------------------------------------------------------ procedural textures (Taipei Dome Indoor Arena)
  function makeFieldCanvas() {
    const S = 2048;
    const c = document.createElement('canvas'); c.width = S; c.height = S;
    const g = c.getContext('2d');
    const wx = x => ((x + 430) / 860) * S;
    const wz = z => ((430 - z) / 490) * S;
    // Authentic Taipei Dome darker-emerald Mizuno artificial turf + full clay infield skin!
    g.fillStyle = '#154a21'; g.fillRect(0, 0, S, S);
    const sw = 24;
    for (let x = -430; x < 430; x += sw) {
      g.fillStyle = (Math.round((x + 430) / sw) % 2 === 0) ? '#1d5e2b' : '#154a21';
      g.fillRect(wx(x), 0, (sw / 860) * S + 1, S);
    }
    g.save(); g.globalAlpha = 0.06;
    for (let z = -60; z < 430; z += 36) {
      g.fillStyle = '#b8ffca';
      g.fillRect(0, wz(z + 18), S, (18 / 490) * S);
    }
    g.restore();
    for (let i = 0; i < 20000; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.075)';
      g.fillRect(Math.random() * S, Math.random() * S, 2.2, 2.2);
    }
    // Reddish-brown warning track border
    g.beginPath(); g.moveTo(wx(0), wz(0));
    for (let a = -46; a <= 46; a += 1) {
      const r = E.fenceDist(Math.min(45, Math.abs(a)));
      g.lineTo(wx(r * Math.sin(a * DEG)), wz(r * Math.cos(a * DEG)));
    }
    g.closePath(); g.strokeStyle = '#753d20'; g.lineWidth = 84; g.stroke();
    // Authentic full reddish-brown clay infield skin arc behind the basepaths
    g.save(); g.beginPath(); g.moveTo(wx(0), wz(-14));
    for (let a = -49; a <= 49; a += 2) {
      const sx = Math.sin(a * DEG), sz = Math.cos(a * DEG);
      const b = -2 * 60.5 * sz, cc = 60.5 * 60.5 - 95 * 95;
      const d = (-b + Math.sqrt(Math.max(0, b * b - 4 * cc))) / 2;
      g.lineTo(wx(d * sx), wz(d * sz));
    }
    g.closePath(); g.fillStyle = '#8e4f28'; g.fill(); g.clip();
    for (let i = 0; i < 8000; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,205,160,0.12)' : 'rgba(50,24,6,0.20)';
      g.fillRect(Math.random() * S, Math.random() * S, 2.6, 2.6);
    }
    g.restore();
    // Crisp emerald artificial-turf inner diamond cutout
    const B = E.BASES;
    g.beginPath(); g.moveTo(wx(0), wz(15));
    g.lineTo(wx(B[1].x - 9), wz(B[1].z)); g.lineTo(wx(0), wz(B[2].z - 11)); g.lineTo(wx(B[3].x + 9), wz(B[3].z));
    g.closePath(); g.fillStyle = '#1b5a29'; g.fill(); g.strokeStyle = '#123e1c'; g.lineWidth = 3; g.stroke();
    // Home plate dirt circle, basepath sliding cutouts, on-deck circles & pitcher mound clay
    g.beginPath(); g.ellipse(wx(0), wz(0), (14 / 860) * S, (14 / 490) * S, 0, 0, Math.PI * 2);
    g.fillStyle = '#8e4f28'; g.fill();
    [B[1], B[2], B[3]].forEach(b => {
      g.beginPath(); g.ellipse(wx(b.x), wz(b.z), (10.5 / 860) * S, (10.5 / 490) * S, 0, 0, Math.PI * 2);
      g.fillStyle = '#8e4f28'; g.fill();
    });
    g.beginPath(); g.ellipse(wx(0), wz(59), (10.5 / 860) * S, (10.5 / 490) * S, 0, 0, Math.PI * 2);
    g.fillStyle = '#8e4f28'; g.fill();
    // On-deck circles along 1B/3B foul territory
    [-34, 34].forEach(ox => {
      g.beginPath(); g.ellipse(wx(ox), wz(8), (4.2 / 860) * S, (4.2 / 490) * S, 0, 0, Math.PI * 2);
      g.fillStyle = '#203024'; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 3; g.stroke();
    });
    // Crisp white foul lines
    g.strokeStyle = '#f8f8f8'; g.lineWidth = 6.5;
    g.beginPath();
    g.moveTo(wx(0), wz(0)); g.lineTo(wx(E.fenceDist(45) * Math.sin(45 * DEG)), wz(E.fenceDist(45) * Math.cos(45 * DEG)));
    g.moveTo(wx(0), wz(0)); g.lineTo(wx(-E.fenceDist(45) * Math.sin(45 * DEG)), wz(E.fenceDist(45) * Math.cos(45 * DEG)));
    g.stroke();
    // Official Rule 2.01 Coach's Boxes near 1B & 3B (exact world-coordinate projection, parallel to foul lines in foul territory)
    g.strokeStyle = 'rgba(255,255,255,0.72)'; g.lineWidth = 3.5;
    const S2 = Math.SQRT1_2;
    [-1, 1].forEach(s => {
      const ux = s * S2, uz = S2;       // along foul line toward OF
      const nx = s * S2, nz = -S2;      // perpendicular outward into foul territory
      const pt = (d, p) => [wx(d * ux + p * nx), wz(d * uz + p * nz)];
      const c0 = pt(68, 14), c1 = pt(88, 14), c2 = pt(88, 24), c3 = pt(68, 24);
      g.beginPath();
      g.moveTo(c0[0], c0[1]); g.lineTo(c1[0], c1[1]);
      g.lineTo(c2[0], c2[1]); g.lineTo(c3[0], c3[1]);
      g.closePath();
      g.stroke();
    });
    // Batter's & catcher's boxes
    g.strokeStyle = 'rgba(255,255,255,0.92)'; g.lineWidth = 4;
    g.strokeRect(wx(-5.2), wz(3.5), (4.0 / 860) * S, (6.0 / 490) * S);
    g.strokeRect(wx(1.2), wz(3.5), (4.0 / 860) * S, (6.0 / 490) * S);
    g.strokeStyle = 'rgba(255,255,255,0.48)';
    g.strokeRect(wx(-1.8), wz(-2.8), (3.6 / 860) * S, (5.0 / 490) * S);
    // Home plate
    g.fillStyle = '#fff'; g.beginPath();
    g.moveTo(wx(-0.71), wz(0.71)); g.lineTo(wx(0.71), wz(0.71)); g.lineTo(wx(0.71), wz(0));
    g.lineTo(wx(0), wz(-0.71)); g.lineTo(wx(-0.71), wz(0)); g.closePath(); g.fill();
    return c;
  }

  function makeCrowdCanvas() {
    // Authentic Taipei Dome black / charcoal / silver-white pixelated mosaic seating gradient!
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#11161f'; g.fillRect(0, 0, 512, 128);
    const palette = ['#141922', '#1f2632', '#2e3746', '#4a5568', '#7d899b', '#c6cfdc'];
    for (let y = 0; y < 128; y += 6) {
      for (let x = 0; x < 512; x += 6) {
        // Subtle aisle staircases every 64px
        if (x % 64 < 4) { g.fillStyle = '#2a313d'; g.fillRect(x, y, 6, 6); continue; }
        const r = Math.random();
        const col = r < 0.32 ? palette[0] : r < 0.56 ? palette[1] : r < 0.76 ? palette[2] : r < 0.89 ? palette[3] : r < 0.96 ? palette[4] : palette[5];
        g.fillStyle = col;
        g.fillRect(x, y, 5.2, 4.6);
      }
      // Thin dark horizontal row riser shadow
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, y + 4.8, 512, 1.2);
    }
    return c;
  }

  function makeAdWallCanvas() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 128;
    const g = c.getContext('2d');
    const ads = [
      ['#081426', '#9fb6d4', 'TAIPEI DOME'],
      ['#071222', '#cbd5e1', '臺北大巨蛋'],
      ['#09172b', '#d4c07a', 'CPBL 2026'],
      ['#071222', '#cbd5e1', '中華職棒'],
      ['#081528', '#8aa4c6', 'TAIWAN BASEBALL'],
      ['#071222', '#d4c07a', 'TAIPEI'],
    ];
    const pw = 1024 / ads.length;
    ads.forEach(([bg, fg, txt], i) => {
      g.fillStyle = bg; g.fillRect(i * pw, 0, pw, 128);
      g.strokeStyle = 'rgba(0,0,0,0.48)'; g.lineWidth = 3;
      g.strokeRect(i * pw + 2, 12, pw - 4, 114);
      g.fillStyle = fg; g.font = '900 17px sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(txt, i * pw + pw / 2, 72);
    });
    // Top yellow HR padding line
    g.fillStyle = '#ffd600'; g.fillRect(0, 0, 1024, 10);
    return c;
  }

  function makeRibbonCanvas() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#061534'; g.fillRect(0, 0, 1024, 64);
    g.fillStyle = '#ffd740'; g.fillRect(0, 0, 1024, 5); g.fillRect(0, 59, 1024, 5);
    g.fillStyle = '#ffffff'; g.font = '900 24px sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const items = ['TAIPEI DOME', '臺北大巨蛋', 'CPBL 2026', '★ 中華職棒 ★', 'PLAY BALL'];
    const sw = 1024 / items.length;
    items.forEach((s, i) => g.fillText(s, i * sw + sw / 2, 33));
    return c;
  }

  function makeDomeRoofCanvas() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, '#eef2f6'); bg.addColorStop(0.45, '#cfd8e3'); bg.addColorStop(1, '#8c99ab');
    g.fillStyle = bg; g.fillRect(0, 0, 1024, 512);
    // Authentic Taipei Dome bright silver-white radial & concentric acoustic ceiling panels + space-frame ribs
    g.strokeStyle = 'rgba(52,62,78,0.52)'; g.lineWidth = 3;
    for (let x = 0; x <= 1024; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
    for (let y = 0; y <= 512; y += 28) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,0.58)'; g.lineWidth = 1.6;
    for (let x = 0; x < 1024; x += 48) {
      for (let y = 0; y < 512; y += 28) {
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 48, y + 28); g.moveTo(x + 48, y); g.lineTo(x, y + 28); g.stroke();
      }
    }
    return c;
  }

  function makeSuiteGlassCanvas() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 96;
    const g = c.getContext('2d');
    g.fillStyle = '#0e1624'; g.fillRect(0, 0, 1024, 96);
    for (let x = 8; x < 1024; x += 48) {
      const lit = Math.random() < 0.72;
      g.fillStyle = lit ? 'rgba(255,222,155,0.42)' : 'rgba(60,92,130,0.32)';
      g.fillRect(x, 14, 40, 62);
      g.strokeStyle = '#2c3a4f'; g.lineWidth = 3;
      g.strokeRect(x, 14, 40, 62);
    }
    g.fillStyle = '#1b2638'; g.fillRect(0, 0, 1024, 10); g.fillRect(0, 82, 1024, 14);
    return c;
  }

  function makeSideBoardCanvas(teamA, teamB) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 0, 128);
    bg.addColorStop(0, teamA || '#0d264f'); bg.addColorStop(1, teamB || '#081833');
    g.fillStyle = bg; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#ffd740'; g.fillRect(0, 0, 256, 8); g.fillRect(0, 120, 256, 8);
    g.fillStyle = '#fff'; g.font = '900 28px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('TAIPEI', 128, 46);
    g.fillStyle = '#ffe082'; g.font = '900 32px sans-serif';
    g.fillText('DOME', 128, 86);
    return c;
  }

  function makeSimpleFaceCanvas() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#d19872'; g.fillRect(0, 0, 128, 64);
    // Short hair in back
    g.fillStyle = '#1b1615'; g.fillRect(54, 0, 74, 34); g.fillRect(0, 0, 12, 30);
    // Eyes/brows centered around x=32 (u=0.25 -> +Z front!)
    g.fillStyle = '#1c1410';
    g.fillRect(23, 24, 6, 2); g.fillRect(35, 24, 6, 2);
    g.fillStyle = '#1a120d';
    g.beginPath(); g.arc(26, 29, 2.2, 0, Math.PI * 2); g.arc(38, 29, 2.2, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#7e4834'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(28, 42); g.lineTo(36, 42); g.stroke();
    return c;
  }

  function makeBaseballCanvas() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#f5f2ea'; g.fillRect(0, 0, 256, 128);
    g.strokeStyle = '#cc2222'; g.lineWidth = 4;
    g.beginPath();
    for (let x = 0; x <= 256; x += 2) {
      const y = 64 + Math.sin((x / 256) * Math.PI * 2) * 32;
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
    return c;
  }

  function drawJumbo(ctx, game, radarKmh) {
    const cw = ctx.canvas.width, ch = ctx.canvas.height;
    ctx.fillStyle = '#061126'; ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = '#f5c400'; ctx.fillRect(0, 0, cw, 34);
    ctx.fillStyle = '#000'; ctx.font = '900 20px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('臺北大巨蛋 · TAIPEI DOME · CPBL 2026', cw / 2, 18);
    if (!game) {
      ctx.fillStyle = '#90caf9'; ctx.font = '900 34px sans-serif';
      ctx.fillText('WELCOME TO TAIPEI DOME', cw / 2, ch * 0.56);
      return;
    }
    const away = game.teams[0], home = game.teams[1];
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cw / 2, 48); ctx.lineTo(cw / 2, ch - 52); ctx.stroke();
    ctx.fillStyle = away.color; ctx.fillRect(20, 52, 10, 74);
    ctx.font = '900 44px sans-serif';
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText(away.abbr, 42, 90);
    ctx.fillStyle = '#ffd740'; ctx.textAlign = 'right'; ctx.fillText(away.runs, cw / 2 - 22, 90);
    ctx.fillStyle = home.color; ctx.fillRect(cw - 30, 52, 10, 74);
    ctx.fillStyle = '#ffd740'; ctx.textAlign = 'left'; ctx.fillText(home.runs, cw / 2 + 22, 90);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.fillText(home.abbr, cw - 42, 90);
    ctx.fillStyle = '#0b1e42'; ctx.fillRect(0, ch - 46, cw, 46);
    ctx.fillStyle = radarKmh ? '#ff8a65' : '#80e5ff';
    ctx.font = '900 30px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(radarKmh ? `RADAR ${radarKmh} KM/H` : `${game.half === 0 ? 'TOP' : 'BOT'} ${game.inning} · ${game.balls}-${game.strikes} · ${game.outs} OUT`, cw / 2, ch - 23);
  }

  // Procedural bumpMap (turf micro-grain + clay grit) for rich PBR sunlight sheen!
  function makeFieldBumpCanvas() {
    const S = 512;
    const c = document.createElement('canvas'); c.width = S; c.height = S;
    const g = c.getContext('2d');
    g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 18000; i++) {
      const v = (Math.random() * 140 + 60) | 0;
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(Math.random() * S, Math.random() * S, 2, 2);
    }
    return c;
  }

  // JetSim-style Hash-without-Sine FBM Volumetric Cloud Sky Dome with live Day / Dusk / Night!
  function makeSkyDome(THREE) {
    const uniforms = {
      uTime: { value: 0 },
      uZenith: { value: new THREE.Color(0x134e9c) },
      uMid: { value: new THREE.Color(0x3a82c9) },
      uHoriz: { value: new THREE.Color(0xbfd8f0) },
      uSunDir: { value: new THREE.Vector3(-0.42, 0.56, 0.71).normalize() },
      uSunCol: { value: new THREE.Color(0xfff4d6) },
      uCloudLit: { value: new THREE.Color(0xffffff) },
      uCloudShd: { value: new THREE.Color(0x7e95b5) },
      uCloudAmt: { value: 0.44 },
      uStars: { value: 0.0 },
    };
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision mediump float;
        varying vec3 vDir;
        uniform float uTime;
        uniform vec3 uZenith, uMid, uHoriz, uSunDir, uSunCol, uCloudLit, uCloudShd;
        uniform float uCloudAmt, uStars;

        // Dave Hoskins "Hash without Sine"
        float hash12(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
            mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbm(vec2 p) {
          float s = 0.0, a = 0.52;
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          for (int i = 0; i < 5; i++) {
            s += a * vnoise(p);
            p = rot * p * 2.07 + vec2(11.3, 4.7);
            a *= 0.48;
          }
          return s;
        }
        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(uHoriz, uMid, smoothstep(0.0, 0.28, h));
          col = mix(col, uZenith, smoothstep(0.22, 0.82, h));

          // Sun halo & disc
          float sunDot = max(0.0, dot(d, normalize(uSunDir)));
          col += uSunCol * pow(sunDot, 10.0) * 0.38;
          col += uSunCol * smoothstep(0.9985, 0.9996, sunDot) * 1.4;

          // Multi-layered volumetric-style cumulus clouds!
          if (d.y > 0.035) {
            vec2 p = d.xz / (d.y + 0.14) * 1.85 + vec2(uTime * 0.012, uTime * 0.004);
            float n1 = fbm(p);
            float n2 = fbm(p + normalize(uSunDir.xz) * 0.18);
            float cov = smoothstep(0.95 - uCloudAmt, 1.24 - uCloudAmt, n1);
            float lit = clamp((n1 - n2) * 3.8 + 0.58 + pow(sunDot, 3.0) * 0.35, 0.0, 1.0);
            vec3 cCol = mix(uCloudShd, uCloudLit, lit);
            // Warm silver-lining near sun
            cCol += uSunCol * pow(sunDot, 6.0) * 0.32;
            float fade = smoothstep(0.035, 0.19, d.y);
            col = mix(col, cCol, cov * fade * 0.92);
          }

          // Night stars
          if (uStars > 0.01 && h > 0.14) {
            vec2 suv = floor(d.xz / max(0.08, h) * 95.0);
            col += vec3(0.85, 0.92, 1.0) * step(0.9965, hash12(suv)) * smoothstep(0.14, 0.45, h) * uStars;
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1350, 36, 22), mat);
    mesh.userData.uniforms = uniforms;
    return mesh;
  }

  // Procedural mowed-stripe roughnessMap so alternating turf bands catch real directional sunlight!
  function makeFieldRoughCanvas() {
    const S = 512;
    const c = document.createElement('canvas'); c.width = S; c.height = S;
    const g = c.getContext('2d');
    const wx = x => ((x + 430) / 860) * S;
    g.fillStyle = '#e0e0e0'; g.fillRect(0, 0, S, S);
    const sw = 24;
    for (let x = -430; x < 430; x += sw) {
      g.fillStyle = (Math.round((x + 430) / sw) % 2 === 0) ? '#b8b8b8' : '#ebebeb';
      g.fillRect(wx(x), 0, (sw / 860) * S + 1, S);
    }
    return c;
  }

  // Procedural glass skyscraper window façade texture (reflects sky by day, glows warmly at night!)
  function makeBuildingTex() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#243042'; g.fillRect(0, 0, 128, 256);
    for (let y = 8; y < 248; y += 14) {
      for (let x = 6; x < 122; x += 14) {
        const r = Math.random();
        g.fillStyle = r < 0.25 ? '#ffe399' : (r < 0.55 ? '#90b8d8' : '#182230');
        g.fillRect(x, y, 9, 9);
      }
    }
    return c;
  }

  // Distant layered Taiwan mountain range + window-lit Taipei city skyline with Taipei 101!
  function buildHorizonScenery(THREE) {
    const grp = new THREE.Group();
    const buildRidge = (distBase, amp1, amp2, baseH, colorHex) => {
      const mPos = [], mIdx = [], seg = 96;
      for (let i = 0; i <= seg; i++) {
        const u = i / seg;
        const a = (-115 + u * 230) * DEG;
        const dist = distBase + Math.sin(u * 23.0) * 38;
        const peak = baseH + Math.abs(Math.sin(u * 14.2 + 0.8)) * amp1 + Math.abs(Math.sin(u * 31.7 + distBase)) * amp2;
        const x = tx(dist * Math.sin(a)), z = dist * Math.cos(a);
        mPos.push(x, -10, z, x, peak, z);
      }
      for (let i = 0; i < seg; i++) { const o = i * 2; mIdx.push(o, o + 1, o + 3, o, o + 3, o + 2); }
      const mGeo = new THREE.BufferGeometry();
      mGeo.setAttribute('position', new THREE.Float32BufferAttribute(mPos, 3));
      mGeo.setIndex(mIdx); mGeo.computeVertexNormals();
      const mMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 1.0, metalness: 0.0, side: THREE.DoubleSide });
      grp.add(new THREE.Mesh(mGeo, mMat));
      return mMat;
    };
    // Back hazy alpine peaks + nearer lush green Yangmingshan foothills
    const mMat = buildRidge(830, 50, 20, 32, 0x4b7094);
    const foothillMat = buildRidge(720, 26, 12, 18, 0x2f5242);

    // Window-textured Taipei skyscrapers
    const bTex = new THREE.CanvasTexture(makeBuildingTex());
    bTex.encoding = THREE.sRGBEncoding;
    bTex.wrapS = bTex.wrapT = THREE.RepeatWrapping;
    const bMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, map: bTex, emissiveMap: bTex, emissive: new THREE.Color(0x181c24),
      roughness: 0.45, metalness: 0.35,
    });
    for (let i = 0; i < 24; i++) {
      const ang = (-48 + i * 4.2 + (i % 3) * 0.7) * DEG;
      const d = 610 + (i % 4) * 28;
      const w = 18 + (i % 3) * 8;
      const h = 28 + ((i * 37) % 38);
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), bMat);
      b.position.set(tx(d * Math.sin(ang)), h / 2, d * Math.cos(ang));
      grp.add(b);
    }
    // Iconic stepped Taipei 101 tower with glowing glass bands & red aviation beacon!
    const t101 = new THREE.Group();
    const tAng = -11 * DEG, tDist = 665;
    t101.position.set(tx(tDist * Math.sin(tAng)), 0, tDist * Math.cos(tAng));
    const tMat = new THREE.MeshStandardMaterial({ color: 0x4c7482, roughness: 0.25, metalness: 0.5, emissive: new THREE.Color(0x0a1c22) });
    for (let s = 0; s < 8; s++) {
      const segM = new THREE.Mesh(new THREE.CylinderGeometry(8.5 - s * 0.25, 7.0 - s * 0.2, 12, 4), tMat);
      segM.position.y = 22 + s * 11.5; segM.rotation.y = Math.PI / 4;
      t101.add(segM);
    }
    const base = new THREE.Mesh(new THREE.BoxGeometry(20, 18, 20), tMat); base.position.y = 9; t101.add(base);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.8, 28, 8), tMat); spire.position.y = 122; t101.add(spire);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(2.0, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2222 }));
    beacon.position.y = 136; t101.add(beacon);
    grp.add(t101);

    grp.userData = { mMat, foothillMat, bMat, tMat, beacon };
    return grp;
  }

  function makeRibbonGeo(THREE, a0, a1, r0fn, r1fn, y0, y1, steps, repU) {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = (a0 + (a1 - a0) * u) * DEG;
      const d0 = typeof r0fn === 'function' ? r0fn(a / DEG) : r0fn;
      const d1 = typeof r1fn === 'function' ? r1fn(a / DEG) : r1fn;
      const sa = Math.sin(a), ca = Math.cos(a);
      pos.push(tx(d0 * sa), y0, d0 * ca, tx(d1 * sa), y1, d1 * ca);
      uv.push(u * (repU || 1), 0, u * (repU || 1), 1);
    }
    for (let i = 0; i < steps; i++) {
      const o = i * 2;
      idx.push(o, o + 3, o + 1, o, o + 2, o + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  // ------------------------------------------------------------ sculpted articulated PBR humanoids
  let fielderFaceTex = null;
  function makeHumanRig(THREE, colorHex, color2Hex, isBatter, isFielder) {
    const g = new THREE.Group();
    const mJersey = new THREE.MeshStandardMaterial({ roughness: 0.68, metalness: 0.04 });
    const mAccent = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.04 });
    // Matte cotton cloth cap for pitcher/fielders; glossy shell ONLY for batting helmet!
    const mCap = new THREE.MeshStandardMaterial({ roughness: isBatter ? 0.16 : 0.92, metalness: isBatter ? 0.22 : 0.0, side: THREE.DoubleSide });
    const mPants = new THREE.MeshStandardMaterial({ color: 0xe6e6e0, roughness: 0.8 });
    const mSkin = new THREE.MeshStandardMaterial({ color: 0xc98e68, roughness: 0.62 });
    const mCleat = new THREE.MeshStandardMaterial({ color: 0x111114, roughness: 0.35 });
    const mLeather = new THREE.MeshStandardMaterial({ color: 0x4f250c, roughness: 0.52 });
    const mWood = new THREE.MeshStandardMaterial({ color: 0xb8844c, roughness: 0.3 });
    const mGrip = new THREE.MeshStandardMaterial({ color: 0x1a1a1d, roughness: 0.65 });
    const mGloveW = new THREE.MeshStandardMaterial({ color: 0xe6e6e6, roughness: 0.6 });
    setHexLin(mJersey.color, colorHex);
    setHexLin(mAccent.color, color2Hex);
    setHexLin(mCap.color, color2Hex);
    if (!fielderFaceTex) {
      fielderFaceTex = new THREE.CanvasTexture(makeSimpleFaceCanvas());
      fielderFaceTex.encoding = THREE.sRGBEncoding;
    }
    const mHead = new THREE.MeshStandardMaterial({ map: fielderFaceTex, roughness: 0.6 });

    const fwdZ = (isBatter || isFielder) ? 1 : -1;
    const cast = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
    const mkCyl = (rt, rb, h, mat) => cast(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 14), mat));
    const mkSph = (r, mat) => cast(new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), mat));

    // Core torso + seamless hips + belt
    const pelvis = mkSph(0.68, mPants); pelvis.scale.set(1.06, 0.72, 0.82); pelvis.position.y = 2.95; g.add(pelvis);
    const belt = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.69, 0.67, 0.24, 16), mAccent)); belt.scale.set(1.08, 1, 0.82); belt.position.y = 3.16; g.add(belt);
    const torso = mkCyl(0.80, 0.66, 1.95, mJersey); torso.scale.set(1.06, 1, 0.76); torso.position.y = 4.10; g.add(torso);
    const chest = mkSph(0.76, mJersey); chest.scale.set(1.24, 0.56, 0.76); chest.position.y = 4.92; g.add(chest);
    const collar = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.16, 12), mAccent)); collar.position.y = 5.10; g.add(collar);

    // Head with painted face + authentic cloth baseball cap (NOT a helmet!) for defenders
    const neck = mkCyl(0.24, 0.26, 0.42, mSkin); neck.position.y = 5.26; g.add(neck);
    const head = cast(new THREE.Mesh(new THREE.SphereGeometry(0.43, 16, 12, 0, Math.PI * 2), mHead));
    head.position.y = 5.64;
    if (fwdZ < 0) head.rotation.y = Math.PI;
    g.add(head);
    const capArc = isBatter ? Math.PI * 0.62 : Math.PI * 0.50;
    const cap = cast(new THREE.Mesh(new THREE.SphereGeometry(0.455, 16, 10, 0, Math.PI * 2, 0, capArc), mCap));
    cap.position.set(0, isBatter ? 5.72 : 5.77, 0);
    cap.scale.set(1.0, 0.94, 1.03);
    g.add(cap);
    const brim = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.37, 0.055, 14, 1, false, -Math.PI * 0.44, Math.PI * 0.88), mCap));
    brim.position.set(0, 5.79, fwdZ * 0.37);
    if (fwdZ < 0) brim.rotation.y = Math.PI;
    brim.rotation.x = fwdZ * 0.08;
    g.add(brim);
    const capBtn = cast(new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mJersey));
    capBtn.position.set(0, 6.20, 0); g.add(capBtn);

    // Legs, stirrup socks & cleats on hip pivots so pitchers kick legs and fielders/runners truly sprint!
    const makeLeg = (sx) => {
      const lp = new THREE.Group();
      lp.position.set(sx * 0.44, 2.95, 0);
      const leg = mkCyl(0.36, 0.26, 1.85, mPants); leg.position.y = -0.92; lp.add(leg);
      const sock = mkCyl(0.26, 0.22, 0.98, mAccent); sock.position.y = -2.30; lp.add(sock);
      const cleat = mkSph(0.27, mCleat); cleat.scale.set(1.0, 0.65, 1.45); cleat.position.set(0, -2.8, fwdZ * 0.1); lp.add(cleat);
      g.add(lp);
      return lp;
    };
    const lLegPivot = makeLeg(-1);
    const rLegPivot = makeLeg(1);

    // Rounded deltoid shoulders & arms
    const makeArm = (sx, isGlove) => {
      const pivot = new THREE.Group();
      pivot.position.set(sx * 0.88, 4.92, 0);
      pivot.add(mkSph(0.28, mJersey));
      const upper = mkCyl(0.24, 0.21, 1.05, mJersey); upper.position.y = -0.5; pivot.add(upper);
      const elbow = mkSph(0.20, mSkin); elbow.position.y = -1.0; pivot.add(elbow);
      const fore = mkCyl(0.19, 0.16, 0.95, mSkin); fore.position.y = -1.48; pivot.add(fore);
      const hand = mkSph(isGlove ? 0.34 : 0.21, isBatter ? mGloveW : (isGlove ? mLeather : mSkin));
      hand.position.y = -1.98; pivot.add(hand);
      g.add(pivot);
      return pivot;
    };
    const lArmPivot = makeArm(-1, isFielder ? true : false);
    const rArmPivot = makeArm(1, (!isBatter && !isFielder));

    let batPivot = null;
    if (isBatter) {
      // Mount bat DIRECTLY inside the right hand so the batter always grips the handle!
      batPivot = new THREE.Group();
      batPivot.position.set(0, -1.96, 0);
      const grip = mkCyl(0.08, 0.08, 1.05, mGrip); grip.position.y = 0.52; batPivot.add(grip);
      const barrel = mkCyl(0.15, 0.09, 2.25, mWood); barrel.position.y = 2.1; batPivot.add(barrel);
      rArmPivot.add(batPivot);
    }

    g.userData = { mJersey, mAccent, mCap, mPants, lArmPivot, rArmPivot, lLegPivot, rLegPivot, batPivot, pelvis, torso, chest, head, cap };
    return g;
  }

  function teamUni(team) {
    if (!team) return { jersey: '#888888', accent: '#222222', cap: '#222222', pants: '#F2F2EE', text: '#ffffff', stripe: null };
    return team.uni || { jersey: team.color, accent: team.color2, cap: team.color2, pants: '#F2F2EE', text: team.text || '#fff', stripe: null };
  }

  function applyTeamColors(rig, team) {
    if (!rig || !rig.userData || !rig.userData.mJersey) return;
    const u = teamUni(team);
    setHexLin(rig.userData.mJersey.color, u.jersey);
    setHexLin(rig.userData.mAccent.color, u.accent);
    if (rig.userData.mCap) setHexLin(rig.userData.mCap.color, u.cap);
    if (rig.userData.mPants) setHexLin(rig.userData.mPants.color, u.pants);
  }

  // ------------------------------------------------------------ init
  RT.init = function (canvas) {
    const THREE = root.THREE;
    if (!THREE) return false;
    try {
      RT.THREE = THREE;
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      renderer.setSize(W, H, false);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.96;
      RT.renderer = renderer;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x131b2b);
      scene.fog = new THREE.FogExp2(0x131b2b, 0.00028);
      RT.scene = scene;

      // Keep skyDome null in enclosed Taipei Dome mode (no outdoor clouds/mountains!)
      RT.skyDome = null;
      RT.horizon = null;

      const fov = (2 * Math.atan(H / (2 * 1500)) * 180) / Math.PI;
      const camera = new THREE.PerspectiveCamera(fov, W / H, 1.0, 1800);
      RT.camera = camera;

      // Indoor Taipei Dome overhead stadium lighting rig (bright crisp 6000K broadcast look!)
      const hemi = new THREE.HemisphereLight(0xf0f6ff, 0x265e32, 0.85);
      scene.add(hemi);

      const key = new THREE.DirectionalLight(0xffffff, 1.25);
      key.position.set(-95, 210, 120);
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.camera.near = 20; key.shadow.camera.far = 680;
      const sc = 125;
      key.shadow.camera.left = -sc; key.shadow.camera.right = sc;
      key.shadow.camera.top = sc; key.shadow.camera.bottom = -sc;
      key.shadow.bias = -0.00045;
      scene.add(key);

      const fill1 = new THREE.DirectionalLight(0xdceaff, 0.55);
      fill1.position.set(140, 180, 100);
      scene.add(fill1);

      const rim = new THREE.DirectionalLight(0xfff4e0, 0.45);
      rim.position.set(0, 145, 310);
      scene.add(rim);

      RT.lights = { hemi, key, fill1, rim };
      RT.beams = [];

      // Indoor Taipei Dome lighting moods (supports both new bright/warm/show and legacy day/dusk/night)
      const TOD_PRESETS = {
        bright: {
          exp: 1.02, fog: 0x1a2436, fogD: 0.00024,
          hemiSky: 0xf4f8ff, hemiGnd: 0x266232, hemiI: 0.88,
          keyCol: 0xffffff, keyI: 1.25, keyPos: [-95, 210, 120],
          fillCol: 0xdceaff, fillI: 0.58, rimCol: 0xfff8eb, rimI: 0.48,
          wallEm: 0x282828, crowdEm: 0x18181c, roofCol: 0xdce3ec, ledCol: 0xffffff,
        },
        warm: {
          exp: 0.96, fog: 0x1f1e2c, fogD: 0.00028,
          hemiSky: 0xffeed6, hemiGnd: 0x28542a, hemiI: 0.72,
          keyCol: 0xffe4bd, keyI: 1.32, keyPos: [110, 195, 130],
          fillCol: 0xd2e0f8, fillI: 0.46, rimCol: 0xffd29a, rimI: 0.56,
          wallEm: 0x343028, crowdEm: 0x1a1816, roofCol: 0xc8c2bc, ledCol: 0xfff0d4,
        },
        show: {
          exp: 0.86, fog: 0x0a1020, fogD: 0.00038,
          hemiSky: 0x8cb4ff, hemiGnd: 0x15361e, hemiI: 0.46,
          keyCol: 0xffffff, keyI: 1.65, keyPos: [0, 220, 60],
          fillCol: 0x6c96df, fillI: 0.34, rimCol: 0xffd740, rimI: 0.52,
          wallEm: 0x525252, crowdEm: 0x0d0e14, roofCol: 0x5c687c, ledCol: 0x90d0ff,
        },
      };
      const LEGACY_MAP = { day: 'bright', dusk: 'warm', night: 'show' };
      RT.tod = 'bright';
      RT.setTimeOfDay = function (mode) {
        const keyMode = LEGACY_MAP[mode] || mode;
        const P = TOD_PRESETS[keyMode] || TOD_PRESETS.bright;
        RT.tod = keyMode;
        renderer.toneMappingExposure = P.exp;
        scene.background.setHex(P.fog);
        scene.fog.color.setHex(P.fog);
        scene.fog.density = P.fogD;
        hemi.color.setHex(P.hemiSky); hemi.groundColor.setHex(P.hemiGnd); hemi.intensity = P.hemiI;
        key.color.setHex(P.keyCol); key.intensity = P.keyI; key.position.set(...P.keyPos);
        fill1.color.setHex(P.fillCol); fill1.intensity = P.fillI;
        rim.color.setHex(P.rimCol); rim.intensity = P.rimI;
        if (RT.wallMat) RT.wallMat.emissive.setHex(P.wallEm);
        if (RT.crowdMat) RT.crowdMat.emissive.setHex(P.crowdEm);
        if (RT.roofMat) RT.roofMat.color.setHex(P.roofCol);
        if (RT.ledMats) RT.ledMats.forEach(m => m.color.setHex(P.ledCol));
      };

      const stadiumGroup = new THREE.Group();
      RT.stadiumGroup = stadiumGroup;
      scene.add(stadiumGroup);

      const maxAniso = renderer.capabilities.getMaxAnisotropy ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
      const tField = new THREE.CanvasTexture(makeFieldCanvas()); tField.encoding = THREE.sRGBEncoding; tField.anisotropy = maxAniso; tField.flipY = false;
      const tCrowd = new THREE.CanvasTexture(makeCrowdCanvas()); tCrowd.encoding = THREE.sRGBEncoding; tCrowd.wrapS = tCrowd.wrapT = THREE.RepeatWrapping;
      const tWall = new THREE.CanvasTexture(makeAdWallCanvas()); tWall.encoding = THREE.sRGBEncoding; tWall.wrapS = THREE.RepeatWrapping;
      const tRibbon = new THREE.CanvasTexture(makeRibbonCanvas()); tRibbon.encoding = THREE.sRGBEncoding; tRibbon.wrapS = THREE.RepeatWrapping;
      const tBall = new THREE.CanvasTexture(makeBaseballCanvas()); tBall.encoding = THREE.sRGBEncoding;

      const tFieldBump = new THREE.CanvasTexture(makeFieldBumpCanvas());
      tFieldBump.wrapS = tFieldBump.wrapT = THREE.RepeatWrapping;
      tFieldBump.repeat.set(8, 5);
      const tFieldRough = new THREE.CanvasTexture(makeFieldRoughCanvas());
      tFieldRough.flipY = false;
      const fieldMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(860, 490),
        new THREE.MeshStandardMaterial({ map: tField, bumpMap: tFieldBump, bumpScale: 0.34, roughnessMap: tFieldRough, roughness: 0.96, metalness: 0.0 })
      );
      RT.tRibbon = tRibbon;
      fieldMesh.rotation.x = -Math.PI / 2;
      fieldMesh.position.set(0, 0, 185);
      fieldMesh.receiveShadow = true;
      stadiumGroup.add(fieldMesh);

      const moundMat = new THREE.MeshStandardMaterial({ roughness: 0.95 });
      setHexLin(moundMat.color, '#925629');
      const mound = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 10.2, 0.85, 28), moundMat);
      mound.position.set(0, 0.42, 59); mound.receiveShadow = true;
      stadiumGroup.add(mound);

      const rubber = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.14, 0.5), new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.5 }));
      rubber.position.set(0, 0.86, 60.5); stadiumGroup.add(rubber);

      for (let i = 1; i <= 3; i++) {
        const B = E.BASES[i];
        const bm = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.25, 1.8), new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.55 }));
        bm.position.set(tx(B.x), 0.12, B.z); bm.rotation.y = Math.PI / 4;
        bm.castShadow = true; bm.receiveShadow = true;
        stadiumGroup.add(bm);
      }

      const fDist = a => E.fenceDist(Math.min(45, Math.abs(a)));
      // Matte dark-navy Taipei Dome outfield wall (low glare so batter sees the ball clearly!)
      const wallMat = new THREE.MeshStandardMaterial({ map: tWall, emissiveMap: tWall, emissive: new THREE.Color(0x0c0c10), roughness: 0.88, side: THREE.DoubleSide });
      RT.wallMat = wallMat;
      const wallM = new THREE.Mesh(makeRibbonGeo(THREE, -46, 46, fDist, fDist, 0, E.FENCE_H, 48, 2), wallMat);
      wallM.receiveShadow = true; stadiumGroup.add(wallM);

      // Authentic 3D Wall Distance Markers: 334 (LF), 400 (CF), 334 (RF) — single instance, never duplicated!
      [[-41, '334'], [0, '400'], [41, '334']].forEach(([ang, lbl]) => {
        const sc = document.createElement('canvas'); sc.width = 128; sc.height = 64;
        const sg = sc.getContext('2d');
        sg.fillStyle = '#050c18'; sg.fillRect(0, 0, 128, 64);
        sg.strokeStyle = '#ffd600'; sg.lineWidth = 6; sg.strokeRect(3, 3, 122, 58);
        sg.fillStyle = '#ffe082'; sg.font = '900 38px sans-serif';
        sg.textAlign = 'center'; sg.textBaseline = 'middle'; sg.fillText(lbl, 64, 34);
        const stex = new THREE.CanvasTexture(sc); stex.encoding = THREE.sRGBEncoding;
        const d = fDist(ang) - 0.8;
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(16, 8), new THREE.MeshBasicMaterial({ map: stex }));
        sign.position.set(tx(d * Math.sin(ang * DEG)), 6.0, d * Math.cos(ang * DEG));
        sign.lookAt(0, 6.0, 0);
        stadiumGroup.add(sign);
      });

      // MASSIVE PITCH-DARK MATTE BATTER'S EYE (深色打者之眼) behind CF pitcher & release point!
      // Spans -15°..+15° (~215 ft wide), y = 0..40 ft, zero emissive, zero glare!
      const eyeMat = new THREE.MeshStandardMaterial({ color: 0x050e09, roughness: 0.99, metalness: 0.0, side: THREE.DoubleSide });
      const eyePanel = new THREE.Mesh(makeRibbonGeo(THREE, -15, 15, a => fDist(a) + 2, a => fDist(a) + 2, 0, 40, 24, 1), eyeMat);
      stadiumGroup.add(eyePanel);
      // Subtle top fascia frame, dark structural mullions & recessed TV camera booth slit on Batter's Eye
      const eyeTrimMat = new THREE.MeshStandardMaterial({ color: 0x16221c, roughness: 0.9, side: THREE.DoubleSide });
      stadiumGroup.add(new THREE.Mesh(makeRibbonGeo(THREE, -15.4, 15.4, a => fDist(a) + 1.5, a => fDist(a) + 1.5, 40, 41.4, 24, 1), eyeTrimMat));
      [-10, -5, 0, 5, 10].forEach(ang => {
        const d = fDist(ang) + 1.6;
        const mul = new THREE.Mesh(new THREE.BoxGeometry(0.9, 40, 0.9), eyeTrimMat);
        mul.position.set(tx(d * Math.sin(ang * DEG)), 20, d * Math.cos(ang * DEG));
        stadiumGroup.add(mul);
      });
      const camSlit = new THREE.Mesh(new THREE.BoxGeometry(16, 2.8, 1.2), new THREE.MeshStandardMaterial({ color: 0x030605, roughness: 0.8 }));
      camSlit.position.set(0, 36.5, fDist(0) + 1.2); stadiumGroup.add(camSlit);

      const crowdMat = new THREE.MeshStandardMaterial({ map: tCrowd, emissiveMap: tCrowd, emissive: new THREE.Color(0x0a0c10), roughness: 0.95, side: THREE.DoubleSide });
      RT.crowdMat = crowdMat;

      // 4-Tier Authentic Taipei Dome Monochrome Mosaic Seating Bowl (B1 + L2 Suites + L3/L4 + L5 Balcony)
      stadiumGroup.add(new THREE.Mesh(makeRibbonGeo(THREE, -180, -15, a => fDist(a) + 8, a => fDist(a) + 46, 10, 34, 48, 4), crowdMat));
      stadiumGroup.add(new THREE.Mesh(makeRibbonGeo(THREE, 15, 180, a => fDist(a) + 8, a => fDist(a) + 46, 10, 34, 48, 4), crowdMat));
      // Scrolling LED ribbon split cleanly outside Batter's Eye so zero glare sits behind pitcher!
      const ribMat = new THREE.MeshBasicMaterial({ map: tRibbon, side: THREE.DoubleSide });
      stadiumGroup.add(new THREE.Mesh(makeRibbonGeo(THREE, -180, -15, a => fDist(a) + 46, a => fDist(a) + 48, 34, 39, 48, 3), ribMat));
      stadiumGroup.add(new THREE.Mesh(makeRibbonGeo(THREE, 15, 180, a => fDist(a) + 46, a => fDist(a) + 48, 34, 39, 48, 3), ribMat));
      // Glass VIP Suite Concourse Ring (L2, y = 39..49)
      const tSuites = new THREE.CanvasTexture(makeSuiteGlassCanvas());
      tSuites.encoding = THREE.sRGBEncoding; tSuites.wrapS = THREE.RepeatWrapping;
      stadiumGroup.add(new THREE.Mesh(
        makeRibbonGeo(THREE, -180, 180, a => fDist(a) + 48, a => fDist(a) + 52, 39, 49, 96, 6),
        new THREE.MeshStandardMaterial({ map: tSuites, emissiveMap: tSuites, emissive: new THREE.Color(0x3a3226), roughness: 0.35, metalness: 0.5, side: THREE.DoubleSide })
      ));
      // Upper monochrome mosaic seating bowl L3-L4 (y = 49..68) + steep L5 upper balcony (y = 68..82)
      stadiumGroup.add(new THREE.Mesh(makeRibbonGeo(THREE, -180, 180, a => fDist(a) + 52, a => fDist(a) + 86, 49, 68, 96, 10), crowdMat));
      stadiumGroup.add(new THREE.Mesh(makeRibbonGeo(THREE, -180, 180, a => fDist(a) + 86, a => fDist(a) + 106, 68, 82, 96, 10), crowdMat));
      // Sleek silver-white concrete fascia decks
      const fasciaMat = new THREE.MeshStandardMaterial({ color: 0x455264, roughness: 0.68, side: THREE.DoubleSide });
      stadiumGroup.add(new THREE.Mesh(makeRibbonGeo(THREE, -180, 180, a => fDist(a) + 51, a => fDist(a) + 53, 48, 49.6, 96, 1), fasciaMat));
      stadiumGroup.add(new THREE.Mesh(makeRibbonGeo(THREE, -180, 180, a => fDist(a) + 85, a => fDist(a) + 87.5, 67, 68.8, 96, 1), fasciaMat));
      stadiumGroup.add(new THREE.Mesh(makeRibbonGeo(THREE, -180, 180, a => fDist(a) + 105, a => fDist(a) + 108, 81, 84, 96, 1), fasciaMat));

      // Real Low-Slung Asymmetric Vaulted Silver-White Taipei Dome Space-Frame Roof
      const tRoof = new THREE.CanvasTexture(makeDomeRoofCanvas());
      tRoof.encoding = THREE.sRGBEncoding; tRoof.wrapS = tRoof.wrapT = THREE.RepeatWrapping;
      tRoof.repeat.set(5, 4);
      const roofMat = new THREE.MeshStandardMaterial({ map: tRoof, color: 0xe6edf4, roughness: 0.54, metalness: 0.28, side: THREE.BackSide });
      RT.roofMat = roofMat;
      const domeRoof = new THREE.Mesh(new THREE.SphereGeometry(1, 56, 26, 0, Math.PI * 2, 0, Math.PI * 0.50), roofMat);
      domeRoof.scale.set(530, 106, 420);
      domeRoof.position.set(0, 62, 115);
      stadiumGroup.add(domeRoof);

      // 8 Dramatic Curved 3D Steel Arch Trusses across the vaulted dome interior
      const trussMat = new THREE.MeshStandardMaterial({ color: 0x8695a8, metalness: 0.72, roughness: 0.28 });
      [-150, -80, -10, 60, 130, 200, 270, 340].forEach(zPos => {
        const dz = zPos - 115;
        const frac = Math.sqrt(Math.max(0.08, 1 - (dz / 420) * (dz / 420)));
        const arch = new THREE.Mesh(new THREE.TorusGeometry(1, 0.011, 8, 56, Math.PI), trussMat);
        arch.position.set(0, 62, zPos);
        arch.scale.set(520 * frac, 104 * frac, 1);
        stadiumGroup.add(arch);
      });

      // 2 Iconic Suspended Elliptical Catwalk Rings + Linear White LED Light Bars!
      const catMat = new THREE.MeshStandardMaterial({ color: 0x3f4a5c, metalness: 0.65, roughness: 0.4 });
      RT.ledMats = [];
      [[270, 220, 138, 1.5], [355, 290, 122, 1.2]].forEach(([rx, rz, ry, tube]) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1, tube / rx, 8, 64), catMat);
        ring.rotation.x = Math.PI / 2;
        ring.scale.set(rx, rz, 1);
        ring.position.set(0, ry, 135);
        stadiumGroup.add(ring);
        const ledRing = new THREE.Mesh(new THREE.TorusGeometry(1, (tube * 0.55) / rx, 6, 64), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        RT.ledMats.push(ledRing.material);
        ledRing.rotation.x = Math.PI / 2;
        ledRing.scale.set(rx - 3, rz - 3, 1);
        ledRing.position.set(0, ry - 2.0, 135);
        stadiumGroup.add(ledRing);
      });

      // Additional linear roof floodlight pods hugging the elliptical catwalk
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        const lx = Math.cos(ang) * 295, lz = 135 + Math.sin(ang) * 245;
        const lMat = new THREE.MeshBasicMaterial({ color: 0xf6f9ff });
        RT.ledMats.push(lMat);
        const bank = new THREE.Mesh(new THREE.BoxGeometry(28, 3.2, 6.2), lMat);
        bank.position.set(lx, 128, lz); bank.lookAt(0, 0, 110);
        stadiumGroup.add(bank);
      }

      // Indoor yellow foul poles rising cleanly from LF/RF corners
      [-45, 45].forEach(ang => {
        const d = E.fenceDist(45);
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 78, 10), new THREE.MeshStandardMaterial({ color: 0xffd600, emissive: 0x443600, roughness: 0.35 }));
        p.position.set(tx(d * Math.sin(ang * DEG)), 39, d * Math.cos(ang * DEG)); stadiumGroup.add(p);
      });

      // Curved Dark Padded Backstop Wall behind home plate
      const backstopMat = new THREE.MeshStandardMaterial({ color: 0x0b121c, roughness: 0.85, side: THREE.DoubleSide });
      stadiumGroup.add(new THREE.Mesh(makeRibbonGeo(THREE, -180, -135, 36, 36, 0, 12, 12, 1), backstopMat));
      stadiumGroup.add(new THREE.Mesh(makeRibbonGeo(THREE, 135, 180, 36, 36, 0, 12, 12, 1), backstopMat));

      // Refined 3D Sunken Dugouts with Dark Safety Railings cleanly OUTSIDE 1B & 3B foul lines
      const dugoutMat = new THREE.MeshStandardMaterial({ color: 0x161d2b, roughness: 0.6, metalness: 0.2 });
      const dugoutRoofMat = new THREE.MeshStandardMaterial({ color: 0x0b101b, roughness: 0.5, metalness: 0.4 });
      const railMat = new THREE.MeshStandardMaterial({ color: 0x8b95a5, metalness: 0.7, roughness: 0.3 });
      [-1, 1].forEach(side => {
        const dx = tx(side * 96), dz = 32;
        const dug = new THREE.Mesh(new THREE.BoxGeometry(10, 7.5, 58), dugoutMat);
        dug.position.set(dx, 3.75, dz); dug.rotation.y = -side * Math.PI * 0.25;
        dug.castShadow = true; dug.receiveShadow = true; stadiumGroup.add(dug);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(12.5, 1.2, 60), dugoutRoofMat);
        roof.position.set(dx, 7.8, dz); roof.rotation.y = -side * Math.PI * 0.25;
        stadiumGroup.add(roof);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.2, 58), railMat);
        rail.position.set(tx(side * 90), 2.4, dz); rail.rotation.y = -side * Math.PI * 0.25;
        stadiumGroup.add(rail);
      });

      // Iconic Ultra-Wide Taipei Dome CF Scoreboard mounted CLEANLY ABOVE the pitch-dark Batter's Eye (y = 42..70)!
      const jcv = document.createElement('canvas'); jcv.width = 640; jcv.height = 192;
      RT.jumboCtx = jcv.getContext('2d');
      RT.jumboTex = new THREE.CanvasTexture(jcv); RT.jumboTex.encoding = THREE.sRGBEncoding;
      RT.jumboKey = '';
      const jFrame = new THREE.Mesh(new THREE.BoxGeometry(172, 30, 5), new THREE.MeshStandardMaterial({ color: 0x090e1a, metalness: 0.5, roughness: 0.4 }));
      jFrame.position.set(0, 56, 420); stadiumGroup.add(jFrame);
      const jScreen = new THREE.Mesh(new THREE.PlaneGeometry(166, 26), new THREE.MeshBasicMaterial({ map: RT.jumboTex, side: THREE.DoubleSide }));
      jScreen.position.set(0, 56, 417.2); jScreen.rotation.y = Math.PI; stadiumGroup.add(jScreen);
      // Flanking wing LED boards
      const tSide = new THREE.CanvasTexture(makeSideBoardCanvas('#0a1a36', '#050e20')); tSide.encoding = THREE.sRGBEncoding;
      [-122, 122].forEach(sx => {
        const wFrame = new THREE.Mesh(new THREE.BoxGeometry(58, 26, 4), new THREE.MeshStandardMaterial({ color: 0x090e1a, metalness: 0.5, roughness: 0.4 }));
        wFrame.position.set(sx, 55, 406); wFrame.rotation.y = sx > 0 ? -0.22 : 0.22; stadiumGroup.add(wFrame);
        const wScr = new THREE.Mesh(new THREE.PlaneGeometry(52, 22), new THREE.MeshBasicMaterial({ map: tSide, side: THREE.DoubleSide }));
        wScr.position.set(sx, 55, 403.6); wScr.rotation.y = Math.PI + (sx > 0 ? -0.22 : 0.22); stadiumGroup.add(wScr);
      });

      // Catcher's mitt
      const mittMat = new THREE.MeshStandardMaterial({ roughness: 0.52 });
      setHexLin(mittMat.color, '#5c2f12');
      const mitt = new THREE.Mesh(new THREE.SphereGeometry(0.40, 16, 12), mittMat);
      mitt.castShadow = true; scene.add(mitt); RT.mitt = mitt;

      // High-contrast self-lit pearl-white baseball + crisp comet trail!
      const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, map: tBall, emissive: 0x888888, emissiveMap: tBall, roughness: 0.22 }));
      ballMesh.castShadow = true; ballMesh.visible = false;
      scene.add(ballMesh); RT.ballMesh = ballMesh;

      RT.trailPool = [];
      for (let i = 0; i < 12; i++) {
        const tm = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })
        );
        tm.visible = false; scene.add(tm); RT.trailPool.push(tm);
      }

      // Procedural PBR pitcher & batter
      RT.pitcher = makeHumanRig(THREE, '#F2C200', '#151515', false);
      RT.pitcher.position.set(0, 0.83, 60.5); scene.add(RT.pitcher);

      RT.batter = makeHumanRig(THREE, '#F37021', '#0F4D3A', true);
      RT.batter.position.set(tx(-3.05), 0, 0.65); scene.add(RT.batter);

      // Fielder / runner pool (upgraded with stirrups, gloves & +Z forward facing!)
      RT.fieldPool = [];
      for (let i = 0; i < 18; i++) {
        const rig = makeHumanRig(THREE, '#ffffff', '#222222', false, true);
        rig.scale.set(1.38, 1.38, 1.38); rig.visible = false;
        scene.add(rig); RT.fieldPool.push(rig);
      }

      // Fly-ball landing ring
      const ringGeo = new THREE.RingGeometry(8, 11, 28);
      const landRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffd740, side: THREE.DoubleSide, transparent: true, opacity: 0.78 }));
      landRing.rotation.x = -Math.PI / 2; landRing.position.y = 0.25; landRing.visible = false;
      scene.add(landRing); RT.landRing = landRing;

      // Zero-404 manifest-driven optional .glb loader WITH full AnimationMixer mocap support
      RT.mixers = {};
      function fitGLB(model, targetH) {
        model.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3(); box.getSize(size);
        const s = size.y > 0.001 ? targetH / size.y : 1;
        model.scale.setScalar(s);
        model.updateMatrixWorld(true);
        const box2 = new THREE.Box3().setFromObject(model);
        model.position.y -= box2.min.y;
        model.traverse(o => {
          if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
            // DoubleSide ensures mirrored left-handed characters (scale.x = -1) never turn inside-out!
            if (o.material) {
              const mats = Array.isArray(o.material) ? o.material : [o.material];
              mats.forEach(m => { m.side = THREE.DoubleSide; });
            }
          }
        });
        return model;
      }
      RT._tint = tintCharacter;
      // Full 360° wrapped Home/Away CPBL Baseball Jersey CanvasTexture (thetaStart = -PI/2 -> u=0.25 front, u=0.75 back!)
      const jerseyTexCache = {};
      function getFullJerseyTex(team, numStr) {
        const u = teamUni(team);
        const sideTag = team.side === 1 ? 'H' : 'A';
        const key = `${team.id}_${sideTag}_${numStr || '0'}`;
        if (jerseyTexCache[key]) return jerseyTexCache[key];
        const c = document.createElement('canvas'); c.width = 512; c.height = 256;
        const g = c.getContext('2d');
        g.fillStyle = u.jersey; g.fillRect(0, 0, 512, 256);
        // Optional authentic home pinstripes!
        if (u.stripe) {
          g.fillStyle = u.stripe;
          g.globalAlpha = 0.28;
          for (let sx = 0; sx < 512; sx += 16) g.fillRect(sx, 0, 2.2, 256);
          g.globalAlpha = 1.0;
        }
        // Subtle woven mesh cloth grain
        for (let i = 0; i < 3200; i++) {
          g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.05)';
          g.fillRect(Math.random() * 512, Math.random() * 256, 2, 2);
        }
        // Collar V-neck trim at top
        g.fillStyle = u.accent; g.fillRect(0, 0, 512, 18);
        g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(0, 18, 512, 3);
        // FRONT (centered at x = 128 -> u = 0.25)
        g.fillStyle = u.accent; g.fillRect(124, 18, 8, 238);
        g.fillStyle = 'rgba(255,255,255,0.65)'; g.fillRect(121, 18, 2, 238); g.fillRect(133, 18, 2, 238);
        // Tiny shirt buttons
        g.fillStyle = '#f4f4f4';
        for (let by = 44; by < 220; by += 36) { g.beginPath(); g.arc(128, by, 3, 0, Math.PI * 2); g.fill(); }
        const lightJersey = u.jersey.toUpperCase() === '#F5F6F8' || u.jersey.toUpperCase() === '#F2C200';
        g.fillStyle = u.text || '#ffffff';
        g.strokeStyle = lightJersey ? 'rgba(0,0,0,0.16)' : 'rgba(0,0,0,0.42)';
        g.lineWidth = lightJersey ? 3 : 5;
        g.font = '900 46px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.strokeText(team.abbr, 128, 96); g.fillText(team.abbr, 128, 96);
        // BACK (centered at x = 384 -> u = 0.75)
        const num = numStr || (team.id === 'brothers' ? '46' : team.id === 'lions' ? '24' : team.id === 'monkeys' ? '39' : team.id === 'guardians' ? '18' : team.id === 'dragons' ? '4' : '9');
        g.font = '800 26px sans-serif';
        g.strokeText(team.abbr, 384, 58); g.fillText(team.abbr, 384, 58);
        g.font = '900 94px sans-serif';
        g.strokeText(num, 384, 144); g.fillText(num, 384, 144);

        const tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding;
        jerseyTexCache[key] = tex;
        return tex;
      }

      // Painted sculpted human face CanvasTexture (SphereGeometry thetaStart = -PI/2 -> u=0.25 is +Z front!)
      let faceTexCache = null;
      function getFaceTex() {
        if (faceTexCache) return faceTexCache;
        const c = document.createElement('canvas'); c.width = 256; c.height = 128;
        const g = c.getContext('2d');
        // Warm realistic skin base
        const sk = g.createLinearGradient(0, 0, 0, 128);
        sk.addColorStop(0, '#c88c65'); sk.addColorStop(0.55, '#d19872'); sk.addColorStop(1, '#ae7451');
        g.fillStyle = sk; g.fillRect(0, 0, 256, 128);
        // Short dark athletic hair around back, top, and sideburns (front center = x: 64)
        g.fillStyle = '#1b1615';
        g.fillRect(0, 0, 256, 36);
        g.fillRect(108, 20, 148, 74); // back of head
        g.fillRect(0, 20, 22, 68);    // right sideburn edge
        g.fillRect(104, 34, 10, 32);  // left sideburn
        g.fillRect(18, 34, 10, 32);   // right sideburn
        // Eyebrows (centered around x = 64)
        g.fillStyle = '#201815';
        g.fillRect(46, 51, 13, 3.5);
        g.fillRect(69, 51, 13, 3.5);
        // Eyes (sclera + dark iris + catchlight)
        [52.5, 75.5].forEach(ex => {
          g.fillStyle = '#f5f2ee'; g.beginPath(); g.ellipse(ex, 60, 5.5, 3.2, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#1c1410'; g.beginPath(); g.arc(ex, 60, 2.7, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#ffffff'; g.beginPath(); g.arc(ex + 1, 59, 0.9, 0, Math.PI * 2); g.fill();
        });
        // Subtle nose shading & nostrils
        g.fillStyle = 'rgba(110,60,35,0.28)';
        g.beginPath(); g.ellipse(64, 71, 4.5, 6, 0, 0, Math.PI * 2); g.fill();
        // Determined athletic mouth & chin shadow
        g.strokeStyle = '#7e4834'; g.lineWidth = 2.4;
        g.beginPath(); g.moveTo(56, 84); g.quadraticCurveTo(64, 86, 72, 84); g.stroke();
        g.fillStyle = 'rgba(90,50,30,0.18)'; g.fillRect(58, 90, 12, 3);

        const tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding;
        faceTexCache = tex;
        return tex;
      }

      // Full Sculpted CPBL Baseball Uniform & Human Body skinned DIRECTLY onto Mixamo's real mocap bones!
      // Automatically hides featureless robot X-Bot SkinnedMeshes while keeping textured models (like Remy) intact.
      function attachBaseballGear(model, role) {
        model.updateMatrixWorld(true);
        let hasTexturedMesh = false;
        model.traverse(o => {
          if (o.isSkinnedMesh && o.material) {
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            if (mats.some(m => m && m.map)) hasTexturedMesh = true;
          }
        });
        // Hide raw X-Bot / Y-Bot robot shells so our sculpted baseball uniform replaces them cleanly!
        if (!hasTexturedMesh) {
          model.traverse(o => { if (o.isSkinnedMesh) o.visible = false; });
        }

        const gearRefs = {
          hasTexturedMesh,
          capMats: [],
          jerseyMats: [],
          accentMats: [],
          pantsMats: [],
          torsoMat: null,
          heldBall: null,
          lastKey: '',
        };
        const scaleInv = bone => {
          const v = new THREE.Vector3(); bone.getWorldScale(v);
          return v.y > 0.001 ? 1 / v.y : 1;
        };

        const DS = THREE.DoubleSide;
        const mSkin = new THREE.MeshStandardMaterial({ roughness: 0.58, metalness: 0.02, side: DS });
        setHexLin(mSkin.color, '#c98e68');
        const mPants = new THREE.MeshStandardMaterial({ color: 0xe6e6e0, roughness: 0.82, metalness: 0.0, side: DS });
        const mCleat = new THREE.MeshStandardMaterial({ color: 0x141519, roughness: 0.36, metalness: 0.1, side: DS });
        const mSole = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.6, side: DS });
        const mBelt = new THREE.MeshStandardMaterial({ color: 0x16161a, roughness: 0.42, metalness: 0.1, side: DS });
        const mBuckle = new THREE.MeshStandardMaterial({ color: 0xd8dde4, roughness: 0.22, metalness: 0.85, side: DS });
        const mGloveW = new THREE.MeshStandardMaterial({ color: 0xf0f0ec, roughness: 0.55, side: DS });
        const mLeather = new THREE.MeshStandardMaterial({ roughness: 0.52, side: DS });
        setHexLin(mLeather.color, '#5c2f12');
        const mJersey = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.02, side: DS });
        const mAccent = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.04, side: DS });
        const mCap = new THREE.MeshStandardMaterial({ roughness: role === 'batter' ? 0.14 : 0.92, metalness: role === 'batter' ? 0.22 : 0.0, side: DS });
        const mTorso = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.02, side: DS });
        setHexLin(mJersey.color, '#F37021');
        setHexLin(mAccent.color, '#0F4D3A');
        setHexLin(mCap.color, '#0F4D3A');
        gearRefs.jerseyMats.push(mJersey);
        gearRefs.accentMats.push(mAccent);
        gearRefs.capMats.push(mCap);
        gearRefs.pantsMats.push(mPants);
        gearRefs.torsoMat = mTorso;

        const UP = new THREE.Vector3(0, 1, 0);
        // Orients a tapered limb segment smoothly from bone origin to childBone (in bone-local units!)
        function addLimb(bone, child, rProx, rDist, mat, fracStart, fracEnd, capProx, capDist) {
          if (!bone || !child) return null;
          const v = child.position.clone();
          const fullL = v.length();
          if (fullL < 1e-4) return null;
          const inv = scaleInv(bone);
          const f0 = fracStart || 0, f1 = fracEnd != null ? fracEnd : 1;
          const segL = fullL * (f1 - f0);
          const dir = v.clone().normalize();
          const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rDist * inv, rProx * inv, segL, 14), mat);
          mesh.quaternion.setFromUnitVectors(UP, dir);
          mesh.position.copy(v).multiplyScalar((f0 + f1) * 0.5);
          mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.noTint = true;
          bone.add(mesh);
          if (capProx) {
            const sp = new THREE.Mesh(new THREE.SphereGeometry(rProx * inv * 1.01, 12, 10), mat);
            sp.position.copy(v).multiplyScalar(f0);
            sp.castShadow = true; sp.userData.noTint = true; bone.add(sp);
          }
          if (capDist) {
            const sp2 = new THREE.Mesh(new THREE.SphereGeometry(rDist * inv * 1.01, 12, 10), mat);
            sp2.position.copy(v).multiplyScalar(f1);
            sp2.castShadow = true; sp2.userData.noTint = true; bone.add(sp2);
          }
          return mesh;
        }

        const bHips = findBone(model, /hips$/i);
        const bSp = findBone(model, /spine$/i);
        const bSp1 = findBone(model, /spine1$/i);
        const bSp2 = findBone(model, /spine2$/i);
        const bNeck = findBone(model, /neck$/i);
        const bHead = findBone(model, /head$/i);
        const bLSh = findBone(model, /leftshoulder$/i), bRSh = findBone(model, /rightshoulder$/i);
        const bLArm = findBone(model, /leftarm$/i), bRArm = findBone(model, /rightarm$/i);
        const bLFA = findBone(model, /leftforearm$/i), bRFA = findBone(model, /rightforearm$/i);
        const bLH = findBone(model, /lefthand$/i), bRH = findBone(model, /righthand$/i);
        const bLUL = findBone(model, /leftupleg$/i), bRUL = findBone(model, /rightupleg$/i);
        const bLL = findBone(model, /leftleg$/i), bRL = findBone(model, /rightleg$/i);
        const bLF = findBone(model, /leftfoot$/i), bRF = findBone(model, /rightfoot$/i);
        const bLT = findBone(model, /lefttoebase$/i), bRT = findBone(model, /righttoebase$/i);

        // Build full tailored human body + baseball uniform when replacing robot mannequin
        if (!hasTexturedMesh) {
          // 1. PELVIS (White baseball pants) + LEATHER BELT + BUCKLE
          if (bHips) {
            const inv = scaleInv(bHips);
            const pel = new THREE.Mesh(new THREE.SphereGeometry(0.46 * inv, 16, 12), mPants);
            pel.scale.set(1.16, 0.82, 0.82); pel.position.set(0, 0.02 * inv, 0);
            pel.castShadow = true; pel.receiveShadow = true; pel.userData.noTint = true; bHips.add(pel);
            const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.48 * inv, 0.47 * inv, 0.14 * inv, 18), mBelt);
            belt.scale.set(1.14, 1, 0.82); belt.position.set(0, 0.22 * inv, 0);
            belt.userData.noTint = true; bHips.add(belt);
            const buck = new THREE.Mesh(new THREE.BoxGeometry(0.15 * inv, 0.13 * inv, 0.05 * inv), mBuckle);
            buck.position.set(0, 0.22 * inv, 0.43 * inv); buck.userData.noTint = true; bHips.add(buck);
          }

          // 2. LOWER & UPPER TORSO (tailored 360° CPBL Jersey with team logo, buttons & back number!)
          if (bSp && bSp1) addLimb(bSp, bSp1, 0.44, 0.47, mJersey, 0, 1.08, true, false);
          const torsoBone = bSp1 || bSp2 || bSp;
          if (torsoBone) {
            const inv = scaleInv(torsoBone);
            // thetaStart = -PI/2 puts u=0.25 squarely on +Z (chest front) and u=0.75 on -Z (back number)!
            const jGeo = new THREE.CylinderGeometry(0.55 * inv, 0.46 * inv, 1.44 * inv, 28, 1, true, -Math.PI / 2, Math.PI * 2);
            const jMesh = new THREE.Mesh(jGeo, mTorso);
            jMesh.scale.set(1.14, 1, 0.74);
            jMesh.position.set(0, 0.42 * inv, 0);
            jMesh.castShadow = true; jMesh.receiveShadow = true; jMesh.userData.noTint = true;
            torsoBone.add(jMesh);
            // Smooth rounded upper chest / shoulders cap
            const ch = new THREE.Mesh(new THREE.SphereGeometry(0.56 * inv, 16, 12), mJersey);
            ch.scale.set(1.22, 0.46, 0.74); ch.position.set(0, 1.06 * inv, 0);
            ch.castShadow = true; ch.userData.noTint = true; torsoBone.add(ch);
          }
          if (bLSh && bLArm) addLimb(bLSh, bLArm, 0.24, 0.24, mJersey, 0, 1.0, false, true);
          if (bRSh && bRArm) addLimb(bRSh, bRArm, 0.24, 0.24, mJersey, 0, 1.0, false, true);

          // 3. ARMS: Jersey short sleeve -> team undershirt -> bare skin forearm -> wristband -> hands/gloves!
          [[bLArm, bLFA, bLH], [bRArm, bRFA, bRH]].forEach(([arm, fa, hand]) => {
            if (arm && fa) {
              addLimb(arm, fa, 0.24, 0.21, mJersey, 0, 0.58, true, false);    // jersey sleeve
              addLimb(arm, fa, 0.18, 0.16, mAccent, 0.55, 1.0, false, true);  // undershirt to elbow
            }
            if (fa && hand) {
              addLimb(fa, hand, 0.16, 0.125, mSkin, 0, 0.85, false, false);   // athletic forearm
              addLimb(fa, hand, 0.145, 0.145, mAccent, 0.84, 1.0, false, false); // wristband
            }
            if (hand) {
              const inv = scaleInv(hand);
              const hMat = role === 'batter' ? mGloveW : mSkin;
              const hm = new THREE.Mesh(new THREE.SphereGeometry(0.155 * inv, 10, 8), hMat);
              hm.scale.set(0.9, 1.25, 0.75); hm.position.set(0, 0.12 * inv, 0);
              hm.castShadow = true; hm.userData.noTint = true; hand.add(hm);
            }
          });

          // 4. LEGS: White baseball pants -> team stirrup socks -> cleats with white midsole!
          [[bLUL, bLL, bLF, bLT], [bRUL, bRL, bRF, bRT]].forEach(([ul, l, f, toe]) => {
            if (ul && l) addLimb(ul, l, 0.32, 0.23, mPants, 0, 1.02, true, true);
            if (l && f) {
              addLimb(l, f, 0.22, 0.18, mPants, 0, 0.56, false, false);       // knee-high baseball pants
              addLimb(l, f, 0.175, 0.135, mAccent, 0.54, 1.02, false, true);  // team stirrup socks
            }
            if (f) {
              const inv = scaleInv(f);
              if (toe && toe.position.length() > 1e-4) {
                addLimb(f, toe, 0.16, 0.13, mCleat, 0, 1.15, true, true);
                const v = toe.position.clone();
                const dir = v.clone().normalize();
                const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.135 * inv, 0.165 * inv, v.length() * 1.18, 12), mSole);
                sole.quaternion.setFromUnitVectors(UP, dir);
                sole.position.copy(v).multiplyScalar(0.55).add(new THREE.Vector3(0, -0.09 * inv, 0));
                sole.scale.set(1.0, 1.0, 0.42);
                sole.userData.noTint = true; f.add(sole);
              } else {
                const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.30 * inv, 0.19 * inv, 0.70 * inv), mCleat);
                shoe.position.set(0, -0.06 * inv, 0.18 * inv);
                shoe.castShadow = true; shoe.userData.noTint = true; f.add(shoe);
                const sole = new THREE.Mesh(new THREE.BoxGeometry(0.32 * inv, 0.055 * inv, 0.72 * inv), mSole);
                sole.position.set(0, -0.15 * inv, 0.18 * inv);
                sole.userData.noTint = true; f.add(sole);
              }
            }
          });

          // 5. NECK
          if (bNeck && bHead) addLimb(bNeck, bHead, 0.19, 0.18, mSkin, 0, 1.1, false, false);
        }

        // 6. SCULPTED HUMAN HEAD + PAINTED FACE + CAP (pitcher) / GLOSSY EARFLAP HELMET (batter)
        if (bHead) {
          const inv = scaleInv(bHead);
          const hg = new THREE.Group(); hg.userData.noTint = true;
          if (!hasTexturedMesh) {
            const mFace = new THREE.MeshStandardMaterial({ map: getFaceTex(), roughness: 0.58, metalness: 0.02, side: DS });
            // phiStart = 0 places u=0.25 (eyes/nose/mouth) straight on +Z face front!
            const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.40 * inv, 20, 16, 0, Math.PI * 2), mFace);
            headMesh.position.set(0, 0.34 * inv, 0.02 * inv);
            headMesh.scale.set(0.92, 1.08, 0.98);
            headMesh.castShadow = true; headMesh.userData.noTint = true; hg.add(headMesh);
            // 3D nose bridge & ears for real silhouette
            const nose = new THREE.Mesh(new THREE.SphereGeometry(0.065 * inv, 10, 8), mSkin);
            nose.position.set(0, 0.30 * inv, 0.40 * inv); nose.scale.set(0.8, 1.15, 1.1);
            nose.userData.noTint = true; hg.add(nose);
            [-0.37, 0.37].forEach(ex => {
              const ear = new THREE.Mesh(new THREE.SphereGeometry(0.08 * inv, 8, 8), mSkin);
              ear.position.set(ex * inv, 0.33 * inv, 0.0); ear.scale.set(0.55, 1.0, 0.78);
              ear.userData.noTint = true; hg.add(ear);
            });
          }
          // Baseball Cap (pitcher: matte cloth, higher perch) / Glossy Batting Helmet (batter: earflap)
          const crown = new THREE.Mesh(new THREE.SphereGeometry(0.44 * inv, 18, 14, 0, Math.PI * 2, 0, role === 'batter' ? Math.PI * 0.60 : Math.PI * 0.50), mCap);
          crown.position.set(0, (role === 'batter' ? 0.43 : 0.47) * inv, -0.01 * inv);
          crown.scale.set(1.0, 0.96, 1.04); crown.castShadow = true; crown.userData.noTint = true; hg.add(crown);
          const brim = new THREE.Mesh(new THREE.CylinderGeometry((role === 'batter' ? 0.32 : 0.35) * inv, (role === 'batter' ? 0.35 : 0.39) * inv, 0.05 * inv, 14, 1, false, -Math.PI * 0.45, Math.PI * 0.9), mCap);
          brim.position.set(0, (role === 'batter' ? 0.50 : 0.51) * inv, (role === 'batter' ? 0.35 : 0.38) * inv); brim.rotation.x = 0.08; brim.scale.set(1.0, 1, 1.18);
          brim.userData.noTint = true; hg.add(brim);
          const btn = new THREE.Mesh(new THREE.SphereGeometry(0.042 * inv, 8, 6), mJersey);
          btn.position.set(0, (role === 'batter' ? 0.84 : 0.88) * inv, -0.01 * inv); btn.userData.noTint = true; hg.add(btn);
          if (role === 'pitcher') {
            // Crisp white embroidered front cap logo patch
            const logoPatch = new THREE.Mesh(new THREE.BoxGeometry(0.20 * inv, 0.14 * inv, 0.04 * inv), mGloveW);
            logoPatch.position.set(0, 0.64 * inv, 0.40 * inv); logoPatch.userData.noTint = true; hg.add(logoPatch);
          }
          if (role === 'batter') {
            // Earflap protecting pitcher-facing side (left ear for RHB, auto-mirrored for LHB!)
            const flap = new THREE.Mesh(new THREE.SphereGeometry(0.19 * inv, 12, 10), mCap);
            flap.position.set(0.36 * inv, 0.32 * inv, 0.06 * inv); flap.scale.set(0.45, 1.12, 1.0);
            flap.userData.noTint = true; hg.add(flap);
          }
          bHead.add(hg);
        }

        // 7. PITCHER LEATHER GLOVE (LeftHand) & HELD STITCHED BASEBALL (RightHand)
        if (role === 'pitcher') {
          if (bLH) {
            const inv = scaleInv(bLH);
            const glove = new THREE.Mesh(new THREE.SphereGeometry(0.34 * inv, 14, 12), mLeather);
            glove.scale.set(0.95, 1.2, 0.72); glove.position.set(0, 0.18 * inv, 0.08 * inv);
            glove.castShadow = true; glove.userData.noTint = true; bLH.add(glove);
            const pkt = new THREE.Mesh(new THREE.SphereGeometry(0.20 * inv, 10, 8), new THREE.MeshStandardMaterial({ color: 0x261206, roughness: 0.8, side: DS }));
            pkt.position.set(0, 0.22 * inv, 0.24 * inv); pkt.userData.noTint = true; bLH.add(pkt);
          }
          if (bRH) {
            const inv = scaleInv(bRH);
            const hb = new THREE.Mesh(new THREE.SphereGeometry(0.15 * inv, 12, 10), new THREE.MeshStandardMaterial({ map: tBall, roughness: 0.28, side: DS }));
            hb.position.set(0, 0.16 * inv, 0.08 * inv); hb.userData.noTint = true;
            bRH.add(hb);
            gearRefs.heldBall = hb;
          }
        }
        return gearRefs;
      }

      RT._updateGear = function (wrapper, team, playerIdx, showHeldBall) {
        if (!wrapper || !wrapper.userData.gear) return;
        const gr = wrapper.userData.gear;
        if (gr.heldBall) gr.heldBall.visible = !!showHeldBall;
        const u = teamUni(team);
        const sideTag = team.side === 1 ? 'H' : 'A';
        const key = `${team.id}_${sideTag}_${playerIdx || 0}`;
        if (gr.lastKey === key) return;
        gr.lastKey = key;
        gr.capMats.forEach(m => setHexLin(m.color, u.cap));
        gr.jerseyMats.forEach(m => setHexLin(m.color, u.jersey));
        gr.accentMats.forEach(m => setHexLin(m.color, u.accent));
        if (gr.pantsMats) gr.pantsMats.forEach(m => setHexLin(m.color, u.pants));
        if (gr.torsoMat) {
          const numPool = ['1', '9', '24', '39', '46', '66', '74', '90', '98'];
          const numStr = numPool[(playerIdx || 0) % numPool.length];
          const tex = getFullJerseyTex(team, numStr);
          gr.torsoMat.map = tex;
          gr.torsoMat.needsUpdate = true;
        }
      };

      function tintCharacter(model, colorHex, color2Hex) {
        if (!model) return;
        // Skip tinting when our full custom uniform replaced the mannequin
        if (model.userData && model.userData.gear && !model.userData.gear.hasTexturedMesh) return;
        const c1 = new THREE.Color(); setHexLin(c1, colorHex);
        const c2 = color2Hex ? new THREE.Color() : null;
        if (c2) setHexLin(c2, color2Hex);
        model.traverse(o => {
          if (o.isMesh && o.material && !o.userData.noTint) {
            const isJoint = /joint/i.test(o.name || '');
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            mats.forEach(m => {
              if (!m.map && m.color) {
                m.color.copy(isJoint && c2 ? c2 : c1);
                if (m.roughness !== undefined) m.roughness = isJoint ? 0.5 : 0.65;
                if (m.metalness !== undefined) m.metalness = 0.05;
              }
            });
          }
        });
      }
      function attachBatToHand(model) {
        let handBone = null;
        model.traverse(o => {
          if (!handBone && o.isBone && /righthand$/i.test(o.name.replace(/[:_\s]/g, ''))) {
            handBone = o;
          }
        });
        if (!handBone) return;
        const batGroup = new THREE.Group();
        const mGrip = new THREE.MeshStandardMaterial({ color: 0x1a1a1d, roughness: 0.65 });
        const mWood = new THREE.MeshStandardMaterial({ color: 0xc9965c, roughness: 0.3 });
        // Scale bat relative to bone world scale so it looks like a 33-inch maple bat
        const wScale = new THREE.Vector3();
        model.updateMatrixWorld(true);
        handBone.getWorldScale(wScale);
        const inv = wScale.y > 0.001 ? 1 / wScale.y : 1;
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * inv, 0.08 * inv, 1.0 * inv, 10), mGrip);
        grip.position.y = 0.5 * inv; grip.userData.noTint = true;
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.15 * inv, 0.09 * inv, 2.2 * inv, 10), mWood);
        barrel.position.y = 2.0 * inv; barrel.userData.noTint = true;
        batGroup.add(grip); batGroup.add(barrel);
        handBone.add(batGroup);
      }
      function pickClip(clips, words) {
        if (!clips || !clips.length) return null;
        const low = c => (c.name || '').toLowerCase();
        for (const w of words) { const f = clips.find(c => low(c).includes(w)); if (f) return f; }
        return clips[0];
      }
      function findBone(model, regex) {
        let found = null;
        model.traverse(o => { if (!found && o.isBone && regex.test(o.name.replace(/[:_\s]/g, ''))) found = o; });
        return found;
      }
      function analyzePitchClip(model, mixer, action, clip) {
        const hips = findBone(model, /hips$/i);
        const rHand = findBone(model, /righthand$/i);
        if (!hips || !rHand || !clip) return { releaseU: 0.55, followEndU: 0.67, baseYaw: Math.PI, dur: 2.0 };
        const N = 80, hPos = [], rPos = [];
        const tmp = new THREE.Vector3();
        model.rotation.y = 0;
        action.paused = false;
        for (let i = 0; i <= N; i++) {
          action.time = (i / N) * clip.duration;
          mixer.update(0);
          model.updateMatrixWorld(true);
          hips.getWorldPosition(tmp); hPos.push(tmp.clone());
          rHand.getWorldPosition(tmp); rPos.push(tmp.clone());
        }
        action.time = 0; mixer.update(0); action.paused = true;
        // 1. Find maximum horizontal hips stride from rubber (unambiguous true throwing direction!)
        let maxStrideI = 1, maxStrideDist = 0;
        for (let i = 1; i <= N; i++) {
          const d = Math.hypot(hPos[i].x - hPos[0].x, hPos[i].z - hPos[0].z);
          if (d > maxStrideDist) { maxStrideDist = d; maxStrideI = i; }
        }
        let dir;
        if (maxStrideDist > 0.35) {
          dir = new THREE.Vector3(hPos[maxStrideI].x - hPos[0].x, 0, hPos[maxStrideI].z - hPos[0].z).normalize();
        } else {
          // Fallback for in-place clips without hips translation
          let peakI = Math.floor(N * 0.52), peakSpd = 0;
          for (let i = Math.floor(N * 0.20); i <= Math.floor(N * 0.80); i++) {
            const spd = rPos[i].distanceTo(rPos[i - 1]);
            if (spd > peakSpd) { peakSpd = spd; peakI = i; }
          }
          dir = new THREE.Vector3().subVectors(rPos[Math.min(N, peakI + 1)], rPos[Math.max(0, peakI - 1)]).setY(0);
          if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
          dir.normalize();
          maxStrideI = peakI;
        }
        // 2. Find true release frame = peak forward hand velocity projected onto dir near maxStrideI
        let releaseI = maxStrideI, peakFwd = -Infinity;
        for (let i = Math.max(1, maxStrideI - 14); i <= Math.min(N, maxStrideI + 2); i++) {
          const vel = new THREE.Vector3().subVectors(rPos[i], rPos[i - 1]).setY(0);
          const fwd = vel.dot(dir);
          if (fwd > peakFwd) { peakFwd = fwd; releaseI = i; }
        }
        const releaseU = releaseI / N;
        // 3. Hold follow-through in athletic finish pose — stop before hips walk back to rubber!
        let followEndI = maxStrideI;
        if (maxStrideDist > 0.35) {
          for (let j = maxStrideI; j <= N; j++) {
            const proj = new THREE.Vector3().subVectors(hPos[j], hPos[0]).setY(0).dot(dir);
            if (proj >= maxStrideDist * 0.85) followEndI = j;
            else break;
          }
        } else {
          followEndI = Math.min(N, releaseI + 10);
        }
        const followEndU = Math.min(0.95, Math.min(followEndI / N, releaseU + 0.12));
        // Rotate (dir.x, 0, dir.z) straight toward home plate (0, 0, -1): yaw = atan2(dx, -dz)
        const baseYaw = Math.atan2(dir.x, -dir.z);
        RT._pitchDebug = {
          baseYawDeg: Math.round(baseYaw * 180 / Math.PI),
          releaseU: +releaseU.toFixed(3),
          followEndU: +followEndU.toFixed(3),
          maxStrideU: +(maxStrideI / N).toFixed(3),
          maxStrideDist: +maxStrideDist.toFixed(2),
        };
        return { releaseU, followEndU, baseYaw, rHand, hips, dur: clip.duration };
      }
      function analyzeSwingClip(model, mixer, action, clip) {
        const hips = findBone(model, /hips$/i);
        const rHand = findBone(model, /righthand$/i);
        const lSh = findBone(model, /leftshoulder$/i) || findBone(model, /leftarm$/i);
        const rSh = findBone(model, /rightshoulder$/i) || findBone(model, /rightarm$/i);
        if (!hips || !rHand || !clip) return { startU: 0, contactU: 0.45, endU: 1, baseYaw: Math.PI * 0.5 };
        const N = 80, rPos = [], spds = [];
        const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
        action.paused = false;
        let lShStart = null, rShStart = null;
        for (let i = 0; i <= N; i++) {
          action.time = (i / N) * clip.duration;
          mixer.update(0);
          model.updateMatrixWorld(true);
          rHand.getWorldPosition(tmp); rPos.push(tmp.clone());
          spds.push(i > 0 ? rPos[i].distanceTo(rPos[i - 1]) : 0);
          if (i === 4 && lSh && rSh) {
            lSh.getWorldPosition(tmp); lShStart = tmp.clone();
            rSh.getWorldPosition(tmp2); rShStart = tmp2.clone();
          }
        }
        action.time = 0; mixer.update(0); action.paused = true;
        let peakI = Math.floor(N * 0.45), peakSpd = 0;
        for (let i = Math.floor(N * 0.12); i <= Math.floor(N * 0.85); i++) {
          if (spds[i] > peakSpd) { peakSpd = spds[i]; peakI = i; }
        }
        let startI = Math.max(0, peakI - 14);
        for (let i = 0; i < peakI; i++) {
          if (spds[i] > peakSpd * 0.14) { startI = Math.max(0, i - 3); break; }
        }
        const endI = Math.min(N, peakI + 20);
        // Align right-handed batter so LEFT shoulder points straight at PITCHER (+Z)!
        // Vector (LeftShoulder - RightShoulder) -> (0, +1): yaw = atan2(-dx, dz)
        let baseYaw = Math.PI * 0.5;
        if (lShStart && rShStart) {
          const sDir = new THREE.Vector3().subVectors(lShStart, rShStart).setY(0);
          if (sDir.lengthSq() > 0.001) {
            sDir.normalize();
            baseYaw = Math.atan2(-sDir.x, sDir.z);
          }
        }
        return { startU: startI / N, contactU: peakI / N, endU: endI / N, baseYaw, rHand };
      }
      function setupCharacterMixer(key, model, animations, actionWords, idleWords) {
        fitGLB(model, 6.1);
        const wrapper = new THREE.Group();
        wrapper.add(model);
        scene.add(wrapper);
        if (animations && animations.length) {
          const mixer = new THREE.AnimationMixer(model);
          const actClip = pickClip(animations, actionWords);
          const idleClip = pickClip(animations, idleWords);
          const actAction = actClip ? mixer.clipAction(actClip) : null;
          if (actAction) { actAction.play(); actAction.paused = true; }
          const idleAction = (idleClip && idleClip !== actClip) ? mixer.clipAction(idleClip) : null;
          let meta = {};
          if (key === 'pitcher') {
            meta = analyzePitchClip(model, mixer, actAction, actClip);
            model.rotation.y = meta.baseYaw;
          } else if (key === 'batter') {
            meta = analyzeSwingClip(model, mixer, actAction, actClip);
            model.rotation.y = meta.baseYaw;
          }
          RT.mixers[key] = { mixer, actClip, actAction, idleAction, meta, model };
        }
        return wrapper;
      }
      function loadModelAuto(url, onLoad) {
        const isFBX = /\.fbx$/i.test(url);
        if (isFBX) {
          if (!THREE.FBXLoader) { console.warn('FBXLoader not installed yet - run: sh setup_three.sh'); return; }
          new THREE.FBXLoader().load(url, obj => onLoad(obj, obj.animations || []), undefined, err => console.warn('FBX load error:', url, err));
        } else {
          if (!THREE.GLTFLoader) { console.warn('GLTFLoader not installed'); return; }
          new THREE.GLTFLoader().load(url, gltf => onLoad(gltf.scene, gltf.animations || []), undefined, err => console.warn('GLB load error:', url, err));
        }
      }

      if (root.fetch && (THREE.GLTFLoader || THREE.FBXLoader)) {
        fetch('assets/models/manifest.json').then(r => r.ok ? r.json() : null).then(man => {
          if (!man) return;
          if (man.stadium) {
            loadModelAuto(man.stadium, (model) => {
              model.scale.setScalar(STADIUM_SCALE);
              model.traverse(o => { if (o.isMesh) { o.receiveShadow = true; } });
              stadiumGroup.visible = false; scene.add(model);
            });
          }
          const loaderEl = typeof document !== 'undefined' ? document.getElementById('modelLoader') : null;
          let pendingModels = (man.pitcher ? 1 : 0) + (man.batter ? 1 : 0);
          const modelDone = () => {
            pendingModels = Math.max(0, pendingModels - 1);
            if (loaderEl && pendingModels === 0) loaderEl.classList.add('hidden');
          };
          if (loaderEl && pendingModels > 0) loaderEl.classList.remove('hidden');
          if (man.pitcher) {
            loadModelAuto(man.pitcher, (model, anims) => {
              RT.pitcher.visible = false;
              RT.pitcherGLB = setupCharacterMixer('pitcher', model, anims, ['pitch', 'windup', 'throw', 'mixamo'], ['idle', 'ready']);
              RT.pitcherGLB.userData.gear = attachBaseballGear(model, 'pitcher');
              modelDone();
            });
          }
          if (man.batter) {
            loadModelAuto(man.batter, (model, anims) => {
              RT.batter.visible = false;
              RT.batterGLB = setupCharacterMixer('batter', model, anims, ['swing', 'hit', 'bat', 'strike', 'mixamo'], ['idle', 'ready']);
              RT.batterGLB.userData.gear = attachBaseballGear(model, 'batter');
              attachBatToHand(model);
              modelDone();
            });
          }
          // Optional extra Mixamo mocap clips for fielders (zero 404 when omitted)
          ['fielderRun', 'fielderThrow', 'fielderCatch'].forEach(slot => {
            if (man[slot]) {
              loadModelAuto(man[slot], (model, anims) => {
                RT.extraClips = RT.extraClips || {};
                RT.extraClips[slot] = { model, anims };
              });
            }
          });
        }).catch(() => {});
      }

      // Keep flags empty inside enclosed Taipei Dome
      RT.flags = [];
      RT.motes = null;
      RT.setTimeOfDay('bright');
      RT.available = true;
      RT.ready = true;
      return true;
    } catch (err) {
      console.warn('Three.js init fallback to built-in WebGL:', err);
      return false;
    }
  };

  function updateJumboTex(game, radarKmh) {
    const key = game ? `${game.teams[0].runs}|${game.teams[1].runs}|${game.inning}|${game.half}|${game.balls}|${game.strikes}|${game.outs}|${radarKmh || ''}` : 'empty';
    if (key !== RT.jumboKey) {
      RT.jumboKey = key;
      drawJumbo(RT.jumboCtx, game, radarKmh);
      RT.jumboTex.needsUpdate = true;
    }
  }

  // Snaps pitcher mixer to releaseU and returns live world position of throwing hand in ENGINE coords
  RT.getPitcherReleasePos = function () {
    const mx = RT.mixers && RT.mixers.pitcher;
    if (!RT.pitcherGLB || !mx || !mx.meta || !mx.meta.rHand || !RT.THREE) return null;
    if (mx.actAction && mx.actClip) {
      mx.actAction.paused = false;
      mx.actAction.time = E.clamp(mx.meta.releaseU || 0.55, 0, 1) * mx.actClip.duration;
      mx.mixer.update(0);
      mx.actAction.paused = true;
    }
    RT.pitcherGLB.updateMatrixWorld(true);
    const v = new RT.THREE.Vector3();
    mx.meta.rHand.getWorldPosition(v);
    return { x: -v.x, y: Math.max(3.5, v.y), z: Math.max(48, Math.min(60, v.z)) };
  };

  RT.drawCatcher = function (st) {
    if (!RT.ready) return;
    const g = st.game, sh = st.shake || 0;
    RT.camera.fov = (2 * Math.atan(H / (2 * 1500)) * 180) / Math.PI;
    RT.camera.updateProjectionMatrix();
    const swayT = performance.now() * 0.001;
    if (RT.tRibbon) RT.tRibbon.offset.x = (swayT * 0.045) % 1;
    if (!g) {
      // Smooth cinematic Taipei Dome camera orbit framing vaulted trusses, LED lights, high scoreboard & Batter's Eye!
      RT.camera.fov = 50;
      RT.camera.updateProjectionMatrix();
      RT.camera.position.set(Math.sin(swayT * 0.18) * 34, 26 + Math.sin(swayT * 0.12) * 5, -34);
      RT.camera.lookAt(0, 38, 260);
      RT.pitcher.visible = false; RT.batter.visible = false; RT.mitt.visible = false; RT.ballMesh.visible = false;
      if (RT.pitcherGLB) RT.pitcherGLB.visible = false;
      if (RT.batterGLB) RT.batterGLB.visible = false;
      RT.fieldPool.forEach(r => { r.visible = false; });
      RT.trailPool.forEach(tm => { tm.visible = false; });
      RT.landRing.visible = false;
      updateJumboTex(null, null);
      RT.renderer.render(RT.scene, RT.camera);
      return;
    }
    const swayX = Math.sin(swayT * 0.6) * 0.06;
    const swayY = Math.cos(swayT * 0.45) * 0.04;
    RT.camera.position.set(swayX + (sh ? (Math.random() - 0.5) * sh * 0.02 : 0), 4.35 + swayY + (sh ? (Math.random() - 0.5) * sh * 0.02 : 0), -16);
    RT.camera.lookAt(0, 2.6, 60);

    updateJumboTex(g, st.radarKmh);
    RT.landRing.visible = false;
    let poolIdx = 0;
    if (g) {
      // Live visible 3D infielders & outfielders with pre-pitch ready-step creep!
      const ph = st.pitcherPhase || 0;
      const creep = ph > 0.15 ? Math.sin(Math.min(1, (ph - 0.15) / 0.7) * Math.PI * 0.5) * 2.8 : 0;
      const readyHop = ph > 0.65 && ph < 0.88 ? Math.sin(((ph - 0.65) / 0.23) * Math.PI) * 0.45 : 0;
      const viewPos = ['1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];
      viewPos.forEach((pos, idx) => {
        const rig = RT.fieldPool[poolIdx++]; if (!rig) return;
        const baseP = E.defPos(pos);
        const dist = Math.max(1, Math.hypot(baseP.x, baseP.z));
        const cx = baseP.x - (baseP.x / dist) * creep;
        const cz = baseP.z - (baseP.z / dist) * creep;
        applyTeamColors(rig, g.fld);
        rig.position.set(tx(cx), readyHop, cz);
        rig.rotation.set(0.14, Math.atan2(-tx(cx), -cz), 0);
        const u = rig.userData;
        if (u && u.lLegPivot) {
          const bounce = Math.sin(swayT * 4.5 + idx * 1.1) * 0.08;
          u.lLegPivot.rotation.x = -0.18 + bounce; u.rLegPivot.rotation.x = 0.12 - bounce;
          u.lArmPivot.rotation.set(-0.55 - bounce * 0.5, 0, -0.15);
          u.rArmPivot.rotation.set(-0.45 + bounce * 0.5, 0, 0.15);
        }
        rig.visible = true;
      });
      // Live visible baserunners on 1B / 2B / 3B taking realistic leads (wider if stealing, tighter if held by pickoff!)
      for (let b = 0; b < 3; b++) {
        if (!g.bases[b]) continue;
        const rig = RT.fieldPool[poolIdx++]; if (!rig) break;
        const pk = (g.pickoffs && g.pickoffs[b]) || 0;
        const baseLead = st.stealArmed ? (ph > 0.65 ? 10 + (ph - 0.65) * 45 : 10) : Math.max(2.6, 4.8 - pk * 1.1);
        const rx = b === 0 ? E.BASES[1].x - baseLead * 0.55 : (b === 1 ? E.BASES[2].x - baseLead * 0.62 : E.BASES[3].x + baseLead * 0.55);
        const rz = b === 0 ? E.BASES[1].z + baseLead * 0.55 : (b === 1 ? E.BASES[2].z - baseLead * 0.45 : E.BASES[3].z - baseLead * 0.55);
        const breaking = st.stealArmed && ph > 0.68;
        applyTeamColors(rig, g.bat);
        rig.position.set(tx(rx), breaking ? Math.abs(Math.sin(swayT * 18)) * 0.4 : 0, rz);
        const nextB = E.BASES[(b + 2) % 4];
        rig.rotation.set(breaking ? 0.24 : 0.12, breaking ? Math.atan2(tx(nextB.x) - tx(rx), nextB.z - rz) : Math.atan2(-tx(rx), -rz), 0);
        const u = rig.userData;
        if (u && u.lLegPivot) {
          const s = breaking ? Math.sin(swayT * 18) * 1.0 : Math.sin(swayT * 5.2 + b) * 0.16;
          u.lLegPivot.rotation.x = s; u.rLegPivot.rotation.x = -s;
          u.lArmPivot.rotation.set(breaking ? -s * 0.9 : -0.35, 0, 0);
          u.rArmPivot.rotation.set(breaking ? s * 0.9 : -0.35, 0, 0);
        }
        rig.visible = true;
      }
    }
    for (; poolIdx < RT.fieldPool.length; poolIdx++) RT.fieldPool[poolIdx].visible = false;

    if (g) {
      const hand = g.pitcher.throws === 'L' ? -1 : 1;
      const ph = st.pitcherPhase || 0;
      const pObj = RT.pitcherGLB || RT.pitcher;
      pObj.visible = true;
      if (RT.pitcherGLB && RT.mixers.pitcher && RT.mixers.pitcher.actAction) {
        if (RT._tint) RT._tint(RT.pitcherGLB, g.fld.color, g.fld.color2);
        const pIdx = g.fld.usedPitchers ? g.fld.usedPitchers.indexOf(g.pitcher) : 0;
        if (RT._updateGear) RT._updateGear(RT.pitcherGLB, g.fld, pIdx + 4, !st.ball);
        const mx = RT.mixers.pitcher;
        const relU = (mx.meta && mx.meta.releaseU) ? mx.meta.releaseU : 0.55;
        const endU = (mx.meta && mx.meta.followEndU) ? mx.meta.followEndU : Math.min(0.95, relU + 0.25);
        // Alive subtle pre-pitch breathing when idle (ph === 0)
        const idleBreath = ph <= 0.001 ? Math.sin(swayT * 2.2) * 0.009 + 0.01 : 0;
        const clipU = ph <= 0.001
          ? idleBreath
          : (ph <= 0.85 ? (ph / 0.85) * relU : relU + ((ph - 0.85) / 0.15) * (endU - relU));
        pObj.position.set(0, 0.83, 60.5);
        RT.pitcherGLB.scale.x = hand < 0 ? -1 : 1;
        mx.actAction.paused = false;
        mx.actAction.time = E.clamp(clipU, 0, 1) * mx.actClip.duration;
        mx.mixer.update(0);
        mx.actAction.paused = true;
      } else if (!RT.pitcherGLB) {
        const pStrideZ = Math.max(0, Math.min(1, (ph - 0.35) / 0.45)) * 5.2;
        pObj.position.set(0, 0.83, 60.5 - pStrideZ);
        applyTeamColors(RT.pitcher, g.fld);
        const u = RT.pitcher.userData;
        // Full-body kinetic pitching chain: leg lift -> coil -> stride -> arm whip -> follow-through
        const kick = ph < 0.35 ? (ph / 0.35) : (ph < 0.7 ? 1 - (ph - 0.35) / 0.35 : 0);
        const coil = ph < 0.5 ? Math.sin((ph / 0.5) * Math.PI * 0.5) * 0.45 : 0.45 - Math.min(1, (ph - 0.5) / 0.4) * 1.1;
        const lean = ph < 0.65 ? -0.1 * kick : Math.min(0.42, (ph - 0.65) * 1.25);
        const whip = ph < 0.45 ? 0 : Math.min(1, (ph - 0.45) / 0.45);
        RT.pitcher.rotation.set(-lean, hand * coil, 0);
        const tArm = hand > 0 ? u.lArmPivot : u.rArmPivot;
        const gArm = hand > 0 ? u.rArmPivot : u.lArmPivot;
        const leadLeg = hand > 0 ? u.rLegPivot : u.lLegPivot;
        const plantLeg = hand > 0 ? u.lLegPivot : u.rLegPivot;
        tArm.rotation.set(-0.55 - whip * 3.1 + (ph > 0.85 ? (ph - 0.85) * 2.5 : 0), 0, hand * (-0.35 - Math.sin(whip * Math.PI) * 0.55));
        gArm.rotation.set(-0.8 + kick * 0.4 - whip * 0.5, 0, hand * 0.32);
        leadLeg.rotation.set(-kick * 1.35 + (ph > 0.6 ? Math.min(0.65, (ph - 0.6) * 1.8) : 0), 0, 0);
        plantLeg.rotation.set(ph > 0.65 ? -Math.min(0.5, (ph - 0.65) * 1.4) : 0, 0, 0);
      }

      const side = g.batSide();
      const sx = side === 'R' ? -1 : 1;
      const bObj = RT.batterGLB || RT.batter;
      bObj.visible = true;
      bObj.position.set(tx(sx * 3.05), 0, 0.65);
      if (RT.batterGLB && RT.mixers.batter && RT.mixers.batter.actAction) {
        if (RT._tint) RT._tint(RT.batterGLB, g.bat.color, g.bat.color2);
        if (RT._updateGear) RT._updateGear(RT.batterGLB, g.bat, g.bat.order % 9, false);
        const mx = RT.mixers.batter;
        const m = mx.meta || { startU: 0, endU: 1 };
        RT.batterGLB.rotation.y = 0;
        RT.batterGLB.scale.x = sx > 0 ? -1 : 1;
        // Alive subtle bat waggle & breathing load while waiting, explosive eased whip on swing!
        let clipU;
        if (st.swing == null) {
          clipU = m.startU + (Math.sin(swayT * 3.6) * 0.5 + 0.5) * 0.025;
        } else {
          const sw = E.clamp(st.swing, 0, 1);
          // Smooth S-curve whip into contact & lingering athletic follow-through
          const eased = sw < 0.5 ? 2 * sw * sw : 1 - Math.pow(-2 * sw + 2, 2) / 2;
          clipU = m.startU + eased * (m.endU - m.startU);
        }
        mx.actAction.paused = false;
        mx.actAction.time = E.clamp(clipU, 0, 1) * mx.actClip.duration;
        mx.mixer.update(0);
        mx.actAction.paused = true;
      } else if (!RT.batterGLB) {
        applyTeamColors(RT.batter, g.bat);
        const u = RT.batter.userData;
        const sw = st.swing == null ? 0 : Math.min(1, st.swing);
        const waggle = st.swing == null ? Math.sin(swayT * 4.2) * 0.08 : 0;
        const breathe = st.swing == null ? Math.sin(swayT * 2.1) * 0.03 : 0;
        const stride = sw < 0.25 ? sw * 4 : 1;
        // Full-body kinetic batting chain: subtle waggle -> stride -> hip turn -> hands slot -> whip -> follow-through
        RT.batter.rotation.y = sx * (Math.PI * 0.38 - sw * 1.38);
        RT.batter.rotation.x = 0.05 + breathe + Math.sin(sw * Math.PI) * 0.1;
        u.lLegPivot.rotation.set(stride * sx * 0.28, 0, 0);
        u.rLegPivot.rotation.set(-stride * sx * 0.28, 0, 0);
        u.lArmPivot.rotation.set(-1.55 + sw * 0.9 + waggle * 0.4, 0, sx * (0.28 - sw * 0.22));
        u.rArmPivot.rotation.set(-1.65 + sw * 0.9 + waggle * 0.4, 0, -sx * (0.25 - sw * 0.2));
        u.batPivot.rotation.set(1.25 + sw * 1.15 + waggle, 0, sx * (0.22 - sw * 1.1));
      }
      // Hide floating dark mitt sphere so strike zone & PCI stay crystal clean!
      RT.mitt.visible = false;
    }

    // Catcher-view ball & trail are drawn razor-sharp on the 2D broadcast overlay (no ACES darkening/double-edge)
    RT.ballMesh.visible = false;
    RT.trailPool.forEach(tm => { tm.visible = false; });

    RT.renderer.render(RT.scene, RT.camera);
  };

  function keyAt(keys, t) {
    if (t <= keys[0].t) return keys[0];
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i].t) {
        const a = keys[i - 1], b = keys[i], u = (t - a.t) / Math.max(1e-6, b.t - a.t);
        return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u };
      }
    }
    return keys[keys.length - 1];
  }
  function ballAt(anim, t) {
    const pts = anim.ball, last = pts[pts.length - 1];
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
        const u = (t - th.t0) / (th.t1 - th.t0), d = Math.hypot(th.to.x - th.from.x, th.to.z - th.from.z);
        return { x: th.from.x + (th.to.x - th.from.x) * u, z: th.from.z + (th.to.z - th.from.z) * u, y: 5 + Math.sin(u * Math.PI) * d * 0.055 };
      }
      pos = { x: th.to.x, y: 4.2, z: th.to.z };
    }
    return pos;
  }

  RT.drawField = function (st) {
    if (!RT.ready) return;
    const swayT = performance.now() * 0.001;
    if (RT.skyDome && RT.skyDome.userData.uniforms) RT.skyDome.userData.uniforms.uTime.value = swayT;
    if (RT.tRibbon) RT.tRibbon.offset.x = (swayT * 0.045) % 1;
    if (RT.flags) RT.flags.forEach((f, i) => { f.rotation.y = Math.sin(swayT * 3.8 + i) * 0.25; });
    if (RT.horizon && RT.horizon.userData.beacon) RT.horizon.userData.beacon.visible = Math.sin(swayT * 3.5) > -0.2;

    const play = st.play, anim = play.anim, t = st.t, b = ballAt(anim, t), isHR = play.kind === 'HR';
    RT.camera.fov = (2 * Math.atan(H / (2 * (isHR ? 900 : 840))) * 180) / Math.PI;
    RT.camera.updateProjectionMatrix();
    RT.camera.position.set(tx(E.clamp(b.x * 0.24, -52, 52)), isHR ? 84 : 92, isHR ? -125 : -148);
    RT.camera.lookAt(tx(b.x * 0.50), Math.max(4, b.y * 0.30 + 6), Math.max(122, Math.min(345, b.z * 0.72 + 72)));

    updateJumboTex(st.game, null);
    RT.pitcher.visible = false; RT.batter.visible = false; RT.mitt.visible = false;
    if (RT.pitcherGLB) RT.pitcherGLB.visible = false;
    if (RT.batterGLB) RT.batterGLB.visible = false;

    const lastB = anim.ball[anim.ball.length - 1];
    if (!isHR && play.type !== 'steal' && play.type !== 'pickoff' && anim.catchT && t < anim.catchT && Math.hypot(lastB.x, lastB.z) > 130) {
      RT.landRing.visible = true;
      RT.landRing.position.set(tx(lastB.x), 0.25, lastB.z);
      const p = 1 + Math.sin(t * 14) * 0.14;
      RT.landRing.scale.setScalar(p);
    } else {
      RT.landRing.visible = false;
    }

    let pi = 0;
    function poseFielder(rig, mode, time, yaw, phaseOffset, actionU, isHighBall) {
      const u = rig.userData;
      if (!u || !u.lLegPivot) return;
      if (mode === 'slide') {
        rig.rotation.set(-1.18, yaw, 0);
        rig.position.y = -1.55;
        u.lLegPivot.rotation.x = 0.25; u.rLegPivot.rotation.x = -0.35;
        u.lArmPivot.rotation.set(-2.2, 0, -0.35); u.rArmPivot.rotation.set(-2.1, 0, 0.35);
      } else if (mode === 'throw') {
        rig.rotation.set(0.18 + actionU * 0.22, yaw, 0);
        rig.position.y = 0;
        u.lLegPivot.rotation.x = -0.45; u.rLegPivot.rotation.x = 0.38;
        u.lArmPivot.rotation.set(-0.9, 0, -0.3);
        u.rArmPivot.rotation.set(-2.8 + actionU * 3.7, 0, 0.25);
      } else if (mode === 'catch') {
        rig.rotation.set(isHighBall ? -0.1 : 0.42, yaw, 0);
        rig.position.y = isHighBall ? 0.35 : -0.35;
        u.lLegPivot.rotation.x = -0.35; u.rLegPivot.rotation.x = 0.25;
        u.lArmPivot.rotation.set(isHighBall ? -2.75 : -0.95, 0, -0.15);
        u.rArmPivot.rotation.set(isHighBall ? -1.4 : -0.75, 0, 0.2);
      } else if (mode === 'sprint') {
        const s = Math.sin(time * 17 + phaseOffset) * 1.05;
        rig.position.y = Math.abs(Math.sin(time * 17 + phaseOffset)) * 0.45;
        rig.rotation.set(0.22, yaw, 0);
        u.lLegPivot.rotation.x = s; u.rLegPivot.rotation.x = -s;
        u.lArmPivot.rotation.set(-s * 0.88, 0, 0); u.rArmPivot.rotation.set(s * 0.88, 0, 0);
      } else {
        // athletic ready crouch facing the ball
        const breathe = Math.sin(time * 4.2 + phaseOffset) * 0.06;
        rig.position.y = -0.18 + Math.abs(breathe) * 0.5;
        rig.rotation.set(0.14, yaw, 0);
        u.lLegPivot.rotation.x = -0.22 + breathe; u.rLegPivot.rotation.x = 0.16 - breathe;
        u.lArmPivot.rotation.set(-0.65, 0, -0.15); u.rArmPivot.rotation.set(-0.55, 0, 0.15);
      }
    }
    for (let fi = 0; fi < anim.field.length; fi++) {
      const f = anim.field[fi];
      const rig = RT.fieldPool[pi++]; if (!rig) break;
      const keys = anim.fielders[f.pos];
      const k = keyAt(keys, t);
      const kPrev = keyAt(keys, Math.max(0, t - 0.05));
      const kNext = keyAt(keys, t + 0.05);
      const vx = tx(kNext.x) - tx(kPrev.x), vz = kNext.z - kPrev.z;
      const spd = Math.hypot(vx, vz);
      const moving = spd > 0.14;
      let mode = moving ? 'sprint' : 'ready';
      let yaw = moving ? Math.atan2(vx, vz) : Math.atan2(tx(b.x) - tx(k.x), b.z - k.z);
      let actionU = 0;
      let isHighBall = b.y > 4;

      // Throwing & receiving (including cutoff/relay catch -> pivot -> throw!) synced to throw keyframes
      const thr = anim.throws.find(th => (th.fromPos === f.pos || Math.hypot(th.from.x - k.x, th.from.z - k.z) < 9) && t >= th.t0 - 0.26 && t <= th.t0 + 0.24);
      const rcv = anim.throws.find(th => th.toPos === f.pos && Math.abs(t - th.t1) < 0.22);
      if (thr) {
        mode = 'throw';
        actionU = E.clamp((t - (thr.t0 - 0.26)) / 0.50, 0, 1);
        yaw = Math.atan2(tx(thr.to.x) - tx(k.x), thr.to.z - k.z);
      } else if (rcv) {
        mode = 'catch';
        isHighBall = true;
        yaw = Math.atan2(tx(rcv.from.x) - tx(k.x), rcv.from.z - k.z);
      } else if (f.pos === anim.fielder && anim.catchT && Math.abs(t - anim.catchT) < 0.26) {
        mode = 'catch';
        yaw = Math.atan2(tx(b.x) - tx(k.x), b.z - k.z);
      }

      applyTeamColors(rig, st.fldTeam);
      rig.position.set(tx(k.x), 0, k.z);
      poseFielder(rig, mode, t, yaw, fi * 0.9, actionU, isHighBall);
      rig.visible = true;
    }
    for (let ri = 0; ri < anim.runners.length; ri++) {
      const r = anim.runners[ri];
      const rig = RT.fieldPool[pi++]; if (!rig) break;
      const end = r.keys[r.keys.length - 1].t, start = r.keys[0].t;
      if ((r.out && t > end + 0.35) || (r.fade != null && t > r.fade + 0.25)) {
        rig.visible = false;
        continue;
      }
      const k = keyAt(r.keys, t);
      const kPrev = keyAt(r.keys, Math.max(0, t - 0.05));
      const kNext = keyAt(r.keys, t + 0.05);
      const vx = tx(kNext.x) - tx(kPrev.x), vz = kNext.z - kPrev.z;
      const moving = t > start && t < end && Math.hypot(vx, vz) > 0.14;
      const sliding = !!(r.slide && t > end - 0.35 && t <= end + 0.25);
      const yaw = (moving || sliding) && Math.hypot(vx, vz) > 0.02 ? Math.atan2(vx, vz) : Math.atan2(tx(b.x) - tx(k.x), b.z - k.z);
      applyTeamColors(rig, st.batTeam);
      rig.position.set(tx(k.x), 0, k.z);
      poseFielder(rig, sliding ? 'slide' : (moving ? 'sprint' : 'ready'), t, yaw, ri * 1.3 + 4, 0, false);
      rig.visible = true;
    }
    for (; pi < RT.fieldPool.length; pi++) RT.fieldPool[pi].visible = false;

    RT.ballMesh.visible = true;
    RT.ballMesh.position.set(tx(b.x), b.y, b.z);
    RT.ballMesh.scale.setScalar(isHR ? 7.5 : 5.5);

    RT.trailPool.forEach((tm, i) => {
      const qt = Math.max(0, t - (i + 1) * 0.045);
      const qp = ballAt(anim, qt);
      tm.visible = true;
      tm.position.set(tx(qp.x), qp.y, qp.z);
      tm.material.color.set(isHR ? '#ffd740' : '#ffffff');
      const a = 1 - i / RT.trailPool.length;
      tm.material.opacity = a * (isHR ? 0.55 : 0.36);
      tm.scale.setScalar((isHR ? 5.8 : 3.6) * a);
    });

    RT.renderer.render(RT.scene, RT.camera);
  };

  root.RendererThree = RT;
})(window);
