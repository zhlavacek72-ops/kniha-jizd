// Předává šifrované záznamy mezi telefony. Obsah nezná: klíč zůstává v telefonech.
const ID = /^[\w-]{1,40}$/, HEX = /^[0-9a-f]{32}$/, TOK = /^[0-9a-f]{64}$/;
const STRANA = 300, MAX_ZMEN = 100, MAX_DATA = 32000, MAX_ZAZNAMU = 20000, MAX_TELO = 1500000;
const hash = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');

export default {
  async fetch(req, env) {
    const o = req.headers.get('Origin') || '', smi = env.ORIGINY.split(',').includes(o);
    const h = { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'Origin', ...(smi ? { 'access-control-allow-origin': o, 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'POST', 'access-control-max-age': '86400' } : {}) };
    const odp = (kod, x) => new Response(JSON.stringify(x), { status: kod, headers: h });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    if (req.method !== 'POST') return odp(405, { chyba: 'metoda' });
    if (!smi) return odp(403, { chyba: 'puvod' });
    try {
      if (+(req.headers.get('content-length') || 0) > MAX_TELO) return odp(413, { chyba: 'velke' });
      const txt = await req.text(); if (txt.length > MAX_TELO) return odp(413, { chyba: 'velke' });
      let b; try { b = JSON.parse(txt); } catch { return odp(400, { chyba: 'format' }); }
      const token = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
      if (!b || !HEX.test(b.kniha) || !TOK.test(token)) return odp(400, { chyba: 'format' });
      const th = await hash(token), cesta = new URL(req.url).pathname;

      if (cesta === '/v1/zaloz') {
        const r = await env.DB.prepare('INSERT INTO knihy (kniha, token, seq, zalozeno) SELECT ?1, ?2, 0, ?3 WHERE (SELECT COUNT(*) FROM knihy) < ?4 ON CONFLICT DO NOTHING').bind(b.kniha, th, new Date().toISOString(), +env.MAX_KNIH).run();
        return r.meta.changes ? odp(201, { ok: true }) : odp(409, { chyba: 'nelze' });
      }
      const k = await env.DB.prepare('SELECT token FROM knihy WHERE kniha = ?').bind(b.kniha).first();
      if (!k) return odp(404, { chyba: 'neexistuje' });
      if (k.token !== th) return odp(401, { chyba: 'klic' });

      if (cesta === '/v1/smaz') {
        await env.DB.batch([env.DB.prepare('DELETE FROM zaznamy WHERE kniha = ?').bind(b.kniha), env.DB.prepare('DELETE FROM knihy WHERE kniha = ?').bind(b.kniha)]);
        return odp(200, { ok: true });
      }
      if (cesta === '/v1/srovnej') {
        const z = b.zmeny || [];
        if (!Number.isSafeInteger(b.od) || b.od < 0 || !Array.isArray(z) || z.length > MAX_ZMEN || !z.every((x) => x && ID.test(x.id) && typeof x.data === 'string' && x.data.length <= MAX_DATA)) return odp(400, { chyba: 'format' });
        const s = [];
        if (z.length) {
          const p = await env.DB.prepare('SELECT COUNT(*) AS n FROM zaznamy WHERE kniha = ?').bind(b.kniha).first('n');
          if (p + z.length > MAX_ZAZNAMU) return odp(413, { chyba: 'plno' });
          s.push(env.DB.prepare('UPDATE knihy SET seq = seq + ?2 WHERE kniha = ?1').bind(b.kniha, z.length));
          // Přepíše jen záznam, jehož poslední verzi telefon už viděl. Jinak ji dostane zpět a sloučí.
          s.push(env.DB.prepare(`INSERT INTO zaznamy (kniha, id, seq, data)
            SELECT ?1, json_extract(value, '$.id'), (SELECT seq FROM knihy WHERE kniha = ?1) - ?2 + key + 1, json_extract(value, '$.data') FROM json_each(?3) WHERE EXISTS (SELECT 1 FROM knihy WHERE kniha = ?1)
            ON CONFLICT (kniha, id) DO UPDATE SET data = excluded.data, seq = excluded.seq WHERE zaznamy.seq <= ?4`).bind(b.kniha, z.length, JSON.stringify(z.map(({ id, data }) => ({ id, data }))), b.od));
        }
        s.push(env.DB.prepare('SELECT id, seq, data FROM zaznamy WHERE kniha = ? AND seq > ? ORDER BY seq LIMIT ?').bind(b.kniha, b.od, STRANA));
        const r = (await env.DB.batch(s)).at(-1).results;
        return odp(200, { zmeny: r, od: r.length ? r.at(-1).seq : b.od, dal: r.length === STRANA });
      }
      return odp(404, { chyba: 'cesta' });
    } catch (e) { console.error(e); return odp(500, { chyba: 'server' }); }
  },
};
