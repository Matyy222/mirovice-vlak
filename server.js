const express = require("express");
const puppeteer = require("puppeteer");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const GRAPP_URL = "https://provoz.spravazeleznic.cz/tabule/Pages/StationTable.aspx?Key=2697";
const REFRESH_MS = 2.5 * 60_000; // 2 minuty 30 sekund

let cache = { odjezdy: [], mimoradnosti: [], posledniAktualizace: null, chyba: null };
let zpravy = [];
let browser = null;

async function getBrowser() {
  if (!browser || !browser.connected) {
    browser = await puppeteer.launch({ headless: "new", args: ["--no-sandbox", "--disable-setuid-sandbox"] });
  }
  return browser;
}

async function scrapujGRAPP() {
  const b = await getBrowser();
  const page = await b.newPage();
  try {
    await page.goto(GRAPP_URL, { waitUntil: "networkidle2", timeout: 30_000 });
    await new Promise(r => setTimeout(r, 3000));
    const spoje = await page.evaluate(() => {
      const vysledky = [];
      document.querySelectorAll("table tr").forEach(radek => {
        const bunky = radek.querySelectorAll("td");
        if (bunky.length < 7) return;
        const t = Array.from(bunky).map(b => b.innerText.trim());
        if (!/^\d{1,2}:\d{2}$/.test(t[0])) return;
        const casPlan = t[0];
        const casReal = t[1];
        let zpozdeniMin = 0;
        if (casReal && /^\d{1,2}:\d{2}$/.test(casReal)) {
          const [h1, m1] = casPlan.split(":").map(Number);
          const [h2, m2] = casReal.split(":").map(Number);
          zpozdeniMin = (h2 * 60 + m2) - (h1 * 60 + m1);
          if (zpozdeniMin < 0) zpozdeniMin += 1440;
        }
        vysledky.push({
          typ: "odjezd", cas: casPlan, casReal: casReal || "",
          vlak: t[3] || "–", linka: t[4] || "",
          stanice: t[6] || "–",
          pres: (t[7] || "").replace(/\s*—\s*/g, ", "),
          kolej: t[9] || "",
          zpozdeniMin, zpozdeniText: zpozdeniMin > 0 ? `+${zpozdeniMin} min` : "",
          zruseno: radek.classList.contains("cancelled") || false,
        });
      });
      return vysledky;
    });
    const ted = new Date();
    const aktualniMin = ted.getHours() * 60 + ted.getMinutes();
    cache = {
      odjezdy: spoje.filter(s => {
        // Použijeme skutečný čas odjezdu (se zpožděním) pro filtrování
        // Pokud má vlak zpoždění, použijeme casReal, jinak cas
        const casProFiltr = (s.casReal && /^\d{1,2}:\d{2}$/.test(s.casReal))
          ? s.casReal : s.cas;
        const [h, m] = casProFiltr.split(":").map(Number);
        const spojMin = h * 60 + m;
        const diff = spojMin - aktualniMin;
        // Vlak smažeme až 2 minuty po jeho skutečném odjezdu (se zpožděním)
        if (diff < -120) return true; // přes půlnoc
        return diff >= -2;
      }),
      mimoradnosti: [], posledniAktualizace: new Date().toISOString(), chyba: null,
    };
    console.log(`  ✓ ${cache.odjezdy.length} odjezdů`);
  } catch (err) {
    console.error(`  ✗ Chyba: ${err.message}`);
    cache.chyba = err.message;
    cache.posledniAktualizace = new Date().toISOString();
  } finally {
    await page.close();
  }
}

app.use(express.static(path.join(__dirname, "public")));
app.use(express.json());
app.use((req, res, next) => { res.setHeader("Access-Control-Allow-Origin", "*"); next(); });

// ─── Admin endpoints ──────────────────────────────────────────────────────────
function zkontrolujHeslo(heslo) {
  return heslo === (process.env.ADMIN_HESLO || "mirovice2024");
}

app.get("/admin/zpravy", (req, res) => {
  res.json({ zpravy });
});

app.post("/admin/zpravy", (req, res) => {
  if (!zkontrolujHeslo(req.body.heslo || "")) return res.status(403).json({ chyba: "Špatné heslo" });
  const text = (req.body.text || "").trim();
  const typ = req.body.typ === "info" ? "info" : "mimoradnost";
  if (!text) return res.status(400).json({ chyba: "Prázdný text" });
  zpravy.push({ typ, text });
  console.log(`[ADMIN] Přidána zpráva (${typ}): "${text}"`);
  res.json({ ok: true, zpravy });
});

app.delete("/admin/zpravy/:index", (req, res) => {
  if (!zkontrolujHeslo(req.body.heslo || "")) return res.status(403).json({ chyba: "Špatné heslo" });
  const i = parseInt(req.params.index);
  if (i >= 0 && i < zpravy.length) zpravy.splice(i, 1);
  res.json({ ok: true, zpravy });
});

app.delete("/admin/zpravy", (req, res) => {
  if (!zkontrolujHeslo(req.body.heslo || "")) return res.status(403).json({ chyba: "Špatné heslo" });
  zpravy = [];
  console.log("[ADMIN] Všechny zprávy smazány");
  res.json({ ok: true });
});

// ─── API ──────────────────────────────────────────────────────────────────────
app.get("/api/vse", (req, res) => res.json({
  stanice: "Mirovice",
  aktualizovano: cache.posledniAktualizace,
  chyba: cache.chyba,
  zpravy,
  mimoradnosti: zpravy,
  odjezdy: cache.odjezdy,
  prijezdy: [],
}));

app.get("/api/status", (req, res) => res.json({
  ok: !cache.chyba, posledniAktualizace: cache.posledniAktualizace,
  chyba: cache.chyba, pocetOdjezdu: cache.odjezdy.length,
}));

(async () => {
  console.log("Spouštím server (GRAPP)...\n");
  await scrapujGRAPP();
  setInterval(scrapujGRAPP, REFRESH_MS);
  app.listen(PORT, () => console.log(`\n🚂 Mirovice Vlaky běží na http://localhost:${PORT}\n`));
})();
