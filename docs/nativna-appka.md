# Natívna Android appka Seeno

Appka už nie je „okno na web“ (TWA). Celý vzhľad, písma, ikony a kód sú priamo v appke.
Zo servera chodia len dáta (zoznamy, detaily, hodnotenia). Hlavné karty si appka pamätá, takže
sa otvorí hneď aj bez internetu.

## Ako je to poskladané

| Časť | Kde je | Čo robí |
|---|---|---|
| Obrazovky | `app/src/screens/*.tsx` | Vzhľad každej obrazovky. Ten istý kód používa web aj appka. |
| Načítanie dát | `app/src/screens/*.load.ts(x)` | Beží len na serveri: databáza, cookies. |
| API pre appku | `/api/app/page?path=…`, `/api/app/shell` | Vráti dáta obrazovky ako JSON. |
| Appka | `mobile/` | Vite + React + Capacitor. `mobile/android/` je Android projekt. |
| Natívne veci | `mobile/src/native/` | Reklamy (AdMob), upozornenia (Firebase), prihlásenie, platby, zdieľanie. |
| Platby | `mobile/android/app/src/main/java/dobree/seeno/BillingPlugin.java` | Google Play Billing. |

Balík appky zostáva **`dobree.seeno`**, takže nová verzia je aktualizácia tej istej appky v Google Play.
Číslo zostavenia (versionCode) musí byť **vyššie** ako posledné nahraté. Workflow ho predvolene nastaví
na 100 + číslo behu.

---

## 1. Firebase: push upozornenia (asi 10 minút)

### a) Projekt a Android appka
1. Otvor <https://console.firebase.google.com> → **Create a project** (Pridať projekt).
   Názov napr. `Seeno`. Google Analytics môžeš vypnúť.
2. V projekte klikni na ikonu **Android** („Add app“).
   - **Android package name:** `dobree.seeno` (presne takto)
   - App nickname: `Seeno`
   - SHA-1 netreba.
3. Stiahni súbor **`google-services.json`**. Ďalšie kroky sprievodcu (úpravy Gradle) preskoč, appka ich už má.

### b) Súbor pre GitHub (appka)
1. V GitHube: repozitár → **Settings → Secrets and variables → Actions → New repository secret**.
2. Názov: `GOOGLE_SERVICES_JSON`
3. Hodnota: celý obsah súboru `google-services.json` (otvor ho v textovom editore, skopíruj všetko).

### c) Kľúč pre server (posielanie upozornení)
1. Vo Firebase: ozubené koliesko → **Project settings → Service accounts**.
2. **Generate new private key** → stiahne sa JSON súbor. **Je tajný**, nikam ho nenahrávaj ani neposielaj.
3. Na serveri ho zakóduj a vlož do `.env`:
   ```bash
   base64 -w0 firebase-kluc.json
   ```
   Výsledok vlož do `.env` ako `FIREBASE_SERVICE_ACCOUNT=…`
4. Reštartuj: `docker compose up -d`

Hotovo. Keď používateľ v appke zapne upozornenia (zvonček pri seriáli alebo v profile), appka pošle
serveru svoj token a robot mu posiela upozornenia na nové epizódy. Upozornenia na webe (VAPID)
fungujú ďalej ako doteraz.

---

## 2. AdMob: reklamy v appke

AdSense v appke Google nedovoľuje, preto appka používa **AdMob**. Kým nezadáš svoje ID,
appka ukazuje **testovacie reklamy Google** (nezarábajú, ale vidíš, kde budú). Web používa AdSense ďalej.

Reklamy sú dlaždice medzi sekciami (Domov, detail titulu, katalóg). Používatelia s prémiom reklamu nevidia.
Pri prvom spustení sa ľuďom z EÚ ukáže formulár súhlasu Google (GDPR). Voľbu môžu neskôr zmeniť v **O stránke → ochrana súkromia**.
Formulár sa ukáže, len ak ho v AdMob vytvoríš a zverejníš (krok 4).

1. <https://admob.google.com> → **Apps → Add app** → Android → „Is the app listed on Google Play?“ **Yes** → nájdi Seeno.
2. Skopíruj **App ID** (tvar `ca-app-pub-1234567890123456~1234567890`).
3. **Ad units → Add ad unit → Banner** → názov `Seeno banner` → skopíruj **Ad unit ID** (tvar `ca-app-pub-…/…`).
4. **Privacy & messaging → GDPR** → vytvor správu (formulár súhlasu) a zverejni ju.
5. V GitHube: **Settings → Secrets and variables → Actions → záložka Variables → New repository variable**:
   - `ADMOB_APP_ID` = App ID
   - `ADMOB_BANNER_ID` = Ad unit ID
6. Súbor `https://kukatko.renak.eu/app-ads.txt` už existuje (rovnaký pub-ID ako `ads.txt`), AdMob si ho overí sám.
   V Play Console musí byť ako web vývojára uvedené `https://kukatko.renak.eu`.

---

## 3. Prihlásenie cez Google v appke

Funguje s tými istými údajmi ako na webe (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`), **nič nové netreba**.
Google nedovoľuje prihlásenie vo vnútri appky, preto sa otvorí prehliadač (Chrome Custom Tab),
po prihlásení sa vráti späť do appky (`seeno://login`) a appka prevezme účet.

## 4. Prémium cez Google Play

Funguje ako doteraz (`PREMIUM_ENABLED`, `PLAY_PRODUCT_ID`, `GOOGLE_PLAY_SERVICE_ACCOUNT`, `TWA_PACKAGE=dobree.seeno`).
Appka platí cez natívny Google Play Billing, server nákup overí a potvrdí.

## 5. Odkazy na web sa otvárajú v appke

Server už má `/.well-known/assetlinks.json`. Do `.env` daj do `TWA_SHA256` odtlačky kľúčov oddelené čiarkou:
- odtlačok upload kľúča (vypíše ho workflow v súhrne behu),
- odtlačok **Play App Signing** kľúča: Play Console → appka → **Test and release → App integrity → App signing**.

V appke sa otvárajú aj odkazy na playlisty (pozvánky), série a album. Zoznam ciest je v
`mobile/android/app/src/main/AndroidManifest.xml`, novú obrazovku tam treba doplniť.

---

## 6. Zostavenie appky (GitHub Actions)

Podpisový kľúč je **len** v GitHub Secrets (`ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`,
`ANDROID_KEY_PASSWORD`, `ANDROID_KEY_ALIAS`), rovnaký ako pri predošlých verziách. Nikdy ho nedávaj do repozitára.

1. GitHub → **Actions → Android → Run workflow**.
2. Vyplň **verziu** (napr. `2.0.0`). Číslo zostavenia môžeš nechať prázdne.
3. Po skončení (asi 8 minút) dole v behu, časť **Artifacts**, stiahni `seeno-android-release`:
   - `seeno-2.0.0-release.aab` nahraj do Google Play,
   - `seeno-2.0.0-release.apk` môžeš priamo nainštalovať do telefónu na skúšku.

Ak v súhrne behu vidíš „podpísané dočasným kľúčom“, chýbajú tajomstvá s kľúčom a AAB **nenahrávaj** do Google Play.

## 7. Nahratie do Google Play

1. Play Console → Seeno → **Test and release → Production** (alebo najprv **Internal testing**) → **Create new release**.
2. Nahraj `.aab`, poznámky k vydaniu skopíruj z `google-play/<jazyk>/listing.md`.
3. Skontroluj formuláre **Ads**, **Advertising ID** a **Data safety** podľa `google-play/PLAY-CONSOLE.md` (G3, G10, G11).
4. **Odoslať na kontrolu.**

## Vývoj na počítači

```bash
cd mobile
npm install
```

```bash
VITE_API=http://localhost:3000 npx vite
```

Na Androide (treba Android Studio):

```bash
npx vite build && npx cap sync android && npx cap open android
```

Nová obrazovka na webe: rozdeľ ju na `screens/x.load.ts` (dáta) a `screens/x.tsx` (vzhľad),
pridaj trasu do `app/src/screens/server.ts` a vzhľad do `mobile/src/views.ts`.
