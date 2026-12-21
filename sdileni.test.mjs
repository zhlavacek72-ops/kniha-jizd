import test from 'node:test'; import a from 'node:assert/strict'; import { createRequire } from 'node:module';
const S = createRequire(import.meta.url)('./sdileni.js'), T = '2026-12-02T10:00';
const st = (o = {}) => ({ auto: { nazev: 'A', spz: '1', odo: 1000, ts: '2026-12-01T06:00' }, jizdy: [], stavy: [], tankovani: [], smazano: [], sdileni: { znam: {} }, ...o });
const j = (id, x = {}) => ({ id, ts: T, tsDo: T, km: 10, zapsano: T, ucel: 'a', ...x });
test('šifra: jen správný klíč a id', async () => { const k = await S.klice(S.tajemstvi()), k2 = await S.klice(S.tajemstvi()), c = await S.zasifruj(k, 'x', { u: 'Účel ř' }); a.deepEqual(await S.rozsifruj(k, 'x', c), { u: 'Účel ř' }); a.ok(!c.includes('Účel')); await a.rejects(S.rozsifruj(k2, 'x', c)); await a.rejects(S.rozsifruj(k, 'y', c)); });
test('odkaz', () => { const s = S.tajemstvi(); a.ok(S.platne(s)); a.equal(S.zOdkazu('Ahoj https://x.cz/k/#s=' + s + ' čau'), s); a.equal(S.zOdkazu('#s=kratke'), null); });
test('otisk nezávisí na pořadí polí', () => a.equal(S.otisk({ a: 1, b: null, c: { d: 2, e: 3 } }), S.otisk({ c: { e: 3, d: 2 }, a: 1 })));
test('obě strany sloučí konflikt stejně a historie zůstane', () => {
  const p = { druh: 'jizdy', x: j('1', { ucel: 'P', upravy: [{ kdy: '2026-12-03T10:00', zm: [1] }] }) }, q = { druh: 'jizdy', x: j('1', { ucel: 'Q', upravy: [{ kdy: '2026-12-03T11:00', zm: [2] }] }) };
  const m = S.slouc(p, q); a.equal(m.x.ucel, 'Q'); a.equal(m.x.upravy.length, 2); a.equal(S.otisk(m), S.otisk(S.slouc(q, p))); });
test('příjem: nový, změněný, smazaný', () => {
  const s = st(); a.equal(S.prijmi(s, '1', { druh: 'jizdy', x: j('1') }), true); a.equal(S.prijmi(s, '1', { druh: 'jizdy', x: j('1') }), false); S.prijmi(s, '1', { druh: 'jizdy', x: j('1', { ucel: 'b' }) }); a.equal(s.jizdy[0].ucel, 'b');
  S.prijmi(s, '1', { druh: 'smazano', x: { kdy: '2026-12-04T10:00', pole: 'jizdy', zaznam: j('1') } }); a.equal(s.jizdy.length, 0); a.equal(s.smazano.length, 1); });
