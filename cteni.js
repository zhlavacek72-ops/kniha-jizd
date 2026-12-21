'use strict';
// Čtení čísla z fotky přímo v zařízení (tesseract.js, složka cteni/). Fotka nikam neodchází.
window.Cteni = (() => {
  let slib = null;
  const skript = (u) => new Promise((ok, ne) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => { s.remove(); ne(new Error('nenačteno')); }; document.head.append(s); });
  function priprav() {
    slib ??= (async () => {
      if (!window.Tesseract) await skript('cteni/tesseract.min.js');
      const z = new URL('cteni/', document.baseURI).href;
      const w = await Tesseract.createWorker('eng', 1, { workerPath: z + 'worker.min.js', corePath: z, langPath: z.replace(/\/$/, ''), workerBlobURL: false });
      return w;
    })().catch((e) => { slib = null; throw e; });
    return slib;
  }
  // Šedá, natažený kontrast, tmavé číslice na světlém. prah = čistě černobílá verze.
  function uprav(img, r, vyska, prah, otoc, prumer) {
    const m = Math.min(4, vyska / r.h), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(r.w * m)); c.height = Math.max(1, Math.round(r.h * m));
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data, h = new Array(256).fill(0), n = p.length / 4; let sum = 0;
    // Nejjasnější kanál místo průměru: červené i modré podsvícení zůstane čitelné.
    for (let i = 0; i < p.length; i += 4) { const y = prumer ? Math.round(p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) : Math.max(p[i], p[i + 1], p[i + 2]); p[i] = y; h[y]++; sum += y; }
    let lo = 0, hi = 255, a = 0; while ((a += h[lo]) < n * 0.02 && lo < 254) lo++; a = 0; while ((a += h[hi]) < n * 0.02 && hi > lo + 1) hi--;
    let t = 128;
    if (prah) { let wB = 0, sB = 0, best = -1; for (let i = 0; i < 256; i++) { wB += h[i]; if (!wB || wB === n) continue; sB += i * h[i]; const mB = sB / wB, mF = (sum - sB) / (n - wB), v = wB * (n - wB) * (mB - mF) ** 2; if (v > best) { best = v; t = i; } } }
    const inv = (sum / n < (lo + hi) / 2) !== !!otoc;
    for (let i = 0; i < p.length; i += 4) { let y = prah ? (p[i] > t ? 255 : 0) : Math.max(0, Math.min(255, ((p[i] - lo) * 255) / (hi - lo))); if (inv) y = 255 - y; p[i] = p[i + 1] = p[i + 2] = y; }
    g.putImageData(d, 0, 0);
    const o = document.createElement('canvas'), k = 24; o.width = c.width + 2 * k; o.height = c.height + 2 * k; const q = o.getContext('2d'); q.fillStyle = '#fff'; q.fillRect(0, 0, o.width, o.height); q.drawImage(c, k, k); return o;
  }
  // vyrez = {x,y,w,h} v bodech obrázku, nebo null pro celou fotku. dost(texty) ukončí čtení dřív.
  async function precti(img, vyrez, dost) {
    const w = await priprav(), r = vyrez || { x: 0, y: 0, w: img.naturalWidth || img.width, h: img.naturalHeight || img.height }, texty = [];
    const pokusy = vyrez ? [[90, 0, 0, '7'], [90, 1, 0, '7'], [56, 0, 0, '7'], [56, 1, 0, '7'], [40, 0, 0, '7'], [70, 0, 0, '6', 1], [70, 1, 0, '7', 1], [130, 0, 0, '7'], [40, 1, 0, '7'], [90, 0, 1, '7'], [56, 1, 1, '7'], [90, 1, 0, '6']] : [[1100, 0, 0, '11'], [1100, 1, 0, '11'], [1700, 0, 0, '11'], [800, 0, 0, '11', 1]];
    for (const [v, prah, otoc, psm, prumer] of pokusy) {
      await w.setParameters({ tessedit_pageseg_mode: psm, tessedit_char_whitelist: vyrez ? '0123456789 .,' : '' });
      texty.push((await w.recognize(uprav(img, r, v, prah, otoc, prumer))).data.text); if (dost && dost(texty)) break;
    }
    return texty;
  }
  return { priprav, precti };
})();
