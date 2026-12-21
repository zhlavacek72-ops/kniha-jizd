'use strict';
// Společná kniha na více telefonech. Záznamy se šifrují tady, server vidí jen nečitelná data.
(function (root) {
  const enc = new TextEncoder(), dec = new TextDecoder(), T = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/;
  const b64 = (u) => btoa(Array.from(u, (c) => String.fromCharCode(c)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const zb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const hex = (u) => [...u].map((b) => b.toString(16).padStart(2, '0')).join('');
  const tajemstvi = () => b64(crypto.getRandomValues(new Uint8Array(32)));
  const platne = (s) => /^[\w-]{43}$/.test(s || '');
  const zOdkazu = (t) => { const m = String(t || '').match(/#s=([\w-]{43})(?![\w-])/); return m ? m[1] : null; };

  const pamet = new Map();
  async function klice(s) {
    if (pamet.has(s)) return pamet.get(s);
    const z = await crypto.subtle.importKey('raw', zb64(s), 'HKDF', false, ['deriveBits', 'deriveKey']);
    const p = (i) => ({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('kniha-jizd-1'), info: enc.encode(i) });
    const k = { kniha: hex(new Uint8Array(await crypto.subtle.deriveBits(p('kniha'), z, 128))), token: hex(new Uint8Array(await crypto.subtle.deriveBits(p('token'), z, 256))), aes: await crypto.subtle.deriveKey(p('aes'), z, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) };
    pamet.set(s, k); return k;
  }
  async function zasifruj(k, id, x) {
    const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(id) }, k.aes, enc.encode(JSON.stringify(x))));
    const o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); return b64(o);
  }
  async function rozsifruj(k, id, d) {
    const u = zb64(d); return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12), additionalData: enc.encode(id) }, k.aes, u.slice(12))));
  }

  // Stejný obsah = stejný otisk, bez ohledu na pořadí polí a prázdné hodnoty.
  const kanon = (x) => (Array.isArray(x) ? x.map(kanon) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().filter((q) => x[q] != null).map((q) => [q, kanon(x[q])])) : x);
  function otisk(x) {
    const s = JSON.stringify(kanon(x)); let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
  const DRUHY = ['jizdy', 'stavy', 'tankovani'];
  // Rozjetá jízda se nesdílí, patří telefonu, který ji začal.
  function zaznamy(st) {
    const m = new Map([['auto', { druh: 'auto', x: st.auto }]]);
    for (const s of st.smazano) if (s.zaznam && s.zaznam.id) m.set(s.zaznam.id, { druh: 'smazano', x: s });
    for (const d of DRUHY) for (const x of st[d]) m.set(x.id, { druh: d, x });
    return m;
  }
  function platny(id, r) {
    if (!r || !r.x) return false;
    if (id === 'auto') return r.druh === 'auto' && T.test(r.x.ts) && Number.isFinite(r.x.odo) && typeof r.x.spz === 'string';
    const x = r.druh === 'smazano' ? r.x.zaznam : r.x, d = r.druh === 'smazano' ? r.x.pole : r.druh;
    if (!DRUHY.includes(d) || !x || x.id !== id || !T.test(x.ts) || !T.test(x.zapsano) || (r.druh === 'smazano' && !T.test(r.x.kdy))) return false;
    return d === 'jizdy' ? T.test(x.tsDo) && Number.isFinite(x.km) : d === 'stavy' ? Number.isFinite(x.odo) : Number.isFinite(x.mnozstvi) && Number.isFinite(x.cena);
  }
  function vloz(st, id, r) {
    if (id === 'auto') { st.auto = r.x; return; }
    for (const d of DRUHY) st[d] = st[d].filter((x) => x.id !== id);
    st.smazano = st.smazano.filter((s) => s.zaznam?.id !== id); st[r.druh].push(r.x);
  }
  const cas = (r) => (r.druh === 'smazano' ? r.x.kdy : r.druh === 'auto' ? r.x.zm || r.x.ts : (r.x.upravy || []).reduce((a, u) => (u.kdy > a ? u.kdy : a), r.x.zapsano));
  // Oba telefony změnily totéž: platí pozdější změna, historie úprav zůstane z obou.
  function slouc(a, b) {
    const ca = cas(a), cb = cas(b), v = ca > cb || (ca === cb && otisk(a) > otisk(b)) ? a : b, o = JSON.parse(JSON.stringify(v));
    const h = new Map(); for (const r of [a, b]) for (const u of (r.druh === 'smazano' ? r.x.zaznam : r.x).upravy || []) h.set(otisk(u), u);
    if (h.size) (o.druh === 'smazano' ? o.x.zaznam : o.x).upravy = [...h.values()].sort((p, q) => (p.kdy < q.kdy ? -1 : p.kdy > q.kdy ? 1 : otisk(p) < otisk(q) ? -1 : 1));
    return o;
  }
  // Vrátí true, když se místní data změnila.
  function prijmi(st, id, r) {
    const s = st.sdileni, m = zaznamy(st).get(id), h = otisk(r); let zmena = false;
    if (!m || (otisk(m) !== h && otisk(m) === s.znam[id])) { vloz(st, id, r); zmena = true; }
    else if (otisk(m) !== h) { vloz(st, id, slouc(m, r)); zmena = true; }
    s.znam[id] = h; return zmena;
  }
  const cekaji = (st) => [...zaznamy(st)].filter(([id, r]) => st.sdileni.znam[id] !== otisk(r));

  async function volej(server, s, cesta, telo) {
    const k = await klice(s), r = await fetch(server + '/v1/' + cesta, { method: 'POST', headers: { authorization: 'Bearer ' + k.token, 'content-type': 'application/json' }, body: JSON.stringify({ kniha: k.kniha, ...telo }), signal: AbortSignal.timeout(20000) });
    const j = await r.json(); if (!r.ok) { const e = new Error(j.chyba); e.kod = j.chyba; throw e; } return j;
  }
  // smim() = teď se smí měnit data (není otevřený formulář). Přerušené srovnání se bez škody zopakuje.
  async function srovnej(server, st, smim = () => true) {
    const s = st.sdileni, k = await klice(s.klic); let zmena = false;
    for (let kolo = 0; kolo < 100; kolo++) {
      const ven = cekaji(st).slice(0, 60), od = s.od, zmeny = [];
      for (const [id, r] of ven) zmeny.push({ id, data: await zasifruj(k, id, r) });
      const o = await volej(server, s.klic, 'srovnej', { od, zmeny }), nove = [];
      for (const q of o.zmeny) { let r = null; try { r = await rozsifruj(k, q.id, q.data); } catch {} if (platny(q.id, r)) nove.push([q.id, r]); else console.warn('Nečitelný záznam', q.id); }
      if (!smim()) return { zmena, odlozeno: true };
      for (const [id, r] of nove) zmena = prijmi(st, id, r) || zmena;
      s.od = o.od; if (!o.dal && !cekaji(st).length) break;
    }
    return { zmena };
  }
  const api = { tajemstvi, platne, zOdkazu, klice, zasifruj, rozsifruj, otisk, zaznamy, slouc, prijmi, cekaji, volej, srovnej };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Sdileni = api;
})(typeof window !== 'undefined' ? window : globalThis);
