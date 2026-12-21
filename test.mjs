import test from 'node:test'; import a from 'node:assert/strict'; import { createRequire } from 'node:module';
const L = createRequire(import.meta.url)('./logika.js');
let n = 0;
const j = (d, od, do_, z, kam, km, x = {}) => ({ id: 't' + n++, ts: `2026-12-${d}T${od}`, tsDo: `2026-12-${d}T${do_}`, z, kam, km, typ: 'sluzebni', ucel: 'Předání zakázky Novák', zapsano: `2026-12-${d}T${do_}`, ...x });
const S = (o = {}) => ({ auto: { nazev: 'A', spz: '1', palivo: 'nafta', spotreba: 5, ts: '2026-12-01T06:00', odo: 1000 }, jizdy: [], stavy: [], tankovani: [], ...o });
test('sedící kniha nemá mezeru', () => { const v = L.spocitej(S({ jizdy: [j('02', '08:00', '09:00', 'A', 'B', 50)], stavy: [{ ts: '2026-12-02T10:00', odo: 1051 }] })); a.equal(v.mezery.length, 0); a.equal(v.odo, 1051); });
test('chybějící jízda se najde a navrhne tam i zpět', () => {
  const st = S({ jizdy: [j('02', '08:00', '08:30', 'Nymburk', 'Kolín', 23)], stavy: [{ ts: '2026-12-05T10:00', odo: 1069 }] });
  const m = L.spocitej(st).mezery; a.equal(m[0].km, 46); const s = L.navrhy(st, m[0]); a.equal(s[0].krat, 2); a.equal(s[0].km, 23);
  st.jizdy.push(j('03', '08:00', '08:30', 'Nymburk', 'Kolín', 23)); a.equal(L.spocitej(st).mezery[0].km, 23);
  st.jizdy.push(j('03', '15:00', '15:30', 'Kolín', 'Nymburk', 23)); a.equal(L.spocitej(st).mezery.length, 0); });
test('tankování uprostřed jízdy není chyba', () => { const v = L.spocitej(S({ jizdy: [j('02', '08:00', '10:00', 'A', 'B', 100)], tankovani: [{ ts: '2026-12-02T09:00', odo: 1050, mnozstvi: 30 }] })); a.equal(v.mezery.length + v.presahy.length, 0); a.equal(v.odo, 1100); });
test('opsaný konec jízdy odhalí mezeru před ní', () => { const v = L.spocitej(S({ jizdy: [j('02', '08:00', '09:00', 'A', 'B', 50, { odoDo: 1080 })] })); a.equal(v.mezery[0].km, 30); a.equal(v.radky[Object.keys(v.radky)[0]].od, 1030); });
test('soukromý blok uzavře mezeru', () => { const t = '2026-12-05T10:00'; const v = L.spocitej(S({ stavy: [{ ts: t, odo: 1040 }], jizdy: [{ id: 'b', blok: true, blokOd: '2026-12-01T06:00', ts: t, tsDo: t, km: 40, typ: 'soukroma' }] })); a.equal(v.mezery.length + v.presahy.length, 0); });
test('přesah a pokles tachometru', () => { a.equal(L.spocitej(S({ jizdy: [j('02', '08:00', '09:00', 'A', 'B', 50)], stavy: [{ ts: '2026-12-03T10:00', odo: 1020 }] })).presahy[0].km, 30); a.ok(L.spocitej(S({ stavy: [{ ts: '2026-12-03T10:00', odo: 900 }] })).presahy[0].klesl); });
test('spotřeba od plné k plné včetně dílčího tankování', () => { const f = (d, odo, m, plna) => ({ ts: `2026-12-${d}T10:00`, odo, mnozstvi: m, plna, palivo: 'nafta' }); a.equal(L.spotreby(S({ tankovani: [f('02', 1000, 40, true), f('05', 1200, 10, false), f('09', 1500, 20, true)] }))[0].na100, 6); });
test('kontrola najde účel, překryv, rychlost i tankování bez jízdy', () => {
  const st = S({ jizdy: [j('02', '08:00', '09:00', 'A', 'B', 50, { ucel: '' }), j('02', '08:30', '09:30', 'B', 'C', 20, { ucel: 'Schůzka' }), j('03', '08:00', '08:10', 'A', 'C', 60)], tankovani: [{ id: 'f', ts: '2026-12-04T10:00', odo: 1130, mnozstvi: 5, palivo: 'nafta' }] });
  const t = L.kontrola(st, '2026-12').map((x) => x.nadpis); for (const x of ['Chybí účel jízdy', 'Účel je příliš obecný', 'Dvě jízdy ve stejný čas', 'Nereálná rychlost', 'Tankování bez jízdy']) a.ok(t.includes(x), x); });
test('čistý měsíc projde bez nálezu', () => a.deepEqual(L.kontrola(S({ jizdy: [j('02', '08:00', '09:00', 'A', 'B', 50, { odoDo: 1050 })] }), '2026-12'), []));
test('mezera přes přelom měsíce se ukáže v obou', () => { const st = S({ stavy: [{ ts: '2027-01-03T10:00', odo: 1100 }] }); for (const o of ['2026-12', '2027-01', '2026']) a.equal(L.kontrola(st, o)[0].nadpis, 'Chybí 100 km'); });
test('zpětný zápis a CSV', () => { const t = j('02', '08:00', '09:00', '=A', 'B;C', 50.5, { zapsano: '2026-12-05T09:00' }); a.equal(L.puvod(t), 'doplněno zpětně'); const c = L.csv(S({ jizdy: [t] }), '2026-12'); a.ok(c.includes("'=A;\"B;C\"") && c.includes('50,5') && c.includes('Služební km;50,5')); });
test('výběr tachometru z přečteného textu', () => {
  const v = (t, od = 84364) => L.vyberStav([].concat(t), od, 84536, 5)?.odo ?? null;
  a.equal(v('84 582 km'), 84582); a.equal(v('TRIP 312.4\nODO 84582'), 84582); a.equal(v('084582'), 84582); a.equal(v('84582.3 km'), 84582); a.equal(v('84.582'), 84582);
  a.equal(v('84100'), null, 'nižší než posledně'); a.equal(v('984582'), null, 'nesmyslně vysoké'); a.equal(v('12:45 21.5 C 60 80 100 120'), null); a.equal(v(''), null);
  a.equal(v(['84582', '84532', '84582']), 84582); a.equal(v(['84582', '84583']), null, 'nejednoznačné');
  const r = (t) => L.vyberStav(t, 84364, 84536, 5); a.equal(L.jisteCteni(r(['84582', '84582']), false), true); a.equal(L.jisteCteni(r(['84582', '84582']), true), false); a.equal(L.jisteCteni(r(['84582', '84582', '84582', '84532', '84532']), true), false); a.equal(L.jisteCteni(null, true), false); });
test('jízda ve stejné minutě jako opsaný tachometr', () => a.equal(L.spocitej(S({ jizdy: [j('02', '08:00', '08:00', 'A', 'B', 50)], stavy: [{ ts: '2026-12-02T08:00', odo: 1050 }] })).mezery.length, 0));
