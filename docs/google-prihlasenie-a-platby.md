# Prihlásenie cez Google a Prémium cez Google Play

Návod, ako zapnúť dve veci, ktoré sú v kóde hotové, ale potrebujú tvoje nastavenia u Google:

1. **Prihlásenie cez Google:** užívateľ má účet a jeho zoznam je na všetkých zariadeniach.
2. **Prémium cez Google Play:** mesačné predplatné 1,99 € bez reklám, ktoré sa platí v Android appke cez Google Play.

Obe veci sú voliteľné. Kým ich nezapneš, Kukátko funguje ako doteraz: bez účtov a bez platieb.

V návode používam doménu `kukatko.renak.eu`. Ak web presunieš na inú doménu, zmeň ju všade, kde sa v návode vyskytuje.

---

## Prehľad: čo kde vybavíš

| Kde | Čo tam spravíš | Pre čo |
|---|---|---|
| [Google Cloud Console](https://console.cloud.google.com) | projekt, prihlasovacia obrazovka, OAuth klient | prihlásenie |
| Google Cloud Console | servisný účet a jeho kľúč | overovanie platieb |
| [Google Play Console](https://play.google.com/console) | appka, predplatné `premium`, oprávnenia, testeri | platby |
| Tvoj PC | Bubblewrap: zostavenie Android appky s platbami | platby |
| VPS: súbor `.env` | kľúče a zapnutie funkcií | oboje |

Odporúčané poradie: najprv **časť A (prihlásenie)**, lebo sa dá vyskúšať hneď na webe. Potom **časť B (platby)**, ktorá potrebuje appku v Google Play.

---

## Časť A: Prihlásenie cez Google

### A1. Projekt v Google Cloud

1. Otvor <https://console.cloud.google.com> a prihlás sa Google účtom, pod ktorým chceš Kukátko spravovať. Ideálne ten istý účet, ktorý máš v Play Console.
2. Hore vľavo klikni na výber projektu, potom **New project**.
3. Názov napr. `Kukatko` a klikni **Create**.
4. Skontroluj, že máš tento projekt hore vybratý. Všetky ďalšie kroky robíš v ňom.

### A2. Prihlasovacia obrazovka (OAuth consent screen)

Toto je okno, ktoré užívateľ uvidí pri „Prihlásiť sa cez Google“.

1. V menu otvor **APIs & Services → OAuth consent screen**. V novšom rozhraní sa to volá **Google Auth Platform → Branding**.
2. Klikni **Get started**, prípadne **Configure**.
3. Vyplň:
   - **App name:** `Kukátko`
   - **User support email:** tvoj e-mail
   - **Audience / User type:** **External**
   - **Contact information:** tvoj e-mail
4. V časti **Branding** doplň:
   - **App logo:** ikona appky (napr. `app/src/app/icon.png`)
   - **Application home page:** `https://kukatko.renak.eu`
   - **Privacy policy link:** `https://kukatko.renak.eu/about`
   - **Authorized domains:** `renak.eu`
5. V časti **Data access / Scopes** pridaj len tieto tri rozsahy. Viac netreba, Kukátko nič iné nečíta.
   - `openid`
   - `.../auth/userinfo.email`
   - `.../auth/userinfo.profile`
6. V časti **Audience** klikni **Publish app**, aby sa mohol prihlásiť ktokoľvek.
   - Kým je appka v režime *Testing*, prihlásia sa len e-maily, ktoré pridáš medzi *Test users*.
   - Pri týchto troch základných rozsahoch Google overenie appky nevyžaduje. Zverejnenie je okamžité.

### A3. OAuth klient (kľúče pre web)

1. Otvor **APIs & Services → Credentials**, v novšom rozhraní **Google Auth Platform → Clients**.
2. Klikni **Create credentials → OAuth client ID**, prípadne **Create client**.
3. **Application type:** **Web application**.
4. **Name:** `Kukatko web`.
5. **Authorized JavaScript origins:** netreba nič.
6. **Authorized redirect URIs:** pridaj presne túto adresu:
   ```
   https://kukatko.renak.eu/api/auth/google/callback
   ```
   Ak chceš skúšať aj lokálne, pridaj aj `http://localhost:3000/api/auth/google/callback`.
7. Klikni **Create**. Zobrazí sa **Client ID** a **Client secret**. Skopíruj si ich.
   - Client secret je tajný: nikam ho nedávaj okrem `.env` na serveri.

### A4. Nastavenie na serveri

1. Na VPS otvor `.env` v priečinku Kukátka a doplň:
   ```env
   GOOGLE_CLIENT_ID=123456789-abc...apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=GOCSPX-...
   ```
2. Skontroluj, že `SITE_URL` je presne `https://kukatko.renak.eu`, bez lomky na konci. Z neho sa skladá adresa návratu z Google a musí sedieť s adresou z kroku A3.
3. Reštartuj web:
   ```bash
   docker compose up -d
   ```

### A5. Vyskúšaj to

1. Otvor `https://kukatko.renak.eu/profile`. Hore má byť karta **„Nie si prihlásený“** s tlačidlom **Prihlásiť sa cez Google**.
2. Klikni naň, vyber účet a potvrď.
3. Vrátiš sa do profilu so správou „Prihlásenie prebehlo“. Karta je tmavá, s tvojím menom, fotkou a počtami.
4. Skús to na druhom zariadení (napr. mobil). Po prihlásení tam uvidíš ten istý zoznam a údaje z mobilu sa k nemu pridajú.

**Keď to nejde:**

| Čo vidíš | Príčina a riešenie |
|---|---|
| Google hlási `redirect_uri_mismatch` | Adresa v A3 nesedí so `SITE_URL`. Musí byť zhodná vrátane `https` a bez lomky na konci. |
| Google hlási `access_denied` alebo „app not verified“ | Appka je v režime *Testing*. Zverejni ju (A2, krok 6) alebo pridaj svoj e-mail medzi *Test users*. |
| Návrat do profilu so správou „Prihlásenie sa nepodarilo“ | Pozri log webu: `docker compose logs web --tail 50`. Najčastejšie je to zlý `GOOGLE_CLIENT_SECRET`. |
| Tlačidlo sa v profile vôbec neukáže | V `.env` chýba `GOOGLE_CLIENT_ID` alebo `GOOGLE_CLIENT_SECRET`, alebo web nebol reštartovaný. |

### Ako prihlásenie funguje (pre istotu)

- Účet má jedno **hlavné zariadenie**, ku ktorému patria všetky údaje: sledované, chcem vidieť, hodnotenia, pozreté epizódy, recenzie, prémium.
- Pri prihlásení na ďalšom zariadení sa jeho údaje **zlúčia** do účtu, rovnako ako pri prenose kódom.
- **Odhlásenie:** údaje ostanú v účte a prehliadač začne s prázdnym zoznamom. Vypnú sa aj push upozornenia v tom prehliadači.
- Ukladáme len **e-mail, meno a profilovú fotku**. Heslo nikdy nevidíme.
- Prenos kódom (QR) funguje ďalej aj bez účtu.

---

## Časť B: Prémium cez Google Play

### Ako to funguje

- Prémium sa **kupuje v Android appke** (tá z Google Play). Platobné okno je klasické okno Google Play. Platí sa kartou alebo čímkoľvek, čo má človek v Google účte.
- Po nákupe appka pošle serveru potvrdenku. Server ju overí priamo u Google a nákup potvrdí. Bez potvrdenia by Google platbu do 3 dní vrátil.
- **Na webe** (počítač, iPhone) sa namiesto platby ukáže tlačidlo **„Kúpiť v appke z Google Play“**. Kto si prémium kúpi v appke a **prihlási sa cez Google**, má ho aj na webe a na ostatných zariadeniach.
- **Worker** každé ráno o 6:25 skontroluje predplatné, ktorým sa blíži koniec. Obnovené predplatné predĺži prémium, zrušené alebo vrátené ho ukončí.
- Po preinštalovaní appky sa zaplatené prémium **obnoví samo**: appka sa opýta Google Play, čo už má užívateľ zaplatené.
- Zrušenie predplatného rieši užívateľ v Google Play. V profile je pri aktívnom prémiu odkaz **Spravovať**.

### Čo musí platiť skôr, než začneš

- Máš **účet v Google Play Console** (jednorazovo 25 $).
- Máš **Android appku** zostavenú cez Bubblewrap (README, časť *Android appka na Google Play*).
- Na predaj predplatného potrebuješ v Play Console vyplnený **platobný profil** (*Setup → Payments profile*), inak sa produkty nedajú aktivovať.

### B1. Zostav appku so zapnutými platbami

Appka je obal okolo webu (Trusted Web Activity). Aby v nej fungovali platby Google Play, musí byť zostavená s podporou Play Billing.

1. Na svojom PC prejdi do priečinka s projektom appky, tam kde je `twa-manifest.json`.
2. Otvor `twa-manifest.json` a doplň (alebo uprav) časť `features`:
   ```json
   "features": {
     "playBilling": {
       "enabled": true
     }
   }
   ```
   Ak appku zakladáš odznova cez `bubblewrap init`, na otázku o **Play Billing** odpovedz **áno**.
3. Zvýš číslo verzie appky:
   ```bash
   bubblewrap update --appVersionName=1.1
   ```
4. Zostav appku:
   ```bash
   bubblewrap build
   ```
5. Nový súbor `app-release-bundle.aab` nahraj do Play Console, aspoň do **interného testu** (*Testing → Internal testing → Create new release*).

Overenie: `twa-manifest.json` musí mať `"startUrl": "/?zdroj=app"` (Bubblewrap ho prevezme z manifestu webu). Podľa toho web spozná, že beží v appke, a ukáže tlačidlo na platbu.

### B2. Vytvor predplatné v Play Console

1. V Play Console otvor svoju appku.
2. **Monetize with Play → Products → Subscriptions**, potom **Create subscription**.
3. Vyplň:
   - **Product ID:** `premium`. Nedá sa neskôr zmeniť. Ak zvolíš iné, napíš ho do `PLAY_PRODUCT_ID` v `.env`.
   - **Name:** `Kukátko bez reklám`
4. Ulož a v predplatnom pridaj **Base plan**:
   - **Base plan ID:** napr. `mesacne`
   - **Type:** **Auto-renewing**
   - **Billing period:** **Monthly** (1 mesiac)
   - **Grace period** nechaj predvolené. Počas neho Kukátko prémium nevypne.
   - **Price:** klikni **Set prices**, zadaj **1,99 EUR** a nechaj Google prepočítať ceny pre ostatné krajiny.
5. Base plan **Activate**, potom aj celé predplatné **Activate**.

Voliteľné: v base plane môžeš pridať **Offer**, napr. 7 dní zadarmo na vyskúšanie. Kukátko to zvládne bez zmeny kódu.

### B3. Servisný účet (aby web vedel overiť platbu)

Web sa musí vedieť opýtať Google, či je nákup pravý. Na to slúži servisný účet, akoby „robot“ s prístupom do Play Console.

**V Google Cloud Console** (ten istý projekt ako v časti A):

1. **APIs & Services → Library**, vyhľadaj **Google Play Android Developer API** a klikni **Enable**.
2. **IAM & Admin → Service accounts → Create service account**.
   - **Name:** `kukatko-play`
   - Krok s rolami (*Grant this service account access*) preskoč. Netreba žiadnu rolu v Cloud.
   - **Done**.
3. Klikni na vytvorený účet, potom kartu **Keys → Add key → Create new key → JSON**. Stiahne sa súbor `kukatko-play-....json`.
   - Toto je tajný kľúč. Neposielaj ho e-mailom a nedávaj na GitHub.
4. Skopíruj si e-mail servisného účtu, napr. `kukatko-play@kukatko.iam.gserviceaccount.com`.

**V Google Play Console:**

5. **Users and permissions → Invite new users**.
6. Zadaj **e-mail servisného účtu** z kroku 4.
7. V **App permissions** pridaj appku Kukátko a zaškrtni:
   - **View app information and download bulk reports (read-only)**
   - **View financial data, orders, and cancellation survey responses**
   - **Manage orders and subscriptions**
8. **Invite user**, potom potvrď.

Pozor: nové oprávnenia servisného účtu môžu začať fungovať až **po niekoľkých hodinách**, výnimočne až po 24 hodinách. Ak overenie hneď nejde, počkaj.

### B4. Nastavenie na serveri

1. Kľúč z kroku B3 preveď na jeden riadok v base64. Na Linuxe alebo Macu:
   ```bash
   base64 -w0 kukatko-play-xxxx.json
   ```
   Na Macu bez `-w0`:
   ```bash
   base64 -i kukatko-play-xxxx.json | tr -d '\n'
   ```
2. Do `.env` doplň:
   ```env
   PREMIUM_ENABLED=true
   PREMIUM_PRICE_LABEL=1,99 €
   PLAY_PRODUCT_ID=premium
   GOOGLE_PLAY_SERVICE_ACCOUNT=ewogICJ0eXBlIjogInNlcnZpY2VfYWNjb3VudCIs...
   TWA_PACKAGE=sk.kukatko.app
   ```
   `TWA_PACKAGE` je *package name* appky z Bubblewrap. Pravdepodobne ho už máš kvôli `assetlinks.json`.
3. Súbor JSON potom zo servera zmaž (`rm kukatko-play-xxxx.json`). V `.env` už je.
4. Reštartuj web aj worker:
   ```bash
   docker compose up -d
   ```
5. V logu workera by sa mala pri štarte objaviť naplánovaná úloha „Predplatné Google Play“:
   ```bash
   docker compose logs worker --tail 30
   ```

`PREMIUM_PRICE_LABEL` sa ukazuje na webe. V appke sa cena načíta priamo z Google Play v mene a cene danej krajiny.

### B5. Testovanie bez skutočného platenia

1. V Play Console otvor **Setup → License testing** (mimo appky, v nastaveniach celého účtu).
2. Pridaj svoj Google účet (ten, ktorý máš v telefóne) a ulož.
3. Ten istý účet pridaj medzi testerov **interného testu** (*Testing → Internal testing → Testers*) a cez odkaz na test si appku nainštaluj.
4. V appke otvor **Profil → Kúpiť Prémium**. Platobné okno ukáže testovaciu kartu („Test card, always approves“). Peniaze sa nestrhávajú.
5. Po nákupe sa v profile objaví **„Prémium je aktívne“** a reklamy zmiznú.
6. Testovacie predplatné sa obnovuje zrýchlene: mesiac trvá **5 minút** a po 6 obnoveniach skončí. Dá sa tak overiť aj ranná kontrola vo workeri.
7. Vyskúšaj aj:
   - **Zrušenie:** Google Play, potom Platby a predplatné, Predplatné, Kukátko, Zrušiť. Prémium platí do konca zaplateného obdobia, potom ho worker ukončí.
   - **Preinštalovanie appky:** po otvorení profilu sa prémium obnoví samo („Prémium obnovené z Google Play“).
   - **Web:** prihlás sa cez Google v appke aj na počítači. Prémium musí byť aktívne aj na webe.

**Keď to nejde:**

| Čo vidíš | Príčina a riešenie |
|---|---|
| V appke je namiesto „Kúpiť Prémium“ text „Kúpiť v appke z Google Play“ | Web nespoznal appku. Appka sa musí otvárať cez `/?zdroj=app` (B1). Skús appku zavrieť a otvoriť znova. |
| Po kliknutí na „Kúpiť Prémium“ sa nič nestane alebo otvorí obchod | Appka nie je zostavená s `playBilling` (B1), alebo je nainštalovaná mimo Google Play. Platby fungujú len v appke stiahnutej z Play (aj z testu). |
| Platobné okno hlási „Item not found“ | Predplatné nie je aktívne (B2), id nesedí s `PLAY_PRODUCT_ID`, alebo appka v Play ešte nie je spracovaná. Po prvom nahratí to môže trvať pár hodín. |
| Platba prejde, ale prémium sa neaktivuje | Server nevie overiť platbu. Pozri `docker compose logs web --tail 50`. Najčastejšie: oprávnenia servisného účtu ešte neplatia (počkaj), API nie je zapnuté (B3, krok 1), alebo je zlý base64 v `GOOGLE_PLAY_SERVICE_ACCOUNT`. Po oprave stačí otvoriť profil v appke, nákup sa načíta znova. |
| Na webe sa pás Prémium vôbec neukáže | Chýba `PREMIUM_ENABLED=true`, `TWA_PACKAGE` alebo `GOOGLE_PLAY_SERVICE_ACCOUNT`. |

---

## Zhrnutie premenných v `.env`

```env
# Prihlásenie cez Google (časť A)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Prémium cez Google Play (časť B)
PREMIUM_ENABLED=true
PREMIUM_PRICE_LABEL=1,99 €
PLAY_PRODUCT_ID=premium
GOOGLE_PLAY_SERVICE_ACCOUNT=   # JSON kľúč servisného účtu v base64
TWA_PACKAGE=sk.kukatko.app     # package name Android appky
TWA_SHA256=                    # odtlačok podpisového kľúča (assetlinks.json)
SITE_URL=https://kukatko.renak.eu
```

## Pravidlá Google, na ktoré treba myslieť

- **Digitálne predplatné v Android appke sa musí platiť cez Google Play.** Preto Kukátko nemá žiadny iný platobný systém. Odkaz na nákup mimo Play by mohol viesť k stiahnutiu appky z obchodu.
- **Poplatok Google:** z predplatného si Google berie **15 %** (pri predplatnom od prvého dňa). Z 1,99 € ti teda ostane približne 1,69 € (pred DPH, ktorú odvádza Google za teba).
- **Zásady ochrany súkromia** (`/about`) musia spomínať prihlásenie cez Google a platby. Text je už doplnený vo všetkých 6 jazykoch.
- V Play Console v časti **App content → Data safety** uveď, že appka zbiera **e-mail a meno** (pri prihlásení, na funkčnosť účtu) a **históriu nákupov** (spracúva Google Play).

## Kde je čo v kóde

| Súbor | Čo robí |
|---|---|
| `app/src/lib/google.ts` | prihlásenie cez Google (OAuth s PKCE), overenie a potvrdenie nákupu cez Google Play Developer API |
| `app/src/lib/account.ts` | účet, prihlásenie a zlúčenie zariadení, počty do karty profilu |
| `app/src/lib/merge.ts` | zlúčenie údajov dvoch zariadení (prihlásenie aj prenos kódom) |
| `app/src/lib/play.ts` | priradenie nákupu zariadeniu, ranná kontrola predplatného |
| `app/src/app/api/auth/…` | `/api/auth/google` (začiatok), `/callback` (návrat), `/api/auth/logout` |
| `app/src/app/api/premium/play/route.ts` | príjem potvrdenky z appky |
| `app/src/components/profile/PlayPremium.tsx` | tlačidlo nákupu v appke (Digital Goods API + Payment Request) |
| `app/db/schema.sql` | tabuľky `accounts`, `account_logins`, stĺpce `devices.play_token` a `play_product` |
