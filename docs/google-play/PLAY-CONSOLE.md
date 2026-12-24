# Seeno v Google Play Console: čo kde nastaviť

Podrobný postup obrazovku po obrazovke, od nového účtu po zverejnenie. Ku každému poľu je uvedené, čo doň napísať.

> **Názvy v Play Console.** Kde som názvy overil podľa tvojich snímok, je uvedený slovenský názov a anglický v zátvorke. Inde sú anglické názvy z dokumentácie Google. Ak máš Console v slovenčine, sú preložené a niektoré sa nemusia presne zhodovať. Jazyk prepneš v Play Console vpravo hore cez ikonu účtu → *Preferences*, alebo v nastaveniach účtu Google.
>
> Google rozhranie občas mení. Ak niečo vyzerá inak, hľadaj podľa významu. Ak Console žiada niečo, čo tu nie je (napr. iný počet testerov), platí to, čo ukazuje Console.

## Už mám uzavretý test. Čo zmeniť?

Appka už nie je obal webu, ale skutočná Android appka s reklamami AdMob a upozorneniami Firebase. Ak si Console vypĺňal podľa staršej verzie tohto návodu, skontroluj tieto štyri miesta (*App content*):

| Kde | Ako to má byť |
|---|---|
| **Ads** (G3) | **Yes** |
| **Advertising ID** (G10) | **Yes**, účel *Advertising or marketing*, *Analytics*, *Fraud prevention*. Pri odpovedi „No“ Console odmietne verziu, ktorá má povolenie `AD_ID`. |
| **Data safety** (G11) | pribudla približná poloha, diagnostika, reklamné ID a prezývka v playliste |
| **Zápis v obchode** (F) | nové texty a snímky 5 až 7 (playlist, série, album) |

Potom nahraj nové zostavenie do toho istého uzavretého testu (časť *Ďalšie verzie*). Beh testerov sa tým nepreruší, testeri len dostanú aktualizáciu.

Súvisiace súbory:
- texty pre obchod: `sk/listing.md`, `cs/listing.md`, `en/listing.md`, `pl/listing.md`, `hu/listing.md`, `de/listing.md`,
- obrázky: `<jazyk>/1-home.jpg` … `8-stats.jpg`, `<jazyk>/feature-graphic.jpg`, `icon-512.png`,
- zostavenie appky a kľúč: `NAVOD.md`, krok 3,
- Firebase a AdMob: `../nativna-appka.md`, časti 1 a 2.

---

## Prehľad poradia

| # | Čo | Kde | Trvanie |
|---|---|---|---|
| A | Server a zostavenie appky | VPS, GitHub | 15 min |
| B | Vývojársky účet | play.google.com/console | 15 min + čakanie na overenie (dni) |
| C | Vytvorenie appky | Play Console → *Create app* | 5 min |
| D | Interný test (prvé nahratie) | *Test and release → Testing → Internal testing* | 10 min |
| E | Prepojenie appky s webom | *App integrity*, `.env` na serveri | 10 min |
| F | Zápis v obchode (texty, obrázky, preklady) | *Grow users → Store presence* | 45 min |
| G | Obsah appky (ochrana súkromia, hodnotenie, Data safety…) | *Policy and programs → App content* | 45 min |
| H | Krajiny a cena | *Test and release → Production* | 5 min |
| I | Uzavretý test: 12 testerov, 14 dní | *Testing → Closed testing* | 14 dní |
| J | Žiadosť o produkciu a zverejnenie | *Dashboard*, *Production* | 1–7 dní kontrola |
| K | Prémium (voliteľné) | *Monetize with Play → Products* | 20 min |

---

## A. Pred začatím: server a zostavenie

### A1. Server

V súbore `.env` na serveri nastav tieto hodnoty a reštartuj web (`docker compose up -d`):

```env
SITE_NAME=Seeno
CONTACT_EMAIL=tvoj@email.sk
TWA_PACKAGE=dobree.seeno
TWA_SHA256=DE:D7:EA:0E:0E:E7:8D:FC:FE:2D:12:5A:11:F6:C4:BC:CF:D4:55:1F:91:AA:8A:4C:0B:CD:74:F0:74:01:88:2D
```

Hodnota `TWA_SHA256` je odtlačok tvojho upload kľúča. V kroku E k nej pridáš druhý odtlačok od Googlu.

V prehliadači over, že sa tieto adresy načítajú:

| Adresa | Čo má ukázať |
|---|---|
| `https://kukatko.renak.eu/` | web s názvom **Seeno** |
| `https://kukatko.renak.eu/about` | časť o ochrane súkromia (táto adresa ide do Play) |
| `https://kukatko.renak.eu/profile?del=1` | okno „Zmazať účet a údaje“ (táto adresa ide do Play) |
| `https://kukatko.renak.eu/.well-known/assetlinks.json` | JSON s `dobree.seeno` a odtlačkom |

### A2. Zostavenie appky

1. Workflow musí byť vo vetve `main` (merge `funkcie-v2` → `main`).
2. GitHub → *Actions* → vľavo **Android** → vpravo **Run workflow**.
   - **Verzia appky:** napr. `2.0.0` (vždy vyplň; automatické zostavenia po zmene kódu majú verziu `0.0.0` a do Play nepatria)
   - **Číslo zostavenia:** nechaj prázdne (použije sa 100 + číslo behu, samo rastie)
3. Počkaj 5–10 minút, kým beh dostane zelenú fajku.
4. Otvor beh a dole v **Artifacts** stiahni `seeno-android-release` (ZIP). V ňom:
   - `seeno-2.0.0-release.aab`: nahráš do Play,
   - `seeno-2.0.0-release.apk`: na skúšku do vlastného telefónu.

Ak sa artefakt volá `seeno-android-test`, GitHub nevidí tvoj kľúč (Secrets). Takýto súbor do Play **nenahrávaj**.

---

## B. Vývojársky účet

1. Otvor **play.google.com/console** a prihlás sa účtom Google, ktorý chceš na appky používať natrvalo.
2. **Choose account type:**
   - **Yourself (osobný účet):** pre teba. Nový osobný účet musí pred zverejnením spraviť uzavretý test (časť I).
   - **An organization:** len ak máš firmu (s.r.o., živnosť) a číslo **D-U-N-S** (zadarmo na dnb.com, vybavenie trvá dni až týždne). Uzavretý test nie je povinný.
3. **Developer name:** meno, ktoré ľudia uvidia pod appkou v obchode, napr. `Dobree`. Dá sa neskôr zmeniť.
4. Vyplň kontaktný e-mail a telefón (overia sa kódom).
5. Pri osobnom účte odpovedz na otázky o skúsenostiach s Androidom (na výsledok nemajú vplyv).
6. Zaplať registráciu **25 USD** (jednorazovo).
7. **Overenie totožnosti:** nahraj doklad (OP alebo pas). Môže to trvať niekoľko dní, kým nie je hotové, appku nezverejníš.
8. Ak budeš predávať Prémium: *Settings → Payments profile* (platobný profil s adresou a bankovým účtom).

---

## C. Vytvorenie appky

*Home → **Create app***

| Pole | Hodnota |
|---|---|
| App name | `Seeno: kde pozerať seriály` |
| Default language | **Slovak – sk-SK** |
| App or game | **App** |
| Free or paid | **Free** (Prémium je predplatné vnútri appky; appku už neskôr nezmeníš na platenú) |
| Declarations | zaškrtni súhlas s *Developer Program Policies* a *US export laws* |

Klikni **Create app**. Otvorí sa *Dashboard* so zoznamom úloh **Set up your app**. Prejdeme ich v ďalších krokoch.

---

## D. Interný test (prvé nahratie appky)

Interný test je súkromný, vidíš ho len ty a pozvaní. Slúži na kontrolu appky a Google pri ňom vytvorí podpisový kľúč.

1. *Test and release → Testing → **Internal testing*** → záložka **Testers**:
   - **Create email list**, názov `Ja`, pridaj svoj e-mail (ten, ktorý máš na telefóne v Google Play), **Save changes**.
2. Záložka **Releases → Create new release**.
3. **App integrity / Play App Signing:** nechaj predvolené **Use Google-generated key** (Google drží hlavný kľúč, ty máš upload kľúč). Potvrď.
4. **App bundles → Upload:** nahraj `seeno-2.0.0-release.aab`.
5. **Release name:** vyplní sa sám (`<číslo> (2.0.0)`), nechaj tak.
6. **Release notes:** skopíruj bloky z časti *Poznámky k vydaniu* zo všetkých `listing.md`, za sebou do jedného poľa:
   ```
   <sk-SK>
   Novinka: spoločné playlisty s hlasovaním…
   </sk-SK>
   <cs-CZ>
   …
   </cs-CZ>
   ```
   Jazyky, ktoré ešte nemáš pridané v zápise (krok F), Console môže hlásiť ako chybu. Vtedy nechaj len `<sk-SK>` a ostatné doplníš pri ďalšej verzii.
7. **Next → Save and publish** (alebo *Start rollout to Internal testing*).
8. Na záložke **Testers** skopíruj odkaz **Copy link** (*Join on Android*). Otvor ho v telefóne, prijmi pozvánku a nainštaluj appku z Google Play. Interné testy sú zvyčajne dostupné do pár minút až hodiny.

---

## E. Prepojenie appky s webom

Vďaka tomuto kroku sa odkazy na `kukatko.renak.eu` (napr. pozvánka do playlistu) otvoria rovno v appke. Bez neho sa otvoria v prehliadači, appka samotná funguje aj tak.

1. Otvor stránku **Podpisovanie aplikácií** (*App signing*). Dostaneš sa na ňu cez sekciu **Chránené službou Google Play** (*Protected by Google Play*, v starších verziách *App integrity*).
2. Na stránke sú tri časti:
   - **Podpisový kľúč aplikácie** (kľúč Googlu, štítok *Používa sa*). Pod nadpisom **Klasický kľúč** klikni na **Digitálny odtlačok certifikátu SHA-256**, tým ho skopíruješ. Odtlačok je aj v úryvku JSON dole na stránke (*Súbor JSON používajúci protokol Digital Asset Links*).
   - **Kľúč postkvantovej kryptografie (beta):** ignoruj, na prepojenie s webom sa nepoužíva.
   - **Kľúč nahrávania** (tvoj kľúč z GitHubu). Klikni na jeho **SHA-256** a over, že je `DE:D7:EA:…:88:2D`. Ak nesedí, appka nebola zostavená tvojím kľúčom.
3. JSON úryvok z Console nikam nekopíruj, server si `assetlinks.json` vyrába sám. Na serveri do `.env` daj oba odtlačky, oddelené čiarkou. Najprv Googlu (klasický kľúč), potom tvoj:
   ```env
   TWA_SHA256=<SHA-256 klasického kľúča Googlu>,DE:D7:EA:0E:0E:E7:8D:FC:FE:2D:12:5A:11:F6:C4:BC:CF:D4:55:1F:91:AA:8A:4C:0B:CD:74:F0:74:01:88:2D
   ```
   Odtlačok Googlu potrebujú appky stiahnuté z Google Play. Tvoj odtlačok potrebuje APK z GitHubu, keď ho nainštaluješ priamo do telefónu.
4. Reštartuj web (`docker compose up -d`) a otvor `https://kukatko.renak.eu/.well-known/assetlinks.json`. Musí tam byť `dobree.seeno` a oba odtlačky.
5. V telefóne appku odinštaluj, počkaj pár minút a nainštaluj znova z interného testu. Pošli si správou odkaz `https://kukatko.renak.eu/saga` a klikni naň: má sa otvoriť appka. Telefón si overenie pamätá, preto preinštalovanie.

---

## F. Zápis v obchode

### F1. Hlavný zápis (slovenčina)

*Grow users → Store presence → **Main store listing***

| Pole | Hodnota | Zdroj |
|---|---|---|
| App name (30) | `Seeno: kde pozerať seriály` | `sk/listing.md` |
| Short description (80) | blok *Krátky popis* | `sk/listing.md` |
| Full description (4000) | blok *Úplný popis* | `sk/listing.md` |
| App icon (512×512) | `icon-512.png` | |
| Feature graphic (1024×500) | `sk/feature-graphic.jpg` | |
| Video | prázdne (nepovinné) | |
| Phone screenshots | `sk/1-home.jpg` … `sk/8-stats.jpg` v tomto poradí | |
| 7-inch / 10-inch tablet | prázdne (nepovinné) | |
| Chromebook, Android XR, TV, Wear | prázdne | |

Klikni **Save**.

### F2. Preklady

Na tej istej stránke **Manage translations → Add your own translation text** a zaškrtni:

- **Czech – cs-CZ** → texty a obrázky z `cs/`
- **English (United States) – en-US** → z `en/`
- **English (United Kingdom) – en-GB** → z `en/`
- **Polish – pl-PL** → z `pl/`
- **Hungarian – hu-HU** → z `hu/`
- **German – de-DE** → z `de/`

Potom v hornej časti stránky prepínaj jazyk a pre každý vlož názov, krátky a úplný popis, feature graphic a 8 snímok z jeho priečinka. Ikona je spoločná. **Save** po každom jazyku.

Nepoužívaj automatický preklad od Googlu, máme vlastný.

Voliteľne: ak chceš, aby nemecký zápis videli aj v Rakúsku a Švajčiarsku s inak nastaveným jazykom, pridaj aj **de-AT** a **de-CH** s rovnakým obsahom ako `de/`.

### F3. Vlastné zápisy pre krajiny (nepovinné)

*Store presence → **Custom store listings → Create custom store listing***. Hodí sa, ak chceš v niektorej krajine iný názov alebo obrázky bez ohľadu na jazyk telefónu. Na začiatok to netreba.

### F4. Nastavenia obchodu

*Grow users → Store presence → **Store settings***

| Pole | Hodnota |
|---|---|
| App or game | App |
| Category | **Entertainment** |
| Tags (Manage tags) | *TV shows*, *Movies*, *Streaming*, prípadne *Entertainment* (max. 5) |
| Email address | rovnaký ako `CONTACT_EMAIL` (verejný) |
| Phone number | prázdne |
| Website | `https://kukatko.renak.eu` |
| External marketing | nechaj zapnuté (Google môže appku propagovať mimo Play) |

---

## G. Obsah appky (App content)

*Policy and programs → **App content***. Každú položku otvor, vyplň a **Save**. Kým nie sú všetky hotové, nemôžeš ísť do produkcie.

### G1. Privacy policy
- **Privacy policy URL:** `https://kukatko.renak.eu/about`

### G2. App access
- **All functionality in my app is available without any access restrictions.**
  (Prihlásenie cez Google je voliteľné, všetko funguje aj bez neho.)

### G3. Ads
- **Yes, my app contains ads.** Appka ukazuje reklamy Google AdMob.

### G4. Content rating (hodnotenie obsahu)
1. **Start questionnaire**, e-mail: tvoj kontaktný.
2. **Category:** **All Other App Types** (nie hra, nie sociálna sieť).
3. Odpovede:

| Otázka (zjednodušene) | Odpoveď | Prečo |
|---|---|---|
| Násilie, krv, strach | **No** | appka len ukazuje plagáty a popisy, nič neprehráva |
| Sexualita, nahota | **No** | |
| Vulgárne výrazy | **No** | recenzie sú moderované |
| Drogy, alkohol, tabak | **No** | |
| Hazard, simulované hazardné hry | **No** | |
| Can users interact or exchange content? (používateľský obsah) | **Yes** | používatelia píšu verejné recenzie a zdieľajú playlisty s pozvanými |
| Je obsah moderovaný / dá sa nahlásiť a zablokovať? | **Yes** | tlačidlo nahlásenia + administrácia |
| Shares user's current physical location | **No** | |
| Allows users to purchase digital goods | **Yes**, ak máš Prémium; inak **No** | |
| Is the app a web browser or search engine? | **No** | |

4. **Save → Next → Submit.** Výsledok bude zrejme PEGI 12 / USK 12 / Teen, kvôli recenziám od používateľov.

### G5. Target audience and content
1. **Target age groups:** zaškrtni len **18 and over** (prípadne aj **16–17**).
   Nevyberaj vekové skupiny pod 13, inak by sa na appku vzťahovali prísne pravidlá pre deti (Families Policy).
2. **Appeal to children:** **No**.
3. **Store listing / ads to children:** nie.

### G6. News apps
- **Is your app a news app?** **No**.

### G7. Health apps / Health declaration
- Žiadne zdravotné funkcie → **No** alebo nezaškrtni nič.

### G8. Financial features
- **My app doesn't provide any financial features.**

### G9. Government apps
- **No**.

### G10. Advertising ID
- **Does your app use advertising ID?** → **Yes**.
- Účel: **Advertising or marketing**, **Analytics**, **Fraud prevention, security, and compliance** (všetko robí AdMob).

### G11. Data safety

Na začiatku sú tri všeobecné otázky:

| Otázka | Odpoveď |
|---|---|
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all of the user data collected by your app encrypted in transit? | **Yes** (všetko ide cez HTTPS) |
| Which of the following methods of account creation does your app support? | **OAuth** (Google) |
| Delete account URL | `https://kukatko.renak.eu/profile?del=1` |
| Do you provide a way for users to request that some or all of their data is deleted, without requiring them to delete their account? | **Yes** (recenzie sa dajú zmazať jednotlivo, ostatné na požiadanie e-mailom podľa FAQ v O stránke) |

Potom zaškrtni typy údajov a pri každom vyplň detail:

| Kategória → typ | Collected | Shared | Spracúva sa len dočasne? | Povinné? | Účel |
|---|---|---|---|---|---|
| **Location → Approximate location** (AdMob ju odhaduje z IP adresy) | Yes | Yes | No | Required | Advertising or marketing, Analytics, Fraud prevention |
| **Personal info → Name** (meno z Google, prezývka v playliste) | Yes | No | No | Optional | Account management, App functionality |
| **Personal info → Email address** | Yes | No | No | Optional | Account management |
| **Personal info → Other info** (URL profilovej fotky z Google) | Yes | No | No | Optional | Account management |
| **App activity → App interactions** (sledované, pozreté, hodnotenia; AdMob: interakcie s reklamou) | Yes | Yes | No | Required | App functionality, Personalization, Advertising or marketing, Analytics, Fraud prevention |
| **App activity → Other user-generated content** (recenzie, playlisty a hlasy v nich) | Yes | No | No | Optional | App functionality |
| **App info and performance → Diagnostics** (AdMob) | Yes | Yes | No | Required | Advertising or marketing, Analytics, Fraud prevention |
| **Device or other IDs → Device or other IDs** (náhodné ID zariadenia, token upozornení Firebase, reklamné ID) | Yes | Yes | No | Required | App functionality, Advertising or marketing, Analytics, Fraud prevention |
| **Financial info → Purchase history** (len ak máš zapnuté Prémium) | Yes | No | No | Optional | App functionality |

„Shared“ znamená odovzdané Googlu kvôli reklamám. To, že prezývku a playlist vidia pozvaní ľudia, sa ako zdieľanie neuvádza, lebo to robí sám používateľ. Zdroj pre AdMob: <https://developers.google.com/admob/android/privacy/play-data-disclosure>.

Nezaškrtávaj: presnú polohu, kontakty, fotky a videá, súbory, zvuk, kalendár, SMS, zdravie, finančné údaje okrem histórie nákupov.

Na konci **Next → Save**. Pred odoslaním ti Console ukáže náhľad sekcie, ako ju uvidia ľudia.

### G12. Ostatné položky
Ak sa v zozname objavia ďalšie (*Photo and video permissions*, *Foreground service*, *Full-screen intent*, *Exact alarm*…), appka ich nepoužíva. Odpovedz **No** alebo „nepoužíva sa“.

---

## H. Krajiny a cena

1. *Test and release → **Production*** → záložka **Countries / regions → Add countries / regions**.
2. Začni krajinami, pre ktoré máš preklady a ceny platforiem:
   - Slovensko, Česko, Poľsko, Maďarsko,
   - Nemecko, Rakúsko, Švajčiarsko,
   - Spojené kráľovstvo (prípadne aj Írsko, USA).
3. **Save**. Ďalšie krajiny pridáš kedykoľvek neskôr.

Tie isté krajiny pridaj aj uzavretému testu (časť I), inak ho testeri z inej krajiny neuvidia.

---

## I. Uzavretý test (nový osobný účet)

Google vyžaduje, aby nový osobný účet pred zverejnením otestoval appku s **aspoň 12 testermi počas aspoň 14 dní bez prerušenia**.

1. *Test and release → Testing → **Closed testing*** → **Create track** (alebo použi predvolený *Closed testing – Alpha*).
2. **Countries / regions:** rovnaké ako v časti H.
3. **Testers → Create email list**, názov `Testeri`, pridaj aspoň **12 e-mailov** ľudí s Androidom (účty, ktoré majú v telefóne v Google Play). Odporúčam 15–20, keby niekto vypadol.
4. **Feedback URL or email:** tvoj e-mail.
5. **Releases → Create new release → Add from library** → vyber `<číslo> (2.0.0)` z interného testu. Poznámky k vydaniu ako v D6. **Save → Review → Start rollout to Closed testing.**
6. Prvé vydanie do uzavretého testu prejde **kontrolou Googlu** (zvyčajne hodiny až pár dní).
7. Po schválení skopíruj na záložke Testers odkaz **Join on Android/web** a pošli ho testerom. Každý musí:
   - otvoriť odkaz v telefóne (prihlásený tým e-mailom, ktorý si pridal),
   - kliknúť **Become a tester**,
   - stiahnuť appku z Google Play,
   - **neodhlásiť sa z testu** počas 14 dní.
8. Popros testerov, nech appku pár razy otvoria a napíšu ti pripomienky. Odpovede použiješ v žiadosti v kroku J.
9. Na *Dashboard* uvidíš počítadlo testerov a dní.

Opravy na serveri (údaje, preklady odpovedí, rýchlosť) sa prejavia hneď. Zmena vzhľadu alebo funkcií appky sa k testerom dostane až s novým zostavením.

---

## J. Žiadosť o produkciu a zverejnenie

1. Po 14 dňoch: *Dashboard* → **Apply for production**.
2. Vyplň dotazník o teste. Odpovedaj pravdivo a konkrétne, napríklad:
   - **Ako si získal testerov:** rodina a kamaráti.
   - **Ako bolo jednoduché nájsť testerov:** vlastné slová.
   - **Čo testeri hodnotili:** hľadanie, kde pozerať, odškrtávanie epizód, upozornenia, prihlásenie cez Google.
   - **Akú spätnú väzbu si dostal a čo si zmenil:** konkrétne opravy (aj drobné).
   - **Pre koho je appka a v čom je užitočná:** ľudia, ktorí platia viac streamovacích služieb a chcú vedieť, kde čo pozerať a kedy vyjde nová epizóda.
   - **Koľko inštalácií očakávaš v prvom roku:** reálny odhad.
   - **Je appka pripravená na produkciu:** áno, a čo si overil.
3. Odošli. Odpoveď príde zvyčajne do 7 dní e-mailom.
4. Po schválení: *Test and release → **Production → Create new release → Add from library*** → vyber `<číslo> (2.0.0)`.
5. Poznámky k vydaniu ako v D6, **Next → Save → Go to overview → Send for review**.
   - **Managed publishing** (*Publishing overview*): ak ho zapneš, appka po schválení počká na tvoje kliknutie *Publish*. Hodí sa, ak chceš zverejnenie načasovať.
6. Kontrola Googlu trvá zvyčajne 1–7 dní. Potom je appka verejne v Google Play.

---

## K. Prémium (voliteľné)

Ak chceš predávať Prémium:

1. *Monetize with Play → Products → **Subscriptions → Create subscription***:
   - **Product ID:** `premium` (nedá sa zmeniť; musí sedieť s `PLAY_PRODUCT_ID` v `.env`),
   - **Name:** `Seeno Prémium`.
2. **Add base plan:** ID napr. `mesacne`, **Auto-renewing**, obdobie **1 month**, cena (napr. 1,99 €; Console prepočíta pre ostatné krajiny), **Activate**.
3. Servisný účet a nastavenia servera: `docs/google-prihlasenie-a-platby.md`, časť B (B3 a B4).
4. **License testing** (*Settings → License testing*): pridaj svoj e-mail, aby si mohol skúšať nákup bez platenia.

---

## Ďalšie verzie

1. GitHub → *Actions → Android → Run workflow* z vetvy `main`, **vyplň verziu**, napr. `2.1.0`. Číslo zostavenia nechaj prázdne.
2. Z behu stiahni `seeno-android-release` a v Play Console otvor *Closed testing* (po zverejnení *Production*) → **Create new release** → nahraj `.aab`, vlož poznámky k vydaniu → **Send for review**.

Vzhľad a kód sú priamo v appke, preto novú verziu nahraj po každej zmene obrazoviek. Zmeny údajov na serveri sa prejavia bez nej. **Najprv vždy nasaď server**, až potom appku, aby nová appka nedostala staré údaje.

---

## Kontrolný zoznam

- [ ] `.env`: `SITE_NAME`, `CONTACT_EMAIL`, `TWA_PACKAGE`, `TWA_SHA256` (oba odtlačky)
- [ ] `assetlinks.json` ukazuje `dobree.seeno` a oba odtlačky
- [ ] Účet overený, poplatok zaplatený
- [ ] Appka vytvorená (slovenčina, App, Free)
- [ ] Interný test nahratý, appka otestovaná v telefóne
- [ ] Hlavný zápis + 6 prekladov (texty, feature graphic, 8 snímok)
- [ ] Store settings: Entertainment, e-mail, web
- [ ] App content: Privacy policy, App access, Ads, Content rating, Target audience, News, Health, Financial, Government, Advertising ID, Data safety
- [ ] Krajiny v Production aj v Closed testing
- [ ] Uzavretý test: 12+ testerov, 14 dní
- [ ] Apply for production schválené
- [ ] Production release odoslaný na kontrolu
