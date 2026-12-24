/* CPBL Baseball 2026 - enhanced WebAudio soundscape (no external files needed). */
(function (root) {
  'use strict';

  const A = {
    ctx: null,
    muted: false,
    ambienceOn: false,
    master: null,
    crowdGain: null,
    noise: null,
    drumTimer: null,
    excitement: 0,
    clips: {},
    crowdRealNode: null,
    crowdSynthGain: null,
  };

  function makeNoiseBuffer(ctx, sec) {
    const len = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    // slightly pink-ish noise sounds much warmer than harsh white noise
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.950 * b2 + w * 0.048;
      d[i] = (b0 + b1 + b2 + w * 0.18) * 1.4;
    }
    return b;
  }

  function makeWhiteBuffer(ctx, sec) {
    const len = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  A.init = function () {
    if (A.ctx) {
      if (A.ctx.state === 'suspended') A.ctx.resume();
      return;
    }
    const C = root.AudioContext || root.webkitAudioContext;
    if (!C) return;
    const ctx = (A.ctx = new C());
    A.master = ctx.createGain();
    A.master.gain.value = A.muted ? 0 : 0.85;

    // Gentle compressor so big HR explosions never clip
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 18;
    comp.ratio.value = 6;
    A.master.connect(comp);
    comp.connect(ctx.destination);

    A.noise = makeNoiseBuffer(ctx, 2.5);
    A.white = makeWhiteBuffer(ctx, 1.0);

    // Gentle indoor Taipei Dome crowd ambiance (SILENT until setAmbience(true) during active play!)
    const src1 = ctx.createBufferSource();
    src1.buffer = A.noise;
    src1.loop = true;
    const bp1 = ctx.createBiquadFilter();
    bp1.type = 'lowpass';
    bp1.frequency.value = 420;

    const src2 = ctx.createBufferSource();
    src2.buffer = A.noise;
    src2.loop = true;
    const bp2 = ctx.createBiquadFilter();
    bp2.type = 'bandpass';
    bp2.frequency.value = 780;
    bp2.Q.value = 0.7;

    const sub = ctx.createGain();
    sub.gain.value = 0.30;
    A.crowdSynthGain = ctx.createGain();
    A.crowdSynthGain.gain.value = 1.0;
    A.crowdGain = ctx.createGain();
    A.crowdGain.gain.value = 0;

    src1.connect(bp1);
    bp1.connect(A.crowdSynthGain);
    src2.connect(bp2);
    bp2.connect(sub);
    sub.connect(A.crowdSynthGain);
    A.crowdSynthGain.connect(A.crowdGain);
    A.crowdGain.connect(A.master);
    src1.start();
    src2.start(0, 0.7);

    // Optional real audio recordings via manifest.json (all null by default = zero 404s)
    if (root.fetch) {
      fetch('assets/audio/manifest.json').then(r => r.ok ? r.json() : null).then(man => {
        if (!man) return;
        Object.keys(man).forEach(key => {
          const url = man[key];
          if (!url) return;
          fetch(url).then(res => res.ok ? res.arrayBuffer() : null).then(buf => {
            if (!buf) return;
            ctx.decodeAudioData(buf, decoded => {
              A.clips[key] = decoded;
              if (key === 'crowd' && !A.crowdRealNode) {
                const ns = ctx.createBufferSource();
                ns.buffer = decoded;
                ns.loop = true;
                ns.connect(A.crowdGain);
                ns.start();
                A.crowdRealNode = ns;
                if (A.crowdSynthGain) A.crowdSynthGain.gain.value = 0;
              }
            }, () => {});
          }).catch(() => {});
        });
      }).catch(() => {});
    }
  };

  function playClip(key, vol, rate) {
    if (!A.ctx || !A.clips[key]) return false;
    const s = A.ctx.createBufferSource();
    s.buffer = A.clips[key];
    if (rate) s.playbackRate.value = rate;
    const g = A.ctx.createGain();
    g.gain.value = vol != null ? vol : 0.9;
    s.connect(g); g.connect(A.master);
    s.start();
    return true;
  }

  A.setAmbience = function (on) {
    A.ambienceOn = !!on;
    if (!on) A.stopDrums();
    if (!A.ctx || !A.crowdGain) return;
    const t = A.ctx.currentTime;
    A.crowdGain.gain.cancelScheduledValues(t);
    const target = A.ambienceOn ? (0.018 + A.excitement * 0.04) : 0;
    A.crowdGain.gain.setTargetAtTime(target, t, 0.12);
  };

  A.setMuted = function (m) {
    A.muted = m;
    if (A.master && A.ctx) {
      A.master.gain.setTargetAtTime(m ? 0 : 0.85, A.ctx.currentTime, 0.02);
    }
  };

  function burst(freq, type, dur, vol, q, white, delay) {
    if (!A.ctx) return;
    const ctx = A.ctx;
    const t = ctx.currentTime + (delay || 0);
    const s = ctx.createBufferSource();
    s.buffer = white ? A.white : A.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (q) f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(A.master);
    s.start(t, Math.random() * 0.6);
    s.stop(t + dur + 0.04);
  }

  function tone(freq, dur, vol, type, slide, delay) {
    if (!A.ctx) return;
    const ctx = A.ctx;
    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g);
    g.connect(A.master);
    o.start(t);
    o.stop(t + dur + 0.04);
  }

  // ---- realistic wooden bat crack scaled by exit velocity (0..1)
  A.crack = function (power, isFoul) {
    if (!A.ctx) return;
    const p = Math.max(0.2, Math.min(1.0, power || 0.6));
    if (isFoul && playClip('foul', 0.85 * p)) return;
    if (!isFoul && playClip('crack', 0.95 * p)) return;
    if (isFoul) {
      // sharper, thinner nick
      burst(3600, 'highpass', 0.06, 0.45 * p, 1.0, true);
      tone(1550, 0.045, 0.22 * p, 'triangle', 980);
      return;
    }
    // 1. Crisp maple crack transient
    burst(2700 + p * 900, 'bandpass', 0.065, 0.95 * p + 0.15, 1.4, true);
    // 2. Woody hollow body knock
    tone(680 + p * 460, 0.075, 0.48 * p, 'triangle', 260);
    // 3. Sweet-spot resonance ring + Taipei Dome indoor slapback echo!
    if (p > 0.65) {
      tone(1950 + p * 400, 0.11, 0.22 * p, 'sine', 1200);
      tone(160, 0.12, 0.35 * p, 'sine', 55);
      burst(1850, 'bandpass', 0.16, 0.20 * p, 1.1, false, 0.17);
      tone(520, 0.08, 0.09 * p, 'triangle', 260, 0.17);
      burst(1300, 'lowpass', 0.22, 0.10 * p, 0.8, false, 0.34);
    } else {
      tone(190, 0.08, 0.25 * p, 'sine', 85);
      burst(1400, 'lowpass', 0.10, 0.07 * p, 0.8, false, 0.16);
    }
  };

  // ---- punchy leather catcher mitt pop scaled by pitch speed (km/h)
  A.pop = function (kmh) {
    if (!A.ctx) return;
    if (playClip('mitt', 0.85)) return;
    const s = kmh ? Math.max(0.55, Math.min(1.2, (kmh - 110) / 42)) : 0.85;
    burst(680, 'bandpass', 0.065, 0.85 * s, 1.1, true);
    tone(175 + s * 45, 0.075, 0.46 * s, 'sine', 68);
    burst(220, 'lowpass', 0.09, 0.4 * s, 0.8, false);
  };

  // ---- bat swing air sweep
  A.whoosh = function (power) {
    if (!A.ctx) return;
    const ctx = A.ctx, t = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = A.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.8;
    f.frequency.setValueAtTime(power ? 420 : 340, t);
    f.frequency.exponentialRampToValueAtTime(power ? 1850 : 1250, t + 0.11);
    f.frequency.exponentialRampToValueAtTime(500, t + 0.22);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(power ? 0.38 : 0.24, t + 0.07);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.23);
    s.connect(f); f.connect(g); g.connect(A.master);
    s.start(t, Math.random()); s.stop(t + 0.26);
  };

  // ---- glove catch thud in outfield
  A.catchThud = function () {
    if (!A.ctx) return;
    burst(460, 'lowpass', 0.06, 0.55);
    tone(140, 0.06, 0.25, 'sine', 75);
  };

  // ---- UI & pitching meter cues
  A.click = function () {
    tone(920, 0.038, 0.11, 'triangle', 680);
  };
  A.lock = function () {
    tone(587, 0.06, 0.12, 'triangle', 740);
    tone(880, 0.08, 0.1, 'sine', 960, 0.045);
  };
  A.meterHit = function (tier) {
    if (tier === 'good') {
      tone(660, 0.09, 0.16, 'triangle');
      tone(990, 0.14, 0.16, 'triangle', null, 0.05);
    } else if (tier === 'ok') {
      tone(520, 0.08, 0.12, 'triangle');
    } else {
      tone(220, 0.14, 0.14, 'sawtooth', 140);
    }
  };

  // ---- umpire call cues
  A.strikeout = function () {
    if (!A.ctx) return;
    if (!playClip('strikeout', 0.85)) {
      // punchy dramatic "punch-out!" double brass hit
      tone(293.66, 0.12, 0.22, 'sawtooth', null, 0.04);
      tone(220, 0.28, 0.26, 'sawtooth', 196, 0.16);
      tone(110, 0.3, 0.22, 'triangle', 85, 0.16);
    }
    A.cheer(0.55, 2.2);
  };
  A.walk = function () {
    if (!A.ctx) return;
    tone(392, 0.11, 0.12, 'triangle');
    tone(493.88, 0.14, 0.12, 'triangle', null, 0.09);
    A.cheer(0.28, 1.4);
  };
  A.hitFanfare = function (bases) {
    if (!A.ctx) return;
    if (bases >= 2) {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        tone(f, 0.22, 0.13, 'triangle', null, i * 0.07);
      });
    } else {
      tone(523.25, 0.11, 0.1, 'triangle');
      tone(659.25, 0.16, 0.1, 'triangle', null, 0.06);
    }
  };

  // ---- home run airhorn + fireworks crackle!
  A.homeRun = function () {
    if (!A.ctx) return;
    if (playClip('hr', 0.95)) { A.cheer(1.0, 5.0); return; }
    // stadium horn blast
    [185, 233, 277].forEach(freq => {
      const o = A.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = freq;
      const lp = A.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1100;
      const g = A.ctx.createGain();
      const t = A.ctx.currentTime + 0.08;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.06);
      g.gain.setValueAtTime(0.1, t + 0.65);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 1.15);
      o.connect(lp); lp.connect(g); g.connect(A.master);
      o.start(t); o.stop(t + 1.2);
    });
    // firework thumps & crackles
    [0.5, 0.95, 1.45, 2.0, 2.5].forEach(d => {
      tone(110, 0.22, 0.24, 'sine', 38, d);
      burst(3200, 'highpass', 0.22, 0.22, 0.8, true, d + 0.08);
      burst(1800, 'bandpass', 0.18, 0.16, 1.2, true, d + 0.16);
    });
    // ballpark organ celebration riff
    [523.25, 659.25, 783.99, 659.25, 1046.5].forEach((f, i) => {
      tone(f, i === 4 ? 0.5 : 0.14, 0.12, 'square', null, 1.2 + i * 0.13);
    });
    A.cheer(1.0, 5.0);
  };

  // ---- classic ballpark organ "Charge!" riff
  A.organCharge = function () {
    if (!A.ctx) return;
    if (playClip('organ', 0.75)) return;
    const notes = [
      [392.0, 0.0, 0.1],
      [523.25, 0.11, 0.1],
      [659.25, 0.22, 0.1],
      [783.99, 0.34, 0.22],
      [659.25, 0.58, 0.1],
      [783.99, 0.70, 0.36],
    ];
    notes.forEach(([f, d, dur]) => {
      tone(f, dur, 0.085, 'sawtooth', null, d);
      tone(f * 2, dur, 0.035, 'triangle', null, d);
    });
  };

  // ---- crowd dynamic swell (completely silent when ambienceOn is false!)
  A.setBaseCrowd = function (level) {
    A.excitement = Math.max(0, Math.min(1, level));
    if (!A.ctx || !A.crowdGain) return;
    const t = A.ctx.currentTime;
    A.crowdGain.gain.cancelScheduledValues(t);
    A.crowdGain.gain.setTargetAtTime(A.ambienceOn ? (0.018 + A.excitement * 0.04) : 0, t, 0.25);
  };

  A.cheer = function (level, dur) {
    if (!A.ctx || !A.crowdGain || !A.ambienceOn) return;
    if (playClip('cheer', Math.min(0.95, 0.35 + level * 0.55))) return;
    const g = A.crowdGain.gain;
    const t = A.ctx.currentTime;
    const base = 0.018 + A.excitement * 0.04;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(base + 0.28 * level, t + 0.22);
    g.linearRampToValueAtTime(base, t + (dur || 2.5));
  };

  A.groan = function () {
    if (!A.ctx) return;
    tone(210, 0.55, 0.06, 'sawtooth', 125);
    burst(420, 'bandpass', 0.6, 0.12, 1.5);
  };

  A.foulOoh = function () {
    if (!A.ctx) return;
    A.cheer(0.18, 0.9);
  };

  // ---- CPBL-style cheer drums + clapping: "dong dong - dong dong dong"
  A.startDrums = function () {
    if (!A.ctx || A.drumTimer) return;
    let step = 0;
    const pat = [1, 0, 1, 0, 1, 1, 1, 0];
    A.drumTimer = setInterval(() => {
      if (A.muted) return;
      const hit = pat[step % pat.length];
      if (hit) {
        tone(96, 0.2, 0.24, 'sine', 48);
        burst(190, 'lowpass', 0.09, 0.16);
        // subtle crowd clap off-beat
        if (step % 2 === 0) burst(1400, 'bandpass', 0.045, 0.06, 1.8, true, 0.01);
      } else if (step % 8 === 7) {
        burst(1650, 'bandpass', 0.06, 0.05, 1.5, true);
      }
      step++;
    }, 205);
  };

  A.stopDrums = function () {
    clearInterval(A.drumTimer);
    A.drumTimer = null;
  };

  root.Sound = A;
})(window);
