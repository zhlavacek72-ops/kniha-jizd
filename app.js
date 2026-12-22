'use strict';
const L = window.Logika, $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const p2 = (n) => String(n).padStart(2, '0');
const lok = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
const ted = () => lok(new Date());
const cis = (v) => { const s = String(v ?? '').replace(/\s/g, '').replace(',', '.'); return s === '' || isNaN(s) ? null : +s; };
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const jed = (p) => (p === 'elektřina' ? 'kWh' : p === 'CNG' ? 'kg' : 'l');
const SERVER = location.hostname === 'localhost' ? 'http://localhost:8787' : 'https://kniha-jizd-sync.z-hlavacek72.workers.dev';
const PALIVA = ['benzin', 'nafta', 'LPG', 'CNG', 'elektřina'];

/* úložiště */
// vse = všechna auta v zařízení, st = právě vybrané auto
let db, vse = null, st = null, tab = 'dnes', obd = ted().slice(0, 7);
const dbo = () => new Promise((ok, ne) => {
  const r = indexedDB.open('kniha-jizd', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('data'); r.result.createObjectStore('fotky'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => ne(r.error);
});
const tx = (s, m, f) => new Promise((ok, ne) => {
  const t = db.transaction(s, m), q = f(t.objectStore(s));
  t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => ne(t.error);
});
async function uloz() {
  try { await tx('data', 'readwrite', (o) => o.put(vse, 'stav')); } catch (e) { alert('Uložení se nepovedlo: ' + (e && e.message) + '\nUdělej zálohu v záložce Auto.'); }
  render(); brzy();
}
/* společná kniha */
let bezi = false, casovac = 0, stavSd = '';
const ja = () => vse?.jmeno || st?.auto.ridic || '';
const brzy = (ms = 800) => { clearTimeout(casovac); casovac = setTimeout(srovnejVse, ms); };
async function srovnejVse() {
  const auta = (vse?.auta || []).filter((a) => a.sdileni); if (!auta.length || !db) return;
  if (bezi || dlg.open) return brzy(3000);
  bezi = true; let zmena = false, znovu = false;
  for (const a of auta) {
    try {
      const r = await Sdileni.srovnej(SERVER, a, () => !dlg.open && !!vse?.auta.includes(a)); zmena ||= r.zmena; znovu ||= !!r.odlozeno;
      if (a.sdileni && !r.odlozeno) a.sdileni.kdy = ted(); if (a === st) stavSd = '';
    } catch (e) {
      if (e.kod === 'neexistuje') { delete a.sdileni; zmena = true; toast('Sdílení auta ' + a.auto.nazev + ' skončilo. Jízdy tu zůstaly.'); }
      else if (a === st) stavSd = e.kod === 'plno' ? 'Úložiště společné knihy je plné.' : 'Teď se nejde spojit. Zápisy se srovnají později.';
    }
  }
  bezi = false;
  try { if (vse) await tx('data', 'readwrite', (o) => o.put(vse, 'stav')); } catch (e) { console.error(e); }
  if (!dlg.open) { if (zmena) render(); else { const e = $('#sd'); if (e) e.textContent = sdText(); } }
  if (znovu) brzy(2000);
}
const sdText = () => stavSd || (st.sdileni.kdy ? `Společná kniha, srovnáno ${st.sdileni.kdy.slice(0, 10) === ted().slice(0, 10) ? '' : L.den(st.sdileni.kdy) + ' '}${st.sdileni.kdy.slice(11)}` : 'Společná kniha, srovnávám…');
const odkaz = () => `${location.origin}${location.pathname}#s=${st.sdileni.klic}`;
async function posliOdkaz() {
  const t = 'Společná kniha jízd. Kdo má tenhle odkaz, vidí a upravuje celou knihu, nikomu dalšímu ho neposílej.';
  if (navigator.share) { try { await navigator.share({ title: 'Kniha jízd', text: t, url: odkaz() }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(odkaz()); toast('Odkaz zkopírován'); } catch { prompt('Zkopíruj odkaz:', odkaz()); }
}
function fSdilet() {
  otevri(`<h1>Sdílet auto</h1><p>Druhý řidič uvidí a bude moct upravovat celou knihu tohoto auta, i soukromé jízdy. Fotky zůstanou v telefonu, který je vyfotil.</p><p class="tl">Zápisy se zašifrují v telefonu a pak se posílají přes internet. Klíč je v odkazu, tak ho pošli jen druhému řidiči.</p>${inp('jm', 'Tvoje jméno u jízd', ja())}`, {
    tl: 'Začít sdílet', uloz: async () => {
      if (!val('jm')) return chyba('Vyplň jméno, ať je poznat, kdo jel.');
      const klic = Sdileni.tajemstvi();
      try { await Sdileni.volej(SERVER, klic, 'zaloz', {}); } catch (e) { return chyba(e.kod === 'nelze' ? 'Další společnou knihu teď nejde založit.' : 'Nejde se spojit. Zkus to s připojením k internetu.'); }
      const j = val('jm'); vse.jmeno = j; for (const t of st.jizdy) if (!t.blok && !t.ridic) t.ridic = st.auto.ridic || j;
      st.sdileni = { klic, od: 0, znam: {}, kdy: null }; tab = 'auto'; return 'Sdílení zapnuto. Teď pošli odkaz';
    } });
}
// iPhone: odkaz se otevře v Safari, ale ikona na ploše má vlastní data. Proto se tam odkaz vkládá.
const vSafari = () => navigator.standalone === false;
function fPripojit(predem) {
  otevri(`<h1>Připojit se ke knize</h1>${predem && vSafari() ? `<div class="mezera"><b>Na iPhonu nejdřív takhle</b><p>1. Zkopíruj odkaz. 2. Dole dej Sdílet a „Přidat na plochu“. 3. Otevři aplikaci z plochy, zvol „Připojit se ke společné knize“ a odkaz vlož.</p><button class="b" type="button" data-a="kopiruj">Zkopírovat odkaz</button></div>` : ''}
  ${inp('odk', 'Odkaz od druhého řidiče', predem ? `${location.origin}${location.pathname}#s=${predem}` : '')}${inp('jm', 'Tvoje jméno u jízd', vse?.jmeno)}`, {
    tl: 'Připojit', uloz: async () => {
      const klic = Sdileni.zOdkazu(val('odk')); if (!klic) return chyba('Tohle není celý odkaz na společnou knihu.'); if (!val('jm')) return chyba('Vyplň jméno, ať je poznat, kdo jel.');
      if (vse?.auta.some((a) => a.sdileni?.klic === klic)) return chyba('Tuhle knihu už v telefonu máš.');
      const n = prazdny({ nazev: '', spz: '', palivo: 'benzin', odo: 0, ts: ted() }); n.sdileni = { klic, od: 0, znam: { auto: Sdileni.otisk({ druh: 'auto', x: n.auto }) }, kdy: null };
      try { await Sdileni.srovnej(SERVER, n); } catch (e) { return chyba(e.kod === 'neexistuje' ? 'Tahle společná kniha už neexistuje.' : 'Nejde se spojit. Zkus to s připojením k internetu.'); }
      if (!n.auto.nazev) return chyba('Kniha se ještě nenahrála. Ať ji druhý řidič otevře, a zkus to znovu.');
      n.sdileni.kdy = ted(); const j = val('jm'); pridejAuto(n); vse.jmeno = j; tab = 'dnes'; navigator.storage?.persist?.(); return 'Připojeno';
    } });
}
const sdKarta = () => (st.ukazka ? '' : `<h2>Společná kniha</h2>${st.sdileni ? `<p class="tl" id="sd">${sdText()}</p><div class="r"><button class="b h" data-a="odkaz">Poslat odkaz</button><button class="b" data-a="srovnat">Srovnat teď</button></div><p class="tl" style="margin-top:12px">V tomhle telefonu zapisuje ${esc(ja())}.</p><div class="r"><button class="b" data-a="jmeno">Změnit jméno</button><button class="b v" data-a="konecsd">Ukončit sdílení</button></div>`
  : '<p class="tl">Střídá se v autě víc řidičů? Můžou zapisovat do stejné knihy, každý ze svého telefonu.</p><div class="r"><button class="b" data-a="sdilet">Sdílet auto</button><button class="b" data-a="pripojit">Připojit se k jiné knize</button></div>'}`);

const toast = (t) => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600); };
const prazdny = (auto) => ({ id: id(), auto, jizdy: [], stavy: [], tankovani: [], smazano: [], aktivni: null, ukazka: false });
// Verze 1 měla jen jedno auto. Zabalí ho, nic se neztratí.
const preved = (x) => (x.auta ? x : { verze: 2, vybrane: (x.id ??= id()), zaloha: x.zaloha || null, auta: [x] });
const vyberAuto = (i) => { if (i) vse.vybrane = i; st = vse?.auta.find((a) => a.id === vse.vybrane) || vse?.auta[0] || null; };
const pridejAuto = (a) => { vse ??= { verze: 2, vybrane: null, zaloha: null, auta: [] }; vse.auta.push(a); vyberAuto(a.id); };
const fotkyAuta = (a) => [...a.stavy, ...a.tankovani, ...a.smazano.map((x) => x.zaznam)].flatMap((x) => [x.foto, x.fotoOdo]).filter(Boolean);
const vice = () => !!st.sdileni || new Set(st.jizdy.map((t) => t.ridic).filter(Boolean)).size > 1;
const prepinac = () => (vse.auta.length < 2 ? '' : `<select class="prep" data-c="auto" aria-label="Auto">${vse.auta.map((a) => `<option value="${esc(a.id)}" ${a === st ? 'selected' : ''}>${esc(a.auto.nazev)}, ${esc(a.auto.spz)}${a.aktivni ? ' (jede)' : L.spocitej(a).mezery.length ? ' (chybí km)' : ''}</option>`).join('')}</select>`);
const dolu = (a, b) => (a.ts < b.ts ? 1 : -1), nahoru = (a, b) => (a.ts < b.ts ? -1 : 1);

/* obrazovky */
function render() {
  $('#nav').hidden = !st;
  $('#app').className = st ? '' : 'uvodni';
  if (!st) { $('#app').innerHTML = uvod(); return; }
  const v = L.spocitej(st), chyb = L.kontrola(st, obd).filter((x) => x.stupen === 'chyba').length;
  $('#nav').innerHTML = [['dnes', 'Dnes'], ['jizdy', 'Jízdy'], ['kontrola', 'Kontrola'], ['auto', 'Auto']].map(([k, n]) =>
    `<button data-a="tab" data-id="${k}" ${tab === k ? 'aria-current="page"' : ''}>${n}${k === 'kontrola' && chyb ? `<span class="odz">${chyb}</span>` : ''}</button>`).join('') + '<button data-a="napoveda">Nápověda</button>';
  $('#app').innerHTML = (tab === 'dnes' ? '' : prepinac()) + { dnes, jizdy, kontrola, auto }[tab](v);
}
const uvod = () => `<div class="scena ${Obr.faze()}">${Obr.scena(380)}<div class="portal"><h1>Kniha jízd</h1><div class="tl">Pozná, která jízda chybí</div></div></div><p>Opiš jednou za čas tachometr. Aplikace pozná, jestli nějaká jízda chybí, a zeptá se na ni.</p>
  <p class="tl">Bez účtu a bez reklam. Data zůstávají v telefonu, dokud nezapneš sdílení s druhým řidičem.</p>
  <button class="b h hlavni" data-a="auto">Nastavit moje auto${Obr.ik.sipka}</button><button class="b s" style="margin-top:14px" data-a="ukazka">Prohlédnout s ukázkou</button>
  <button class="b s" style="margin-top:10px" data-a="pripojit">Připojit se ke společné knize</button>
  <button class="b s" style="margin-top:10px" data-a="napoveda">Nápověda</button>
  <p style="margin-top:20px"><label>Mám zálohu z jiného telefonu<input type="file" accept=".json,application/json" data-c="obnov"></label></p>`;
const uk = () => (st.ukazka ? '<div class="mezera"><b>Tohle jsou ukázková data</b><button class="b" data-a="smazvse">Smazat ukázku a začít naostro</button></div>' : '');
const mezKarta = (m, i) => `<li class="ch"><section class="objizdka"><b class="n">Chybí ${L.km(m.km)} km</b><p>Od ${L.den(m.od)} do ${L.den(m.do)} auto najelo víc, než je zapsáno. ${st.sdileni ? 'Nezapsal to druhý řidič? Pokud ne, co to bylo?' : 'Co to bylo?'}</p>
  ${L.navrhy(st, m).map((x, k) => `<button class="b" data-a="navrh" data-id="${i}" data-k="${k}"><b>${esc(x.z)} – ${esc(x.kam)}${x.krat === 2 ? ' a zpět' : ''}</b><br><span class="tl">${L.km(x.km)} km${x.krat === 2 ? ' každá cesta' : ''}</span></button>`).join('')}
  <button class="b" data-a="jina" data-id="${i}">Jiná jízda</button><button class="b" data-a="soukr" data-id="${i}">Jezdil jsem soukromě</button></section></li>`;

function dnes(v) {
  const a = st.aktivni, posl = [...st.jizdy].sort(dolu).slice(0, 4);
  const zal = !st.ukazka && vse.auta.reduce((q, x) => q + x.jizdy.length, 0) > 4 && (!vse.zaloha || Date.now() - new Date(vse.zaloha) > 14 * 864e5);
  return `<div class="scena ${Obr.faze()}">${Obr.scena(312)}<div class="portal">${prepinac() || `<div class="kdo"><span>${esc(st.auto.nazev)}</span>${spz()}</div>`}
    <div class="buben" role="img" aria-label="Tachometr ${Math.round(v.odo)} km">${String(Math.round(v.odo)).padStart(6, '0').split('').map((c) => `<i>${c}</i>`).join('')}</div>
    <div class="tl">Naposledy opsáno ${L.den(v.kotva.ts)}</div>${st.sdileni ? `<div class="tl" id="sd">${sdText()}</div>` : ''}</div></div>
  <ul class="silnice ${a ? 'jede' : ''}"><li class="ted">${Obr.ik.auto}
  ${a ? `<p>Jedeš od <b>${a.ts.slice(11)}</b>${a.ts.slice(0, 10) !== ted().slice(0, 10) ? ' (' + L.den(a.ts) + ')' : ''}.</p><button class="b h hlavni" data-a="dojel">Dojel jsem${Obr.ik.cil}</button>` : `<button class="b h hlavni" data-a="vyjizdim">Vyjíždím${Obr.ik.sipka}</button>`}
  <div class="trojice">${a ? `<button class="b" data-a="zrusit">${Obr.ik.krizek}Zrušit jízdu</button>` : `<button class="b" data-a="jizda">${Obr.ik.zapsat}Zapsat jízdu</button>`}<button class="b" data-a="stav">${Obr.ik.tacho}Opsat tachometr</button><button class="b" data-a="tank">${Obr.ik.pumpa}Tankování</button></div></li>
  ${uk() && `<li>${uk()}</li>`}${v.mezery.map(mezKarta).join('')}
  ${zal ? '<li><div class="mezera"><b>Záloha</b><br><span class="tl">Data jsou jen v tomto zařízení. Ulož si kopii.</span><button class="b" data-a="zaloha">Uložit zálohu</button></div></li>' : ''}
  <li><h2 style="margin:6px 0 0">Poslední jízdy</h2>${posl.length ? '' : '<p class="tl">Zatím žádná. Začni tlačítkem Vyjíždím.</p>'}</li>${posl.map(radek).join('')}</ul>`;
}
const spz = (c = '') => `<span class="spz ${c}"><span>${esc(st.auto.spz)}</span></span>`;
// Delší jízda zabere delší kus silnice.
const delka = (km) => Math.round(Math.min(230, 92 + Math.sqrt(km) * 7));
const radek = (t) => `<li class="${t.typ === 'sluzebni' ? '' : 'so'}" style="min-height:${delka(t.km)}px"><button class="cedule" data-a="jizda" data-id="${esc(t.id)}">${t.blok ? '' : `<small>${esc(t.z)}</small>`}<b>${t.blok ? 'Soukromé kilometry' : esc(t.kam)}</b><span class="k">${L.km(t.km)} <small>km</small></span></button><div class="popis">${t.typ === 'sluzebni' ? `<b>${esc(t.ucel || 'chybí účel')}</b>` : '<b>soukromá</b>'}<br>${t.blok ? `${L.den(t.blokOd)} až ${L.den(t.ts)}` : `${L.den(t.ts)} ${t.ts.slice(11)}`}${vice() && t.ridic ? ' · ' + esc(t.ridic) : ''}${L.zpetne(t) ? ' · doplněno zpětně' : ''}</div></li>`;

const MES = ['leden', 'únor', 'březen', 'duben', 'květen', 'červen', 'červenec', 'srpen', 'září', 'říjen', 'listopad', 'prosinec'];
function vyber() {
  const s = new Set([ted().slice(0, 7), obd]);
  for (const t of [...st.jizdy, ...st.tankovani]) s.add(t.ts.slice(0, 7));
  for (const m of [...s]) s.add(m.slice(0, 4));
  return `<label>Období<select data-c="obd">${[...s].sort().reverse().map((m) => `<option value="${m}" ${m === obd ? 'selected' : ''}>${m.length === 4 ? 'celý rok ' + m : MES[+m.slice(5) - 1] + ' ' + m.slice(0, 4)}</option>`).join('')}</select></label>`;
}
function jizdy(v) {
  const x = [
    ...st.jizdy.filter((t) => t.ts.startsWith(obd)).map((t) => ({ ts: t.ts, h: radek(t) })),
    ...v.mezery.map((m, i) => ({ ts: m.do, h: `<li class="ch"><button class="objizdka" data-a="mezera" data-id="${i}"><b class="n">Chybí ${L.km(m.km)} km</b>${L.den(m.od)} až ${L.den(m.do)}</button></li>` })).filter((q) => q.ts.startsWith(obd)),
  ].sort(dolu);
  const f = st.tankovani.filter((t) => t.ts.startsWith(obd)).sort(dolu), s = st.stavy.filter((t) => t.ts.startsWith(obd)).sort(dolu);
  return `<h1>Jízdy</h1>${vyber()}${x.length ? `<ul class="silnice">${x.map((q) => q.h).join('')}</ul>` : '<p class="tl">V tomto období není žádná jízda.</p>'}
  ${f.length ? `<h2>Tankování</h2><ul class="polozky">${f.map((t) => `<li><button data-a="tank" data-id="${esc(t.id)}">${Obr.ik.pumpaZn}<span>${L.den(t.ts)}<br><span class="tl">${esc(t.misto || t.palivo)} · ${L.cislo(t.mnozstvi)} ${jed(t.palivo)}</span></span><b class="k">${L.km(t.cena)} Kč</b></button></li>`).join('')}</ul>` : ''}
  ${s.length ? `<h2>Opsané stavy tachometru</h2><ul class="polozky">${s.map((t) => `<li><button data-a="stav" data-id="${esc(t.id)}">${Obr.ik.patnik}<span>${L.den(t.ts)} ${t.ts.slice(11)}${t.foto ? '<br><span class="tl">s fotkou</span>' : ''}</span><b class="k">${L.km(t.odo)}</b></button></li>`).join('')}</ul>` : ''}`;
}
const nalez = (x) => {
  const el = x.akce ? 'button' : 'div', at = x.akce ? `data-a="${x.akce.a}" data-id="${esc(x.akce.id ?? '')}"` : '';
  return `<${el} ${at} class="nalez ${x.stupen}">${x.stupen === 'chyba' ? Obr.ik.chyba : Obr.ik.varovani}<span><strong>${esc(x.nadpis)}</strong><br><span class="tl">${esc(x.popis)}</span></span></${el}>`;
};
function kontrola() {
  const n = L.kontrola(st, obd), s = L.souhrn(st, obd), sp = L.spotreby(st).filter((x) => x.ts.startsWith(obd));
  return `<h1>Kontrola nanečisto</h1>${vyber()}
  ${n.length ? n.map(nalez).join('') : s.jizd ? '<div class="nalez ok">' + Obr.ik.ok + '<span><strong>Nic nápadného</strong><br><span class="tl">Kilometry sedí na tachometr a služební jízdy mají účel.</span></span></div>' : '<p class="tl">V tomto období není co kontrolovat.</p>'}
  <h2>Souhrn</h2><div class="smery"><div>Služební<b>${L.km(s.sluzebni)} km</b></div><div>Soukromé<b>${L.km(s.soukrome)} km</b></div><span class="pomer"><i style="width:${Math.max(0, Math.min(100, +s.podil || 0))}%"></i></span><p>Služební podíl ${L.cislo(s.podil)} %</p></div><dl><dt>Palivo</dt><dd>${L.km(s.cena)} Kč</dd>${sp.length ? `<dt>Spotřeba, poslední úsek</dt><dd>${L.cislo(sp[sp.length - 1].na100)} ${jed(st.auto.palivo)}/100 km</dd>` : ''}<dt>Jízdy doplněné zpětně</dt><dd>${s.zpetne} z ${s.jizd}</dd></dl>
  <h2>Výkaz pro účetní</h2><div class="r"><button class="b h" data-a="pdf">PDF nebo tisk</button><button class="b" data-a="csv">Tabulka pro Excel</button></div>
  <p class="tl" style="margin-top:12px">Kontrola hledá nesrovnalosti v zápisech. Daňové posouzení nech na účetní.</p>`;
}
const auto = () => `<h1>Auto</h1>${uk()}${spz('velka')}<h2 style="margin-top:0">${esc(st.auto.nazev)}</h2><dl><dt>Palivo</dt><dd>${esc(st.auto.palivo)}</dd><dt>Spotřeba dle technického průkazu</dt><dd>${st.auto.spotreba ? L.cislo(st.auto.spotreba) + ' ' + jed(st.auto.palivo) : 'nezadána'}</dd><dt>Řidič</dt><dd>${esc(st.auto.ridic || 'nezadán')}</dd></dl>
  <p style="margin-top:14px"><button class="b" data-a="auto">Upravit údaje</button> <button class="b" data-a="auto" data-id="nove">Přidat další auto</button></p>
  ${sdKarta()}
  <h2>Záloha</h2><p class="tl">${vse.zaloha ? 'Naposledy ' + L.den(vse.zaloha) + '.' : 'Zatím žádná.'} Obsahuje všechna auta i fotky. ${st.sdileni ? 'Jízdy má i druhý telefon, fotky ale ne.' : 'Data jsou jen v tomto zařízení. Když ho ztratíš, pomůže jen záloha.'}</p><button class="b h" data-a="zaloha">Uložit zálohu</button>
  <p style="margin-top:14px"><label>Obnovit ze zálohy (přepíše všechna auta)<input type="file" accept=".json,application/json" data-c="obnov"></label></p>
  <h2>Smazání</h2><button class="b v" data-a="smazvse">Smazat ${vse.auta.length > 1 ? 'toto auto' : 'všechna data'}</button>`;

/* formuláře */
const dlg = $('#dlg'); let F = null;
function otevri(html, f) {
  F = f;
  dlg.innerHTML = `<form novalidate>${html}<p class="err" role="alert"></p><div class="r"><button class="b" type="button" data-a="zavrit">Zavřít</button>${f.uloz ? `<button class="b h">${f.tl || 'Uložit'}</button>` : ''}</div>${f.smaz ? '<p style="margin:14px 0 0"><button class="b v s" type="button" data-a="smaz">Smazat</button></p>' : ''}</form>`;
  dlg.showModal(); dlg.scrollTop = 0;
}
const inp = (n, l, v, x = '') => `<label>${l}<input name="${n}" value="${esc(v ?? '')}" ${x} autocomplete="off"></label>`;
const cisI = 'inputmode="decimal"';
// Fotka tachometru: aplikace zkusí číslo přečíst, člověk ho zkontroluje a uloží.
const fotoTach = (n) => `<label>Vyfotit tachometr, číslo se přečte samo<input type="file" name="${n}" data-cti accept="image/*" capture="environment"></label><canvas class="vyrez" hidden aria-label="Fotka tachometru. Tahem označ číslo."></canvas><p class="cteni" role="status"></p>`;
let cteniC = 0;
async function precti(plat, vyrez) {
  const c = ++cteniC, f = F, s = $('.cteni', dlg), po = pole().odo, puvodni = po.value;
  s.textContent = 'Čtu číslo z fotky…';
  const v = L.spocitej(st), od = f.oprava ? st.auto.odo : v.kotva.odo, dni = (Date.now() - new Date(f.oprava ? st.auto.ts : v.kotva.ts)) / 864e5;
  const vyber = (t) => L.vyberStav(t, od, v.odo, dni);
  let r = null, chybaCteni = false;
  try { r = vyber(await Cteni.precti(plat, vyrez, (t) => L.jisteCteni(vyber(t), vyrez))); } catch (e) { console.error(e); chybaCteni = true; }
  if (c !== cteniC || f !== F || !dlg.open) return;
  if (r && po.value === puvodni) {
    if (L.jisteCteni(r, vyrez)) { po.value = r.odo; s.innerHTML = `Přečteno <b>${L.km(r.odo)}</b>. Porovnej to s fotkou, než uložíš.`; }
    else s.innerHTML = `Nejsem si jistý. Zkontroluj každou číslici.<button class="b s" type="button" data-a="cislo" data-id="${r.odo}">Na fotce je ${L.km(r.odo)}</button>`;
  }
  else if (po.value !== puvodni) s.textContent = '';
  else s.textContent = chybaCteni ? 'Čtení se nepovedlo načíst, poprvé je k němu potřeba internet. Číslo opiš ručně.' : vyrez ? 'Číslo nejde spolehlivě přečíst. Opiš ho ručně, fotka se uloží.' : 'Číslo jsem nepoznal. Označ ho na fotce tahem prstu, nebo ho opiš.';
}
async function novaFotka(inp) {
  const f = inp.files[0], c = $('.vyrez', dlg); if (!f) return;
  const u = URL.createObjectURL(f), i = new Image(); i.src = u;
  try { await i.decode(); } catch { $('.cteni', dlg).textContent = 'Tuhle fotku nejde otevřít.'; return; } finally { URL.revokeObjectURL(u); }
  const m = Math.min(1, 2400 / Math.max(i.width, i.height)), plat = document.createElement('canvas'); plat.width = i.width * m; plat.height = i.height * m; plat.getContext('2d').drawImage(i, 0, 0, plat.width, plat.height);
  c.width = plat.width; c.height = plat.height; c.hidden = false;
  const g = c.getContext('2d'), kresli = (r) => { g.drawImage(plat, 0, 0); if (r) { g.lineWidth = Math.max(4, c.width / 150); g.strokeStyle = '#f3b14b'; g.strokeRect(r.x, r.y, r.w, r.h); } };
  const bod = (e) => { const b = c.getBoundingClientRect(), o = (v, x) => Math.max(0, Math.min(x, v)); return [o(((e.clientX - b.left) * c.width) / b.width, c.width), o(((e.clientY - b.top) * c.height) / b.height, c.height)]; };
  let a = null, r = null; kresli();
  c.onpointerdown = (e) => { a = bod(e); r = null; try { c.setPointerCapture(e.pointerId); } catch {} };
  c.onpointermove = (e) => { if (!a) return; const [x, y] = bod(e); r = { x: Math.min(x, a[0]), y: Math.min(y, a[1]), w: Math.abs(x - a[0]), h: Math.abs(y - a[1]) }; kresli(r); };
  c.onpointerup = () => { a = null; if (r && r.w > c.width * 0.04 && r.h > c.height * 0.01) { pole().odo.value = ''; precti(plat, r); } else kresli(); };
  c.onpointercancel = () => { a = null; kresli(); };
  precti(plat, null);
}
const foto = (r) => `<div id="nahled"></div><label>${r?.foto ? 'Vyměnit fotku účtenky' : 'Vyfotit účtenku (nepovinné)'}<input type="file" name="foto" accept="image/*" capture="environment"></label>`;
const seznam = (i, a) => `<datalist id="${i}">${[...new Set(a.filter(Boolean))].slice(0, 60).map((x) => `<option value="${esc(x)}">`).join('')}</datalist>`;
const casy = (r) => `<div class="r">${inp('den', 'Datum', (r?.ts || ted()).slice(0, 10), 'type="date"')}${inp('t1', 'Čas', (r?.ts || ted()).slice(11), 'type="time"')}</div>`;
const paliva = (p) => `<label>Palivo<select name="pal">${PALIVA.map((x) => `<option ${x === p ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`;
const pole = () => $('form', dlg).elements, val = (n) => pole()[n]?.value.trim() ?? '';
const chyba = (t) => { const e = $('.err', dlg); e.textContent = t; e.scrollIntoView({ block: 'center' }); return false; };
const casOk = (ts) => (ts.length !== 16 || ts > ted() ? chyba('Zkontroluj datum a čas.') : ts < st.auto.ts ? chyba(`Kniha začíná až ${L.den(st.auto.ts)} v ${st.auto.ts.slice(11)}.`) : true);
async function ukazFoto(k, sel = '#nahled') {
  if (!k) return;
  const d = await tx('fotky', 'readonly', (o) => o.get(k)), n = $(sel, dlg);
  if (d && n) { const i = new Image(); i.className = 'f'; i.alt = 'Přiložená fotka'; i.src = d; n.replaceChildren(i); }
  else if (n && st.sdileni) { n.className = 'tl'; n.textContent = 'Fotka je v druhém telefonu.'; }
}
async function ctiFoto(stara, n = 'foto') {
  const f = pole()[n]?.files[0]; if (!f) return stara || null;
  const u = URL.createObjectURL(f);
  try {
    const i = new Image(); i.src = u; await i.decode();
    const m = Math.min(1, 1400 / Math.max(i.width, i.height)), c = document.createElement('canvas');
    c.width = i.width * m; c.height = i.height * m; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
    const k = id(); await tx('fotky', 'readwrite', (o) => o.put(c.toDataURL('image/jpeg', 0.72), k));
    if (stara) await tx('fotky', 'readwrite', (o) => o.delete(stara));
    return k;
  } finally { URL.revokeObjectURL(u); }
}
// Úprava už uloženého záznamu nechá stopu: co, z čeho, na co a kdy.
function zapis(kam, z, star) {
  if (!star) { st[kam].push({ id: id(), zapsano: ted(), ...z }); return; }
  const zm = Object.keys(z).filter((k) => (z[k] ?? null) !== (star[k] ?? null)).map((k) => ({ co: k, z: star[k] ?? '', na: z[k] ?? '' }));
  Object.assign(star, z);
  if (zm.length) (star.upravy ??= []).push({ kdy: ted(), zm });
}
const NAZ = { ts: 'začátek', tsDo: 'konec', z: 'odkud', kam: 'kam', ucel: 'účel', typ: 'typ', km: 'km', odoOd: 'tachometr na začátku', odoDo: 'tachometr na konci', ridic: 'řidič', odo: 'tachometr', mnozstvi: 'množství', cena: 'cena', misto: 'místo', plna: 'plná nádrž', palivo: 'palivo' };
const HOD = { sluzebni: 'služební', soukroma: 'soukromá', true: 'ano', false: 'ne' };
const hod = (x) => esc(HOD[x] ?? (/^\d{4}-\d\d-\d\dT/.test(x) ? `${L.den(x)} ${x.slice(11)}` : typeof x === 'number' ? L.cislo(x) : x)) || 'prázdné';
const historie = (t) => (t ? `<p class="tl">Zapsáno ${L.den(t.zapsano)} ${t.zapsano.slice(11)}${(t.upravy || []).map((u) => `<br>Upraveno ${L.den(u.kdy)} ${u.kdy.slice(11)}: ${u.zm.map((q) => (q.co.startsWith('foto') ? 'fotka' : `${NAZ[q.co] || esc(q.co)} z „${hod(q.z)}“ na „${hod(q.na)}“`)).join(', ')}`).join('')}</p>` : '');

function fJizda(t, pred = {}, mez = null) {
  if (t?.blok) return otevri(`<h1>Soukromé kilometry</h1><p>${L.den(t.blokOd)} až ${L.den(t.ts)}: ${L.km(t.km)} km doplněných podle tachometru.</p>${historie(t)}`, { smaz: ['jizdy', t] });
  const v = L.spocitej(st), n = t || pred, posl = st.jizdy.filter((x) => !x.blok).sort(dolu)[0], tr = L.trasy(st);
  const cas = n.ts || (mez ? '' : ted()), konec = n.tsDo || (mez ? '' : ted()), typ = n.typ || 'sluzebni';
  const den = cas.slice(0, 10) || (mez && mez.od.slice(0, 10) === mez.do.slice(0, 10) ? mez.do.slice(0, 10) : '');
  const cesty = tr.slice(0, 6), od = t ? v.radky[t.id].od : L.odoV(v, cas || ted());
  if (!t && !mez && posl && !cesty.some((c) => c.z === posl.kam && c.kam === posl.z)) cesty.unshift({ ...posl, z: posl.kam, kam: posl.z });
  otevri(`<h1>${t ? 'Upravit jízdu' : mez ? 'Doplnit chybějící jízdu' : 'Jízda'}</h1>
  ${mez ? `<p>Vyplň, kdy to bylo a proč jsi jel. Den musí být od ${L.den(mez.od)} do ${L.den(mez.do)}.</p>` : ''}
  ${!t && cesty.length && !pred.z ? `<div class="cesty" aria-label="Obvyklé cesty">${cesty.map((c, i) => `<button class="b" type="button" data-a="cesta" data-id="${i}">${esc(c.z)} – ${esc(c.kam)}</button>`).join('')}</div>` : ''}
  <fieldset><label><input type="radio" name="typ" value="sluzebni" ${typ === 'sluzebni' ? 'checked' : ''}><span>Služební</span></label><label><input type="radio" name="typ" value="soukroma" ${typ !== 'sluzebni' ? 'checked' : ''}><span>Soukromá</span></label></fieldset>
  <div class="r">${inp('z', 'Odkud', n.z ?? (mez ? '' : posl?.kam), 'list="mista"')}${inp('kam', 'Kam', n.kam, 'list="mista"')}</div>
  ${inp('ucel', 'Účel, konkrétně', n.ucel, 'list="ucely" placeholder="Předání zakázky, firma Novák"')}
  ${inp('den', 'Datum', den, `type="date" ${mez ? `min="${mez.od.slice(0, 10)}" max="${mez.do.slice(0, 10)}"` : ''}`)}
  <div class="r">${inp('t1', 'Odjezd', cas.slice(11), 'type="time"')}${inp('t2', 'Příjezd', konec.slice(11), 'type="time"')}</div>
  ${vice() ? inp('ridic', 'Řidič', t ? t.ridic || st.auto.ridic : ja(), 'list="ridici"') + seznam('ridici', [ja(), ...st.jizdy.map((x) => x.ridic)]) : ''}
  ${mez ? '' : `<div class="r">${inp('odoOd', 'Tachometr na začátku', L.cislo(od), cisI)}${inp('odoDo', 'Tachometr na konci', t?.odoDo != null ? L.cislo(t.odoDo) : '', cisI)}</div>`}
  ${inp('km', 'Ujeto km', n.km != null ? L.cislo(n.km) : '', cisI)}
  ${historie(t)}${seznam('mista', tr.flatMap((x) => [x.z, x.kam]))}${seznam('ucely', tr.map((x) => x.ucel))}`, {
    cesty, mez, jizda: true, nova: !t, odZmena: t?.odoOd != null, smaz: t && ['jizdy', t],
    uloz: async () => {
      const d = val('den'), a = val('t1'), b = val('t2'), km = cis(val('km'));
      if (!val('z') || !val('kam')) return chyba('Vyplň, odkud a kam jsi jel.');
      if (!d || !a || !b) return chyba('Vyplň datum a oba časy.');
      if (!(km > 0)) return chyba('Vyplň ujeté kilometry nebo tachometr na konci.');
      const ts = `${d}T${a}`; let tsDo = `${d}T${b}`;
      if (b < a) { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + 1); tsDo = lok(x).slice(0, 11) + b; }
      if (tsDo > ted()) return chyba(b < a ? 'Příjezd je dřív než odjezd.' : 'Jízda nemůže končit v budoucnu.');
      if (!casOk(ts)) return false;
      if (mez && (ts < mez.od || tsDo > mez.do)) return chyba(`Jízda musí být mezi ${L.den(mez.od)} ${mez.od.slice(11)} a ${L.den(mez.do)} ${mez.do.slice(11)}.`);
      const z = { ts, tsDo, z: val('z'), kam: val('kam'), ucel: val('ucel'), typ: pole().typ.value, km: L.r1(km), ridic: vice() ? val('ridic') : t ? t.ridic : st.auto.ridic || vse.jmeno || '' };
      if (!mez) { z.odoOd = F.odZmena ? cis(val('odoOd')) : null; z.odoDo = cis(val('odoDo')); }
      if (pred.zive) { z.zive = true; st.aktivni = null; }
      zapis('jizdy', z, t); return 'Jízda uložena';
    },
  });
}
// Tachometr a kilometry se dopočítávají navzájem.
dlg.addEventListener('input', (e) => {
  if (!F?.jizda || F.mez) return;
  const f = pole(), n = e.target.name;
  if (n === 'odoOd') F.odZmena = true;
  if ((n === 'den' || n === 't1') && F.nova && !F.odZmena && f.den.value && f.t1.value) f.odoOd.value = L.cislo(L.odoV(L.spocitej(st), `${f.den.value}T${f.t1.value}`));
  const a = cis(f.odoOd.value), b = cis(f.odoDo.value);
  if (['odoOd', 'odoDo', 'den', 't1'].includes(n) && a != null && b != null) f.km.value = b > a ? L.cislo(L.r1(b - a)) : '';
  if (n === 'km') f.odoDo.value = '';
});
function fStav(s) {
  otevri(`<h1>${s ? 'Upravit tachometr' : 'Opsat tachometr'}</h1>${s ? '' : `<p>Podle zápisů by tam mělo být <b>${L.km(L.spocitej(st).odo)}</b>. Opiš, co je na něm doopravdy.</p>`}<div id="nahled"></div>${fotoTach('foto')}${inp('odo', 'Stav v km', s?.odo, 'inputmode="numeric"')}${casy(s)}${historie(s)}`, {
    oprava: !!s, smaz: s && ['stavy', s], uloz: async () => {
      const odo = cis(val('odo')), ts = `${val('den')}T${val('t1')}`;
      if (!(odo > 0)) return chyba('Opiš stav tachometru.'); if (!casOk(ts)) return false;
      const pred = L.spocitej(st); if (!s && odo < pred.kotva.odo && ts >= pred.kotva.ts) return chyba(`Naposledy tam bylo ${L.km(pred.kotva.odo)}. Tachometr nemůže klesnout.`);
      zapis('stavy', { odo, ts, foto: await ctiFoto(s?.foto) }, s); if (!s) tab = 'dnes';
      const v = L.spocitej(st); return v.mezery.length ? 'Uloženo. Něco chybí' : v.presahy.length ? 'Uloženo. Zapsaných jízd je víc, viz Kontrola' : 'Uloženo. Kilometry sedí';
    },
  }); ukazFoto(s?.foto); Cteni.priprav().catch(() => {});
}
function fTank(t) {
  const p = t?.palivo || st.auto.palivo, el = p === 'elektřina';
  otevri(`<h1>${el ? 'Nabíjení' : 'Tankování'}</h1><div class="r">${inp('mn', `Množství (${jed(p)})`, t ? L.cislo(t.mnozstvi) : '', cisI)}${inp('cena', 'Zaplaceno Kč', t ? L.cislo(t.cena) : '', cisI)}</div><div id="nahledO"></div>${fotoTach('fotoOdo')}${inp('odo', 'Tachometr', t?.odo, 'inputmode="numeric"')}
  <label class="z"><input type="checkbox" name="plna" ${!t || t.plna ? 'checked' : ''}>${el ? 'Nabito do plna' : 'Plná nádrž'}</label>
  ${casy(t)}<div class="r">${inp('misto', 'Místo (nepovinné)', t?.misto)}${paliva(p)}</div>${foto(t)}${historie(t)}`, {
    oprava: !!t, smaz: t && ['tankovani', t], uloz: async () => {
      const m = cis(val('mn')), c = cis(val('cena')), o = cis(val('odo')), ts = `${val('den')}T${val('t1')}`;
      if (!(m > 0)) return chyba('Vyplň množství.'); if (c == null || c < 0) return chyba('Vyplň zaplacenou částku.'); if (!casOk(ts)) return false;
      zapis('tankovani', { ts, mnozstvi: m, cena: c, odo: o, plna: pole().plna.checked, misto: val('misto'), palivo: val('pal'), foto: await ctiFoto(t?.foto), fotoOdo: await ctiFoto(t?.fotoOdo, 'fotoOdo') }, t); return 'Uloženo';
    },
  }); ukazFoto(t?.foto); ukazFoto(t?.fotoOdo, '#nahledO');
}
function fAuto(nove) {
  const a = nove ? null : st?.auto;
  otevri(`<h1>${a ? 'Údaje o autě' : nove ? 'Další auto' : 'Moje auto'}</h1>${inp('naz', 'Auto', a?.nazev, 'placeholder="Škoda Octavia"')}<div class="r">${inp('spz', 'SPZ', a?.spz)}${inp('rid', 'Řidič', a?.ridic)}</div><div class="r">${paliva(a?.palivo)}${inp('spo', 'Spotřeba na 100 km dle TP', a?.spotreba ? L.cislo(a.spotreba) : '', cisI)}</div>${a ? '' : inp('odo', 'Tachometr právě teď', '', 'inputmode="numeric"')}`, {
    tl: a ? 'Uložit' : 'Začít knihu', uloz: async () => {
      const o = a ? a.odo : cis(val('odo'));
      if (!val('naz') || !val('spz')) return chyba('Vyplň auto a SPZ.'); if (o === null || o < 0) return chyba('Opiš stav tachometru.');
      const n = { nazev: val('naz'), spz: val('spz').toUpperCase(), ridic: val('rid'), palivo: val('pal'), spotreba: cis(val('spo')), odo: o, ts: a?.ts || ted(), zm: ted() };
      if (a) st.auto = n; else { pridejAuto(prazdny(n)); tab = 'dnes'; navigator.storage?.persist?.(); }
      return 'Uloženo';
    },
  });
}

/* výstupy */
function stahni(n, d, t) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([d], { type: t })); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
function vykaz() {
  const v = L.spocitej(st), s = L.souhrn(st, obd), js = st.jizdy.filter((t) => t.ts.startsWith(obd)).sort(nahoru), f = st.tankovani.filter((t) => t.ts.startsWith(obd)).sort(nahoru);
  const mz = v.mezery.filter((m) => m.od.slice(0, obd.length) <= obd && m.do.slice(0, obd.length) >= obd), A = st.auto;
  const tb = (h, r) => `<table><thead><tr>${h.map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${r.map((x) => `<tr>${x.map((y) => `<td>${esc(y)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  return `<h1>Kniha jízd ${obd.length === 4 ? obd : MES[+obd.slice(5) - 1] + ' ' + obd.slice(0, 4)}</h1><p>${esc(A.nazev)}, SPZ ${esc(A.spz)}, ${esc(A.palivo)}${A.spotreba ? `, spotřeba dle TP ${L.cislo(A.spotreba)} ${jed(A.palivo)}/100 km` : ''}${A.ridic && !vice() ? ', řidič ' + esc(A.ridic) : ''}</p>
  ${mz.length ? `<p><b>Neúplné: podle tachometru chybí ${L.km(mz.reduce((q, m) => q + m.km, 0))} km.</b></p>` : ''}
  ${tb(['Datum', 'Čas', 'Odkud', 'Kam', 'Účel', 'Typ', ...(vice() ? ['Řidič'] : []), 'Tach. začátek', 'Tach. konec', 'Km', 'Záznam'], js.map((t) => [t.blok ? `${L.den(t.blokOd)} až ${L.den(t.ts)}` : L.den(t.ts), t.blok ? '' : `${t.ts.slice(11)}–${t.tsDo.slice(11)}`, t.z, t.kam, t.ucel, t.typ === 'sluzebni' ? 'služební' : 'soukromá', ...(vice() ? [t.ridic || A.ridic] : []), L.km(v.radky[t.id].od), L.km(v.radky[t.id].do), L.km(t.km), L.puvod(t) + (t.upravy?.length ? `, upraveno ${t.upravy.length}×` : '')]))}
  <p>Služební ${L.km(s.sluzebni)} km, soukromé ${L.km(s.soukrome)} km, služební podíl ${L.cislo(s.podil)} %.</p>
  ${f.length ? `<h2>Tankování</h2>${tb(['Datum', 'Palivo', 'Množství', 'Cena Kč', 'Tachometr', 'Místo'], f.map((t) => [`${L.den(t.ts)} ${t.ts.slice(11)}`, t.palivo, `${L.cislo(t.mnozstvi)} ${jed(t.palivo)}`, L.cislo(t.cena), t.odo ?? '', t.misto]))}` : ''}`;
}
const soubor = () => `kniha-jizd-${st.auto.spz.replace(/[^\p{L}\d]/gu, '')}-${obd}`;
async function zaloha() {
  const k = await tx('fotky', 'readonly', (o) => o.getAllKeys()), h = await tx('fotky', 'readonly', (o) => o.getAll()), kdy = ted();
  stahni(`kniha-jizd-zaloha-${kdy.slice(0, 10)}.json`, JSON.stringify({ app: 'kniha-jizd', stav: { ...vse, zaloha: kdy }, fotky: k.map((x, i) => [x, h[i]]) }), 'application/json');
  vse.zaloha = kdy; await uloz();
}
async function obnov(f) {
  try {
    const j = JSON.parse(await f.text()), T = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/;
    const ok = (a, p) => Array.isArray(a) && a.every((x) => typeof x.id === 'string' && T.test(x.ts) && T.test(x.zapsano) && p.every((k) => Number.isFinite(x[k])));
    const spatne = (s) => !s?.auto || !T.test(s.auto.ts) || !Number.isFinite(s.auto.odo) || !ok(s.jizdy, ['km']) || !s.jizdy.every((t) => T.test(t.tsDo)) || !ok(s.stavy, ['odo']) || !ok(s.tankovani, ['mnozstvi', 'cena']);
    const v = j.app === 'kniha-jizd' && j.stav && preved(j.stav);
    if (!v || !Array.isArray(v.auta) || !v.auta.length || v.auta.some(spatne)) throw new Error('neplatná');
    if (st && !confirm('Obnovit zálohu? Všechna auta v tomto zařízení se přepíšou.')) return;
    await tx('fotky', 'readwrite', (o) => { o.clear(); for (const [k, d] of j.fotky || []) if (/^data:image\//.test(d)) o.put(d, k); });
    vse = { ...v, auta: v.auta.map((s) => ({ ...prazdny(s.auto), ...s })) }; vyberAuto(); tab = 'dnes'; await uloz(); toast('Záloha obnovena');
  } catch { alert('Tohle není platná záloha knihy jízd. Nic se nezměnilo.'); }
}
function ukazka() {
  const d = (n, h) => { const x = new Date(); x.setDate(x.getDate() - n); return lok(x).slice(0, 11) + h; };
  pridejAuto(prazdny({ nazev: 'Škoda Octavia', spz: '5S2 1234', ridic: 'Ukázkový řidič', palivo: 'nafta', spotreba: 4.8, odo: 84210, ts: d(20, '06:00') })); st.ukazka = true;
  const J = (n, a, b, z, kam, km, ucel, x = {}) => st.jizdy.push({ id: id(), ts: d(n, a), tsDo: d(n, b), z, kam, km, ucel, typ: ucel ? 'sluzebni' : 'soukroma', odoOd: null, odoDo: null, zapsano: d(n, b), ...x });
  J(19, '08:10', '08:40', 'Nymburk', 'Kolín', 23, 'Zaměření kuchyně, paní Dvořáková'); J(19, '11:00', '11:30', 'Kolín', 'Nymburk', 23, 'Návrat ze zaměření, paní Dvořáková');
  J(16, '07:30', '08:25', 'Nymburk', 'Praha', 54, 'Nákup kování, velkoobchod'); J(16, '10:40', '11:40', 'Praha', 'Nymburk', 54, 'Návrat s materiálem', { odoDo: 84364 });
  st.tankovani.push({ id: id(), ts: d(16, '11:20'), mnozstvi: 41.2, cena: 1520, odo: 84352, plna: true, misto: 'Nymburk', palivo: 'nafta', foto: null, zapsano: d(16, '11:25') });
  J(12, '08:00', '08:30', 'Nymburk', 'Kolín', 23, 'Montáž kuchyně, paní Dvořáková', { zapsano: d(9, '19:00') }); J(12, '16:00', '16:30', 'Kolín', 'Nymburk', 23, 'Návrat z montáže', { zapsano: d(9, '19:05') });
  J(8, '17:00', '17:20', 'Nymburk', 'Poděbrady', 9, ''); J(8, '19:00', '19:20', 'Poděbrady', 'Nymburk', 9, '');
  J(5, '07:30', '08:30', 'Nymburk', 'Praha', 54, 'Schůzka'); J(5, '13:00', '14:00', 'Praha', 'Nymburk', 54, 'Návrat, veletrh nábytku');
  st.stavy.push({ id: id(), ts: d(1, '18:00'), odo: 84582, foto: null, zapsano: d(1, '18:00') });
}

/* události */
const najdi = (p, i) => st[p].find((x) => x.id === i), mezI = (i) => L.spocitej(st).mezery[i];
function fNapoveda() {
  const k = st ? tab : '';
  otevri(`<h1>Nápověda</h1>${window.NAPOVEDA.map(([n, o]) => `<h2>${n}</h2>${o.map(([t, q, a]) => `<details ${k && t === k ? 'open' : ''}><summary>${q}</summary>${a}</details>`).join('')}`).join('')}`, {});
  dlg.firstChild.classList.add('nap'); dlg.querySelector('details[open]')?.scrollIntoView({ block: 'center' });
}
const akce = {
  napoveda: fNapoveda,
  sdilet: fSdilet, pripojit: () => fPripojit(), odkaz: posliOdkaz, srovnat: async () => { await srovnejVse(); toast(stavSd || 'Srovnáno'); },
  kopiruj: async () => { try { await navigator.clipboard.writeText(val('odk')); toast('Odkaz zkopírován'); } catch { pole().odk.select(); } },
  jmeno: () => otevri(`<h1>Tvoje jméno u jízd</h1>${inp('jm', 'Jméno', ja())}`, { uloz: async () => { if (!val('jm')) return chyba('Vyplň jméno.'); vse.jmeno = val('jm'); return 'Uloženo'; } }),
  konecsd: async () => {
    if (!confirm('Ukončit sdílení pro oba telefony? Kniha v obou zůstane, ale dál se nebude srovnávat. Data ze serveru se smažou.')) return;
    await srovnejVse();
    try { await Sdileni.volej(SERVER, st.sdileni.klic, 'smaz', {}); } catch (e) { if (e.kod !== 'neexistuje') { toast('Nejde se spojit, sdílení pokračuje.'); return; } }
    delete st.sdileni; await uloz(); toast('Sdílení ukončeno');
  },
  tab: (i) => { tab = i; render(); scrollTo(0, 0); }, auto: (i) => fAuto(i === 'nove'), zavrit: () => dlg.close(),
  ukazka: () => { ukazka(); uloz(); },
  vyjizdim: () => { st.aktivni = { ts: ted() }; uloz(); toast('Šťastnou cestu'); },
  zrusit: () => { if (confirm('Zrušit rozjetou jízdu?')) { st.aktivni = null; uloz(); } },
  dojel: () => fJizda(null, { ts: st.aktivni.ts, tsDo: ted(), zive: true }),
  jizda: (i) => fJizda(i ? najdi('jizdy', i) : null), stav: (i) => fStav(i ? najdi('stavy', i) : null), tank: (i) => fTank(i ? najdi('tankovani', i) : null),
  mezera: (i) => { tab = 'dnes'; render(); document.querySelectorAll('section.mezera')[i]?.scrollIntoView(); },
  // Účel se u doplňované jízdy schválně nepředvyplňuje: musí ho napsat řidič.
  navrh: (i, k) => { const m = mezI(i), n = L.navrhy(st, m)[k]; fJizda(null, { z: n.z, kam: n.kam, typ: n.typ, km: n.km }, m); },
  jina: (i) => { const m = mezI(i); fJizda(null, { km: m.km }, m); },
  soukr: async (i) => {
    const m = mezI(i); if (!confirm(`Zapsat ${L.km(m.km)} km jako soukromé?`)) return;
    st.jizdy.push({ id: id(), blok: true, blokOd: m.od, ts: m.do, tsDo: m.do, z: '', kam: '', ucel: 'Soukromé km podle tachometru', typ: 'soukroma', km: m.km, ridic: vice() ? ja() : st.auto.ridic || '', zapsano: ted() });
    await uloz(); toast('Zapsáno jako soukromé');
  },
  cesta: (i) => { const c = F.cesty[i], f = pole(); f.z.value = c.z; f.kam.value = c.kam; f.typ.value = c.typ; if (!F.mez) { f.ucel.value = c.ucel || ''; if (!cis(f.odoDo.value)) f.km.value = L.cislo(c.km); } },
  cislo: (i) => { pole().odo.value = i; $('.cteni', dlg).textContent = 'Číslo vyplněno.'; },
  smaz: async () => { if (!confirm('Smazat záznam?')) return; const [p, t] = F.smaz; st[p] = st[p].filter((x) => x !== t); st.smazano.push({ kdy: ted(), pole: p, zaznam: t }); dlg.close(); await uloz(); toast('Smazáno'); },
  smazvse: async () => {
    if (!confirm(st.ukazka ? 'Smazat ukázková data?' : st.sdileni ? `Smazat ${st.auto.nazev} z tohoto telefonu? V druhém telefonu společná kniha zůstane.` : `Smazat ${st.auto.nazev} (${st.auto.spz}) se všemi jízdami a fotkami? Bez zálohy to nejde vrátit.`)) return;
    const f = fotkyAuta(st); vse.auta = vse.auta.filter((a) => a !== st);
    if (vse.auta.length) { vyberAuto(vse.auta[0].id); await uloz(); } else { await tx('data', 'readwrite', (o) => o.clear()); vse = st = null; }
    await tx('fotky', 'readwrite', (o) => { for (const k of f) o.delete(k); }); tab = 'dnes'; render();
  },
  csv: () => stahni(`${soubor()}.csv`, L.csv(st, obd), 'text/csv;charset=utf-8'),
  pdf: () => { $('#tisk').innerHTML = vykaz(); const t = document.title; document.title = soubor(); window.print(); setTimeout(() => (document.title = t), 1000); }, zaloha,
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) akce[b.dataset.a](b.dataset.id, b.dataset.k); });
document.addEventListener('change', (e) => {
  const c = e.target.dataset.c;
  if (c === 'auto') { vyberAuto(e.target.value); uloz(); }
  if (c === 'obd') { obd = e.target.value; render(); }
  if (c === 'obnov' && e.target.files[0]) obnov(e.target.files[0]);
});
dlg.addEventListener('change', (e) => { if (e.target.matches('[data-cti]')) novaFotka(e.target); });
dlg.addEventListener('submit', async (e) => {
  e.preventDefault(); const f = F; if (f.bezi || !f.uloz) return; f.bezi = true;
  try { const r = await f.uloz(); if (r) { dlg.close(); await uloz(); toast(r); } } catch (x) { console.error(x); chyba('Uložení se nepovedlo. Zkus to znovu, případně bez fotky.'); } finally { f.bezi = false; }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) brzy(200); });
addEventListener('online', () => brzy(200)); setInterval(() => { if (!document.hidden) brzy(0); }, 60000);
function zAdresy() { const k = Sdileni.zOdkazu(location.hash); if (!k) return; history.replaceState(null, '', location.pathname); if (vse?.auta.some((a) => a.sdileni?.klic === k)) toast('Tahle kniha už v telefonu je'); else if (!dlg.open) fPripojit(k); }
addEventListener('hashchange', zAdresy);
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { if (vse !== undefined && !dlg.open) render(); });
(async () => {
  try { db = await dbo(); const x = await tx('data', 'readonly', (o) => o.get('stav')); if (x) { vse = preved(x); vyberAuto(); } render(); zAdresy(); brzy(100); } catch (x) { console.error(x); $('#app').innerHTML = '<h1>Kniha jízd</h1><p>Prohlížeč nedovolil ukládat data. Vypni anonymní režim a zkus to znovu.</p>'; }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
