'use strict';
// Krajina, značky a ikony. Jen vzhled, žádná data.
(function (w) {
  // Obloha podle skutečného východu a západu slunce ve střední Evropě (stačí na čtvrthodinu).
  function faze(d = new Date(), tma = matchMedia('(prefers-color-scheme:dark)').matches) {
    if (tma) return 'noc';
    const n = (d - new Date(d.getFullYear(), 0, 0)) / 864e5, pul = 6.15 + 2.1 * Math.sin(((n - 81) / 365) * 2 * Math.PI), h = d.getHours() + d.getMinutes() / 60 + d.getTimezoneOffset() / 60 + 1, t = h - 12;
    return t < -pul - 0.6 || t > pul + 0.6 ? 'noc' : t < -pul + 1.2 ? 'rano' : t > pul - 1.2 ? 'vecer' : '';
  }
  const strom = (x, y, s) => `<path d="M${x} ${y}q${-9 * s} ${-13 * s} 0 ${-36 * s}q${9 * s} ${23 * s} 0 ${36 * s}z" fill="var(--strom)"/>`;
  const patnik = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-3 0v-22l6-3v25z" fill="#fff"/><path d="M-3-14l6-3v6l-6 3z" fill="#111"/><path d="M-1-13.5l2-1v3l-2 1z" fill="#ff8a1f"/></g>`;
  // vyska = výška scény; silnice vždy ústí dole vlevo, kde na ni naváže pruh stránky.
  function scena(vyska, f = faze()) {
    const o = vyska - 312, hv = [[40, 30], [96, 62], [330, 24], [365, 70], [430, 40], [520, 58], [585, 22], [18, 88], [300, 92]];
    return `<svg viewBox="0 0 620 ${vyska}" preserveAspectRatio="xMinYMax slice" aria-hidden="true"><defs><linearGradient id="nb" x2="0" y2="1"><stop stop-color="var(--n1)"/><stop offset=".72" stop-color="var(--n2)"/></linearGradient><linearGradient id="pl" x2="0" y2="1"><stop stop-color="var(--pole)"/><stop offset="1" stop-color="var(--bg)"/></linearGradient></defs>
    <rect width="620" height="${vyska}" fill="url(#nb)"/>${f === 'noc' ? hv.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3" fill="#fff"/>`).join('') : ''}
    <g transform="translate(0 ${o})"><circle cx="${f === '' ? 345 : 318}" cy="${f === '' ? 40 : f === 'noc' ? 38 : 176}" r="${f === 'noc' ? 13 : 24}" fill="var(--sl)"/>
    <path d="M0 190q70-34 150-12t150-8 170 2 150-12v90H0z" fill="var(--k1)"/>
    <path d="M0 208q90-26 190-6t210-14 220 8v80H0z" fill="var(--k2)"/>
    <g transform="translate(96 199)"><path d="M0 0v-9h13v9zM17 2v-8h12v8zM44 3v-9h14v9z" fill="var(--zed)"/><path d="M-2-9l8.500-7 8.500 7zM15-6l8-6 8 6zM42-6l9-7 9 7z" fill="var(--strecha)"/><path d="M33 2v-21h7v21z" fill="var(--zed)"/><path d="M32-19l4.500-13 4.500 13z" fill="var(--strecha)"/><path d="M4-6h3v3h-3zM21-3h3v3h-3zM49-3h3v3h-3z" fill="var(--okno,#0003)"/></g>
    ${[238, 249, 259, 268].map((x, i) => strom(x, 205 - i * 0.5, 0.62 - i * 0.05)).join('')}${strom(470, 204, 0.8)}${strom(486, 206, 0.95)}${strom(560, 204, 0.7)}
    <path d="M0 226q120-26 300-14t320-8v108H0z" fill="var(--k3)"/><path d="M0 246q170-20 340-12t280-10v88H0z" fill="url(#pl)"/>
    <clipPath id="sil"><path id="silp" d="M14 330V312C14 266 48 254 130 244 210 234 262 228 236 217 222 211 262 206 300 205L305 205.500C274 208 252 212 264 217 304 233 226 248 152 258 92 266 58 276 58 312V330Z"/></clipPath><g clip-path="url(#sil)" fill="none"><rect y="200" width="320" height="130" fill="var(--asfalt)"/><use href="#silp" stroke="var(--krajnice)" stroke-width="10"/><use href="#silp" stroke="var(--asfalt)" stroke-width="6"/></g>
    <path d="M36 312C36 272 68 260 141 251 214 242 284 232 251 217" fill="none" stroke="#fff" stroke-width="2.200" stroke-dasharray="13 11"/>
    ${patnik(74, 300, 1)}${patnik(112, 278, 0.72)}${patnik(200, 263, 0.5)}${strom(356, 252, 1.3)}${strom(380, 256, 1.6)}${strom(545, 250, 1.5)}</g></svg>`;
  }
  const i = (t) => `<svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${t}</svg>`;
  const ik = {
    sipka: i('<path d="M3 13h19M14 5l8 8-8 8" stroke-width="3.200"/>'), krizek: i('<path d="M6 6l14 14M20 6L6 20" stroke-width="2.800"/>'), cil: i('<path d="M6 24V3M6 4h15l-4 5 4 5H6" stroke-width="2.800"/>'),
    zapsat: i('<path d="M4 22l1.500-6L18 3.500l4.500 4.500L10 20.500zM15 6.500l4.500 4.500"/>'), tacho: i('<path d="M4.500 20a10.500 10.500 0 1 1 17 0M13 14.500l5-5.500"/><circle cx="13" cy="15" r="1.500" fill="currentColor"/>'), pumpa: i('<path d="M5 23V4.500h10V23M3 23h14M8 8.500h4v4H8zM15 12h2.500v6.500a2 2 0 0 0 4 0V9.500L18 6"/>'),
    pumpaZn: '<svg viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="5" fill="#0b55a3"/><rect x="6" y="5" width="24" height="26" rx="2" fill="#fff"/><path d="M11 27V10h8v17zM13 12.500v4h4v-4zM20.500 17h1.500v6a2.200 2.200 0 0 0 4.400 0v-8L23.500 11.500" fill="#111" fill-rule="evenodd"/><path d="M20 17.500h2v5.500a2 2 0 0 0 4 0v-7.500l-3-3.500" fill="none" stroke="#111" stroke-width="1.500"/></svg>',
    patnik: '<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M11 35V7l14-5v33z" fill="#fff" stroke="#111" stroke-width="1.500"/><path d="M11 17l14-5v9l-14 5z" fill="#111"/><path d="M16 18l4-1.500v4L16 22z" fill="#ff8a1f"/></svg>',
    varovani: '<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M18 4L33 31H3z" fill="#fff" stroke="#c8141f" stroke-width="4" stroke-linejoin="round"/><path d="M18 13v9M18 26v.1" stroke="#111" stroke-width="3.200" stroke-linecap="round"/></svg>',
    chyba: '<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M11 1h14l10 10v14L25 35H11L1 25V11z" fill="#c8141f"/><path d="M11.800 3h12.400L33 11.800v12.400L24.200 33H11.800L3 24.200V11.800z" fill="none" stroke="#fff" stroke-width="1.500"/><path d="M18 9.500v11M18 26v.1" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>',
    ok: '<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="17" fill="#0b55a3"/><circle cx="18" cy="18" r="15" fill="none" stroke="#fff" stroke-width="1.500"/><path d="M10 18.500l5.500 5.500L26.500 12.500" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    auto: '<svg class="auticko" viewBox="0 0 30 56" aria-hidden="true"><rect x="1.500" y="4" width="29" height="52" rx="9" fill="#0004"/><rect y="9" width="30" height="9" rx="3" fill="#15181a"/><rect y="37" width="30" height="9" rx="3" fill="#15181a"/><rect x="2" y="1" width="26" height="52" rx="9" fill="#d3202b"/><path d="M5.500 17q9.500-5 19 0l-2 7h-15z" fill="#1b2a35"/><path d="M7.500 41h15l1.500 5q-9 3-18 0z" fill="#1b2a35"/><rect x="7.500" y="25" width="15" height="15" rx="2" fill="#e8434c"/><path d="M5 4.500l5-1.500M25 4.500L20 3" stroke="#fff3c4" stroke-width="2.500" stroke-linecap="round"/></svg>',
  };
  w.Obr = { scena, faze, ik };
})(window);
