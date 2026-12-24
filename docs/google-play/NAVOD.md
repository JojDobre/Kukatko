# Seeno na Google Play: návod krok za krokom

Appka v obchode je skutočná Android appka (Capacitor): vzhľad a kód má v sebe, zo servera berie údaje. Zostavuje ju GitHub (krok 3). Ako je poskladaná a ako zapnúť Firebase a AdMob, je v [`../nativna-appka.md`](../nativna-appka.md).

**Podrobný postup v Play Console obrazovku po obrazovke je v [`PLAY-CONSOLE.md`](PLAY-CONSOLE.md).** Tento súbor je prehľad a zostavenie appky.

V tomto priečinku máš všetko pripravené:

| Čo | Kde |
|---|---|
| Názov, krátky a úplný popis, poznámky k vydaniu | `sk/listing.md`, `cs/…`, `en/…`, `pl/…`, `hu/…`, `de/…` |
| 8 snímok telefónu 1080×1920 s popiskami | `<jazyk>/1-home.jpg` … `8-stats.jpg` |
| Hlavný obrázok (feature graphic) 1024×500 | `<jazyk>/feature-graphic.jpg` |
| Ikona 512×512 | `icon-512.png` |

Odhad času: 1 deň práce, potom čakanie na overenie účtu (pár dní) a pri novom osobnom účte 14 dní uzavretého testu.

---

## 0. Názov appky a krajiny

Appka sa volá **Seeno** (predtým Kukátko). Meno je krátke, dobre sa vyslovuje vo všetkých šiestich jazykoch a appku s rovnakým menom som pri vyhľadávaní nenašiel. Pred vydaním si ho ešte over v Google Play a v registri ochranných známok EUIPO (TMview).

**Názov v obchode môžeš meniť podľa jazyka aj podľa krajiny:**

- **Podľa jazyka:** *Store presence → Main store listing → Manage translations*. Každý jazyk má vlastný názov, popisy aj obrázky.
- **Podľa krajiny:** *Store presence → Custom store listings → Create*. Vybraným krajinám dáš iný zápis bez ohľadu na jazyk telefónu.

**Názov pod ikonou na telefóne** je len jeden pre všetkých: **Seeno**.

| Jazyk | Názov v obchode |
|---|---|
| sk | Seeno: kde pozerať seriály |
| cs | Seeno: kde sledovat seriály |
| en | Seeno: Where to Watch TV |
| pl | Seeno: gdzie oglądać seriale |
| hu | Seeno: sorozatok és filmek |
| de | Seeno: Wo läuft meine Serie |

**Package name** appky: `dobree.seeno`. Po prvom vydaní sa už nedá zmeniť nikdy.

**Názov webu:** na serveri v `.env` nastav `SITE_NAME=Seeno` a reštartuj web (inak sa bude zobrazovať starý názov). Doménu `kukatko.renak.eu` môžeš zatiaľ nechať, appka funguje s akoukoľvek. Ak ju chceš zmeniť na novú (napr. `seeno.renak.eu`), urob to **pred** zostavením appky, lebo doména je zapísaná v appke aj v `assetlinks.json`. Potom stačí v tomto návode nahradiť `kukatko.renak.eu` novou doménou.

---

## 1. Účet v Play Console

1. Choď na play.google.com/console a založ vývojársky účet (jednorazovo 25 $).
2. Typ účtu:
   - **Osobný:** jednoduchší. Nový osobný účet ale musí pred zverejnením spraviť **uzavretý test s aspoň 12 testermi počas 14 dní** (krok 8).
   - **Organizácia:** potrebuješ firmu a číslo D-U-N-S, uzavretý test nie je povinný.
3. Over totožnosť (doklad) a telefón. Trvá to pár dní.
4. Ak chceš predávať Prémium: *Setup → Payments profile* (platobný profil).

Google podmienky mení. Ak Play Console pri vytváraní appky ukáže iné požiadavky (iný počet testerov, iné dni), platí to, čo ukáže Console.

---

## 2. Priprav web

Na serveri v `.env` musí byť:

```env
CONTACT_EMAIL=tvoj@email          # ukáže sa v O stránke a pri ochrane súkromia
TWA_PACKAGE=dobree.seeno        # package name appky
TWA_SHA256=                       # doplníš podľa PLAY-CONSOLE.md, časť E
```

Over v prehliadači:
- `https://kukatko.renak.eu/manifest.webmanifest` sa načíta,
- `https://kukatko.renak.eu/about` obsahuje zásady ochrany súkromia (túto adresu dáš do Play),
- `https://kukatko.renak.eu/profile?del=1` otvorí okno „Zmazať účet a údaje“ (túto adresu dáš do Play ako odkaz na zmazanie účtu).

---

## 3. Zostav appku na GitHube

Appku zostavuje GitHub sám (workflow **Android** v `.github/workflows/android.yml`). Projekt appky je v `mobile/`. Na PC nepotrebuješ Android Studio.

### 3.1 Vytvor podpisový kľúč (raz)

Kľúč potrebuješ, aby si mohol do Play nahrávať aktualizácie. Repozitár je **verejný**, preto kľúč patrí **len** do GitHub Secrets a do tvojej zálohy, nikdy do repozitára.

Potrebuješ Javu (napr. *Eclipse Temurin JDK 17* z adoptium.net). Potom v termináli (alebo PowerShelli vo Windows):

```bash
keytool -genkeypair -v -keystore seeno-upload.keystore -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

Spýta sa na heslo (vymysli dlhé, aspoň 16 znakov) a na meno a krajinu (stačí meno a `SK`). Heslo kľúča nechaj rovnaké.

Súbor preveď na text (base64):

- **Windows (PowerShell):**
  ```powershell
  [Convert]::ToBase64String([IO.File]::ReadAllBytes("seeno-upload.keystore")) | Set-Clipboard
  ```
- **Mac:**
  ```bash
  base64 -i seeno-upload.keystore | pbcopy
  ```
- **Linux:**
  ```bash
  base64 -w0 seeno-upload.keystore
  ```

**Zálohuj** `seeno-upload.keystore` a heslo na dve bezpečné miesta (správca hesiel + šifrovaný disk). Bez neho nevydáš aktualizáciu (dá sa to zachrániť len žiadosťou o nový kľúč na podpore Google, trvá to dni).

### 3.2 Vlož kľúč do GitHubu

GitHub → repozitár → *Settings → Secrets and variables → Actions → New repository secret*:

| Name | Value |
|---|---|
| `ANDROID_KEYSTORE_B64` | text z predchádzajúceho kroku |
| `ANDROID_KEYSTORE_PASSWORD` | heslo |
| `ANDROID_KEY_ALIAS` | `upload` (nepovinné) |

### 3.3 Spusti zostavenie

1. GitHub → *Actions → Android → Run workflow* (tlačidlo sa objaví, keď je workflow vo vetve `main`).
2. **Verzia appky:** napr. `2.0.0`, pri ďalších vydaniach vyššia. Vždy ju vyplň, inak má zostavenie verziu `0.0.0`.
3. **Číslo zostavenia:** nechaj prázdne, použije sa 100 + číslo behu a samo rastie.
4. Po 5–10 minútach otvor beh, dole v **Artifacts** stiahni `seeno-android-release`. V ZIP je:
   - `seeno-2.0.0-release.aab`: toto nahrávaš do Google Play,
   - `seeno-2.0.0-release.apk`: na skúšku priamo do telefónu.
5. V súhrne behu je **SHA-256** tvojho kľúča (patrí do `TWA_SHA256`).

Bez tajomstiev z 3.2 sa appka podpíše **dočasným kľúčom** (artefakt `seeno-android-test`). Taká sa dá nainštalovať na skúšku, ale do Google Play ju **nenahrávaj**, lebo by si si zamkol appku na kľúč, ktorý nikto nemá.

Workflow sa spustí aj sám pri každej zmene appky. Také zostavenie má verziu `0.0.0` a do Play nepatrí.

---

## 4. Play Console a aktualizácie

Vytvorenie appky, testy, zápis v obchode, formuláre (reklamy, reklamné ID, Data safety), produkcia aj ďalšie verzie sú krok za krokom v [`PLAY-CONSOLE.md`](PLAY-CONSOLE.md). Prémium je v [`../google-prihlasenie-a-platby.md`](../google-prihlasenie-a-platby.md), časť B.

---

## Na čo si dať pozor (časté dôvody zamietnutia)

- **Chránený obsah na obrázkoch.** Snímky ukazujú appku s farebnými zástupnými plagátmi, nie skutočné plagáty filmov. Je to zámer: skutočné plagáty a logá služieb na obrázkoch v obchode môžu viesť k zamietnutiu za porušenie duševného vlastníctva. Ak budeš robiť nové snímky, drž sa toho.
- **Mená služieb v popise.** Netflix, HBO Max a ďalšie spomíname len ako informáciu, kde titul nájdeš, a popis obsahuje vetu, že appka s nimi nie je prepojená. Nedávaj ich do názvu appky ani do ikony.
- **Uvedenie TMDB.** Podmienky TMDB API vyžadujú vetu o TMDB, je na konci popisu aj v pätičke webu. Nemaž ju.
- **Reklamy a Data safety.** Odpovede vo formulároch musia sedieť s appkou: má reklamy AdMob a reklamné ID. Nezhoda je častý dôvod zamietnutia.
- **Zmazanie účtu** musí fungovať v appke aj cez odkaz z webu. Obe sú hotové (`/profile?del=1`).
- **Package name** sa po vydaní nedá zmeniť a stratený `seeno-upload.keystore` znamená, že aktualizáciu vydáš až po žiadosti o nový kľúč na podpore Google.
