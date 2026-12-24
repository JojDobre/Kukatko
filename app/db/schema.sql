-- Seeno: databázová schéma (verzia 2: filmy + seriály, viac jazykov a regiónov).
-- Dá sa spustiť opakovane, všetko je IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS titles (
  id              serial PRIMARY KEY,
  kind            text    NOT NULL CHECK (kind IN ('tv', 'movie')),
  tmdb_id         integer NOT NULL,
  original_name   text    NOT NULL,
  original_language text,
  -- Preklady podľa jazyka: {"sk": {"name", "overview", "tagline", "slug"}, "cs": {...}}
  i18n            jsonb   NOT NULL DEFAULT '{}',
  poster_path     text,
  backdrop_path   text,
  release_date    date,                           -- prvé vysielanie / premiéra filmu
  year            integer,
  status          text,
  genre_ids       integer[] NOT NULL DEFAULT '{}',
  seasons         integer,
  episodes        integer,
  runtime         integer,                        -- minúty (film) / priemerná dĺžka epizódy
  creators        text[]  NOT NULL DEFAULT '{}',  -- tvorcovia seriálu / režiséri filmu
  "cast"          jsonb   NOT NULL DEFAULT '[]',  -- [{id, name, character, profile_path}]
  -- Platformy podľa regiónu: {"SK": [{id, name, logo_path, type}], "CZ": [...]}
  providers       jsonb   NOT NULL DEFAULT '{}',
  provider_keys   text[]  NOT NULL DEFAULT '{}',  -- ["SK:8", "CZ:8"] na rýchle filtrovanie
  regions         text[]  NOT NULL DEFAULT '{}',  -- regióny, kde je titul na nejakej platforme
  watch_links     jsonb   NOT NULL DEFAULT '{}',  -- {"SK": "https://..."}
  trailers        jsonb   NOT NULL DEFAULT '{}',  -- {"sk": "youtubeKey", "en": "..."}
  next_ep         jsonb,                          -- {season, episode, name, air_date}
  next_air_date   date,
  last_ep         jsonb,
  popularity      real    NOT NULL DEFAULT 0,
  tmdb_rating     real,
  tmdb_votes      integer NOT NULL DEFAULT 0,
  imdb_id         text,
  imdb_rating     real,
  imdb_votes      integer,
  rt_rating       integer,
  omdb_checked_at timestamptz,
  user_avg        real,
  user_count      integer NOT NULL DEFAULT 0,
  synced_at       timestamptz NOT NULL DEFAULT now(),
  seasons_synced_at timestamptz,                  -- kedy sme naposledy stiahli všetky epizódy
  score integer GENERATED ALWAYS AS (
    round(
      ( coalesce(CASE WHEN tmdb_votes >= 20 THEN tmdb_rating * 10 END, 0)
      + coalesce(imdb_rating * 10, 0)
      + coalesce(rt_rating, 0)
      + coalesce(CASE WHEN user_count >= 5 THEN user_avg * 10 END, 0)
      ) / nullif(
        (CASE WHEN tmdb_votes >= 20 AND tmdb_rating IS NOT NULL THEN 1 ELSE 0 END)
      + (CASE WHEN imdb_rating IS NOT NULL THEN 1 ELSE 0 END)
      + (CASE WHEN rt_rating IS NOT NULL THEN 1 ELSE 0 END)
      + (CASE WHEN user_count >= 5 AND user_avg IS NOT NULL THEN 1 ELSE 0 END), 0)
    )::integer
  ) STORED,
  UNIQUE (kind, tmdb_id)
);

CREATE INDEX IF NOT EXISTS titles_score_idx      ON titles (kind, score DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS titles_popularity_idx ON titles (kind, popularity DESC);
CREATE INDEX IF NOT EXISTS titles_next_air_idx   ON titles (next_air_date);
CREATE INDEX IF NOT EXISTS titles_pkeys_idx      ON titles USING gin (provider_keys);
CREATE INDEX IF NOT EXISTS titles_regions_idx    ON titles USING gin (regions);
CREATE INDEX IF NOT EXISTS titles_genres_idx     ON titles USING gin (genre_ids);

-- História dostupnosti: kedy sa titul objavil na platforme a kedy z nej zmizol.
CREATE TABLE IF NOT EXISTS availability (
  title_id    integer NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  region      text    NOT NULL,
  provider_id integer NOT NULL,
  first_seen  timestamptz NOT NULL DEFAULT now(),
  last_seen   timestamptz NOT NULL DEFAULT now(),
  removed_at  timestamptz,
  initial     boolean NOT NULL DEFAULT false,      -- videné pri prvom stiahnutí titulu (nie je to novinka)
  PRIMARY KEY (title_id, region, provider_id)
);
CREATE INDEX IF NOT EXISTS availability_new_idx     ON availability (region, first_seen DESC) WHERE NOT initial;
CREATE INDEX IF NOT EXISTS availability_removed_idx ON availability (region, removed_at DESC) WHERE removed_at IS NOT NULL;

-- Názvy platforiem a ich logá.
CREATE TABLE IF NOT EXISTS providers (
  id        integer PRIMARY KEY,
  name      text NOT NULL,
  logo_path text,
  slug      text NOT NULL
);

-- Názvy žánrov v jednotlivých jazykoch.
CREATE TABLE IF NOT EXISTS genres (
  kind text    NOT NULL,
  id   integer NOT NULL,
  lang text    NOT NULL,
  name text    NOT NULL,
  PRIMARY KEY (kind, id, lang)
);

-- Epizódy seriálov (aktuálna sezóna všetkých pokračujúcich, všetky sezóny sledovaných).
CREATE TABLE IF NOT EXISTS episodes (
  title_id integer NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  season   integer NOT NULL,
  episode  integer NOT NULL,
  air_date date,
  runtime  integer,
  names    jsonb NOT NULL DEFAULT '{}',            -- {"sk": "…", "en": "…"}
  PRIMARY KEY (title_id, season, episode)
);

-- Herci a tvorcovia (načítajú sa z TMDB pri prvej návšteve stránky a cachujú sa).
CREATE TABLE IF NOT EXISTS people (
  id           integer PRIMARY KEY,               -- TMDB id
  name         text NOT NULL,
  slug         text NOT NULL,
  profile_path text,
  birthday     date,
  deathday     date,
  birthplace   text,
  known_for    text,
  bio          jsonb NOT NULL DEFAULT '{}',        -- {"sk": "…", "en": "…"}
  credits      jsonb NOT NULL DEFAULT '[]',        -- [{kind, tmdb_id, name, character, year, poster_path, popularity}]
  popularity   real NOT NULL DEFAULT 0,
  synced_at    timestamptz NOT NULL DEFAULT now()
);

-- Anonymné zariadenia (bez registrácie). Identifikuje ich cookie.
CREATE TABLE IF NOT EXISTS devices (
  id            uuid PRIMARY KEY,
  lang          text NOT NULL DEFAULT 'sk',
  region        text NOT NULL DEFAULT 'SK',
  prefs         jsonb NOT NULL DEFAULT '{"episodes": true, "seasons": true, "availability": true, "reminder": true}',
  premium_until timestamptz,
  stripe_customer text,
  stripe_subscription text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_seen     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS follows (
  device_id  uuid    NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  title_id   integer NOT NULL REFERENCES titles(id)  ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (device_id, title_id)
);
CREATE INDEX IF NOT EXISTS follows_title_idx ON follows (title_id);

CREATE TABLE IF NOT EXISTS ratings (
  device_id  uuid     NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  title_id   integer  NOT NULL REFERENCES titles(id)  ON DELETE CASCADE,
  value      smallint NOT NULL CHECK (value BETWEEN 1 AND 10),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (device_id, title_id)
);

-- Pozreté epizódy.
CREATE TABLE IF NOT EXISTS watched (
  device_id  uuid    NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  title_id   integer NOT NULL REFERENCES titles(id)  ON DELETE CASCADE,
  season     integer NOT NULL,
  episode    integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (device_id, title_id, season, episode)
);

-- Recenzie od užívateľov.
CREATE TABLE IF NOT EXISTS reviews (
  id         serial PRIMARY KEY,
  device_id  uuid    NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  title_id   integer NOT NULL REFERENCES titles(id)  ON DELETE CASCADE,
  lang       text    NOT NULL,
  nickname   text,
  body       text    NOT NULL,
  status     text    NOT NULL DEFAULT 'visible' CHECK (status IN ('visible', 'pending', 'hidden')),
  reports    integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (device_id, title_id)
);
CREATE INDEX IF NOT EXISTS reviews_title_idx ON reviews (title_id, created_at DESC) WHERE status = 'visible';

CREATE TABLE IF NOT EXISTS review_reports (
  review_id integer NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  device_id uuid    NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (review_id, device_id)
);

-- Krátke kódy na prenos sledovaných titulov na iné zariadenie.
CREATE TABLE IF NOT EXISTS transfer_codes (
  code       text PRIMARY KEY,
  device_id  uuid NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  endpoint   text PRIMARY KEY,
  device_id  uuid NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  p256dh     text NOT NULL,
  auth       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS push_device_idx ON push_subscriptions (device_id);

-- Aby nikto nedostal to isté upozornenie dvakrát.
CREATE TABLE IF NOT EXISTS notifications_sent (
  device_id uuid    NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  title_id  integer NOT NULL REFERENCES titles(id)  ON DELETE CASCADE,
  key       text    NOT NULL,
  sent_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (device_id, title_id, key)
);

-- Kliky na „Kde pozerať“ (štatistika pre affiliate).
CREATE TABLE IF NOT EXISTS clicks (
  day         date    NOT NULL,
  title_id    integer NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  provider_id integer NOT NULL,
  region      text    NOT NULL,
  count       integer NOT NULL DEFAULT 0,
  PRIMARY KEY (day, title_id, provider_id, region)
);

-- Malé úložisko stavu robota (denný limit OMDb, čas poslednej synchronizácie…).
CREATE TABLE IF NOT EXISTS kv (
  key        text PRIMARY KEY,
  value      jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ===== Verzia 3 =====
-- Platformy, ktoré má zariadenie (kvôli upozorneniam „Chcem vidieť“ a „Pozerajte spolu“): {"SK": [8, 337]}
ALTER TABLE devices ADD COLUMN IF NOT EXISTS platforms  jsonb NOT NULL DEFAULT '{}';
-- Tajný kľúč pre odkaz na kalendár v telefóne (iCal).
ALTER TABLE devices ADD COLUMN IF NOT EXISTS ical_token text UNIQUE;
-- Dĺžka epizódy/filmu na štatistiky (pre filmy ukladáme pozretie ako season = 0, episode = 0).

-- Zoznam „Chcem vidieť“.
CREATE TABLE IF NOT EXISTS want (
  device_id  uuid    NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  title_id   integer NOT NULL REFERENCES titles(id)  ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (device_id, title_id)
);
CREATE INDEX IF NOT EXISTS want_title_idx ON want (title_id);

-- „Nezaujíma ma“: tituly, ktoré sa nemajú ukazovať v odporúčaniach.
CREATE TABLE IF NOT EXISTS hidden (
  device_id  uuid    NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  title_id   integer NOT NULL REFERENCES titles(id)  ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (device_id, title_id)
);

-- „Pozerajte spolu“: kód, ktorý spojí dve zariadenia.
CREATE TABLE IF NOT EXISTS pair_codes (
  code       text PRIMARY KEY,
  device_a   uuid NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  device_b   uuid REFERENCES devices(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

-- Odporúčané (predané) reklamné boxy, spravujú sa v administrácii.
CREATE TABLE IF NOT EXISTS promos (
  id          serial PRIMARY KEY,
  label       text NOT NULL,                       -- interný názov (napr. „Netflix december“)
  title_id    integer REFERENCES titles(id) ON DELETE SET NULL,
  headline    text NOT NULL,
  body        text,
  image_url   text,
  url         text NOT NULL,
  langs       text[] NOT NULL DEFAULT '{}',          -- prázdne = všetky jazyky
  starts_at   date NOT NULL DEFAULT current_date,
  ends_at     date NOT NULL DEFAULT (current_date + 30),
  active      boolean NOT NULL DEFAULT true,
  impressions integer NOT NULL DEFAULT 0,
  clicks      integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ===== Verzia 4: epizódy =====
ALTER TABLE episodes ADD COLUMN IF NOT EXISTS overviews   jsonb NOT NULL DEFAULT '{}';   -- {"sk": "…", "en": "…"}
ALTER TABLE episodes ADD COLUMN IF NOT EXISTS still_path  text;
ALTER TABLE episodes ADD COLUMN IF NOT EXISTS tmdb_rating real;
ALTER TABLE episodes ADD COLUMN IF NOT EXISTS tmdb_votes  integer NOT NULL DEFAULT 0;
ALTER TABLE episodes ADD COLUMN IF NOT EXISTS directors   text[] NOT NULL DEFAULT '{}';
ALTER TABLE episodes ADD COLUMN IF NOT EXISTS writers     text[] NOT NULL DEFAULT '{}';
ALTER TABLE episodes ADD COLUMN IF NOT EXISTS guests      jsonb NOT NULL DEFAULT '[]';   -- [{id, name, character, profile_path}]
ALTER TABLE episodes ADD COLUMN IF NOT EXISTS user_avg    real;
ALTER TABLE episodes ADD COLUMN IF NOT EXISTS user_count  integer NOT NULL DEFAULT 0;

-- Hodnotenia jednotlivých epizód.
CREATE TABLE IF NOT EXISTS episode_ratings (
  device_id  uuid     NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  title_id   integer  NOT NULL,
  season     integer  NOT NULL,
  episode    integer  NOT NULL,
  value      smallint NOT NULL CHECK (value BETWEEN 1 AND 10),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (device_id, title_id, season, episode),
  FOREIGN KEY (title_id, season, episode) REFERENCES episodes(title_id, season, episode) ON DELETE CASCADE
);

-- Recenzie epizód: rovnaká tabuľka ako recenzie titulov, season/episode = 0 znamená celý titul.
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS season  integer NOT NULL DEFAULT 0;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS episode integer NOT NULL DEFAULT 0;
ALTER TABLE reviews DROP CONSTRAINT IF EXISTS reviews_device_id_title_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS reviews_unique_idx ON reviews (device_id, title_id, season, episode);
DROP INDEX IF EXISTS reviews_title_idx;
CREATE INDEX IF NOT EXISTS reviews_target_idx ON reviews (title_id, season, episode, created_at DESC) WHERE status = 'visible';

-- v5: TV program (XMLTV) spárovaný s titulmi
CREATE TABLE IF NOT EXISTS tv_channels (
  region     text NOT NULL,
  id         text NOT NULL,
  name       text NOT NULL,
  icon       text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (region, id)
);
CREATE TABLE IF NOT EXISTS tv_airings (
  id         bigserial PRIMARY KEY,
  region     text NOT NULL,
  channel_id text NOT NULL,
  starts_at  timestamptz NOT NULL,
  ends_at    timestamptz,
  title      text NOT NULL,
  sub_title  text,
  year       int,
  category   text,
  season     int,
  episode    int,
  norm       text NOT NULL,
  title_id   int REFERENCES titles(id) ON DELETE SET NULL,
  UNIQUE (region, channel_id, starts_at)
);
CREATE INDEX IF NOT EXISTS tv_airings_time_idx ON tv_airings (region, starts_at);
CREATE INDEX IF NOT EXISTS tv_airings_title_idx ON tv_airings (title_id, starts_at) WHERE title_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS tv_airings_norm_idx ON tv_airings (norm) WHERE title_id IS NULL;
-- Výsledok párovania názvu z TV na titul (aj neúspešný, aby sme sa TMDB nepýtali stále dookola).
CREATE TABLE IF NOT EXISTS tv_matches (
  norm       text NOT NULL,
  year       int NOT NULL DEFAULT 0,
  title_id   int REFERENCES titles(id) ON DELETE CASCADE,
  checked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (norm, year)
);

-- v6: história rebríčkov (pohyb v poradí) a popularity (trendy podľa rastu záujmu)
CREATE TABLE IF NOT EXISTS chart_ranks (
  region   text NOT NULL,
  chart    text NOT NULL,
  day      date NOT NULL,
  title_id int  NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  rank     int  NOT NULL,
  PRIMARY KEY (region, chart, day, title_id)
);
CREATE INDEX IF NOT EXISTS chart_ranks_day_idx ON chart_ranks (region, chart, day, rank);
CREATE TABLE IF NOT EXISTS title_pop (
  day        date NOT NULL,
  title_id   int  NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  popularity real NOT NULL,
  PRIMARY KEY (day, title_id)
);

-- v7: účty cez Google. Účet má jedno „hlavné“ zariadenie, na ktorom visia všetky údaje.
-- Pri prihlásení na ďalšom zariadení sa jeho údaje zlúčia do hlavného (ako pri prenose kódom).
CREATE TABLE IF NOT EXISTS accounts (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  google_sub text NOT NULL UNIQUE,
  email      text,
  name       text,
  picture    text,
  device_id  uuid UNIQUE REFERENCES devices(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_login timestamptz NOT NULL DEFAULT now()
);
-- Prihlásené prehliadače účtu (len kvôli údaju „synchronizované na N zariadeniach“).
CREATE TABLE IF NOT EXISTS account_logins (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  browser    uuid NOT NULL,
  last_seen  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, browser)
);
-- Prémium cez Google Play (predplatné v Android appke).
ALTER TABLE devices ADD COLUMN IF NOT EXISTS play_token text;
ALTER TABLE devices ADD COLUMN IF NOT EXISTS play_product text;
CREATE UNIQUE INDEX IF NOT EXISTS devices_play_token_idx ON devices (play_token) WHERE play_token IS NOT NULL;

-- v8: nové detaily titulov (karty Prehľad / Herci / Recenzie / Súvisiace), obľúbené.
ALTER TABLE titles ADD COLUMN IF NOT EXISTS crew        jsonb NOT NULL DEFAULT '[]';  -- [{id, name, jobs: ["Director", "Writer"]}]
ALTER TABLE titles ADD COLUMN IF NOT EXISTS videos      jsonb NOT NULL DEFAULT '[]';  -- [{key, name, type, lang}] z YouTube
ALTER TABLE titles ADD COLUMN IF NOT EXISTS collection  jsonb;                        -- {id, name, parts: [{tmdb_id, name, release_date, poster_path}]}
ALTER TABLE titles ADD COLUMN IF NOT EXISTS ext_reviews jsonb NOT NULL DEFAULT '[]';  -- recenzie z TMDB: [{author, rating, body, url, date, lang}]
ALTER TABLE titles ADD COLUMN IF NOT EXISTS recs        integer[] NOT NULL DEFAULT '{}'; -- TMDB odporúčania (tmdb_id rovnakého druhu)
CREATE INDEX IF NOT EXISTS titles_collection_idx ON titles (((collection->>'id')::int)) WHERE collection IS NOT NULL;
CREATE INDEX IF NOT EXISTS titles_creators_idx ON titles USING gin (creators);

-- Obľúbené tituly (srdiečko v detaile).
CREATE TABLE IF NOT EXISTS favorites (
  device_id  uuid    NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  title_id   integer NOT NULL REFERENCES titles(id)  ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (device_id, title_id)
);

-- v9: rýchlosť pri veľkom katalógu.
-- Epizódy podľa dátumu (kalendár, „tento týždeň“, nové epizódy na platforme).
CREATE INDEX IF NOT EXISTS episodes_air_idx ON episodes (air_date) WHERE season > 0;
-- Hľadanie titulov podľa herca (karta Herci: „Kde ich ešte poznáš“).
CREATE INDEX IF NOT EXISTS titles_cast_idx ON titles USING gin ("cast" jsonb_path_ops);
-- Fulltextové hľadanie: názvy vo všetkých jazykoch + herci v jednom stĺpci s trigramovým indexom.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
ALTER TABLE titles ADD COLUMN IF NOT EXISTS search_names text GENERATED ALWAYS AS (
  lower(original_name || ' ' || jsonb_path_query_array(i18n, '$.*.name')::text)
) STORED;
ALTER TABLE titles ADD COLUMN IF NOT EXISTS search_cast text GENERATED ALWAYS AS (
  lower(jsonb_path_query_array("cast", '$[*].name')::text)
) STORED;
CREATE INDEX IF NOT EXISTS titles_search_names_idx ON titles USING gin (search_names gin_trgm_ops);
CREATE INDEX IF NOT EXISTS titles_search_cast_idx ON titles USING gin (search_cast gin_trgm_ops);

-- v10: reklamy. Kde sa odporúčaný box zobrazí: tile = dlaždica na Domove,
-- sheet = panel zospodu pri prechode medzi stránkami, poster = sponzorovaný plagát v katalógu.
ALTER TABLE promos ADD COLUMN IF NOT EXISTS placement text NOT NULL DEFAULT 'tile';

-- v11: série, zdieľané playlisty a zberateľský album.
-- Séria = veľký svet (lib/worlds.ts, id = kľúč) alebo filmová kolekcia z TMDB (id = číslo). Prepočítava robot.
CREATE TABLE IF NOT EXISTS sagas (
  id         text PRIMARY KEY,
  world      boolean NOT NULL DEFAULT false,
  name       text NOT NULL,
  names      jsonb NOT NULL DEFAULT '{}',         -- {"sk": "…"} z TMDB
  slug       text NOT NULL,
  parts      jsonb NOT NULL,                      -- [{kind, tmdb_id, name, date, year, poster_path}] v poradí podľa deja (kolekcia: podľa vydania)
  keys       text[] NOT NULL,                     -- ["movie:11", "tv:4194"] na vyhľadanie série podľa titulu
  search     text NOT NULL DEFAULT '',
  popularity real NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sagas_keys_idx ON sagas USING gin (keys);
CREATE INDEX IF NOT EXISTS sagas_pop_idx  ON sagas (popularity DESC);

-- Zdieľané playlisty. Pozvánka = code; vlastník je člen s rolou owner.
CREATE TABLE IF NOT EXISTS playlists (
  id          serial PRIMARY KEY,
  code        text NOT NULL UNIQUE,
  name        text NOT NULL,
  members_add boolean NOT NULL DEFAULT true,      -- môžu pridávať aj ostatní členovia?
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
-- device_id je prihlasovací údaj, von (do prehliadača iných členov) ide vždy len id člena.
CREATE TABLE IF NOT EXISTS playlist_members (
  id          serial PRIMARY KEY,
  playlist_id integer NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  device_id   uuid    NOT NULL REFERENCES devices(id)   ON DELETE CASCADE,
  role        text    NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
  name        text    NOT NULL,
  joined_at   timestamptz NOT NULL DEFAULT now(),
  notified_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (playlist_id, device_id)
);
CREATE INDEX IF NOT EXISTS playlist_members_device_idx ON playlist_members (device_id);
CREATE TABLE IF NOT EXISTS playlist_items (
  playlist_id integer NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  title_id    integer NOT NULL REFERENCES titles(id)    ON DELETE CASCADE,
  added_by    integer REFERENCES playlist_members(id)   ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (playlist_id, title_id)
);
CREATE TABLE IF NOT EXISTS playlist_votes (
  playlist_id integer NOT NULL,
  title_id    integer NOT NULL,
  member_id   integer NOT NULL REFERENCES playlist_members(id) ON DELETE CASCADE,
  PRIMARY KEY (playlist_id, title_id, member_id),
  FOREIGN KEY (playlist_id, title_id) REFERENCES playlist_items(playlist_id, title_id) ON DELETE CASCADE
);

-- Zberateľský album: vzácnosť karty počíta robot z hlasov na IMDb a TMDB (lib/album.ts).
ALTER TABLE titles ADD COLUMN IF NOT EXISTS rarity text;   -- common | uncommon | rare | legendary | premiere
CREATE INDEX IF NOT EXISTS titles_rarity_idx ON titles (rarity) WHERE rarity = 'legendary';
CREATE TABLE IF NOT EXISTS album_cards (
  device_id uuid    NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  title_id  integer NOT NULL REFERENCES titles(id)  ON DELETE CASCADE,
  earned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (device_id, title_id)
);

-- v12: štíhly index pre katalóg, rebríčky a počty. Databáza číta len jeho pár MB namiesto celej tabuľky titulov
-- (na pomalom disku rozdiel sekúnd). Funguje naplno po VACUUM, ten robí robot po štarte a po nočnej synchronizácii.
CREATE INDEX IF NOT EXISTS titles_slim_idx ON titles (kind, id)
  INCLUDE (score, popularity, tmdb_votes, imdb_votes, tmdb_rating, imdb_rating, rt_rating, year, runtime, release_date, next_air_date, original_language, regions, genre_ids);
