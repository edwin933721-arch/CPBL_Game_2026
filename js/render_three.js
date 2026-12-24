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

  // ------------------------------------------------------------ procedural textures
  function makeFieldCanvas() {
    const S = 2048;
    const c = document.createElement('canvas'); c.width = S; c.height = S;
    const g = c.getContext('2d');
    const wx = x => ((x + 430) / 860) * S;
    const wz = z => ((430 - z) / 490) * S;
    g.fillStyle = '#18441b'; g.fillRect(0, 0, S, S);
    const sw = 24;
    for (let x = -430; x < 430; x += sw) {
      g.fillStyle = (Math.round((x + 430) / sw) % 2 === 0) ? '#276a29' : '#1d5220';
      g.fillRect(wx(x), 0, (sw / 860) * S + 1, S);
    }
    g.save(); g.globalAlpha = 0.12;
    for (let z = -60; z < 430; z += 34) {
      g.fillStyle = '#c8ffc8';
      g.fillRect(0, wz(z + 17), S, (17 / 490) * S);
    }
    g.restore();
    for (let i = 0; i < 24000; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.09)';
      g.fillRect(Math.random() * S, Math.random() * S, 2.5, 2.5);
    }
    // warning track
    g.beginPath(); g.moveTo(wx(0), wz(0));
    for (let a = -46; a <= 46; a += 1) {
      const r = E.fenceDist(Math.min(45, Math.abs(a)));
      g.lineTo(wx(r * Math.sin(a * DEG)), wz(r * Math.cos(a * DEG)));
    }
    g.closePath(); g.strokeStyle = '#704020'; g.lineWidth = 84; g.stroke();
    // infield clay
    g.save(); g.beginPath(); g.moveTo(wx(0), wz(-14));
    for (let a = -49; a <= 49; a += 2) {
      const sx = Math.sin(a * DEG), sz = Math.cos(a * DEG);
      const b = -2 * 60.5 * sz, cc = 60.5 * 60.5 - 95 * 95;
      const d = (-b + Math.sqrt(Math.max(0, b * b - 4 * cc))) / 2;
      g.lineTo(wx(d * sx), wz(d * sz));
    }
    g.closePath(); g.fillStyle = '#925629'; g.fill(); g.clip();
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,210,165,0.12)' : 'rgba(55,28,8,0.18)';
      g.fillRect(Math.random() * S, Math.random() * S, 3, 3);
    }
    g.restore();
    // cutout diamond
    const B = E.BASES;
    g.beginPath(); g.moveTo(wx(0), wz(15));
    g.lineTo(wx(B[1].x - 9), wz(B[1].z)); g.lineTo(wx(0), wz(B[2].z - 11)); g.lineTo(wx(B[3].x + 9), wz(B[3].z));
    g.closePath(); g.fillStyle = '#246328'; g.fill(); g.strokeStyle = '#18421b'; g.lineWidth = 3; g.stroke();
    // home dirt circle
    g.beginPath(); g.ellipse(wx(0), wz(0), (13 / 860) * S, (13 / 490) * S, 0, 0, Math.PI * 2);
    g.fillStyle = '#925629'; g.fill();
    // foul lines
    g.strokeStyle = '#f4f4f4'; g.lineWidth = 6.5;
    g.beginPath();
    g.moveTo(wx(0), wz(0)); g.lineTo(wx(E.fenceDist(45) * Math.sin(45 * DEG)), wz(E.fenceDist(45) * Math.cos(45 * DEG)));
    g.moveTo(wx(0), wz(0)); g.lineTo(wx(-E.fenceDist(45) * Math.sin(45 * DEG)), wz(E.fenceDist(45) * Math.cos(45 * DEG)));
    g.stroke();
    // batter's & catcher's boxes
    g.strokeStyle = 'rgba(255,255,255,0.88)'; g.lineWidth = 4;
    g.strokeRect(wx(-5.2), wz(3.5), (4.0 / 860) * S, (6.0 / 490) * S);
    g.strokeRect(wx(1.2), wz(3.5), (4.0 / 860) * S, (6.0 / 490) * S);
    g.strokeStyle = 'rgba(255,255,255,0.45)';
    g.strokeRect(wx(-1.8), wz(-2.8), (3.6 / 860) * S, (5.0 / 490) * S);
    // home plate
    g.fillStyle = '#fff'; g.beginPath();
    g.moveTo(wx(-0.71), wz(0.71)); g.lineTo(wx(0.71), wz(0.71)); g.lineTo(wx(0.71), wz(0));
    g.lineTo(wx(0), wz(-0.71)); g.lineTo(wx(-0.71), wz(0)); g.closePath(); g.fill();
    return c;
  }

  function makeCrowdCanvas() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 0, 128);
    bg.addColorStop(0, '#070b16'); bg.addColorStop(0.5, '#121828'); bg.addColorStop(1, '#1a2236');
    g.fillStyle = bg; g.fillRect(0, 0, 512, 128);
    for (let y = 0; y < 128; y += 10) { g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(0, y, 512, 1.5); }
    for (let x = 0; x < 512; x += 64) g.fillRect(x, 0, 6, 128);
    const cols = ['#f2c200', '#e53935', '#ffffff', '#3d6fd1', '#f37021', '#1a9a6c', '#d0d0d0', '#8e1b3a', '#f2d4b0', '#2b3957'];
    for (let i = 0; i < 6500; i++) {
      g.fillStyle = cols[(Math.random() * cols.length) | 0];
      g.globalAlpha = 0.42 + Math.random() * 0.52;
      g.fillRect(Math.random() * 512, Math.random() * 128, 2.5, 3.2);
    }
    return c;
  }

  function makeAdWallCanvas() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 128;
    const g = c.getContext('2d');
    const ads = [
      ['#0c2340', '#ffd740', 'CPBL 2026'],
      ['#8e1b3a', '#ffffff', '中華職棒'],
      ['#0e5a44', '#f5d061', 'TAIWAN BASEBALL'],
      ['#163870', '#ffffff', 'ALL-STAR'],
      ['#1c2330', '#ff6e6e', 'PLAY BALL'],
      ['#2d2458', '#ffd54f', 'TAIPEI DOME'],
    ];
    const pw = 1024 / ads.length;
    ads.forEach(([bg, fg, txt], i) => {
      g.fillStyle = bg; g.fillRect(i * pw, 0, pw, 128);
      g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 4;
      g.strokeRect(i * pw + 2, 4, pw - 4, 120);
      g.fillStyle = fg; g.font = '900 21px sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(txt, i * pw + pw / 2, 68);
    });
    g.fillStyle = '#ffe022'; g.fillRect(0, 0, 1024, 12);
    return c;
  }

  function makeRibbonCanvas() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#07142e'; g.fillRect(0, 0, 1024, 64);
    g.fillStyle = '#ffd740'; g.fillRect(0, 0, 1024, 5); g.fillRect(0, 59, 1024, 5);
    g.fillStyle = '#ffffff'; g.font = '900 26px sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const items = ['CPBL 2026', '★ 中華職棒 ★', 'BASEBALL', '台灣魂', 'PLAY BALL'];
    const sw = 1024 / items.length;
    items.forEach((s, i) => g.fillText(s, i * sw + sw / 2, 33));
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
    ctx.fillStyle = '#061024'; ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = '#f5c400'; ctx.fillRect(0, 0, cw, 34);
    ctx.fillStyle = '#000'; ctx.font = '900 22px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('CPBL 2026 · LIVE', cw / 2, 18);
    if (!game) return;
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
  function makeHumanRig(THREE, colorHex, color2Hex, isBatter) {
    const g = new THREE.Group();
    const mJersey = new THREE.MeshStandardMaterial({ roughness: 0.68, metalness: 0.04 });
    const mAccent = new THREE.MeshStandardMaterial({ roughness: 0.25, metalness: 0.22 });
    const mPants = new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.8 });
    const mSkin = new THREE.MeshStandardMaterial({ color: 0xbb7d56, roughness: 0.62 });
    const mCleat = new THREE.MeshStandardMaterial({ color: 0x111114, roughness: 0.35 });
    const mLeather = new THREE.MeshStandardMaterial({ color: 0x4f250c, roughness: 0.52 });
    const mWood = new THREE.MeshStandardMaterial({ color: 0xb8844c, roughness: 0.3 });
    const mGrip = new THREE.MeshStandardMaterial({ color: 0x1a1a1d, roughness: 0.65 });
    const mGloveW = new THREE.MeshStandardMaterial({ color: 0xe6e6e6, roughness: 0.6 });
    setHexLin(mJersey.color, colorHex);
    setHexLin(mAccent.color, color2Hex);

    const cast = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
    const mkCyl = (rt, rb, h, mat) => cast(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 14), mat));
    const mkSph = (r, mat) => cast(new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), mat));

    // Core torso + seamless hips + belt
    const pelvis = mkSph(0.68, mPants); pelvis.scale.set(1.06, 0.72, 0.82); pelvis.position.y = 2.95; g.add(pelvis);
    const belt = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.69, 0.67, 0.24, 16), mAccent)); belt.scale.set(1.08, 1, 0.82); belt.position.y = 3.16; g.add(belt);
    const torso = mkCyl(0.80, 0.66, 1.95, mJersey); torso.scale.set(1.06, 1, 0.76); torso.position.y = 4.10; g.add(torso);
    const chest = mkSph(0.76, mJersey); chest.scale.set(1.24, 0.56, 0.76); chest.position.y = 4.92; g.add(chest);

    // Head + snug helmet/cap (no gap!)
    const neck = mkCyl(0.24, 0.26, 0.42, mSkin); neck.position.y = 5.26; g.add(neck);
    const head = mkSph(0.44, mSkin); head.position.y = 5.66; g.add(head);
    const cap = mkSph(0.48, mAccent); cap.position.set(0, 5.74, 0); g.add(cap);
    const brim = cast(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.44), mAccent));
    brim.position.set(0, 5.72, isBatter ? 0.36 : -0.42); g.add(brim);

    // Legs & cleats on hip pivots so pitchers kick legs and fielders/runners truly sprint!
    const makeLeg = (sx) => {
      const lp = new THREE.Group();
      lp.position.set(sx * 0.44, 2.95, 0);
      const leg = mkCyl(0.36, 0.25, 2.82, mPants); leg.position.y = -1.42; lp.add(leg);
      const cleat = mkSph(0.27, mCleat); cleat.scale.set(1.0, 0.65, 1.45); cleat.position.set(0, -2.8, isBatter ? 0.1 : -0.1); lp.add(cleat);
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
    const lArmPivot = makeArm(-1, false);
    const rArmPivot = makeArm(1, !isBatter);

    let batPivot = null;
    if (isBatter) {
      // Mount bat DIRECTLY inside the right hand so the batter always grips the handle!
      batPivot = new THREE.Group();
      batPivot.position.set(0, -1.96, 0);
      const grip = mkCyl(0.08, 0.08, 1.05, mGrip); grip.position.y = 0.52; batPivot.add(grip);
      const barrel = mkCyl(0.15, 0.09, 2.25, mWood); barrel.position.y = 2.1; batPivot.add(barrel);
      rArmPivot.add(batPivot);
    }

    g.userData = { mJersey, mAccent, lArmPivot, rArmPivot, lLegPivot, rLegPivot, batPivot, pelvis, torso, chest, head, cap };
    return g;
  }

  function applyTeamColors(rig, team) {
    if (!rig || !rig.userData || !rig.userData.mJersey) return;
    setHexLin(rig.userData.mJersey.color, team.color);
    setHexLin(rig.userData.mAccent.color, team.color2);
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
      scene.background = new THREE.Color(0x9bc4eb);
      scene.fog = new THREE.FogExp2(0xc4dcf2, 0.00048);
      RT.scene = scene;

      RT.skyDome = makeSkyDome(THREE);
      scene.add(RT.skyDome);

      RT.horizon = buildHorizonScenery(THREE);
      scene.add(RT.horizon);

      const fov = (2 * Math.atan(H / (2 * 1500)) * 180) / Math.PI;
      const camera = new THREE.PerspectiveCamera(fov, W / H, 1.0, 1800);
      RT.camera = camera;

      // Dynamic Time-of-Day lighting rig (defaults to crisp SUNNY DAY like JetSim!)
      const hemi = new THREE.HemisphereLight(0xaad2ff, 0x2e5826, 0.58);
      scene.add(hemi);

      const key = new THREE.DirectionalLight(0xfff4df, 1.65);
      key.position.set(-165, 225, 110);
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.camera.near = 20; key.shadow.camera.far = 680;
      const sc = 115;
      key.shadow.camera.left = -sc; key.shadow.camera.right = sc;
      key.shadow.camera.top = sc; key.shadow.camera.bottom = -sc;
      key.shadow.bias = -0.00045;
      scene.add(key);

      const fill1 = new THREE.DirectionalLight(0xd9ecff, 0.42);
      fill1.position.set(160, 160, 90);
      scene.add(fill1);

      const rim = new THREE.DirectionalLight(0xffffff, 0.48);
      rim.position.set(0, 105, 290);
      scene.add(rim);

      RT.lights = { hemi, key, fill1, rim };
      RT.beams = [];

      // PMREMGenerator creates real sky-driven environment reflections (IBL) on helmets, gloves & metal!
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      let envRT = null;
      const TOD_PRESETS = {
        day: {
          exp: 0.92, fog: 0xc2daf0, fogD: 0.00042,
          zen: 0x0f4c9c, mid: 0x3b84cc, hor: 0xc0daf2, sunDir: [-0.42, 0.58, 0.70], sunCol: 0xfff5d8,
          cLit: 0xffffff, cShd: 0x7b93b5, cAmt: 0.46, stars: 0.0,
          hemiSky: 0x99ccff, hemiGnd: 0x2d5824, hemiI: 0.52,
          keyCol: 0xfff5df, keyI: 1.45, keyPos: [-165, 225, 110],
          fillCol: 0xd5eaff, fillI: 0.35, rimCol: 0xffffff, rimI: 0.38,
          mtn: 0x4b7094, city: 0x566980, wallEm: 0x1a1a1a, crowdEm: 0x0c0c0e, beamOp: 0.0,
        },
        dusk: {
          exp: 0.88, fog: 0x6b4b52, fogD: 0.0005,
          zen: 0x13224a, mid: 0x4f446b, hor: 0xd98052, sunDir: [0.35, 0.14, 0.92], sunCol: 0xffa860,
          cLit: 0xffd09b, cShd: 0x48405c, cAmt: 0.5, stars: 0.25,
          hemiSky: 0x9e7ea0, hemiGnd: 0x24341e, hemiI: 0.44,
          keyCol: 0xffbd7a, keyI: 1.35, keyPos: [140, 88, 220],
          fillCol: 0x809ad4, fillI: 0.38, rimCol: 0xffc088, rimI: 0.65,
          mtn: 0x3b3d59, city: 0x333447, wallEm: 0x404040, crowdEm: 0x1c1c20, beamOp: 0.025,
        },
        night: {
          exp: 0.78, fog: 0x0a1020, fogD: 0.00055,
          zen: 0x04091a, mid: 0x0e1d44, hor: 0x2e2238, sunDir: [0.35, 0.08, 0.93], sunCol: 0xff9d6c,
          cLit: 0x4e526e, cShd: 0x1c2033, cAmt: 0.42, stars: 0.9,
          hemiSky: 0x4b68b2, hemiGnd: 0x152616, hemiI: 0.36,
          keyCol: 0xffeede, keyI: 1.05, keyPos: [-140, 210, 90],
          fillCol: 0xffeed6, fillI: 0.45, rimCol: 0x9bc0ff, rimI: 0.55,
          mtn: 0x182236, city: 0x141a26, wallEm: 0x6e6e6e, crowdEm: 0x282828, beamOp: 0.05,
        },
      };
      RT.tod = 'day';
      RT.setTimeOfDay = function (mode) {
        const P = TOD_PRESETS[mode] || TOD_PRESETS.day;
        RT.tod = mode;
        renderer.toneMappingExposure = P.exp;
        scene.background.setHex(P.fog);
        scene.fog.color.setHex(P.fog);
        scene.fog.density = P.fogD;
        const u = RT.skyDome.userData.uniforms;
        u.uZenith.value.setHex(P.zen); u.uMid.value.setHex(P.mid); u.uHoriz.value.setHex(P.hor);
        u.uSunDir.value.set(...P.sunDir).normalize(); u.uSunCol.value.setHex(P.sunCol);
        u.uCloudLit.value.setHex(P.cLit); u.uCloudShd.value.setHex(P.cShd);
        u.uCloudAmt.value = P.cAmt; u.uStars.value = P.stars;
        hemi.color.setHex(P.hemiSky); hemi.groundColor.setHex(P.hemiGnd); hemi.intensity = P.hemiI;
        key.color.setHex(P.keyCol); key.intensity = P.keyI; key.position.set(...P.keyPos);
        fill1.color.setHex(P.fillCol); fill1.intensity = P.fillI;
        rim.color.setHex(P.rimCol); rim.intensity = P.rimI;
        if (RT.horizon) {
          RT.horizon.userData.mMat.color.setHex(P.mtn);
          if (RT.horizon.userData.foothillMat) RT.horizon.userData.foothillMat.color.setHex(mode === 'day' ? 0x2f5a44 : mode === 'dusk' ? 0x353142 : 0x101c20);
          RT.horizon.userData.bMat.emissive.setHex(mode === 'day' ? 0x0c1018 : mode === 'dusk' ? 0x3d3326 : 0x8a7248);
          RT.horizon.userData.tMat.color.setHex(mode === 'day' ? 0x558494 : mode === 'dusk' ? 0x486270 : 0x26444e);
          RT.horizon.userData.tMat.emissive.setHex(mode === 'day' ? 0x08161a : mode === 'dusk' ? 0x1a3030 : 0x1f4f4a);
        }
        if (RT.wallMat) RT.wallMat.emissive.setHex(P.wallEm);
        if (RT.crowdMat) RT.crowdMat.emissive.setHex(P.crowdEm);
        if (RT.beams) RT.beams.forEach(b => { b.material.opacity = P.beamOp; b.visible = P.beamOp > 0.001; });
        // Bake live IBL reflection map from the sky dome!
        const envScene = new THREE.Scene();
        const envSky = RT.skyDome.clone();
        envSky.material = RT.skyDome.material;
        envScene.add(envSky);
        if (envRT) envRT.dispose();
        envRT = pmrem.fromScene(envScene, 0.02);
        scene.environment = envRT.texture;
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
      // Backlit outfield ad wall so sponsor panels stay crisp & vibrant!
      const wallMat = new THREE.MeshStandardMaterial({ map: tWall, emissiveMap: tWall, emissive: new THREE.Color(0x1a1a1a), roughness: 0.65, side: THREE.DoubleSide });
      RT.wallMat = wallMat;
      const wallM = new THREE.Mesh(makeRibbonGeo(THREE, -46, 46, fDist, fDist, 0, E.FENCE_H, 48, 2), wallMat);
      wallM.receiveShadow = true; stadiumGroup.add(wallM);

      const crowdMat = new THREE.MeshStandardMaterial({ map: tCrowd, emissiveMap: tCrowd, emissive: new THREE.Color(0x0c0c0e), roughness: 0.92, side: THREE.DoubleSide });
      RT.crowdMat = crowdMat;
      // Open-air classic CPBL outfield bleachers (low profile so blue sky, volumetric clouds, Taiwan mountains & Taipei 101 shine!)
      stadiumGroup.add(new THREE.Mesh(makeRibbonGeo(THREE, -95, 95, a => fDist(a) + 8, a => fDist(a) + 46, 10, 28, 64, 5), crowdMat));
      stadiumGroup.add(new THREE.Mesh(
        makeRibbonGeo(THREE, -95, 95, a => fDist(a) + 46, a => fDist(a) + 48, 28, 33, 64, 4),
        new THREE.MeshBasicMaterial({ map: tRibbon, side: THREE.DoubleSide })
      ));

      [-45, 45].forEach(ang => {
        const d = E.fenceDist(45);
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 74, 10), new THREE.MeshStandardMaterial({ color: 0xffd700, emissive: 0x554000, roughness: 0.4 }));
        p.position.set(tx(d * Math.sin(ang * DEG)), 37, d * Math.cos(ang * DEG)); stadiumGroup.add(p);
      });
      [[-34, 470], [-14, 495], [14, 495], [34, 470]].forEach(([ang, d]) => {
        const lx = tx(d * Math.sin(ang * DEG)), lz = d * Math.cos(ang * DEG);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.4, 120, 10), new THREE.MeshStandardMaterial({ color: 0x2a3344, metalness: 0.6, roughness: 0.4 }));
        pole.position.set(lx, 60, lz); stadiumGroup.add(pole);
        const bank = new THREE.Mesh(new THREE.BoxGeometry(34, 14, 3), new THREE.MeshBasicMaterial({ color: 0xfff8dc }));
        bank.position.set(lx, 118, lz); bank.lookAt(0, 0, 60); stadiumGroup.add(bank);
        // Volumetric floodlight cone shining onto the field (additive blending)
        const beamMat = new THREE.MeshBasicMaterial({
          color: 0xfff3d0,
          transparent: true,
          opacity: 0.045,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        });
        const beam = new THREE.Mesh(new THREE.ConeGeometry(85, 320, 20, 1, true), beamMat);
        beam.position.set(lx * 0.55, 85, lz * 0.55 + 30);
        beam.lookAt(0, 0, 60);
        beam.rotateX(-Math.PI / 2);
        stadiumGroup.add(beam);
        RT.beams.push(beam);
      });

      // 3D Dugouts cleanly OUTSIDE 1B & 3B foul lines (parallel to foul lines: rot = -side * 45deg in Three.js!)
      const dugoutMat = new THREE.MeshStandardMaterial({ color: 0x161d2b, roughness: 0.6, metalness: 0.2 });
      const dugoutRoofMat = new THREE.MeshStandardMaterial({ color: 0x0b101b, roughness: 0.5, metalness: 0.4 });
      [-1, 1].forEach(side => {
        const dx = tx(side * 96), dz = 32;
        const dug = new THREE.Mesh(new THREE.BoxGeometry(10, 7.5, 56), dugoutMat);
        dug.position.set(dx, 3.75, dz); dug.rotation.y = -side * Math.PI * 0.25;
        dug.castShadow = true; dug.receiveShadow = true; stadiumGroup.add(dug);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(12, 1.2, 59), dugoutRoofMat);
        roof.position.set(dx, 7.8, dz); roof.rotation.y = -side * Math.PI * 0.25;
        stadiumGroup.add(roof);
      });

      const jcv = document.createElement('canvas'); jcv.width = 512; jcv.height = 192;
      RT.jumboCtx = jcv.getContext('2d');
      RT.jumboTex = new THREE.CanvasTexture(jcv); RT.jumboTex.encoding = THREE.sRGBEncoding;
      RT.jumboKey = '';
      // Sleek compact CF Jumbotron so the sky, clouds & Taiwan mountains frame center field!
      const jFrame = new THREE.Mesh(new THREE.BoxGeometry(108, 38, 5), new THREE.MeshStandardMaterial({ color: 0x090e1a, metalness: 0.5, roughness: 0.5 }));
      jFrame.position.set(0, 36, 418); stadiumGroup.add(jFrame);
      const jScreen = new THREE.Mesh(new THREE.PlaneGeometry(102, 32), new THREE.MeshBasicMaterial({ map: RT.jumboTex, side: THREE.DoubleSide }));
      jScreen.position.set(0, 36, 415.2); jScreen.rotation.y = Math.PI; stadiumGroup.add(jScreen);
      // Steel support legs for jumbotron
      [-42, 42].forEach(lx => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(4, 24, 4), new THREE.MeshStandardMaterial({ color: 0x1c2330, metalness: 0.5, roughness: 0.5 }));
        leg.position.set(lx, 12, 419); stadiumGroup.add(leg);
      });

      // Catcher's mitt
      const mittMat = new THREE.MeshStandardMaterial({ roughness: 0.52 });
      setHexLin(mittMat.color, '#5c2f12');
      const mitt = new THREE.Mesh(new THREE.SphereGeometry(0.40, 16, 12), mittMat);
      mitt.castShadow = true; scene.add(mitt); RT.mitt = mitt;

      // Baseball + pooled 3D pitch comet trail
      const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshStandardMaterial({ map: tBall, roughness: 0.25 }));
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

      // Fielder / runner pool
      RT.fieldPool = [];
      for (let i = 0; i < 16; i++) {
        const rig = makeHumanRig(THREE, '#ffffff', '#222222', false);
        rig.scale.set(1.28, 1.28, 1.28); rig.visible = false;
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
      const jerseyTexCache = {};
      function getJerseyTex(team, isBack) {
        const key = `${team.id}_${isBack ? 'b' : 'f'}`;
        if (jerseyTexCache[key]) return jerseyTexCache[key];
        const c = document.createElement('canvas'); c.width = 256; c.height = 256;
        const g = c.getContext('2d');
        g.clearRect(0, 0, 256, 256);
        // Transparent background so only crisp CPBL logo, piping & number float smoothly on Mixamo chest!
        if (!isBack) {
          g.fillStyle = team.color2; g.fillRect(122, 0, 12, 256);
          g.fillStyle = team.text || '#fff';
          g.font = '900 68px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 6;
          g.strokeText(team.abbr, 128, 120);
          g.fillText(team.abbr, 128, 120);
        } else {
          g.fillStyle = team.text || '#fff';
          g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 6;
          g.font = '900 112px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          const num = team.id === 'brothers' ? '46' : team.id === 'lions' ? '24' : team.id === 'monkeys' ? '39' : team.id === 'guardians' ? '18' : team.id === 'dragons' ? '4' : '9';
          g.strokeText(num, 128, 148); g.fillText(num, 128, 148);
          g.font = '800 36px sans-serif';
          g.strokeText(team.abbr, 128, 66); g.fillText(team.abbr, 128, 66);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding;
        jerseyTexCache[key] = tex;
        return tex;
      }

      // Attach sculpted 3D face + cap/helmet + jersey vest + pants/belt + glove directly to Mixamo bones!
      function attachBaseballGear(model, role) {
        model.updateMatrixWorld(true);
        const gearRefs = { capMats: [], jerseyShellMat: null, jerseyFrontMat: null, jerseyBackMat: null };
        const scaleInv = bone => {
          const v = new THREE.Vector3(); bone.getWorldScale(v);
          return v.y > 0.001 ? 1 / v.y : 1;
        };
        const mSkin = new THREE.MeshStandardMaterial({ roughness: 0.58 });
        setHexLin(mSkin.color, '#c98e68');
        const mDark = new THREE.MeshStandardMaterial({ color: 0x161212, roughness: 0.5 });
        const mCap = new THREE.MeshStandardMaterial({ roughness: role === 'batter' ? 0.22 : 0.45, metalness: role === 'batter' ? 0.16 : 0.05 });
        setHexLin(mCap.color, '#182032');
        gearRefs.capMats.push(mCap);

        // 1. FACE + EYES + BROWS + NOSE + CAP / HELMET on Head bone
        const headBone = findBone(model, /head$/i);
        if (headBone) {
          const inv = scaleInv(headBone);
          const hg = new THREE.Group();
          hg.userData.noTint = true;
          const mkS = (r, mat, x, y, z, sx, sy, sz) => {
            const m = new THREE.Mesh(new THREE.SphereGeometry(r * inv, 14, 12), mat);
            m.position.set(x * inv, y * inv, z * inv);
            if (sx) m.scale.set(sx, sy, sz);
            m.userData.noTint = true; m.castShadow = true;
            hg.add(m); return m;
          };
          // smooth skin face covering the mannequin head front
          mkS(0.41, mSkin, 0, 0.32, 0.04, 0.94, 1.06, 0.98);
          // nose bridge
          mkS(0.08, mSkin, 0, 0.28, 0.42, 0.8, 1.1, 1.1);
          // eyes & eyebrows (Mixamo head faces +Z)
          mkS(0.05, mDark, -0.14, 0.38, 0.39, 1, 0.9, 0.7);
          mkS(0.05, mDark,  0.14, 0.38, 0.39, 1, 0.9, 0.7);
          [-0.14, 0.14].forEach(ex => {
            const brow = new THREE.Mesh(new THREE.BoxGeometry(0.14 * inv, 0.03 * inv, 0.04 * inv), mDark);
            brow.position.set(ex * inv, 0.46 * inv, 0.4 * inv); brow.userData.noTint = true; hg.add(brow);
          });
          // ears
          mkS(0.09, mSkin, -0.39, 0.32, 0.0, 0.6, 1.0, 0.8);
          mkS(0.09, mSkin,  0.39, 0.32, 0.0, 0.6, 1.0, 0.8);

          // Baseball cap (pitcher) or glossy earflap batting helmet (batter)
          const crown = mkS(0.44, mCap, 0, 0.48, -0.02, 1.0, 0.82, 1.04);
          crown.castShadow = true;
          const brim = new THREE.Mesh(new THREE.BoxGeometry(0.56 * inv, 0.06 * inv, 0.44 * inv), mCap);
          brim.position.set(0, 0.50 * inv, 0.44 * inv); brim.rotation.x = 0.08;
          brim.userData.noTint = true; hg.add(brim);
          if (role === 'batter') {
            // Earflap facing pitcher (right side for RHB)
            mkS(0.18, mCap, -0.37, 0.31, 0.08, 0.55, 1.05, 1.0);
          }
          headBone.add(hg);
        }

        // 2. JERSEY FRONT/BACK LOGO & NUMBER snugly over the REAL Mixamo athletic torso (no stiff barrel!)
        const chestBone = findBone(model, /spine2$/i) || findBone(model, /spine1$/i) || findBone(model, /spine$/i);
        if (chestBone) {
          const inv = scaleInv(chestBone);
          const mFront = new THREE.MeshStandardMaterial({ roughness: 0.68, metalness: 0.02, transparent: true });
          const mBack = new THREE.MeshStandardMaterial({ roughness: 0.68, metalness: 0.02, transparent: true });
          gearRefs.jerseyFrontMat = mFront;
          gearRefs.jerseyBackMat = mBack;

          // Slightly curved sleek plates hug the sculpted Mixamo chest & back cleanly
          const frontPanel = new THREE.Mesh(new THREE.CylinderGeometry(0.46 * inv, 0.40 * inv, 1.0 * inv, 12, 1, true, -0.75, 1.5), mFront);
          frontPanel.position.set(0, 0.24 * inv, 0.04 * inv);
          frontPanel.userData.noTint = true; chestBone.add(frontPanel);

          const backPanel = new THREE.Mesh(new THREE.CylinderGeometry(0.46 * inv, 0.40 * inv, 1.0 * inv, 12, 1, true, Math.PI - 0.75, 1.5), mBack);
          backPanel.position.set(0, 0.24 * inv, -0.04 * inv);
          backPanel.userData.noTint = true; chestBone.add(backPanel);
        }

        // 3. SLEEK FITTED BELT on Hips
        const hipsBone = findBone(model, /hips$/i);
        if (hipsBone) {
          const inv = scaleInv(hipsBone);
          const mBelt = new THREE.MeshStandardMaterial({ color: 0x161619, roughness: 0.45 });
          const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.46 * inv, 0.45 * inv, 0.12 * inv, 16), mBelt);
          belt.scale.set(1.04, 1, 0.76);
          belt.position.set(0, 0.06 * inv, 0);
          belt.userData.noTint = true; hipsBone.add(belt);
        }

        // 4. LEATHER GLOVE on LeftHand (for pitcher)
        if (role === 'pitcher') {
          const lHand = findBone(model, /lefthand$/i);
          if (lHand) {
            const inv = scaleInv(lHand);
            const mGlove = new THREE.MeshStandardMaterial({ roughness: 0.52 });
            setHexLin(mGlove.color, '#5c2f12');
            const glove = new THREE.Mesh(new THREE.SphereGeometry(0.32 * inv, 12, 10), mGlove);
            glove.scale.set(0.95, 1.15, 0.75);
            glove.position.set(0, 0.16 * inv, 0.08 * inv);
            glove.userData.noTint = true; glove.castShadow = true;
            lHand.add(glove);
          }
        }
        return gearRefs;
      }

      RT._updateGear = function (wrapper, team) {
        if (!wrapper || !wrapper.userData.gear) return;
        const gr = wrapper.userData.gear;
        gr.capMats.forEach(m => setHexLin(m.color, team.color2));
        if (gr.jerseyShellMat) setHexLin(gr.jerseyShellMat.color, team.color);
        if (gr.jerseyFrontMat) {
          const tf = getJerseyTex(team, false);
          if (gr.jerseyFrontMat.map !== tf) { gr.jerseyFrontMat.map = tf; gr.jerseyFrontMat.needsUpdate = true; }
        }
        if (gr.jerseyBackMat) {
          const tb = getJerseyTex(team, true);
          if (gr.jerseyBackMat.map !== tb) { gr.jerseyBackMat.map = tb; gr.jerseyBackMat.needsUpdate = true; }
        }
      };

      function tintCharacter(model, colorHex, color2Hex) {
        if (!model) return;
        const c1 = new THREE.Color(); setHexLin(c1, colorHex);
        const c2 = color2Hex ? new THREE.Color() : null;
        if (c2) setHexLin(c2, color2Hex);
        model.traverse(o => {
          if (o.isMesh && o.material && !o.userData.noTint) {
            const isJoint = /joint/i.test(o.name || '');
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            mats.forEach(m => {
              if (!m.map && m.color) {
                // Keep mannequin base clean jersey color / dark trim undershirt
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
        if (!hips || !rHand || !clip) return { releaseU: 0.55, baseYaw: Math.PI, dur: 2.0 };
        const N = 80, hPos = [], rPos = [];
        const tmp = new THREE.Vector3();
        action.paused = false;
        for (let i = 0; i <= N; i++) {
          action.time = (i / N) * clip.duration;
          mixer.update(0);
          model.updateMatrixWorld(true);
          hips.getWorldPosition(tmp); hPos.push(tmp.clone());
          rHand.getWorldPosition(tmp); rPos.push(tmp.clone());
        }
        action.time = 0; mixer.update(0); action.paused = true;
        // 1. Primary throw direction from hip stride (start -> follow-through)
        const dir = new THREE.Vector3().subVectors(hPos[N], hPos[0]).setY(0);
        if (dir.lengthSq() < 0.05) {
          // fallback: max hand reach away from hips
          let bestD = 0;
          for (let i = 0; i <= N; i++) {
            const d = new THREE.Vector3().subVectors(rPos[i], hPos[i]).setY(0);
            if (d.lengthSq() > bestD) { bestD = d.lengthSq(); dir.copy(d); }
          }
        }
        dir.normalize();
        // 2. True release frame = peak forward hand velocity projected onto throwDir (between 25% and 80%)
        let peakI = Math.floor(N * 0.52), peakFwd = -Infinity;
        for (let i = Math.floor(N * 0.25); i <= Math.floor(N * 0.80); i++) {
          const vel = new THREE.Vector3().subVectors(rPos[i], rPos[i - 1]).setY(0);
          const fwd = vel.dot(dir);
          if (fwd > peakFwd) { peakFwd = fwd; peakI = i; }
        }
        const releaseU = peakI / N;
        // Align throwDir (dx, dz) straight toward home plate (0, 0, -1): yaw = atan2(dx, -dz)
        const baseYaw = Math.atan2(dir.x, -dir.z);
        return { releaseU, baseYaw, rHand, hips, dur: clip.duration };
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
          if (man.pitcher) {
            loadModelAuto(man.pitcher, (model, anims) => {
              RT.pitcher.visible = false;
              RT.pitcherGLB = setupCharacterMixer('pitcher', model, anims, ['pitch', 'windup', 'throw', 'mixamo'], ['idle', 'ready']);
              RT.pitcherGLB.userData.gear = attachBaseballGear(model, 'pitcher');
            });
          }
          if (man.batter) {
            loadModelAuto(man.batter, (model, anims) => {
              RT.batter.visible = false;
              RT.batterGLB = setupCharacterMixer('batter', model, anims, ['swing', 'hit', 'bat', 'strike', 'mixamo'], ['idle', 'ready']);
              RT.batterGLB.userData.gear = attachBaseballGear(model, 'batter');
              attachBatToHand(model);
            });
          }
        }).catch(() => {});
      }

      // Fluttering CPBL stadium flags atop CF bleachers!
      RT.flags = [];
      [-28, -18, 18, 28].forEach((ang, i) => {
        const d = fDist(ang) + 46;
        const fx = tx(d * Math.sin(ang * DEG)), fz = d * Math.cos(ang * DEG);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 22, 6), new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.7, roughness: 0.3 }));
        pole.position.set(fx, 43, fz); stadiumGroup.add(pole);
        const flagColors = [0xf2c200, 0xf37021, 0xd0112b, 0x0e6b54];
        const flag = new THREE.Mesh(new THREE.PlaneGeometry(11, 6, 4, 1), new THREE.MeshStandardMaterial({ color: flagColors[i], side: THREE.DoubleSide, roughness: 0.7 }));
        flag.position.set(fx + 5.5, 51, fz); stadiumGroup.add(flag);
        RT.flags.push(flag);
      });

      // Subtle floating sunlit atmospheric dust motes drifting across the diamond
      const mCnt = 120, mArr = new Float32Array(mCnt * 3);
      for (let i = 0; i < mCnt; i++) {
        mArr[i * 3] = (Math.random() - 0.5) * 140;
        mArr[i * 3 + 1] = 2 + Math.random() * 48;
        mArr[i * 3 + 2] = Math.random() * 200;
      }
      const moteGeo = new THREE.BufferGeometry();
      moteGeo.setAttribute('position', new THREE.BufferAttribute(mArr, 3));
      const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({ color: 0xfff8e0, size: 0.55, transparent: true, opacity: 0.35, depthWrite: false }));
      scene.add(motes); RT.motes = motes;

      RT.setTimeOfDay('day');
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
    if (RT.skyDome && RT.skyDome.userData.uniforms) RT.skyDome.userData.uniforms.uTime.value = swayT;
    if (RT.tRibbon) RT.tRibbon.offset.x = (swayT * 0.045) % 1;
    if (RT.flags) RT.flags.forEach((f, i) => { f.rotation.y = Math.sin(swayT * 3.8 + i) * 0.25; });
    if (RT.horizon && RT.horizon.userData.beacon) RT.horizon.userData.beacon.visible = Math.sin(swayT * 3.5) > -0.2;
    if (RT.motes) RT.motes.rotation.y = swayT * 0.01;
    const swayX = Math.sin(swayT * 0.6) * 0.06;
    const swayY = Math.cos(swayT * 0.45) * 0.04;
    RT.camera.position.set(swayX + (sh ? (Math.random() - 0.5) * sh * 0.02 : 0), 4.35 + swayY + (sh ? (Math.random() - 0.5) * sh * 0.02 : 0), -16);
    RT.camera.lookAt(0, 2.6, 60);

    updateJumboTex(g, st.radarKmh);
    RT.fieldPool.forEach(r => { r.visible = false; });
    RT.landRing.visible = false;

    if (g) {
      const hand = g.pitcher.throws === 'L' ? -1 : 1;
      const ph = st.pitcherPhase || 0;
      const pObj = RT.pitcherGLB || RT.pitcher;
      pObj.visible = true;
      if (RT.pitcherGLB && RT.mixers.pitcher && RT.mixers.pitcher.actAction) {
        if (RT._tint) RT._tint(RT.pitcherGLB, g.fld.color, g.fld.color2);
        if (RT._updateGear) RT._updateGear(RT.pitcherGLB, g.fld);
        const mx = RT.mixers.pitcher;
        const relU = (mx.meta && mx.meta.releaseU) ? mx.meta.releaseU : 0.55;
        // Map game pitcherPhase 0..0.85 -> Mixamo 0..releaseU, and 0.85..1.0 -> releaseU..1.0!
        const clipU = ph <= 0.85
          ? (ph / 0.85) * relU
          : relU + ((ph - 0.85) / 0.15) * (1 - relU);
        // Mixamo clip includes its own mound stride -> keep wrapper anchored at rubber (60.5)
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
        if (RT._updateGear) RT._updateGear(RT.batterGLB, g.bat);
        const mx = RT.mixers.batter;
        const m = mx.meta || { startU: 0, endU: 1 };
        // Inner model is already rotated to align peak swing toward +Z; outer wrapper mirrors R/L cleanly!
        RT.batterGLB.rotation.y = 0;
        RT.batterGLB.scale.x = sx > 0 ? -1 : 1;
        const sw = st.swing == null ? 0 : Math.min(1, st.swing);
        const clipU = m.startU + sw * (m.endU - m.startU);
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
      RT.mitt.visible = !!st.mitt;
      if (st.mitt) RT.mitt.position.set(tx(st.mitt.x), st.mitt.y, -1.6);
    }

    RT.ballMesh.visible = !!st.ball;
    if (st.ball) {
      RT.ballMesh.position.set(tx(st.ball.x), st.ball.y, st.ball.z);
      RT.ballMesh.rotation.x = st.ball.z * 0.65;
      RT.ballMesh.scale.setScalar(0.82);
    }
    const trail = st.ballTrail || [];
    const tc = st.ballTrailColor || '#ffffff';
    RT.trailPool.forEach((tm, i) => {
      if (i < trail.length - 1 && st.ball) {
        const pt = trail[i];
        tm.visible = true;
        tm.position.set(tx(pt.x), pt.y, pt.z);
        tm.material.color.set(tc);
        const a = (i + 1) / trail.length;
        tm.material.opacity = a * 0.38;
        tm.scale.setScalar(0.45 + a * 0.65);
      } else {
        tm.visible = false;
      }
    });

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
    for (const th of anim.throws) {
      if (t >= th.t0 && t <= th.t1) {
        const u = (t - th.t0) / (th.t1 - th.t0), d = Math.hypot(th.to.x - th.from.x, th.to.z - th.from.z);
        return { x: th.from.x + (th.to.x - th.from.x) * u, z: th.from.z + (th.to.z - th.from.z) * u, y: 5 + Math.sin(u * Math.PI) * d * 0.055 };
      }
    }
    return { x: last.x, y: 4, z: last.z };
  }

  RT.drawField = function (st) {
    if (!RT.ready) return;
    const play = st.play, anim = play.anim, t = st.t, b = ballAt(anim, t), isHR = play.kind === 'HR';
    RT.camera.fov = (2 * Math.atan(H / (2 * (isHR ? 900 : 840))) * 180) / Math.PI;
    RT.camera.updateProjectionMatrix();
    RT.camera.position.set(tx(E.clamp(b.x * 0.22, -45, 45)), isHR ? 92 : 114, isHR ? -135 : -162);
    RT.camera.lookAt(tx(b.x * 0.48), Math.max(2, b.y * 0.32), Math.max(125, Math.min(340, b.z * 0.72 + 70)));

    updateJumboTex(st.game, null);
    RT.pitcher.visible = false; RT.batter.visible = false; RT.mitt.visible = false;
    if (RT.pitcherGLB) RT.pitcherGLB.visible = false;
    if (RT.batterGLB) RT.batterGLB.visible = false;

    const lastB = anim.ball[anim.ball.length - 1];
    if (!isHR && anim.catchT && t < anim.catchT && Math.hypot(lastB.x, lastB.z) > 130) {
      RT.landRing.visible = true;
      RT.landRing.position.set(tx(lastB.x), 0.25, lastB.z);
      const p = 1 + Math.sin(t * 14) * 0.14;
      RT.landRing.scale.setScalar(p);
    } else {
      RT.landRing.visible = false;
    }

    let pi = 0;
    function poseRunner(rig, moving, time) {
      const u = rig.userData;
      if (!u || !u.lLegPivot) return;
      const s = moving ? Math.sin(time * 15) * 0.85 : 0;
      u.lLegPivot.rotation.x = s; u.rLegPivot.rotation.x = -s;
      u.lArmPivot.rotation.x = -s * 0.8; u.rArmPivot.rotation.x = s * 0.8;
      rig.rotation.x = moving ? 0.14 : 0;
    }
    for (const f of anim.field) {
      const rig = RT.fieldPool[pi++]; if (!rig) break;
      const k = keyAt(anim.fielders[f.pos], t);
      const active = f.pos === anim.fielder && t > 0.15;
      const moving = active && anim.catchT && t < anim.catchT;
      applyTeamColors(rig, st.fldTeam);
      rig.position.set(tx(k.x), 0, k.z);
      poseRunner(rig, moving, t);
      rig.visible = true;
    }
    for (const r of anim.runners) {
      const rig = RT.fieldPool[pi++]; if (!rig) break;
      const k = keyAt(r.keys, t);
      const end = r.keys[r.keys.length - 1].t, start = r.keys[0].t;
      const moving = t > start && t < end;
      applyTeamColors(rig, st.batTeam);
      rig.position.set(tx(k.x), 0, k.z);
      poseRunner(rig, moving, t);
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
