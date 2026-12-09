# Reklamy v Seeno

Všetky reklamy vidia len návštevníci **bez Prémia**. Každá reklama má štítok „Reklama“ alebo „Sponzor“ a odkaz „Bez reklám s Prémiom“.

| | Kde | Čo to je | Ako zapnúť |
|---|---|---|---|
| **A** | Domov, medzi sekciami | Natívna reklama AdSense „In-feed“ v dlaždici appky | `ADSENSE_SLOT_FEED` + `ADSENSE_FEED_LAYOUT_KEY` |
| **B** | Detail filmu/seriálu, pod „Kde pozerať“ | Rámik 300×250 | `ADSENSE_SLOT_TITLE` |
| **C** | Nad spodným menu | Lišta Google „Anchor“ (dá sa zavrieť) | v AdSense → Automatické reklamy → Ukotvené reklamy |
| **D** | Medzi stránkami | Celostránková reklama Google „Vignette“ | v AdSense → Automatické reklamy → Reklamy typu vignette |
| **E** | Medzi stránkami, zospodu | Vlastný panel „Odporúčané“ (bez Google) | Admin → Odporúčané boxy → miesto „Panel medzi stránkami“ |
| **F** | Katalóg | Sponzorovaný plagát (3. miesto v mriežke) + vodorovná reklama pod zoznamom | Admin → miesto „Sponzorovaný plagát“; `ADSENSE_SLOT_PAGE` |

Ak blok A, B alebo F nemá vlastné ID, použije sa `ADSENSE_SLOT`. Ak nie je nastavené ani to, dlaždica sa vôbec nezobrazí (žiadne prázdne miesto).

## 1. AdSense

1. Na [adsense.google.com](https://adsense.google.com) pridaj stránku **renak.eu** (hlavnú doménu, subdoménu AdSense pridať nedovolí) a počkaj na schválenie.
2. Po schválení: **Reklamy → Podľa reklamného bloku** a vytvor:
   - **Reklama vo feede (In-feed)**. Zvoľ „Vytvoriť vlastný štýl“: tmavé pozadie `#17171D`, nadpis `#F2F2F6`, text `#8E8E9E`, písmo ako na webe. Z kódu skopíruj `data-ad-slot` → `ADSENSE_SLOT_FEED` a `data-ad-layout-key` → `ADSENSE_FEED_LAYOUT_KEY`.
   - **Grafická reklama**, štvorcová → `ADSENSE_SLOT_TITLE`.
   - **Grafická reklama**, vodorovná → `ADSENSE_SLOT_PAGE` (môže byť aj `ADSENSE_SLOT`).
3. **Reklamy → Podľa webu → renak.eu → Automatické reklamy**: zapni len **Ukotvené reklamy** (dole) a **Reklamy typu vignette**. Reklamy v obsahu (in-page) vypni, tie riešia bloky A, B, F.
   - Pri vignette nastav frekvenciu na najnižšiu. Do **Vylúčené stránky** pridaj `/profile` a `/about`.
4. Do `.env` na serveri dopíš `ADSENSE_CLIENT=ca-pub-…` a ID blokov. Potom spusti `docker compose up -d --force-recreate web`.
5. Súhlas s cookies (EÚ): v AdSense → **Súkromie a správy** zapni správu pre GDPR. Odkaz „Nastavenia súkromia“ v pätičke ju znova otvorí.

**Lišta C** sa neprekrýva so spodným menu, appka menu automaticky posunie nad ňu.

**Vignette D** Google ukazuje len pri prechode na novú stránku, ktorý načíta celú stránku. Appka väčšinu prechodov robí bez načítania, takže vignette sa ukáže zriedkavejšie. Je to tak v poriadku, menej rušenia.

## 2. Vlastné kampane (E, F, dlaždica na Domove)

V **Admin → Odporúčané boxy** pri novom boxe vyber **Miesto**:

- **Dlaždica na Domove**: pôvodný box so štítkom „Reklama“.
- **Panel medzi stránkami (E)**: panel zospodu. Ukáže sa najviac raz za 24 h na zariadenie a nikdy v prvý deň používania. Najskôr sa ukáže pri 3. prechode medzi stránkami a nikdy v Profile. „Preskočiť“ sa dá stlačiť po 3 s. Hodí sa obrázok na šírku, inak sa použije pozadie TMDB titulu.
- **Sponzorovaný plagát (F)**: 3. miesto v mriežke katalógu (len 1. strana) so štítkom „Sponzor“. Hodí sa obrázok na výšku 2:3, inak plagát TMDB titulu.

Zobrazenia a kliky sa počítajú pri každom boxe.

## 3. Pravidlá

- Reklama Google nesmie byť vo vlastnom vyskakovacom okne, preto panel E zobrazuje len vlastné kampane.
- Na stránke je najviac 1–2 reklamy. Reklama nikdy nie je nad tlačidlom „Pozerať na…“.
- V Play Console → **Obsah aplikácie → Reklamy** zaškrtni **Áno, obsahuje reklamy**.
