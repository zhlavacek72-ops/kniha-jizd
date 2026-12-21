// Výpočty knihy jízd. Žádné DOM, aby šly testovat v Node (viz test.mjs).
// Časy jsou místní řetězce "RRRR-MM-DDTHH:MM", takže je lze řadit jako text.
(function (root) {
  const tolerance = (usek) => Math.max(2, usek * 0.01);
  const r1 = (n) => Math.round(n * 10) / 10;
  const norm = (s) => (s || '').trim().toLowerCase();
  const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

  // Projde všechny události podle času a porovná součet jízd s opsaným tachometrem.
  // Jízda, která začala i skončila v minutě opsání, je v opsaném stavu už zahrnutá.
  function spocitej(st) {
    const ev = [
      ...st.jizdy.map((t) => ({ druh: t.blok ? 0 : t.tsDo === t.ts ? 0.5 : 2, ts: t.ts, t })),
      ...st.stavy.map((s) => ({ druh: 1, ts: s.ts, odo: s.odo })),
      ...st.tankovani.filter((f) => f.odo != null).map((f) => ({ druh: 1, ts: f.ts, odo: f.odo })),
    ].sort((a, b) => (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : a.druh - b.druh));
    let run = st.auto.odo, kotva = { ts: st.auto.ts, odo: st.auto.odo }, posl = null;
    const radky = {}, mezery = [], presahy = [], body = [{ ts: kotva.ts, odo: run }], prekryvy = [];
    const over = (odo, ts) => {
      const d = r1(odo - run), tol = tolerance(Math.abs(odo - kotva.odo));
      if (d > tol) mezery.push({ km: d, od: kotva.ts, do: ts, odoOd: r1(run), odoDo: odo });
      else if (d < -tol) presahy.push({ km: -d, od: kotva.ts, do: ts, klesl: odo < kotva.odo });
      run = odo; kotva = { ts, odo };
    };
    for (const e of ev) {
      if (e.t) {
        const t = e.t;
        if (!t.blok && posl && t.ts < posl.t.tsDo) prekryvy.push([posl.t, t]);
        const z = t.odoOd != null ? t.odoOd : t.odoDo != null ? t.odoDo - t.km : null;
        if (z != null) over(z, t.ts);
        const start = run; run = r1(run + t.km);
        if (t.odoDo != null) kotva = { ts: t.tsDo, odo: run };
        radky[t.id] = { od: r1(start), do: run };
        if (!t.blok) posl = { t, start, end: run };
        body.push({ ts: t.tsDo, odo: run });
      } else {
        // Tankování uprostřed jízdy: tachometr je mezi začátkem a koncem, nic nechybí.
        if (posl && e.ts < posl.t.tsDo && e.odo >= posl.start - 2 && e.odo <= posl.end + 2) continue;
        over(e.odo, e.ts); body.push({ ts: e.ts, odo: run });
      }
    }
    return { radky, mezery, presahy, prekryvy, body, odo: run, kotva };
  }

  function odoV(vysl, ts) {
    let o = vysl.body[0].odo;
    for (const b of vysl.body) if (b.ts <= ts) o = b.odo;
    return o;
  }

  function trasy(st) {
    const m = new Map();
    for (const t of [...st.jizdy].sort((a, b) => (a.ts < b.ts ? -1 : 1))) {
      if (t.blok || !t.z || !t.kam) continue;
      const k = norm(t.z) + '|' + norm(t.kam);
      const x = m.get(k) || { z: t.z, kam: t.kam, kms: [], n: 0 };
      x.kms.push(t.km); x.n++; x.ucel = t.ucel; x.typ = t.typ; x.ts = t.ts; m.set(k, x);
    }
    return [...m.values()].map((x) => ({ ...x, km: median(x.kms) }))
      .sort((a, b) => b.n - a.n || (a.ts < b.ts ? 1 : -1));
  }

  // Které známé cesty odpovídají chybějícím kilometrům (jednou, nebo tam i zpět).
  function navrhy(st, mezera) {
    const out = [], pary = new Set();
    // Přednost má cesta, která začíná tam, kde auto podle zápisů naposledy skončilo.
    const p = st.jizdy.filter((t) => !t.blok && t.ts <= mezera.do).sort((a, b) => (a.ts < b.ts ? 1 : -1))[0];
    const tady = (r) => (p && norm(p.kam) === norm(r.z) ? 0 : 1);
    for (const r of trasy(st).sort((a, b) => tady(a) - tady(b))) for (const krat of [1, 2]) {
      const rozdil = Math.abs(r.km * krat - mezera.km);
      if (rozdil > Math.max(2, mezera.km * 0.08)) continue;
      const par = [norm(r.z), norm(r.kam)].sort().join('|') + krat;
      if (krat === 2 && pary.has(par)) continue;
      pary.add(par);
      out.push({ ...r, krat, km: r1(mezera.km / krat), rozdil });
    }
    return out.sort((a, b) => a.rozdil - b.rozdil || tady(a) - tady(b) || b.n - a.n).slice(0, 3);
  }

  // Spotřeba od plné k plné. Úsek se dvěma druhy paliva se nehodnotí.
  function spotreby(st) {
    const f = st.tankovani.filter((x) => x.odo != null).sort((a, b) => (a.ts < b.ts ? -1 : 1));
    const out = []; let od = null, l = 0, cizi = false;
    for (const x of f) {
      if (od) { if (x.palivo === st.auto.palivo) l += x.mnozstvi; else cizi = true; }
      if (x.plna && x.palivo === st.auto.palivo) {
        const km = od ? x.odo - od.odo : 0;
        if (od && !cizi && km >= 50) out.push({ ts: x.ts, km, na100: r1((l / km) * 100) });
        od = x; l = 0; cizi = false;
      }
    }
    return out;
  }

  const minuty = (a, b) => (new Date(b) - new Date(a)) / 60000;
  const zpetne = (t) => !!t.blok || minuty(t.tsDo, t.zapsano) > 24 * 60;
  const puvod = (t) => (zpetne(t) ? 'doplněno zpětně' : t.zive ? 'zapsáno za jízdy' : 'zapsáno do 24 h');
  const OBECNE = ['služební', 'služebně', 'služební cesta', 'služební jízda', 'cesta', 'jízda', 'práce', 'firma', 'klient', 'jednání', 'schůzka', 'různé'];
  const vObdobi = (ts, o) => ts.startsWith(o);

  // o = "2026-12" nebo "2026"
  function kontrola(st, o) {
    const v = spocitej(st), n = [];
    const js = st.jizdy.filter((t) => vObdobi(t.ts, o) || (t.blok && vObdobi(t.blokOd, o)));
    const pridej = (stupen, nadpis, popis, akce) => n.push({ stupen, nadpis, popis, akce });
    v.mezery.forEach((m, i) => { if (m.od.slice(0, o.length) <= o && m.do.slice(0, o.length) >= o) pridej('chyba', `Chybí ${km(m.km)} km`, `Tachometr narostl víc, než kolik je zapsaných jízd (${den(m.od)} až ${den(m.do)}).`, { a: 'mezera', id: i }); });
    v.presahy.forEach((m) => { if (vObdobi(m.do, o)) pridej('chyba', m.klesl ? 'Tachometr klesl' : `Jízdy přesahují tachometr o ${km(m.km)} km`, m.klesl ? `Stav ke dni ${den(m.do)} je nižší než předchozí. Nejspíš překlep.` : `Mezi ${den(m.od)} a ${den(m.do)} je zapsáno víc kilometrů, než auto najelo.`); });
    v.prekryvy.forEach(([a, b]) => { if (vObdobi(b.ts, o)) pridej('chyba', 'Dvě jízdy ve stejný čas', `${den(b.ts)}: ${a.z} – ${a.kam} a ${b.z} – ${b.kam}.`, { a: 'jizda', id: b.id }); });
    const tr = trasy(st);
    for (const t of js) {
      if (t.blok) continue;
      const kde = `${den(t.ts)}, ${t.z} – ${t.kam}`, akce = { a: 'jizda', id: t.id };
      if (t.typ === 'sluzebni') {
        if (!norm(t.ucel)) pridej('chyba', 'Chybí účel jízdy', kde, akce);
        else if (OBECNE.includes(norm(t.ucel))) pridej('pozor', 'Účel je příliš obecný', `${kde}: „${t.ucel}“. Doplň, ke komu nebo kvůli čemu.`, akce);
      }
      const h = minuty(t.ts, t.tsDo) / 60;
      if (h > 0 && t.km > 5 && t.km / h > 130) pridej('pozor', 'Nereálná rychlost', `${kde}: průměr ${Math.round(t.km / h)} km/h. Zkontroluj čas nebo kilometry.`, akce);
      const r = tr.find((x) => norm(x.z) === norm(t.z) && norm(x.kam) === norm(t.kam));
      if (r && r.n >= 3 && Math.abs(t.km - r.km) > Math.max(5, r.km * 0.25)) pridej('pozor', 'Jiná délka než obvykle', `${kde}: ${km(t.km)} km, obvykle ${km(r.km)} km. Nechybí mezi tím další jízda?`, akce);
    }
    for (const f of st.tankovani) if (vObdobi(f.ts, o)) {
      const d = f.ts.slice(0, 10);
      if (!st.jizdy.some((t) => (t.blok ? t.blokOd : t.ts).slice(0, 10) <= d && t.tsDo.slice(0, 10) >= d)) pridej('pozor', 'Tankování bez jízdy', `${den(f.ts)} se tankovalo, ale ten den není zapsaná žádná jízda.`, { a: 'tank', id: f.id });
    }
    if (st.auto.spotreba) for (const s of spotreby(st)) if (vObdobi(s.ts, o)) {
      const p = s.na100 / st.auto.spotreba - 1;
      if (Math.abs(p) > 0.3) pridej('pozor', `Spotřeba ${p > 0 ? 'vyšší' : 'nižší'} než v technickém průkazu`, `Úsek do ${den(s.ts)}: ${cislo(s.na100)} místo ${cislo(st.auto.spotreba)} na 100 km. Zkontroluj tankování a kilometry.`);
    }
    const opsano = [...st.stavy, ...st.tankovani.filter((f) => f.odo != null), ...st.jizdy.filter((t) => t.odoDo != null), { ts: st.auto.ts }];
    if (js.length && !opsano.some((x) => vObdobi(x.ts, o))) pridej('pozor', 'Žádný opsaný tachometr', 'Bez něj nejde poznat, jestli nějaká jízda nechybí.', { a: 'stav' });
    return n.sort((a, b) => (a.stupen === b.stupen ? 0 : a.stupen === 'chyba' ? -1 : 1));
  }

  function souhrn(st, o) {
    const js = st.jizdy.filter((t) => vObdobi(t.ts, o)), f = st.tankovani.filter((x) => vObdobi(x.ts, o));
    const sum = (a, k) => r1(a.reduce((s, x) => s + (x[k] || 0), 0));
    const sl = sum(js.filter((t) => t.typ === 'sluzebni'), 'km'), so = sum(js.filter((t) => t.typ !== 'sluzebni'), 'km');
    return { sluzebni: sl, soukrome: so, celkem: r1(sl + so), podil: sl + so ? Math.round((sl / (sl + so)) * 1000) / 10 : 0, cena: sum(f, 'cena'), mnozstvi: sum(f, 'mnozstvi'), jizd: js.length, zpetne: js.filter(zpetne).length };
  }

  const bunka = (s) => { s = String(s ?? ''); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  function csv(st, o) {
    const v = spocitej(st), L = [];
    L.push(['Kniha jízd', o], ['Vozidlo', st.auto.nazev, 'SPZ', st.auto.spz], []);
    L.push(['Datum', 'Odjezd', 'Příjezd', 'Odkud', 'Kam', 'Účel', 'Typ', 'Řidič', 'Tachometr začátek', 'Tachometr konec', 'Km', 'Původ záznamu', 'Zapsáno', 'Počet úprav']);
    for (const t of st.jizdy.filter((x) => vObdobi(x.ts, o)).sort((a, b) => (a.ts < b.ts ? -1 : 1))) {
      const r = v.radky[t.id];
      L.push([t.blok ? `${den(t.blokOd)} až ${den(t.tsDo)}` : den(t.ts), t.blok ? '' : t.ts.slice(11), t.blok ? '' : t.tsDo.slice(11), t.z, t.kam, t.ucel, t.typ === 'sluzebni' ? 'služební' : 'soukromá', t.ridic || st.auto.ridic, cislo(r.od), cislo(r.do), cislo(t.km), puvod(t), t.zapsano.replace('T', ' '), (t.upravy || []).length]);
    }
    const s = souhrn(st, o);
    L.push([], ['Služební km', cislo(s.sluzebni)], ['Soukromé km', cislo(s.soukrome)], ['Služební podíl %', cislo(s.podil)], []);
    L.push(['Tankování', 'Čas', 'Palivo', 'Množství', 'Cena Kč', 'Tachometr', 'Plná', 'Místo']);
    for (const f of st.tankovani.filter((x) => vObdobi(x.ts, o)).sort((a, b) => (a.ts < b.ts ? -1 : 1))) L.push([den(f.ts), f.ts.slice(11), f.palivo, cislo(f.mnozstvi), cislo(f.cena), f.odo ?? '', f.plna ? 'ano' : 'ne', f.misto]);
    return '\ufeff' + L.map((r) => r.map(bunka).join(';')).join('\r\n');
  }

  // Z přečtených textů vybere číslo, které může být tachometr: aspoň tolik co posledně, ne nesmyslně víc.
  // Vrací i počet shodných čtení. Nic nedomýšlí: když žádné číslo nesedí, vrátí null.
  function vyberStav(texty, od, cekany, dni) {
    const max = od + 2000 + 800 * Math.max(0, dni), hlasy = new Map();
    for (const t of texty) {
      const v = new Set();
      for (const m of String(t).matchAll(/\d(?:[\d]|[ .,'’](?=\d))*/g)) {
        const casti = m[0].split(/[ .,'’]/), cele = casti.join('');
        const moz = [cele, ...casti]; if (casti.length > 1 && casti.at(-1).length === 1) moz.push(casti.slice(0, -1).join(''));
        for (const x of moz) if (x.length <= 7 && +x >= od && +x <= max && +x > 0) v.add(+x);
      }
      for (const x of v) hlasy.set(x, (hlasy.get(x) || 0) + 1);
    }
    const s = [...hlasy].sort((a, b) => b[1] - a[1] || Math.abs(a[0] - cekany) - Math.abs(b[0] - cekany));
    // Dvě různá čísla se stejným počtem čtení: radši nic než tichá chyba.
    if (!s.length || (s[1] && s[1][1] === s[0][1])) return null;
    return { odo: s[0][0], shod: s[0][1], naskok: s[0][1] - (s[1] ? s[1][1] : 0) };
  }

  // Jisté je jen číslo s jasnou převahou. Výřez se čte vícekrát, takže se tam žádá víc shod.
  const jisteCteni = (r, vyrez) => !!r && r.shod >= (vyrez ? 3 : 2) && r.naskok >= 2;

  const den = (ts) => { const [y, m, d] = ts.slice(0, 10).split('-'); return `${+d}. ${+m}. ${y}`; };
  const cislo = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
  const km = (n) => r1(n).toLocaleString('cs-CZ');
  const api = { spocitej, odoV, trasy, navrhy, spotreby, kontrola, souhrn, csv, vyberStav, jisteCteni, zpetne, puvod, den, cislo, km, r1 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Logika = api;
})(typeof window !== 'undefined' ? window : globalThis);
