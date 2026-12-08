# Seeno na Google Play: návod krok za krokom

Appka v obchode je obal okolo webu (Trusted Web Activity, TWA). Zostavuje ju GitHub nástrojom **Bubblewrap** (krok 3). Web beží ďalej na serveri a appka ho len otvorí na celú obrazovku. Každá zmena webu sa teda v appke prejaví hneď a novú verziu do Play nahrávaš len pri zmene ikony, názvu alebo nastavení appky.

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

Appka sa volá **Seeno** (predtým Seeno). Meno je krátke, dobre sa vyslovuje vo všetkých šiestich jazykoch a appku s rovnakým menom som pri vyhľadávaní nenašiel. Pred vydaním si ho ešte over v Google Play a v registri ochranných známok EUIPO (TMview).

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
TWA_SHA256=                       # doplníš v kroku 6
```

Over v prehliadači:
- `https://kukatko.renak.eu/manifest.webmanifest` sa načíta,
- `https://kukatko.renak.eu/about` obsahuje zásady ochrany súkromia (túto adresu dáš do Play),
- `https://kukatko.renak.eu/profile?del=1` otvorí okno „Zmazať účet a údaje“ (túto adresu dáš do Play ako odkaz na zmazanie účtu).

---

## 3. Zostav appku na GitHube

Appku zostavuje GitHub sám (workflow **Android** v `.github/workflows/android.yml`). Nastavenie appky je v `android/twa-manifest.json`: package `dobree.seeno`, názov, farby, ikony z webu, upozornenia a Play Billing. Na PC nepotrebuješ Android Studio ani Bubblewrap.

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
2. **Verzia appky:** `1.0.0` (pri ďalších vydaniach `1.0.1`, `1.1.0`…).
3. **Číslo zostavenia:** nechaj prázdne, použije sa číslo behu a samo rastie.
4. Po 5–10 minútach otvor beh, dole v **Artifacts** stiahni `seeno-android-release`. V ZIP je:
   - `seeno-1.0.0-release.aab`: toto nahrávaš do Google Play,
   - `seeno-1.0.0-release.apk`: na skúšku priamo do telefónu.
5. V súhrne behu je **SHA-256** tvojho kľúča (hodí sa v kroku 6).

Bez tajomstiev z 3.2 sa appka podpíše **dočasným kľúčom** (artefakt `seeno-android-test`). Taká sa dá nainštalovať na skúšku, ale do Google Play ju **nenahrávaj**, lebo by si si zamkol appku na kľúč, ktorý nikto nemá.

Workflow sa spustí aj sám pri každej zmene v priečinku `android/`.

---

## 4. Vytvor appku v Play Console

*All apps → Create app*:
- App name: `Seeno: kde pozerať seriály`
- Default language: **Slovak – sk-SK**
- App or game: **App**
- Free or paid: **Free** (Prémium je predplatné vnútri, appka je zadarmo)
- Potvrď vyhlásenia.

---

## 5. Prvé vydanie do interného testu

1. *Test and release → Testing → Internal testing → Create new release*.
2. Zapni **Play App Signing** (predvolené, nechaj tak).
3. Nahraj `seeno-1.0.0-release.aab` z kroku 3.3.
4. Poznámky k vydaniu skopíruj z `listing.md` (sekcia *Poznámky k vydaniu*) pre každý jazyk.
5. *Testers*: pridaj svoj e-mail, ulož, *Review and roll out*.

---

## 6. Prepojenie appky s webom (aby nebol vidieť panel s adresou)

Play podpisuje appku vlastným kľúčom, preto treba do webu dať jeho odtlačok.

1. *Test and release → Setup → App integrity → App signing*.
2. Skopíruj **SHA-256** z časti *App signing key certificate*.
3. Skopíruj aj SHA-256 z časti *Upload key certificate* (kvôli testovaciemu APK).
4. Na serveri do `.env`, oddelené čiarkou:
   ```env
   TWA_SHA256=AA:BB:…(app signing),CC:DD:…(upload)
   ```
5. Reštartuj web a over: `https://kukatko.renak.eu/.well-known/assetlinks.json` vráti oba odtlačky a `dobree.seeno`.
6. Nainštaluj appku z interného testu. Hore nesmie byť lišta s adresou. Ak je, odtlačok nesedí alebo telefón ešte drží starú kópiu (odinštaluj, počkaj pár minút, nainštaluj znova).

---

## 7. Zápis v obchode a formuláre

### 7.1 Main store listing (*Grow users → Store presence → Main store listing*)

- Názov, krátky popis, úplný popis: z `sk/listing.md`.
- App icon: `icon-512.png`.
- Feature graphic: `sk/feature-graphic.jpg`.
- Phone screenshots: `sk/1-home.jpg` až `sk/8-stats.jpg` v tomto poradí.
- Tablet: nepovinné, preskoč.

Potom *Manage translations → Add your own translation*: pridaj **cs-CZ, en-US, en-GB, pl-PL, hu-HU, de-DE** a ku každému vlož texty a obrázky z jeho priečinka (en-US aj en-GB berú `en/`). Pre **de-AT** a **de-CH** môžeš pridať tie isté nemecké.

### 7.2 Kategória a kontakty (*Store settings*)

- Category: **Entertainment**
- Tags: TV shows, Movies, Streaming
- E-mail: rovnaký ako `CONTACT_EMAIL`. Web: `https://kukatko.renak.eu`.

### 7.3 App content (*Policy and programs → App content*)

**Privacy policy:** `https://kukatko.renak.eu/about`

**App access:** *All functionality is available without special access* (prihlásenie je voliteľné).

**Ads:**
- Ak máš v `.env` vyplnené `ADSENSE_CLIENT`, zvoľ **Yes, my app contains ads**.
- Ak nie, **No**. Keď reklamy zapneš neskôr, toto zmeň.

**Content rating:** vyplň dotazník (IARC):
- Kategória: *All other app types* (nie hra).
- Násilie, sex, drogy, hazard: **No**. Appka ukazuje plagáty a popisy filmov, ale nič neprehráva.
- User-generated content / komunikácia medzi používateľmi: **Yes**, používatelia píšu recenzie. Sú moderované (nahlásenie + administrácia).
- Zdieľa polohu: **No**. Digitálne nákupy: **Yes**, ak máš Prémium.

Výsledok bude zrejme PEGI 12 / Teen kvôli recenziám a plagátom.

**Target audience:** **18+** (prípadne 16–17 a 18+). Nevyberaj vek pod 13, inak sa na appku vzťahujú prísne pravidlá pre deti.

**News app:** No. **Health apps:** No. **Financial features:** None. **Government app:** No.

**Data safety:** pozri časť 7.4.

**Account deletion:**
- Delete account URL: `https://kukatko.renak.eu/profile?del=1`
- V appke: *Profil → Zmazať účet a údaje*.

### 7.4 Data safety: čo odpovedať

Všeobecné otázky:
- Does your app collect or share user data? **Yes**
- Is all data encrypted in transit? **Yes** (HTTPS)
- Can users request deletion? **Yes**
- Can users create an account? **Yes, OAuth (Google)**. Delete account URL: ako vyššie.

Typy údajov (všetky **Collected**, **Not shared**, okrem reklám nižšie):

| Kategória → typ | Prečo | Povinné? |
|---|---|---|
| Personal info → **Name** | Account management | Voliteľné (len s Google) |
| Personal info → **Email address** | Account management | Voliteľné (len s Google) |
| Personal info → **Other info** (URL fotky z Google) | Account management | Voliteľné |
| App activity → **App interactions** (sledované, pozreté, hodnotenia, Chcem vidieť) | App functionality, Personalization | Povinné |
| App activity → **Other user-generated content** (recenzie) | App functionality | Voliteľné |
| Device or other IDs → **Device or other IDs** (náhodné ID zariadenia v cookie, push token) | App functionality | Povinné |
| Financial info → **Purchase history** (len ak máš Prémium) | App functionality | Voliteľné |

Ak sú **zapnuté reklamy AdSense**, pridaj:
- Device or other IDs: aj **Shared**, účel **Advertising or marketing**.
- App activity → App interactions: **Shared** s Google na reklamy.

Pri reklamách Google odporúča, aby si skontroloval aj jeho vlastný návod k Data safety pre AdSense. Nezbierame polohu, kontakty, fotky ani súbory.

### 7.5 Krajiny (*Test and release → Production → Countries/regions*)

Začni krajinami, pre ktoré máš ceny platforiem a preklady: **Slovensko, Česko, Poľsko, Maďarsko, Nemecko, Rakúsko, Švajčiarsko, Spojené kráľovstvo**. Ďalšie pridáš neskôr.

---

## 8. Uzavretý test (nové osobné účty)

1. *Testing → Closed testing → Create track*, nahraj rovnaký `.aab` (alebo *Promote* z interného).
2. *Testers*: vytvor zoznam e-mailov (aspoň **12** ľudí s Androidom, rodina, kamaráti). Pošli im odkaz *Join on Android* z Console.
3. Testeri musia byť prihlásení **14 dní bez prestávky**. Popros ich, nech appku pár razy otvoria a napíšu ti pripomienky.
4. Po 14 dňoch: *Dashboard → Apply for production* a odpovedz na krátky dotazník o teste (čo si zistil, čo si opravil).

Organizačné účty tento krok môžu preskočiť a ísť rovno do produkcie.

---

## 9. Produkcia

1. *Production → Create new release → Add from library* (zvoľ otestovaný bundle).
2. Krajiny z kroku 7.5, *Review release → Start rollout*.
3. Kontrola Googlu trvá zvyčajne 1–7 dní. Ak niečo zamietne, príde e-mail s dôvodom. Oprav a pošli znova.

---

## 10. Prémium (voliteľné)

Postup je v `docs/google-prihlasenie-a-platby.md`, časť B (predplatné `premium`, servisný účet, `.env`).

---

## 11. Aktualizácie

- **Zmena webu:** nič nenahrávaš, appka ukazuje web.
- **Zmena ikony, farieb alebo názvu appky:** uprav `android/twa-manifest.json` (ikony sa berú z webu, takže najprv nasaď web), potom *Actions → Android → Run workflow* s vyššou verziou a nový `.aab` nahraj do Production.
- **Nová požadovaná verzia Androidu** (Google ju zvyšuje raz za rok, v auguste): v `.github/workflows/android.yml` zvýš `BUBBLEWRAP_VERSION`, `BUILD_TOOLS` a `PLATFORM` na hodnoty novej verzie Bubblewrap a zostav znova.

---

## Na čo si dať pozor (časté dôvody zamietnutia)

- **Chránený obsah na obrázkoch.** Snímky ukazujú appku s farebnými zástupnými plagátmi, nie skutočné plagáty filmov. Je to zámer: skutočné plagáty a logá služieb na obrázkoch v obchode môžu viesť k zamietnutiu za porušenie duševného vlastníctva. Ak budeš robiť nové snímky, drž sa toho.
- **Mená služieb v popise.** Netflix, HBO Max a ďalšie spomíname len ako informáciu, kde titul nájdeš, a popis obsahuje vetu, že appka s nimi nie je prepojená. Nedávaj ich do názvu appky ani do ikony.
- **Uvedenie TMDB.** Podmienky TMDB API vyžadujú vetu o TMDB, je na konci popisu aj v pätičke webu. Nemaž ju.
- **Appka len ako web.** Google občas zamietne appky, ktoré sú „len web“. Seeno má upozornenia, offline stránku a režim celej obrazovky, čo stačí. V odpovedi na zamietnutie to spomeň.
- **Zmazanie účtu** musí fungovať v appke aj cez odkaz z webu. Obe sú hotové (`/profile?del=1`).
- **Package name** sa po vydaní nedá zmeniť a stratený `seeno-upload.keystore` znamená, že aktualizáciu vydáš až po žiadosti o nový kľúč na podpore Google.
