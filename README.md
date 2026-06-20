# Mirovice Vlaky 🚂

Tabule příjezdů a odjezdů vlaků pro nádraží **Mirovice** (linka 200 Písek–Praha).

Zobrazuje odjezdy, příjezdy, zpoždění a mimořádné události v reálném čase.
Data jsou scrapována z **idos.cz** a obnovována každých 60 sekund.

---

## Rychlý start

```bash
# 1. Nainstaluj závislosti
npm install

# 2. Spusť server (vývoj – auto-restart při změně)
npm run dev

# 3. Nebo spusť v produkci
npm start
```

Aplikace běží na **http://localhost:3000**

---

## Struktura projektu

```
mirovice-vlaky/
├── server.js          ← Node.js backend (scraper + REST API)
├── package.json
└── public/
    └── index.html     ← Frontend tabule (HTML/CSS/JS)
```

---

## API endpointy

| Endpoint          | Popis                                          |
|-------------------|------------------------------------------------|
| `GET /api/odjezdy`  | JSON seznam odjezdů                          |
| `GET /api/prijezdy` | JSON seznam příjezdů                         |
| `GET /api/vse`      | Vše dohromady (odjezdy + příjezdy + mimořádnosti) |
| `GET /api/status`   | Stav scraperu (čas aktualizace, chyby)       |

### Příklad odpovědi `/api/vse`

```json
{
  "stanice": "Mirovice",
  "aktualizovano": "2026-03-21T10:42:00.000Z",
  "chyba": null,
  "mimoradnosti": [],
  "odjezdy": [
    {
      "typ": "odjezd",
      "cas": "10:45",
      "vlak": "Os 13405",
      "stanice": "Písek",
      "zpozdeniMin": 0,
      "zpozdeniText": "",
      "zruseno": false,
      "kolej": "1"
    }
  ],
  "prijezdy": [ ... ]
}
```

---

## Nasazení (Railway.app – doporučeno, zdarma)

1. Založ účet na [railway.app](https://railway.app)
2. Vytvoř nový projekt → **Deploy from GitHub repo**
3. Nahraj kód do GitHubu (nebo použij Railway CLI)
4. Railway automaticky spustí `npm start`
5. V nastavení projektu nastav proměnnou prostředí `PORT` (nebo nech výchozí `3000`)

### Alternativy
- **Render.com** – free tier, podobný postup
- **Fly.io** – zdarma do určitého limitu
- **Vlastní VPS** (Hetzner, DigitalOcean) – ~5 EUR/měsíc

---

## Časté problémy

### Scraper vrací 0 záznamů
IDOS mohl změnit strukturu HTML. V `server.js` najdi funkci `scrapujSpoje()`
a uprav CSS selektory tak, aby odpovídaly aktuální stránce. Doporučuji:
```bash
# Stáhni HTML a prozkoumej strukturu
curl "https://idos.cz/vlaky/odjezdy/vysledky/?f=Mirovice" > test.html
```

### Jak ladit selektory
V prohlížeči otevři https://idos.cz/vlaky/odjezdy/vysledky/?f=Mirovice,
stiskni F12 a v DevTools zkontroluj třídy tabulky s výsledky.

---

## Licence
Volně k použití pro osobní a komunitní účely.
Data pocházejí z idos.cz (© CHAPS spol. s r.o.).
