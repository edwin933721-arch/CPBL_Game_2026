/* CPBL Baseball 2026 - Real-time WebGL 3D Broadcast Renderer (zero external dependencies) */
(function (root) {
  'use strict';

  const E = root.Engine;
  const W = 1280, H = 720, DEG = Math.PI / 180;

  // ------------------------------------------------------------ shaders
  const VS_MAIN = `
    attribute vec3 aPos;
    attribute vec3 aNorm;
    attribute vec2 aUv;
    uniform mat4 uView;
    uniform mat4 uProj;
    uniform mat4 uModel;
    varying vec3 vWorldPos;
    varying vec3 vWorldNorm;
    varying vec2 vUv;
    void main() {
      vec4 wp = uModel * vec4(aPos, 1.0);
      vWorldPos = wp.xyz;
      // uniform / simple scale safe normal transform via upper 3x3
      vWorldNorm = normalize(mat3(uModel) * aNorm);
      vUv = aUv;
      gl_Position = uProj * uView * wp;
    }
  `;

  const FS_MAIN = `
    precision mediump float;
    varying vec3 vWorldPos;
    varying vec3 vWorldNorm;
    varying vec2 vUv;
    uniform vec3 uColor;
    uniform vec3 uCamPos;
    uniform float uUseTex;
    uniform sampler2D uTex;
    uniform float uRoughness;   // 0.05 shiny .. 1.0 matte
    uniform float uMetal;       // 0..1
    uniform float uEmissive;    // 0..2 self-lit
    uniform float uAlpha;
    uniform float uFogDensity;
    uniform vec3 uFogColor;
    uniform float uRimStrength;
    uniform float uWrap;        // wrap diffuse for soft skin/cloth

    void main() {
      vec4 tex = (uUseTex > 0.5) ? texture2D(uTex, vUv) : vec4(1.0);
      // Linearize sRGB canvas textures so lighting + ACES tone mapping + gamma don't double-brighten!
      vec3 texLin = (uUseTex > 0.5) ? pow(max(tex.rgb, vec3(0.0)), vec3(2.2)) : vec3(1.0);
      vec3 base = uColor * texLin;
      float alpha = uAlpha * tex.a;
      if (alpha < 0.03) discard;

      if (uEmissive > 0.99) {
        vec3 ec = base * uEmissive;
        ec = (ec * (2.51 * ec + 0.03)) / (ec * (2.43 * ec + 0.59) + 0.14);
        ec = pow(clamp(ec, 0.0, 1.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(ec, alpha);
        return;
      }

      vec3 N = normalize(vWorldNorm);
      vec3 V = normalize(uCamPos - vWorldPos);
      if (dot(N, V) < 0.0) N = -N;

      // Moody night-game twilight hemisphere ambient
      float skyMix = N.y * 0.5 + 0.5;
      vec3 ambient = mix(vec3(0.04, 0.06, 0.05), vec3(0.11, 0.14, 0.24), skyMix);

      // Four stadium floodlight banks around the bowl (balanced for rich cinema contrast)
      vec3 lDirs[4];
      vec3 lCols[4];
      lDirs[0] = normalize(vec3(-0.62, 0.72, 0.30));  lCols[0] = vec3(1.00, 0.93, 0.82) * 0.44;
      lDirs[1] = normalize(vec3( 0.62, 0.72, 0.30));  lCols[1] = vec3(1.00, 0.92, 0.80) * 0.40;
      lDirs[2] = normalize(vec3(-0.35, 0.55, -0.76)); lCols[2] = vec3(0.80, 0.86, 1.00) * 0.28;
      lDirs[3] = normalize(vec3( 0.35, 0.60, 0.72));  lCols[3] = vec3(0.95, 0.82, 0.72) * 0.24;

      vec3 diff = vec3(0.0);
      vec3 spec = vec3(0.0);
      float shininess = mix(96.0, 6.0, uRoughness);
      float specStr = mix(0.85, 0.08, uRoughness) + uMetal * 0.35;

      for (int i = 0; i < 4; i++) {
        vec3 L = lDirs[i];
        float ndl = max(0.0, (dot(N, L) + uWrap) / (1.0 + uWrap));
        diff += lCols[i] * ndl;
        vec3 H = normalize(L + V);
        float s = pow(max(0.0, dot(N, H)), shininess) * specStr;
        spec += lCols[i] * s * mix(vec3(1.0), base, uMetal);
      }

      // Fresnel rim light from stadium lights behind players (classic MLB The Show pop!)
      float rim = pow(1.0 - max(0.0, dot(N, V)), 3.2) * uRimStrength;
      vec3 rimCol = vec3(0.85, 0.90, 1.0) * rim;

      vec3 lit = base * (ambient + diff) + spec + rimCol + base * uEmissive;

      // Subtle atmospheric distance fog
      float dist = length(uCamPos - vWorldPos);
      float fog = clamp(1.0 - exp(-dist * uFogDensity), 0.0, 0.65);
      lit = mix(lit, uFogColor, fog);

      // Soft ACES-ish filmic tone mapping & gamma
      lit = (lit * (2.51 * lit + 0.03)) / (lit * (2.43 * lit + 0.59) + 0.14);
      lit = pow(clamp(lit, 0.0, 1.0), vec3(1.0 / 2.2));
      gl_FragColor = vec4(lit, alpha);
    }
  `;

  // Sky dome shader (twilight stadium sky + sunset glow + stars)
  const VS_SKY = `
    attribute vec3 aPos;
    uniform mat4 uView;
    uniform mat4 uProj;
    varying vec3 vDir;
    void main() {
      vDir = normalize(aPos);
      mat4 vRot = uView;
      vRot[3][0] = 0.0; vRot[3][1] = 0.0; vRot[3][2] = 0.0;
      vec4 p = uProj * vRot * vec4(aPos * 900.0, 1.0);
      gl_Position = p.xyww;
    }
  `;
  const FS_SKY = `
    precision mediump float;
    varying vec3 vDir;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main() {
      float h = clamp(vDir.y, 0.0, 1.0);
      vec3 zenith = vec3(0.02, 0.04, 0.12);
      vec3 mid    = vec3(0.09, 0.16, 0.36);
      vec3 horiz  = vec3(0.46, 0.25, 0.27);
      vec3 glow   = vec3(0.88, 0.48, 0.28);
      vec3 col = mix(horiz, mid, smoothstep(0.0, 0.24, h));
      col = mix(col, zenith, smoothstep(0.18, 0.72, h));
      // sunset band behind center-left field
      float sunAlign = max(0.0, dot(normalize(vec3(vDir.x, 0.0, vDir.z)), normalize(vec3(-0.35, 0.0, 0.93))));
      col += glow * pow(sunAlign, 4.0) * (1.0 - smoothstep(0.0, 0.34, h)) * 0.55;
      // subtle stars
      if (h > 0.18) {
        vec2 suv = floor(vDir.xz / max(0.08, h) * 90.0);
        float st = step(0.9965, hash(suv));
        col += vec3(0.85, 0.9, 1.0) * st * smoothstep(0.18, 0.45, h) * 0.85;
      }
      // soft clouds
      float c = sin(vDir.x * 11.0 + vDir.z * 5.0) * cos(vDir.z * 9.0 - vDir.x * 3.0);
      float cloud = smoothstep(0.35, 0.85, c) * smoothstep(0.04, 0.18, h) * (1.0 - smoothstep(0.28, 0.65, h));
      col = mix(col, vec3(0.55, 0.42, 0.48), cloud * 0.28);
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // ------------------------------------------------------------ math helpers
  function m4Id() { return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]); }
  function m4Mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      }
    }
    return o;
  }
  function m4TRS(tx, ty, tz, rx, ry, rz, sx, sy, sz) {
    const cx = Math.cos(rx), sxr = Math.sin(rx);
    const cy = Math.cos(ry), syr = Math.sin(ry);
    const cz = Math.cos(rz), szr = Math.sin(rz);
    // R = Ry * Rx * Rz
    const m = new Float32Array(16);
    m[0] = (cy * cz + syr * sxr * szr) * sx;
    m[1] = (cx * szr) * sx;
    m[2] = (-syr * cz + cy * sxr * szr) * sx;
    m[4] = (-cy * szr + syr * sxr * cz) * sy;
    m[5] = (cx * cz) * sy;
    m[6] = (syr * szr + cy * sxr * cz) * sy;
    m[8] = (syr * cx) * sz;
    m[9] = (-sxr) * sz;
    m[10] = (cy * cx) * sz;
    m[12] = tx; m[13] = ty; m[14] = tz; m[15] = 1;
    return m;
  }
  // Matrix mapping segment from p0 to p1 using unit cylinder (height 1 along +Y centered at 0)
  function m4Segment(p0, p1, r0, r1) {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
    const len = Math.hypot(dx, dy, dz) || 0.001;
    const yx = dx / len, yy = dy / len, yz = dz / len;
    const ref = Math.abs(yy) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let xx = yz * ref[1] - yy * ref[2];
    let xy = yx * ref[2] - yz * ref[0];
    let xz = yy * ref[0] - yx * ref[1];
    const xl = Math.hypot(xx, xy, xz) || 1; xx /= xl; xy /= xl; xz /= xl;
    const zx = yy * xz - yz * xy, zy = yz * xx - yx * xz, zz = yx * xy - yy * xx;
    const r = (r0 + (r1 != null ? r1 : r0)) * 0.5;
    const mx = (p0[0] + p1[0]) * 0.5, my = (p0[1] + p1[1]) * 0.5, mz = (p0[2] + p1[2]) * 0.5;
    return new Float32Array([
      xx * r, xy * r, xz * r, 0,
      yx * len, yy * len, yz * len, 0,
      zx * r, zy * r, zz * r, 0,
      mx, my, mz, 1
    ]);
  }
  // Matches Renderer.Cam coordinate convention EXACTLY:
  // screen-right = +X (1B), screen-up = +Y, into-screen = +Z (pitcher/CF)
  function buildViewProj(eye, target, focalPx, near, far) {
    const fx = target[0] - eye[0], fy = target[1] - eye[1], fz = target[2] - eye[2];
    const fl = Math.hypot(fx, fy, fz) || 1;
    const fw = [fx / fl, fy / fl, fz / fl];
    const rl = Math.hypot(fw[2], fw[0]) || 1;
    const rt = [fw[2] / rl, 0, -fw[0] / rl];
    const up = [
      fw[1] * rt[2] - fw[2] * rt[1],
      fw[2] * rt[0] - fw[0] * rt[2],
      fw[0] * rt[1] - fw[1] * rt[0],
    ];
    // view matrix transforms world -> (cx, cy, cz) where cz > 0 is in front
    const view = new Float32Array([
      rt[0], up[0], fw[0], 0,
      rt[1], up[1], fw[1], 0,
      rt[2], up[2], fw[2], 0,
      -(rt[0] * eye[0] + rt[1] * eye[1] + rt[2] * eye[2]),
      -(up[0] * eye[0] + up[1] * eye[1] + up[2] * eye[2]),
      -(fw[0] * eye[0] + fw[1] * eye[1] + fw[2] * eye[2]),
      1,
    ]);
    const sx = (2 * focalPx) / W;
    const sy = (2 * focalPx) / H;
    const a = (far + near) / (far - near);
    const b = (-2 * far * near) / (far - near);
    const proj = new Float32Array([
      sx, 0, 0, 0,
      0, sy, 0, 0,
      0, 0, a, 1,
      0, 0, b, 0,
    ]);
    return { view, proj, eye, fw, rt, up, f: focalPx };
  }
  function hexRgb(hex) {
    if (!hex || hex[0] !== '#') return [0.7, 0.7, 0.7];
    const n = parseInt(hex.slice(1), 16);
    // linear-ish from sRGB for richer PBR lighting
    const c = v => Math.pow(v / 255, 2.2);
    return [c((n >> 16) & 255), c((n >> 8) & 255), c(n & 255)];
  }

  // ------------------------------------------------------------ geometry builders
  function makeMesh(gl, data) {
    const m = { count: data.idx ? data.idx.length : data.pos.length / 3, indexed: !!data.idx };
    m.pos = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.pos); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.pos), gl.STATIC_DRAW);
    m.norm = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.norm); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.norm), gl.STATIC_DRAW);
    m.uv = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.uv); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.uv), gl.STATIC_DRAW);
    if (data.idx) {
      m.idx = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.idx);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(data.idx), gl.STATIC_DRAW);
    }
    return m;
  }

  function geoBox() {
    const pos = [
      -0.5,-0.5, 0.5,  0.5,-0.5, 0.5,  0.5, 0.5, 0.5, -0.5, 0.5, 0.5, // +Z
       0.5,-0.5,-0.5, -0.5,-0.5,-0.5, -0.5, 0.5,-0.5,  0.5, 0.5,-0.5, // -Z
      -0.5, 0.5, 0.5,  0.5, 0.5, 0.5,  0.5, 0.5,-0.5, -0.5, 0.5,-0.5, // +Y
      -0.5,-0.5,-0.5,  0.5,-0.5,-0.5,  0.5,-0.5, 0.5, -0.5,-0.5, 0.5, // -Y
       0.5,-0.5, 0.5,  0.5,-0.5,-0.5,  0.5, 0.5,-0.5,  0.5, 0.5, 0.5, // +X
      -0.5,-0.5,-0.5, -0.5,-0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5,-0.5, // -X
    ];
    const norm = [
      0,0,1, 0,0,1, 0,0,1, 0,0,1,
      0,0,-1, 0,0,-1, 0,0,-1, 0,0,-1,
      0,1,0, 0,1,0, 0,1,0, 0,1,0,
      0,-1,0, 0,-1,0, 0,-1,0, 0,-1,0,
      1,0,0, 1,0,0, 1,0,0, 1,0,0,
      -1,0,0, -1,0,0, -1,0,0, -1,0,0,
    ];
    const uv = [];
    for (let i = 0; i < 6; i++) uv.push(0,0, 1,0, 1,1, 0,1);
    const idx = [];
    for (let i = 0; i < 6; i++) { const o = i * 4; idx.push(o, o+1, o+2, o, o+2, o+3); }
    return { pos, norm, uv, idx };
  }

  function geoQuad() {
    return {
      pos: [-0.5,-0.5,0, 0.5,-0.5,0, 0.5,0.5,0, -0.5,0.5,0],
      norm: [0,0,-1, 0,0,-1, 0,0,-1, 0,0,-1],
      uv: [0,1, 1,1, 1,0, 0,0],
      idx: [0,1,2, 0,2,3],
    };
  }

  function geoSphere(lat, lon) {
    const pos = [], norm = [], uv = [], idx = [];
    for (let i = 0; i <= lat; i++) {
      const th = (i / lat) * Math.PI, st = Math.sin(th), ct = Math.cos(th);
      for (let j = 0; j <= lon; j++) {
        const ph = (j / lon) * Math.PI * 2, sp = Math.sin(ph), cp = Math.cos(ph);
        const x = st * cp, y = ct, z = st * sp;
        pos.push(x, y, z); norm.push(x, y, z); uv.push(j / lon, i / lat);
      }
    }
    for (let i = 0; i < lat; i++) {
      for (let j = 0; j < lon; j++) {
        const a = i * (lon + 1) + j, b = a + lon + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return { pos, norm, uv, idx };
  }

  function geoCylinder(seg) {
    const pos = [], norm = [], uv = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(c, -0.5, s, c, 0.5, s);
      norm.push(c, 0, s, c, 0, s);
      uv.push(i / seg, 0, i / seg, 1);
    }
    for (let i = 0; i < seg; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
    return { pos, norm, uv, idx };
  }

  function geoMound() {
    const pos = [], norm = [], uv = [], idx = [];
    const rings = 8, seg = 28;
    for (let r = 0; r <= rings; r++) {
      const fr = r / rings;
      const rad = fr * 10.5;
      const y = 0.85 * Math.cos(fr * Math.PI * 0.5) * Math.cos(fr * Math.PI * 0.5) - (fr > 0.92 ? 0.12 : 0.0);
      const ny = 1.0, nr = 0.25 * Math.sin(fr * Math.PI);
      for (let s = 0; s <= seg; s++) {
        const a = (s / seg) * Math.PI * 2, c = Math.cos(a), si = Math.sin(a);
        pos.push(c * rad, y, si * rad);
        const l = Math.hypot(c * nr, ny, si * nr);
        norm.push((c * nr) / l, ny / l, (si * nr) / l);
        uv.push(0.5 + c * fr * 0.5, 0.5 + si * fr * 0.5);
      }
    }
    for (let r = 0; r < rings; r++) {
      for (let s = 0; s < seg; s++) {
        const a = r * (seg + 1) + s, b = a + seg + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return { pos, norm, uv, idx };
  }

  function geoRibbon(a0, a1, r0, r1, y0, y1, steps, uvRepeatU) {
    const pos = [], norm = [], uv = [], idx = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = (a0 + (a1 - a0) * u) * DEG;
      const d0 = typeof r0 === 'function' ? r0(a / DEG) : r0;
      const d1 = typeof r1 === 'function' ? r1(a / DEG) : r1;
      const sa = Math.sin(a), ca = Math.cos(a);
      const x0 = d0 * sa, z0 = d0 * ca, x1 = d1 * sa, z1 = d1 * ca;
      pos.push(x0, y0, z0, x1, y1, z1);
      // normal facing upward & inward toward home plate
      const dr = d1 - d0, dy = y1 - y0, nl = Math.hypot(dr, dy) || 1;
      const nx = (-dy / nl) * sa, ny = Math.abs(dr) < 0.01 ? 0 : dr / nl, nz = (-dy / nl) * ca;
      norm.push(nx, Math.max(0.0, ny), nz, nx, Math.max(0.0, ny), nz);
      uv.push(u * (uvRepeatU || 1), 1, u * (uvRepeatU || 1), 0);
    }
    for (let i = 0; i < steps; i++) {
      const o = i * 2;
      idx.push(o, o + 1, o + 3, o, o + 3, o + 2);
    }
    return { pos, norm, uv, idx };
  }

  // ------------------------------------------------------------ procedural textures
  function makeGLTex(gl, canvas, wrapS, wrapT) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS || gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT || gl.REPEAT);
    return tex;
  }

  function makeFieldCanvas() {
    // Top-down field texture mapped from [-430..430] x [-60..430] -> crisp mowing bands, infield clay, chalk lines!
    const S = 1024;
    const c = document.createElement('canvas'); c.width = S; c.height = S;
    const g = c.getContext('2d');
    const wx = x => ((x + 430) / 860) * S;
    const wz = z => ((430 - z) / 490) * S; // +Z up on canvas

    // base turf
    g.fillStyle = '#265c29'; g.fillRect(0, 0, S, S);
    // alternating mowed stripes across outfield
    const stripeW = 26;
    for (let x = -430; x < 430; x += stripeW) {
      g.fillStyle = ((Math.round((x + 430) / stripeW)) % 2 === 0) ? '#327834' : '#26632a';
      g.fillRect(wx(x), 0, (stripeW / 860) * S + 1, S);
    }
    // subtle cross-mow diagonal sheen
    g.save(); g.globalAlpha = 0.14;
    for (let z = -60; z < 430; z += 36) {
      g.fillStyle = '#d4ffd8';
      g.fillRect(0, wz(z + 18), S, (18 / 490) * S);
    }
    g.restore();

    // subtle grass micro grain
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
      g.fillRect(Math.random() * S, Math.random() * S, 2, 2);
    }

    // warning track arc
    g.beginPath();
    g.moveTo(wx(0), wz(0));
    for (let a = -46; a <= 46; a += 1) {
      const r = E.fenceDist(Math.min(45, Math.abs(a)));
      g.lineTo(wx(r * Math.sin(a * DEG)), wz(r * Math.cos(a * DEG)));
    }
    g.closePath();
    g.strokeStyle = '#8b5732'; g.lineWidth = 42; g.stroke();

    // infield dirt arc (r=95 around mound at z=60.5)
    g.save();
    g.beginPath();
    g.moveTo(wx(0), wz(-14));
    for (let a = -49; a <= 49; a += 2) {
      const sx = Math.sin(a * DEG), sz = Math.cos(a * DEG);
      const b = -2 * 60.5 * sz, cc = 60.5 * 60.5 - 95 * 95;
      const d = (-b + Math.sqrt(Math.max(0, b * b - 4 * cc))) / 2;
      g.lineTo(wx(d * sx), wz(d * sz));
    }
    g.closePath();
    g.fillStyle = '#a86e3c'; g.fill();
    g.clip();
    for (let i = 0; i < 3200; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,220,180,0.12)' : 'rgba(65,35,12,0.14)';
      g.fillRect(Math.random() * S, Math.random() * S, 2, 2);
    }
    g.restore();

    // infield cutout grass diamond
    const B = E.BASES;
    g.beginPath();
    g.moveTo(wx(0), wz(15));
    g.lineTo(wx(B[1].x - 9), wz(B[1].z));
    g.lineTo(wx(0), wz(B[2].z - 11));
    g.lineTo(wx(B[3].x + 9), wz(B[3].z));
    g.closePath();
    g.fillStyle = '#327b35'; g.fill();
    g.strokeStyle = '#245826'; g.lineWidth = 2; g.stroke();

    // home plate dirt circle
    g.beginPath();
    g.ellipse(wx(0), wz(0), (13 / 860) * S, (13 / 490) * S, 0, 0, Math.PI * 2);
    g.fillStyle = '#a86e3c'; g.fill();

    // foul lines (crisp white chalk)
    g.strokeStyle = '#f8f8f8'; g.lineWidth = 3.2;
    g.beginPath();
    g.moveTo(wx(0), wz(0)); g.lineTo(wx(E.fenceDist(45) * Math.sin(45 * DEG)), wz(E.fenceDist(45) * Math.cos(45 * DEG)));
    g.moveTo(wx(0), wz(0)); g.lineTo(wx(-E.fenceDist(45) * Math.sin(45 * DEG)), wz(E.fenceDist(45) * Math.cos(45 * DEG)));
    g.stroke();

    // batter's & catcher's boxes
    g.strokeStyle = 'rgba(255,255,255,0.88)'; g.lineWidth = 2.0;
    g.strokeRect(wx(-5.2), wz(3.5), (4.0 / 860) * S, (6.0 / 490) * S);
    g.strokeRect(wx(1.2), wz(3.5), (4.0 / 860) * S, (6.0 / 490) * S);
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.strokeRect(wx(-1.8), wz(-2.8), (3.6 / 860) * S, (5.0 / 490) * S);

    // home plate pentagon
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(wx(-0.71), wz(0.71)); g.lineTo(wx(0.71), wz(0.71));
    g.lineTo(wx(0.71), wz(0)); g.lineTo(wx(0), wz(-0.71)); g.lineTo(wx(-0.71), wz(0));
    g.closePath(); g.fill();
    return c;
  }

  function makeCrowdCanvas() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 0, 128);
    bg.addColorStop(0, '#0a0f1d'); bg.addColorStop(0.5, '#171f33'); bg.addColorStop(1, '#20293e');
    g.fillStyle = bg; g.fillRect(0, 0, 512, 128);
    g.fillStyle = 'rgba(255,255,255,0.06)';
    for (let y = 0; y < 128; y += 10) g.fillRect(0, y, 512, 1.5);
    for (let x = 0; x < 512; x += 64) g.fillRect(x, 0, 6, 128);
    const cols = ['#f2c200', '#e53935', '#ffffff', '#3d6fd1', '#f37021', '#1a9a6c', '#d0d0d0', '#8e1b3a', '#f2d4b0', '#2b3957'];
    for (let i = 0; i < 6500; i++) {
      g.fillStyle = cols[(Math.random() * cols.length) | 0];
      g.globalAlpha = 0.45 + Math.random() * 0.55;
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
      g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 4;
      g.strokeRect(i * pw + 2, 4, pw - 4, 120);
      g.fillStyle = fg; g.font = '900 21px sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(txt, i * pw + pw / 2, 68);
    });
    // yellow top pad line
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
    // leather grain
    for (let i = 0; i < 600; i++) {
      g.fillStyle = 'rgba(0,0,0,0.03)';
      g.fillRect(Math.random() * 256, Math.random() * 128, 2, 2);
    }
    // red curved seams
    g.strokeStyle = '#cc2222'; g.lineWidth = 4;
    g.beginPath();
    for (let x = 0; x <= 256; x += 2) {
      const y = 64 + Math.sin((x / 256) * Math.PI * 2) * 32;
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
    return c;
  }

  function updateJumbotronCanvas(ctx, game, radarKmh) {
    const cw = ctx.canvas.width, ch = ctx.canvas.height;
    ctx.fillStyle = '#061024'; ctx.fillRect(0, 0, cw, ch);
    // header bar
    ctx.fillStyle = '#f5c400'; ctx.fillRect(0, 0, cw, 34);
    ctx.fillStyle = '#000'; ctx.font = '900 22px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('CPBL 2026 · LIVE', cw / 2, 18);
    if (!game) return;
    const away = game.teams[0], home = game.teams[1];
    // divider
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cw / 2, 48); ctx.lineTo(cw / 2, ch - 52); ctx.stroke();
    // away side
    ctx.fillStyle = away.color; ctx.fillRect(20, 52, 10, 74);
    ctx.font = '900 44px sans-serif';
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText(away.abbr, 42, 90);
    ctx.fillStyle = '#ffd740'; ctx.textAlign = 'right'; ctx.fillText(away.runs, cw / 2 - 22, 90);
    // home side (symmetric team bar & padding!)
    ctx.fillStyle = home.color; ctx.fillRect(cw - 30, 52, 10, 74);
    ctx.fillStyle = '#ffd740'; ctx.textAlign = 'left'; ctx.fillText(home.runs, cw / 2 + 22, 90);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.fillText(home.abbr, cw - 42, 90);
    // bottom strip (inning / radar)
    ctx.fillStyle = '#0b1e42'; ctx.fillRect(0, ch - 46, cw, 46);
    ctx.fillStyle = radarKmh ? '#ff8a65' : '#80e5ff';
    ctx.font = '900 30px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(radarKmh ? `RADAR ${radarKmh} KM/H` : `${game.half === 0 ? 'TOP' : 'BOT'} ${game.inning} · ${game.balls}-${game.strikes} · ${game.outs} OUT`, cw / 2, ch - 23);
  }

  // ------------------------------------------------------------ init
  function compile(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('Shader error:', gl.getShaderInfoLog(sh));
      return null;
    }
    return sh;
  }
  function link(gl, vsSrc, fsSrc) {
    const p = gl.createProgram();
    const vs = compile(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.error('Link error:', gl.getProgramInfoLog(p));
      return null;
    }
    return p;
  }

  const R3 = { available: false, gl: null };

  R3.init = function (canvas3d) {
    const gl = canvas3d.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' })
            || canvas3d.getContext('experimental-webgl');
    if (!gl) return false;
    R3.gl = gl;
    canvas3d.width = W; canvas3d.height = H;
    gl.viewport(0, 0, W, H);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    R3.prog = link(gl, VS_MAIN, FS_MAIN);
    R3.skyProg = link(gl, VS_SKY, FS_SKY);
    if (!R3.prog || !R3.skyProg) return false;

    R3.loc = {
      pos: gl.getAttribLocation(R3.prog, 'aPos'),
      norm: gl.getAttribLocation(R3.prog, 'aNorm'),
      uv: gl.getAttribLocation(R3.prog, 'aUv'),
      view: gl.getUniformLocation(R3.prog, 'uView'),
      proj: gl.getUniformLocation(R3.prog, 'uProj'),
      model: gl.getUniformLocation(R3.prog, 'uModel'),
      color: gl.getUniformLocation(R3.prog, 'uColor'),
      camPos: gl.getUniformLocation(R3.prog, 'uCamPos'),
      useTex: gl.getUniformLocation(R3.prog, 'uUseTex'),
      tex: gl.getUniformLocation(R3.prog, 'uTex'),
      rough: gl.getUniformLocation(R3.prog, 'uRoughness'),
      metal: gl.getUniformLocation(R3.prog, 'uMetal'),
      emissive: gl.getUniformLocation(R3.prog, 'uEmissive'),
      alpha: gl.getUniformLocation(R3.prog, 'uAlpha'),
      fogD: gl.getUniformLocation(R3.prog, 'uFogDensity'),
      fogC: gl.getUniformLocation(R3.prog, 'uFogColor'),
      rim: gl.getUniformLocation(R3.prog, 'uRimStrength'),
      wrap: gl.getUniformLocation(R3.prog, 'uWrap'),
    };
    R3.skyLoc = {
      pos: gl.getAttribLocation(R3.skyProg, 'aPos'),
      view: gl.getUniformLocation(R3.skyProg, 'uView'),
      proj: gl.getUniformLocation(R3.skyProg, 'uProj'),
    };

    // primitives
    R3.mBox = makeMesh(gl, geoBox());
    R3.mQuad = makeMesh(gl, geoQuad());
    R3.mSphere = makeMesh(gl, geoSphere(14, 20));
    R3.mCyl = makeMesh(gl, geoCylinder(14));
    R3.mMound = makeMesh(gl, geoMound());

    // field ground plane [-430..430] x [-60..430]
    R3.mField = makeMesh(gl, {
      pos: [-430,0,-60, 430,0,-60, 430,0,430, -430,0,430],
      norm: [0,1,0, 0,1,0, 0,1,0, 0,1,0],
      uv: [0,1, 1,1, 1,0, 0,0],
      idx: [0,1,2, 0,2,3],
    });
    // stadium geometry ribbons
    R3.mWall = makeMesh(gl, geoRibbon(-46, 46, a => E.fenceDist(Math.min(45, Math.abs(a))), a => E.fenceDist(Math.min(45, Math.abs(a))), 0, E.FENCE_H, 48, 2));
    R3.mLower = makeMesh(gl, geoRibbon(-95, 95, a => E.fenceDist(Math.min(45, Math.abs(a))) + 8, a => E.fenceDist(Math.min(45, Math.abs(a))) + 56, 10, 46, 64, 5));
    R3.mRibbon = makeMesh(gl, geoRibbon(-95, 95, a => E.fenceDist(Math.min(45, Math.abs(a))) + 56, a => E.fenceDist(Math.min(45, Math.abs(a))) + 59, 46, 54, 64, 4));
    R3.mUpper = makeMesh(gl, geoRibbon(-95, 95, a => E.fenceDist(Math.min(45, Math.abs(a))) + 59, a => E.fenceDist(Math.min(45, Math.abs(a))) + 114, 54, 98, 64, 5));
    R3.mRoof = makeMesh(gl, geoRibbon(-95, 95, a => E.fenceDist(Math.min(45, Math.abs(a))) + 114, a => E.fenceDist(Math.min(45, Math.abs(a))) + 124, 98, 114, 64, 1));

    // textures
    R3.tField = makeGLTex(gl, makeFieldCanvas(), gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE);
    R3.tCrowd = makeGLTex(gl, makeCrowdCanvas(), gl.REPEAT, gl.REPEAT);
    R3.tWall = makeGLTex(gl, makeAdWallCanvas(), gl.REPEAT, gl.CLAMP_TO_EDGE);
    R3.tRibbon = makeGLTex(gl, makeRibbonCanvas(), gl.REPEAT, gl.CLAMP_TO_EDGE);
    R3.tBall = makeGLTex(gl, makeBaseballCanvas(), gl.REPEAT, gl.CLAMP_TO_EDGE);

    // live jumbotron dynamic canvas texture
    const jcv = document.createElement('canvas'); jcv.width = 512; jcv.height = 192;
    R3.jumboCtx = jcv.getContext('2d');
    R3.jumboKey = '';
    R3.tJumbo = makeGLTex(gl, jcv, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE);

    R3.available = true;
    return true;
  };

  // ------------------------------------------------------------ draw helpers
  function bindVP(vp) {
    const gl = R3.gl, L = R3.loc;
    gl.useProgram(R3.prog);
    gl.uniformMatrix4fv(L.view, false, vp.view);
    gl.uniformMatrix4fv(L.proj, false, vp.proj);
    gl.uniform3f(L.camPos, vp.eye[0], vp.eye[1], vp.eye[2]);
    gl.uniform1f(L.fogD, 0.00032);
    gl.uniform3f(L.fogC, 0.04, 0.055, 0.11);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(L.tex, 0);
  }

  function drawMesh(mesh, model, color, opt) {
    const gl = R3.gl, L = R3.loc;
    opt = opt || {};
    gl.uniformMatrix4fv(L.model, false, model);
    gl.uniform3f(L.color, color[0], color[1], color[2]);
    gl.uniform1f(L.rough, opt.rough != null ? opt.rough : 0.68);
    gl.uniform1f(L.metal, opt.metal || 0);
    gl.uniform1f(L.emissive, opt.emissive || 0);
    const alpha = opt.alpha != null ? opt.alpha : 1;
    gl.uniform1f(L.alpha, alpha);
    gl.uniform1f(L.rim, opt.rim != null ? opt.rim : 0.22);
    gl.uniform1f(L.wrap, opt.wrap || 0.18);
    if (alpha < 0.99) gl.depthMask(false);
    if (opt.tex) {
      gl.bindTexture(gl.TEXTURE_2D, opt.tex);
      gl.uniform1f(L.useTex, 1);
    } else {
      gl.uniform1f(L.useTex, 0);
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.pos);
    gl.enableVertexAttribArray(L.pos);
    gl.vertexAttribPointer(L.pos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.norm);
    gl.enableVertexAttribArray(L.norm);
    gl.vertexAttribPointer(L.norm, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.uv);
    gl.enableVertexAttribArray(L.uv);
    gl.vertexAttribPointer(L.uv, 2, gl.FLOAT, false, 0, 0);

    if (mesh.indexed) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.idx);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    } else {
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    }
    if (alpha < 0.99) gl.depthMask(true);
  }

  function drawSky(vp) {
    const gl = R3.gl, S = R3.skyLoc;
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(false);
    gl.useProgram(R3.skyProg);
    gl.uniformMatrix4fv(S.view, false, vp.view);
    gl.uniformMatrix4fv(S.proj, false, vp.proj);
    gl.bindBuffer(gl.ARRAY_BUFFER, R3.mSphere.pos);
    gl.enableVertexAttribArray(S.pos);
    gl.vertexAttribPointer(S.pos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R3.mSphere.idx);
    gl.drawElements(gl.TRIANGLES, R3.mSphere.count, gl.UNSIGNED_SHORT, 0);
    gl.depthMask(true);
    gl.depthFunc(gl.LESS);
  }

  function drawStadium3D(game, radarKmh) {
    const gl = R3.gl;
    // ground
    drawMesh(R3.mField, m4Id(), [1, 1, 1], { tex: R3.tField, rough: 0.9, rim: 0.0 });
    // mound (warm clay matching the infield dirt seamlessly)
    drawMesh(R3.mMound, m4TRS(0, 0, 59, 0, 0, 0, 1, 1, 1), [0.42, 0.20, 0.06], { rough: 0.94, rim: 0.0 });
    // pitcher's rubber
    drawMesh(R3.mBox, m4TRS(0, 0.88, 60.5, 0, 0, 0, 2.0, 0.12, 0.5), [0.95, 0.95, 0.95], { rough: 0.5, rim: 0.0 });
    // 3D bases
    for (let i = 1; i <= 3; i++) {
      const B = E.BASES[i];
      drawMesh(R3.mBox, m4TRS(B.x, 0.14, B.z, 0, Math.PI / 4, 0, 1.8, 0.26, 1.8), [0.96, 0.96, 0.96], { rough: 0.6, rim: 0.05 });
    }
    // outfield wall, tiered bowl, LED ribbon, upper deck, roof
    drawMesh(R3.mWall, m4Id(), [1, 1, 1], { tex: R3.tWall, rough: 0.72, rim: 0.05 });
    drawMesh(R3.mLower, m4Id(), [1, 1, 1], { tex: R3.tCrowd, rough: 0.92, rim: 0.0 });
    // ribbon glow
    drawMesh(R3.mRibbon, m4Id(), [1, 1, 1], { tex: R3.tRibbon, emissive: 1.3 });
    drawMesh(R3.mUpper, m4Id(), [0.92, 0.92, 0.96], { tex: R3.tCrowd, rough: 0.92, rim: 0.0 });
    drawMesh(R3.mRoof, m4Id(), [0.06, 0.08, 0.14], { rough: 0.75, rim: 0.0 });

    // foul poles
    [-45, 45].forEach(ang => {
      const d = E.fenceDist(45);
      const px = d * Math.sin(ang * DEG), pz = d * Math.cos(ang * DEG);
      drawMesh(R3.mCyl, m4Segment([px, 0, pz], [px, 74, pz], 0.9), [1.0, 0.85, 0.05], { rough: 0.4, emissive: 0.35 });
    });

    // stadium light towers & bright banks
    [[-34, 470], [-14, 495], [14, 495], [34, 470]].forEach(([ang, d]) => {
      const tx = d * Math.sin(ang * DEG), tz = d * Math.cos(ang * DEG);
      drawMesh(R3.mCyl, m4Segment([tx, 88, tz], [tx, 168, tz], 2.2), [0.22, 0.25, 0.32], { rough: 0.5, metal: 0.6 });
      const yaw = Math.atan2(-tx, -tz);
      drawMesh(R3.mBox, m4TRS(tx, 168, tz, 0.28, yaw, 0, 38, 18, 4), [0.12, 0.14, 0.18], { rough: 0.5 });
      drawMesh(R3.mBox, m4TRS(tx * 0.99, 167, tz * 0.99, 0.28, yaw, 0, 34, 14, 2.5), [1.0, 0.96, 0.84], { emissive: 1.55 });
    });

    // Center Field 3D Jumbotron with live dynamic canvas texture
    const key = game ? `${game.teams[0].runs}|${game.teams[1].runs}|${game.inning}|${game.half}|${game.balls}|${game.strikes}|${game.outs}|${radarKmh || ''}` : 'empty';
    if (key !== R3.jumboKey) {
      R3.jumboKey = key;
      updateJumbotronCanvas(R3.jumboCtx, game, radarKmh);
      gl.bindTexture(gl.TEXTURE_2D, R3.tJumbo);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, R3.jumboCtx.canvas);
    }
    // Center Field 3D Jumbotron sitting cleanly IN FRONT of the crowd slope (no clipping!)
    drawMesh(R3.mBox, m4TRS(0, 50, 412, 0, 0, 0, 138, 54, 6), [0.04, 0.06, 0.10], { rough: 0.5, metal: 0.5 });
    drawMesh(R3.mBox, m4TRS(-60, 20, 414, 0, 0, 0, 4, 24, 4), [0.10, 0.12, 0.16], { rough: 0.5, metal: 0.6 });
    drawMesh(R3.mBox, m4TRS( 60, 20, 414, 0, 0, 0, 4, 24, 4), [0.10, 0.12, 0.16], { rough: 0.5, metal: 0.6 });
    drawMesh(R3.mQuad, m4TRS(0, 50, 408.6, 0, 0, 0, 132, 48, 1), [1, 1, 1], { tex: R3.tJumbo, emissive: 1.35 });
  }

  // ------------------------------------------------------------ articulated 3D humanoids
  function seg(p0, p1, r, col, opt) { drawMesh(R3.mCyl, m4Segment(p0, p1, r), col, opt); }
  function ball(p, r, col, opt) { drawMesh(R3.mSphere, m4TRS(p[0], p[1], p[2], 0, 0, 0, r, r, r), col, opt); }

  const SKIN = [0.68, 0.44, 0.28];
  const PANTS = [0.84, 0.84, 0.82];
  const CLEAT = [0.05, 0.05, 0.06];
  const LEATHER = [0.22, 0.10, 0.03];

  const P_POSES = {
    set: { hip:[0,3.1,0], sh:[0,4.85,0], hd:[0,5.55,0], lE:[-0.95,4.15,0.2], lH:[-0.35,4.25,0.7], rE:[0.95,4.15,0.2], rH:[0.3,4.25,0.7], lK:[-0.5,1.6,0.1], lF:[-0.55,0.12,0], rK:[0.5,1.6,0.1], rF:[0.55,0.12,0] },
    lift: { hip:[-0.08,3.25,-0.2], sh:[-0.05,4.95,-0.2], hd:[-0.02,5.65,-0.15], lE:[-0.9,4.25,0.1], lH:[-0.25,4.35,0.65], rE:[0.85,4.2,0.1], rH:[0.25,4.35,0.65], lK:[-0.45,1.65,0], lF:[-0.5,0.12,0], rK:[0.55,3.2,-1.1], rF:[0.42,1.95,-0.75] },
    stride: { hip:[0.05,2.75,-2.2], sh:[0.12,4.45,-2.9], hd:[0.14,5.1,-3.1], lE:[-1.35,4.85,-2.0], lH:[-1.7,5.5,-1.5], rE:[1.2,4.3,-2.5], rH:[1.45,3.9,-3.3], lK:[-0.7,1.4,-0.8], lF:[-0.85,0.15,-0.2], rK:[0.85,1.55,-3.6], rF:[1.0,0.15,-4.4] },
    release: { hip:[0.08,2.6,-3.2], sh:[0.18,4.15,-4.4], hd:[0.22,4.8,-4.7], lE:[-1.2,4.9,-4.1], lH:[-1.4,5.45,-4.9], rE:[1.1,3.7,-3.9], rH:[0.75,3.3,-4.5], lK:[-0.55,1.45,-1.8], lF:[-0.75,0.22,-0.8], rK:[0.7,1.45,-4.4], rF:[0.8,0.15,-5.1] },
    follow: { hip:[0.12,2.5,-3.5], sh:[0.35,3.7,-5.1], hd:[0.42,4.35,-5.4], lE:[0.35,3.55,-5.6], lH:[0.85,2.75,-5.4], rE:[1.25,3.7,-4.3], rH:[1.35,3.25,-4.9], lK:[-0.35,1.95,-2.0], lF:[-0.7,0.9,-1.0], rK:[0.65,1.35,-4.6], rF:[0.75,0.15,-5.2] },
  };
  const P_KEYS = [[0,'set'],[0.35,'lift'],[0.7,'stride'],[0.85,'release'],[1,'follow']];

  function interpPose(poses, keys, u) {
    u = Math.max(0, Math.min(1, u));
    let i = 0; while (i < keys.length - 2 && u > keys[i + 1][0]) i++;
    const [t0, a] = keys[i], [t1, b] = keys[i + 1];
    let s = (u - t0) / (t1 - t0); s = s * s * (3 - 2 * s);
    const A = poses[a], B = poses[b], out = {};
    for (const k in A) out[k] = [A[k][0] + (B[k][0] - A[k][0]) * s, A[k][1] + (B[k][1] - A[k][1]) * s, A[k][2] + (B[k][2] - A[k][2]) * s];
    return out;
  }

  function drawPitcher3D(phase, hand, team) {
    const P = interpPose(P_POSES, P_KEYS, phase);
    const c1 = hexRgb(team.color), c2 = hexRgb(team.color2);
    const Wp = j => [P[j][0] * hand, P[j][1] + 0.83, 60.5 + P[j][2]];
    const hip = Wp('hip'), sh = Wp('sh'), hd = Wp('hd');

    // blob shadow
    drawMesh(R3.mSphere, m4TRS(hip[0], 0.85, hip[2], 0, 0, 0, 1.5, 0.04, 1.5), [0, 0, 0], { alpha: 0.35, rough: 1, rim: 0 });
    // legs & cleats
    seg(hip, Wp('lK'), 0.36, PANTS, { rough: 0.78 });
    seg(Wp('lK'), Wp('lF'), 0.28, PANTS, { rough: 0.78 });
    seg(hip, Wp('rK'), 0.36, PANTS, { rough: 0.78 });
    seg(Wp('rK'), Wp('rF'), 0.28, PANTS, { rough: 0.78 });
    ball(Wp('lF'), 0.26, CLEAT, { rough: 0.35 });
    ball(Wp('rF'), 0.26, CLEAT, { rough: 0.35 });
    // torso jersey (tapered chest + shoulders + belt)
    seg(hip, sh, 0.68, c1, { rough: 0.72, rim: 0.35, wrap: 0.25 });
    drawMesh(R3.mBox, m4TRS(hip[0], hip[1] + 0.1, hip[2], 0, 0, 0, 1.25, 0.22, 0.88), c2, { rough: 0.5 });
    drawMesh(R3.mSphere, m4TRS(sh[0], sh[1] - 0.1, sh[2], 0, 0, 0, 0.96, 0.42, 0.65), c1, { rough: 0.7, rim: 0.35 });
    // arms (pitching arm = lE/lH mirrored by hand)
    seg([sh[0] - 0.65 * hand, sh[1] - 0.1, sh[2]], Wp('lE'), 0.26, c1, { rough: 0.72 });
    seg(Wp('lE'), Wp('lH'), 0.21, SKIN, { rough: 0.65, wrap: 0.35 });
    seg([sh[0] + 0.65 * hand, sh[1] - 0.1, sh[2]], Wp('rE'), 0.26, c1, { rough: 0.72 });
    seg(Wp('rE'), Wp('rH'), 0.21, SKIN, { rough: 0.65, wrap: 0.35 });
    // leather glove
    ball(Wp('rH'), 0.34, LEATHER, { rough: 0.55 });
    // ball in hand pre-release
    if (phase < 0.85) ball(Wp('lH'), 0.15, [0.98, 0.98, 0.98], { rough: 0.3 });
    // head & glossy cap with brim facing home plate (-Z)
    ball(hd, 0.42, SKIN, { rough: 0.58, wrap: 0.38 });
    ball([hd[0], hd[1] + 0.14, hd[2]], 0.45, c2, { rough: 0.4, rim: 0.4 });
    drawMesh(R3.mBox, m4TRS(hd[0], hd[1] + 0.08, hd[2] - 0.42, 0.1, 0, 0, 0.62, 0.08, 0.45), c2, { rough: 0.4 });
  }

  function drawBatter3D(side, swing, team) {
    const sx = side === 'R' ? -1 : 1; // R stands at -X (3B side, screen left)
    const c1 = hexRgb(team.color), c2 = hexRgb(team.color2);
    const bx = sx * 3.05, bz = 0.65;
    const tw = swing == null ? 0 : Math.min(1, swing * 1.45);
    const P = (x, y, z) => [bx + x * sx, y, bz + (z || 0)];

    // shadow
    drawMesh(R3.mSphere, m4TRS(bx, 0.04, bz, 0, 0, 0, 1.4, 0.04, 1.2), [0, 0, 0], { alpha: 0.38, rough: 1, rim: 0 });
    // athletic batting stance legs
    const hip = P(0.0, 3.0, 0);
    const lK = P(-0.48, 1.55, 0.45), lF = P(-0.82, 0.15, 0.95);
    const rK = P(0.52, 1.55, -0.35), rF = P(0.84, 0.15, -0.8);
    seg(hip, lK, 0.38, PANTS, { rough: 0.78 });
    seg(lK, lF, 0.30, PANTS, { rough: 0.78 });
    seg(hip, rK, 0.38, PANTS, { rough: 0.78 });
    seg(rK, rF, 0.30, PANTS, { rough: 0.78 });
    ball(lF, 0.28, CLEAT, { rough: 0.35 });
    ball(rF, 0.28, CLEAT, { rough: 0.35 });

    // rounded pelvis connecting torso & legs cleanly (no waist gap!)
    drawMesh(R3.mSphere, m4TRS(hip[0], hip[1], hip[2], 0, 0, 0, 0.72, 0.45, 0.58), PANTS, { rough: 0.78 });
    // jersey torso leaning slightly over the plate
    const sh = P(0.28 + tw * 0.25, 4.95, 0.05 + tw * 0.25);
    seg([hip[0], hip[1] - 0.15, hip[2]], sh, 0.72, c1, { rough: 0.7, rim: 0.42, wrap: 0.22 });
    drawMesh(R3.mBox, m4TRS(hip[0], hip[1] + 0.12, hip[2], 0, 0, 0, 1.36, 0.22, 0.96), c2, { rough: 0.5 });
    drawMesh(R3.mSphere, m4TRS(sh[0], sh[1] - 0.1, sh[2], 0, 0, 0, 0.74, 0.42, 0.98), c1, { rough: 0.68, rim: 0.42 });

    // helmet with glossy highlight & brim
    const hd = P(0.32 + tw * 0.25, 5.68, 0.12 + tw * 0.25);
    ball(hd, 0.44, SKIN, { rough: 0.58, wrap: 0.35 });
    ball([hd[0], hd[1] + 0.1, hd[2] - 0.04], 0.48, c2, { rough: 0.22, metal: 0.18, rim: 0.55 });
    drawMesh(R3.mBox, m4TRS(hd[0] - 0.32 * sx, hd[1] + 0.08, hd[2] + 0.12, 0, 0, 0, 0.38, 0.09, 0.48), c2, { rough: 0.22, metal: 0.18 });

    // hands & swinging wooden maple bat
    let hands, batTip;
    if (swing == null) {
      hands = P(-0.55, 4.75, -0.3);
      batTip = P(-1.05, 7.2, -1.15);
    } else {
      const u = Math.min(1, swing);
      const ang = -1.6 + u * 3.6;
      hands = P(-0.55 + u * 1.45, 4.75 - Math.sin(u * Math.PI) * 1.2, -0.3 + u * 1.2);
      batTip = [hands[0] + Math.sin(ang) * 2.8 * sx, hands[1] + (1 - Math.sin(u * Math.PI)) * 0.65, hands[2] + Math.cos(ang) * 2.9];
    }
    seg([sh[0], sh[1] - 0.1, sh[2] - 0.45], hands, 0.24, c1, { rough: 0.72 });
    seg([sh[0], sh[1] - 0.1, sh[2] + 0.45], hands, 0.24, c1, { rough: 0.72 });
    ball(hands, 0.2, [0.95, 0.95, 0.95], { rough: 0.5 });
    // maple bat
    const midBat = [hands[0] + (batTip[0] - hands[0]) * 0.3, hands[1] + (batTip[1] - hands[1]) * 0.3, hands[2] + (batTip[2] - hands[2]) * 0.3];
    seg(hands, midBat, 0.08, [0.1, 0.1, 0.1], { rough: 0.55 });
    seg(midBat, batTip, 0.14, [0.76, 0.52, 0.26], { rough: 0.32, rim: 0.3 });
  }

  function drawCatcher3D(mitt, team) {
    const mx = mitt ? mitt.x : 0, my = mitt ? mitt.y : 2.3;
    // Sleek dark-brown leather catcher's mitt only (no giant translucent helmet blocking the zone/pills!)
    ball([mx, my, -1.6], 0.40, LEATHER, { rough: 0.52, rim: 0.3 });
    ball([mx, my, -1.36], 0.22, [0.06, 0.03, 0.01], { rough: 0.75 });
  }

  function drawDude3D(x, z, team, stride, highlight) {
    const c1 = hexRgb(team.color), c2 = hexRgb(team.color2);
    drawMesh(R3.mSphere, m4TRS(x, 0.08, z, 0, 0, 0, 2.4, 0.08, 2.4), [0, 0, 0], { alpha: 0.38, rough: 1, rim: 0 });
    if (highlight) {
      drawMesh(R3.mCyl, m4TRS(x, 0.18, z, 0, 0, 0, 5.2, 0.18, 5.2), [1.0, 0.85, 0.2], { emissive: 1.0, alpha: 0.6 });
    }
    const sw = stride ? Math.sin(stride * 15) * 1.4 : 0;
    seg([x, 3.0, z], [x - 0.85, 0.2, z + sw], 0.46, PANTS, { rough: 0.8 });
    seg([x, 3.0, z], [x + 0.85, 0.2, z - sw], 0.46, PANTS, { rough: 0.8 });
    seg([x, 3.0, z], [x, 5.6, z], 1.15, c1, { rough: 0.7, rim: 0.35 });
    seg([x - 1.1, 5.1, z], [x - 1.5, 3.8, z - sw * 0.7], 0.38, c1, { rough: 0.7 });
    seg([x + 1.1, 5.1, z], [x + 1.5, 3.8, z + sw * 0.7], 0.38, c1, { rough: 0.7 });
    ball([x, 6.45, z], 0.72, SKIN, { rough: 0.6 });
    ball([x, 6.72, z], 0.78, c2, { rough: 0.4 });
  }

  // ------------------------------------------------------------ render entry points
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

  R3.drawCatcher = function (st) {
    const gl = R3.gl, g = st.game;
    const sh = st.shake || 0;
    const eye = [(sh ? (Math.random() - 0.5) * sh * 0.02 : 0), 4.35 + (sh ? (Math.random() - 0.5) * sh * 0.02 : 0), -16];
    const vp = buildViewProj(eye, [0, 2.6, 60], 1500, 1.0, 1400);

    gl.clearColor(0.02, 0.04, 0.1, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    drawSky(vp);
    bindVP(vp);
    drawStadium3D(g, st.radarKmh);

    if (g) {
      drawPitcher3D(st.pitcherPhase || 0, g.pitcher.throws === 'L' ? -1 : 1, g.fld);
      drawBatter3D(g.batSide(), st.swing, g.bat);
      drawCatcher3D(st.mitt, g.fld);
    }

    // 3D spinning baseball & luminous pitch comet trail
    if (st.ball) {
      if (st.ballTrail && st.ballTrail.length > 1) {
        const tc = hexRgb(st.ballTrailColor || '#ffffff');
        for (let i = 1; i < st.ballTrail.length; i++) {
          const p0 = st.ballTrail[i - 1], p1 = st.ballTrail[i];
          const a = i / st.ballTrail.length;
          seg([p0.x, p0.y, p0.z], [p1.x, p1.y, p1.z], 0.06 + a * 0.11, tc, { emissive: 1.05, alpha: a * 0.42 });
        }
      }
      const bp = st.ball;
      const spin = (bp.z || 0) * 0.65;
      drawMesh(R3.mSphere, m4TRS(bp.x, bp.y, bp.z, spin, spin * 0.7, 0, 0.16, 0.16, 0.16), [1, 1, 1], { tex: R3.tBall, rough: 0.28, rim: 0.35 });
    }
    return vp;
  };

  R3.drawField = function (st) {
    const gl = R3.gl, g = st.game, play = st.play, anim = play.anim, t = st.t;
    const b = ballAt(anim, t);
    const isHR = play.kind === 'HR';
    const sh = st.shake || 0;
    const eye = [
      E.clamp(b.x * 0.22, -45, 45) + (sh ? (Math.random() - 0.5) * sh * 0.35 : 0),
      isHR ? 92 : 114,
      isHR ? -135 : -162,
    ];
    const target = [b.x * 0.48, Math.max(2, b.y * 0.32), Math.max(125, Math.min(340, b.z * 0.72 + 70))];
    const vp = buildViewProj(eye, target, isHR ? 900 : 840, 2.0, 1600);

    gl.clearColor(0.02, 0.04, 0.1, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    drawSky(vp);
    bindVP(vp);
    drawStadium3D(g, null);

    // fielders
    for (const f of anim.field) {
      const k = keyAt(anim.fielders[f.pos], t);
      const active = f.pos === anim.fielder && t > 0.15;
      const moving = active && anim.catchT && t < anim.catchT;
      drawDude3D(k.x, k.z, st.fldTeam, moving ? t : 0, active);
    }
    // runners
    for (const r of anim.runners) {
      const k = keyAt(r.keys, t);
      const end = r.keys[r.keys.length - 1].t, start = r.keys[0].t;
      const moving = t > start && t < end;
      if (!(r.out && t > end + 0.6) && !(r.fade != null && t > r.fade + 0.4)) {
        drawDude3D(k.x, k.z, st.batTeam, moving ? t : 0, false);
      }
    }

    // fly-ball landing ring in 3D space
    const lastB = anim.ball[anim.ball.length - 1];
    if (!isHR && anim.catchT && t < anim.catchT && Math.hypot(lastB.x, lastB.z) > 130) {
      const p = 1 + Math.sin(t * 14) * 0.15;
      drawMesh(R3.mCyl, m4TRS(lastB.x, 0.25, lastB.z, 0, 0, 0, 11 * p, 0.2, 11 * p), [1.0, 0.85, 0.2], { emissive: 1.0, alpha: 0.55 });
    }

    // ball shadow, comet ribbon, and 3D spinning ball
    drawMesh(R3.mSphere, m4TRS(b.x, 0.12, b.z, 0, 0, 0, 2.2, 0.06, 2.2), [0, 0, 0], { alpha: 0.45, rough: 1, rim: 0 });
    const trailCol = isHR ? [1.0, 0.84, 0.2] : [1, 1, 1];
    for (let i = 1; i <= 12; i++) {
      const q0 = ballAt(anim, Math.max(0, t - i * 0.045));
      const q1 = ballAt(anim, Math.max(0, t - (i - 1) * 0.045));
      seg([q0.x, q0.y, q0.z], [q1.x, q1.y, q1.z], (isHR ? 1.15 : 0.72) * (1 - i / 14), trailCol, { emissive: 1.05, alpha: (1 - i / 13) * (isHR ? 0.65 : 0.42) });
    }
    drawMesh(R3.mSphere, m4TRS(b.x, b.y, b.z, t * 14, t * 9, 0, isHR ? 1.9 : 1.5, isHR ? 1.9 : 1.5, isHR ? 1.9 : 1.5), [1, 1, 1], { tex: R3.tBall, emissive: 0.4, rough: 0.25 });

    // 3D fireworks above CF on home runs
    if (isHR) {
      const bursts = [
        [-95, 130, 410, 0.4, [1.0, 0.84, 0.2]],
        [0, 155, 420, 0.85, hexRgb(st.batTeam.color)],
        [95, 135, 410, 1.3, [0.3, 0.8, 1.0]],
        [-45, 145, 415, 1.85, [1.0, 0.35, 0.35]],
        [50, 148, 415, 2.3, [0.4, 1.0, 0.6]],
      ];
      for (const [bx, by, bz, t0, col] of bursts) {
        const dt = t - t0;
        if (dt < 0 || dt > 1.6) continue;
        const u = dt / 1.6, a = Math.max(0, 1 - u * u);
        for (let i = 0; i < 18; i++) {
          const ang = (i / 18) * Math.PI * 2;
          const r = u * 62 + (i % 3) * 10 * u;
          ball([bx + Math.cos(ang) * r, by + Math.sin(ang) * r - u * u * 22, bz], 2.5 * (1 - u * 0.5), i % 2 === 0 ? col : [1, 1, 1], { emissive: 1.5, alpha: a });
        }
      }
    }
    return vp;
  };

  root.Renderer3D = R3;
})(window);
