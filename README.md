# Kniha jízd

Kniha jízd pro jedno i více aut, která podle opsaného tachometru pozná, že nějaká jízda chybí, a zeptá se na ni.

Data zůstávají v zařízení uživatele. Žádný účet, žádný server.

- `logika.js`: výpočty, testy spustí `node --test test.mjs`
- `app.js`, `index.html`: obrazovky
- `cteni.js`, `cteni/`: čtení tachometru z fotky přímo v zařízení (tesseract.js 7, Apache 2.0)
- `sw.js`: chod bez signálu
