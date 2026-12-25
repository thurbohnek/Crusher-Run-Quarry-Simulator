// The jaw as a rate while the player runs another machine: the average of its last 20 s, mass adds up, its stones and motor are as
// they were, and nobody earns more by switching back and forth. node test/station_rate_test.js
const load = require('./load'), L = load(load.all()), { Sim, Career, MATS, DAY_LEN } = L;
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
function start(seed, up = {}) {
  const s = Career.newGame('R'); s.seed = 11; s.tier = 1; s.css = 90; s.prodAvg = 700; Object.assign(s.up, { loader: 1, sikt: true, kjegle: true, scalper: true, breaker: 1 }, up); s.day = 30; s.lastHist = [0.1, 0.1, 0.15, 0.2, 0.2, 0.15, 0.1, 0, 0, 0, 0, 0];
  const sim = new Sim(s, { seed, weather: { wet: 0 } }); sim.haul = Sim.haulTime(s); const mats = () => MATS.gneis;
  const run = (secs) => { for (let i = 0; i < secs * 120; i++) {
    if (sim.m.state === 'run' && !sim.loader.busy && sim.loader.cd <= 0 && sim.feederRoom()) { const it = [], bl = Sim.blastSpec(s); for (let k = 0; k < Sim.truckBuckets(1); k++) it.push(...sim.makeLoad(mats, bl)); sim.callLoader(it, false); }
    if (i % 90 === 0) { let b = null; for (const r of sim.rocks) if (r.y < 260 && r.y > -50 && (!b || r.rock.De > b.rock.De)) b = r; if (b) sim.breakerBlow(b.x, b.y - b.rock.rad * 0.5); }
    if (sim.m.state === 'trip' && sim.m.timer <= 0) sim.clearChamber(); if (sim.m.state === 'stop') sim.start();
    sim.step(1 / 120); sim.fx.length = 0; } };
  return { s, sim, run };
}
const base = { tps: 700 * 0.85 / DAY_LEN, hist: [0.1, 0.1, 0.15, 0.2, 0.2, 0.15, 0.1, 0, 0, 0, 0, 0], byMat: { gneis: 1 } };
const inT = (sim) => { let k = 0; for (const b of sim.rocks) if (!b.rock.steel) k += b.rock.mass; for (const p of sim.parts) if (!p.mat.steel && !p.counted && p.st !== 4) k += p.kg; for (const i of (sim.loader.busy && sim.loader.items) || []) void i; return k * sim.TLm / 1000; };
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const bal = (sim) => sim.D.fedT - sim.D.tonnes - (sim.D.fillT || 0) - inT(sim);
{
  const { sim, run, s } = start(5); run(30);
  const t0 = sim.D.tonnes, b0 = bal(sim), left = sim.leftNow(), pos = JSON.stringify(sim.rocks.map(r => [r.x, r.y, r.vx])), w0 = s.wearM.slice(), kwh = sim.D.kWh, wear0 = sum(s.wearM);
  const r = sim.rateBegin(base); for (let i = 0; i < 40 * 60; i++) sim.rateStep(1 / 60);
  const made = sim.D.tonnes - t0;
  ok(r.tps > 0 && Math.abs(made - r.tps * 40) < 1e-6 * made + 1e-6, `40 s away at ${r.tps.toFixed(2)} t/s makes ${made.toFixed(0)} t (before: ${(t0 / 30).toFixed(2)} t/s)`);
  ok(Math.abs(bal(sim) - b0) < 1e-6, 'what goes in comes out: the mass balance is where it was');
  ok(Math.abs(sum(sim.D.hist) - sim.D.tonnes) < 1e-6 && Math.abs(sum(sim.D.byMat) - sim.D.tonnes) < 1e-6, 'sizes and rock types add up to the tonnes');
  ok(JSON.stringify(sim.rocks.map(r => [r.x, r.y, r.vx])) === pos && sim.leftNow() === left, 'every stone lies where it lay');
  ok(sim.D.kWh > kwh && sum(s.wearM) > wear0 && s.wearM.length === w0.length, `power (${kwh.toFixed(0)} → ${sim.D.kWh.toFixed(0)} kWh) and wear go on`);
  const k1 = sim.D.kWh; sim.rateEnd(); run(0.5); ok(sim.D.kWh >= k1 && sim.D.tonnes >= t0 + made - 1e-9, 'back at the jaw: the tallies go on from there');
  run(8); ok(Math.abs(bal(sim) - b0) < 2.5, `8 s of real running later the balance still holds (${(bal(sim) - b0).toFixed(2)} t)`);
}
{ // stopped, tripped, broken, blocked
  const { sim, run } = start(6); run(12); sim.stop(); const t0 = sim.D.tonnes, f0 = sim.D.fedT; sim.rateBegin(base); for (let i = 0; i < 600; i++) sim.rateStep(1 / 60); ok(sim.D.tonnes === t0 && sim.D.fedT === f0, 'a jaw that stands makes nothing'); sim.rateEnd();
  sim.start(); sim.m.state = 'broken'; sim.m.timer = 5; sim.m.toggleBroken = true; sim.rateBegin(base); for (let i = 0; i < 600; i++) sim.rateStep(1 / 60); ok(sim.m.state === 'broken' && sim.m.timer > 0 && sim.m.timer < 0.01 && sim.D.tonnes === t0, 'a repair goes on meanwhile'); sim.rateEnd(); sim.step(1 / 120); sim.step(1 / 120); ok(sim.m.state !== 'broken', 'and is finished when he is back');
}
{ const { sim } = start(7); for (let i = 0; i < 45; i++) sim.rateNote(); const t0 = sim.D.tonnes; let r = sim.rateBegin(base); ok(r.tps === 0, 'nothing came out for 20 s: nothing comes out while away'); for (let i = 0; i < 60; i++) sim.rateStep(1 / 60); sim.rateEnd(); r = sim.rateBegin(base); ok(r.tps === 0 && sim.D.tonnes === t0, 'and a second visit does not change that'); }
{ const { sim } = start(8); const r = sim.rateBegin(base); ok(Math.abs(r.tps - base.tps) < 1e-9, 'from 07:00 on: an ordinary shift, a little under your average'); for (let i = 0; i < DAY_LEN * 60; i++) sim.rateStep(1 / 60); ok(Math.abs(sim.D.tonnes - 595) < 1 && Math.abs(sum(sim.D.hist) - sim.D.tonnes) < 1e-6, `a whole shift away: ${sim.D.tonnes.toFixed(0)} t of the usual 700`); sim.flushTransit(); ok(sim.D.leftT === 0, 'nothing left over'); }
{ // the first 36 s of a shift, with and without visits
  const x = start(1), y = start(1); x.run(36); for (let k = 0; k < 3; k++) { y.run(6); y.sim.rateBegin(base); for (let i = 0; i < 6 * 60; i++) y.sim.rateStep(1 / 60); y.sim.rateEnd(); }
  const a = x.sim.D.tonnes, b = y.sim.D.tonnes; ok(b < Math.max(a, base.tps * 36) * 1.1 && b > 0, `the first 36 s: ${a.toFixed(0)} t at the jaw, ${b.toFixed(0)} t with half the time at another machine (an ordinary shift: ${(base.tps * 36).toFixed(0)} t)`);
}
console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
