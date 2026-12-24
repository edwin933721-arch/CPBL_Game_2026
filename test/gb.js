const E2 = window.Engine, T = window.CPBL_TEAMS;
const g = new E2.Game(T[0], T[1], {userSide:null});
const byPos = {};
for (let i=0;i<4000;i++){
  const ev = 75 + Math.random()*30, la = -15 + Math.random()*25, spray = -44 + Math.random()*88;
  g.bases=[null,null,null]; g.outs=0;
  const tr = E2.simBall(ev, la, spray);
  const pl = g.resolvePlay({ev,la,spray}, tr);
  const k = pl.anim.fielder; byPos[k] = byPos[k] || {n:0,hit:0,tf:0,d:0};
  byPos[k].n++; if(pl.hit) byPos[k].hit++; byPos[k].tf += pl.anim.catchT;
  const last = pl.anim.ball[pl.anim.ball.length-1]; byPos[k].d += Math.hypot(last.x,last.z);
  if (i<6) { const p = tr.pts; console.log('ev',ev.toFixed(0),'la',la.toFixed(0),'spray',spray.toFixed(0),'->',pl.kind,k,'tf',pl.anim.catchT.toFixed(2),'pts@1s', JSON.stringify(p[60]&&{x:p[60].x|0,z:p[60].z|0,y:p[60].y.toFixed(1)})); }
}
for (const k in byPos){ const b=byPos[k]; console.log(k, 'n',b.n,'hit%',(b.hit/b.n*100).toFixed(0),'avg tf',(b.tf/b.n).toFixed(2),'avg dist',(b.d/b.n).toFixed(0)); }
