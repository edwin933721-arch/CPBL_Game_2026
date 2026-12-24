const E2 = window.Engine;
const T = window.CPBL_TEAMS;
for (const d of [0.0010, 0.0012, 0.0013, 0.0014]) {
  E2.DRAG = d;
  const r = [[100,28],[105,28],[110,30],[95,15],[90,45]].map(([ev,la]) => ev+'@'+la+'='+E2.simBall(ev,la,0).landDist.toFixed(0)).join('  ');
  console.log('drag', d, r);
}
E2.DRAG = +(typeof DRAGSET!=='undefined'?DRAGSET:0.0012);
// swing diagnostics
const st = { pitches:0, zone:0, swZ:0, swO:0, whiffZ:0, whiffO:0, contact:0, foul:0, ev:0, laB:{gb:0,ld:0,fb:0,pu:0}, hitsB:{gb:0,ld:0,fb:0,pu:0} };
const P = E2.Game.prototype;
const oS = P.cpuSwing, oC = P.cpuContact, oR = P.resolvePlay;
P.cpuSwing = function(p){ st.pitches++; if(p.strike) st.zone++; const s=oS.call(this,p); if(s){ if(p.strike) st.swZ++; else st.swO++; this._lastZ=p.strike;} return s; };
P.cpuContact = function(p,s){ const c=oC.call(this,p,s); if(c.miss){ if(this._lastZ) st.whiffZ++; else st.whiffO++; } else { st.contact++; if(c.foul) st.foul++; } return c; };
P.resolvePlay = function(bb,tr){ const pl=oR.call(this,bb,tr); const b= bb.la<10?'gb':bb.la<25?'ld':bb.la<50?'fb':'pu'; st.laB[b]++; if(pl.hit) st.hitsB[b]++; st.ev+=bb.ev; return pl; };
for (let g=0; g<200; g++){ const game=new E2.Game(T[g%6],T[(g+1)%6],{userSide:null}); game.simToEnd(); }
const bip = st.laB.gb+st.laB.ld+st.laB.fb+st.laB.pu;
console.log('zone%', (st.zone/st.pitches*100).toFixed(1), 'swing in zone', (st.swZ/st.zone*100).toFixed(1), 'chase', (st.swO/(st.pitches-st.zone)*100).toFixed(1));
console.log('whiff/swing zone', (st.whiffZ/st.swZ*100).toFixed(1), 'out', (st.whiffO/st.swO*100).toFixed(1), 'foul/contact', (st.foul/st.contact*100).toFixed(1));
console.log('BIP mix', JSON.stringify(st.laB), 'avg EV', (st.ev/bip).toFixed(1));
console.log('hit rate by type', Object.keys(st.laB).map(k=>k+' '+(st.hitsB[k]/st.laB[k]).toFixed(3)).join('  '));
