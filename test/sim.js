// Headless engine test: node test/sim.js [games]
const isNode = typeof require !== 'undefined';
if (isNode) global.window = {};
const teams = isNode ? require('../js/rosters.js') : window.CPBL_TEAMS;
const E = isNode ? require('../js/engine.js') : window.Engine;
const ARGN = isNode ? +process.argv[2] : (typeof scriptArgs !== 'undefined' ? +scriptArgs[0] : (typeof arguments !== 'undefined' ? +arguments[0] : 0));

console.log('Distance check (EV mph, LA deg -> ft):');
[[100, 28], [105, 28], [95, 25], [110, 30], [90, 15], [80, 40]].forEach(([ev, la]) => {
  const t = E.simBall(ev, la, 0);
  console.log(`  ${ev} @ ${la}: land ${t.landDist.toFixed(0)} ft, hang ${t.landT.toFixed(2)}s, HR=${t.hr}`);
});

const N = ARGN || 300;
const tot = { pa: 0, ab: 0, h: 0, d: 0, t: 0, hr: 0, bb: 0, k: 0, runs: 0, games: 0, pitches: 0, err: 0, dp: 0, ties: 0, kinds: {} };
for (let g = 0; g < N; g++) {
  const a = teams[g % 6], h = teams[(g + 1 + (g % 5)) % 6];
  const game = new E.Game(a, h, { userSide: null, innings: 9, awaySP: g % 5, homeSP: (g + 2) % 5 });
  let n = 0;
  while (!game.over && n++ < 20000) {
    const ev = game.simPitch();
    if (ev.type === 'inplay') { tot.kinds[ev.kind] = (tot.kinds[ev.kind] || 0) + 1; if (ev.kind === 'DP') tot.dp++; }
  }
  if (!game.over) { console.log('GAME DID NOT END'); throw new Error('stuck'); }
  tot.games++; if (game.tie) tot.ties++;
  game.teams.forEach(t => {
    tot.runs += t.runs; tot.err += t.errors;
    t.lineup.forEach(p => { tot.ab += p.g.ab; tot.h += p.g.h; tot.d += p.g.d; tot.t += p.g.t; tot.hr += p.g.hr; tot.bb += p.g.bb; tot.k += p.g.k; });
    t.usedPitchers.forEach(p => tot.pitches += p.g.pitches);
  });
}
const pa = tot.ab + tot.bb;
console.log(`\n${tot.games} games  ties=${tot.ties}`);
console.log(`R/G per team: ${(tot.runs / tot.games / 2).toFixed(2)}   (target ~4.5)`);
console.log(`AVG ${(tot.h / tot.ab).toFixed(3)} (~.265)  K% ${(100 * tot.k / pa).toFixed(1)} (~18)  BB% ${(100 * tot.bb / pa).toFixed(1)} (~9)  HR/PA ${(100 * tot.hr / pa).toFixed(2)}% (~2.3)`);
console.log(`2B ${(tot.d / tot.games).toFixed(2)}/g  3B ${(tot.t / tot.games).toFixed(2)}/g  DP ${(tot.dp / tot.games).toFixed(2)}/g  E ${(tot.err / tot.games).toFixed(2)}/g  pitches/team ${(tot.pitches / tot.games / 2).toFixed(0)}`);
console.log('Play kinds:', tot.kinds);
