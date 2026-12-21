# Kniha jízd

Kniha jízd pro jedno i více aut, která podle opsaného tachometru pozná, že nějaká jízda chybí, a zeptá se na ni.

Data zůstávají v zařízení uživatele. Kdo zapne sdílení auta s druhým řidičem, posílá záznamy zašifrované přes `server/` (Cloudflare Worker a D1). Klíč je jen v odkazu, server obsah nepřečte.

- `logika.js`: výpočty, testy spustí `node --test`
- `app.js`, `index.html`: obrazovky
- `cteni.js`, `cteni/`: čtení tachometru z fotky přímo v zařízení (tesseract.js 7, Apache 2.0)
- `sdileni.js`: šifrování a srovnávání mezi telefony
- `sw.js`: chod bez signálu
