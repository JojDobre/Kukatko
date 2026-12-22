import { test } from "node:test";
import assert from "node:assert/strict";
import { byRelease,  partKey, sagaName, sagaPath, worldFor } from "../src/lib/sagas";
import { cleanCode, newCode } from "../src/lib/playlists";
import { pickWeighted } from "../src/lib/tonight";
import { WORLD_NAMES, WORLDS } from "../src/lib/worlds";

test("sagaName: odstráni slovo kolekcia v rôznych jazykoch", () => {
  for (const s of ["Dune Collection", "Dune (kolekcia)", "Dune - kolekce", "Dune: Collection", "Dune Filmreihe"]) assert.equal(sagaName(s), "Dune");
  assert.equal(sagaName("The Collection"), "The Collection");
  assert.equal(sagaName("Star Wars"), "Star Wars");
});

test("byRelease: podľa dátumu, bez dátumu na koniec roka, neznáme posledné", () => {
  const p = [{ n: 1, date: null, year: null }, { n: 2, date: "2010-05-01", year: 2010 }, { n: 3, date: null, year: 2010 }, { n: 4, date: "1999-01-01", year: 1999 }];
  assert.deepEqual(byRelease(p).map((x) => x.n), [4, 2, 3, 1]);
});

test("worldFor: kolekcia patrí pod svet, len ak tvorí jeho podstatnú časť", () => {
  const w = [new Set(["movie:1", "movie:2", "movie:3", "movie:4", "movie:5", "tv:9"])];
  assert.equal(worldFor(["movie:1", "movie:2"], w), 0);
  assert.equal(worldFor(["movie:1", "movie:2", "movie:99"], w), 0); // nový ohlásený diel
  assert.equal(worldFor(["movie:1"], w), -1);
  assert.equal(worldFor(["movie:1", "movie:8"], w), -1);
});

test("WORLDS: jedinečné kľúče a diely, kľúč sa nedá zameniť s číslom kolekcie", () => {
  assert.equal(new Set(WORLDS.map((w) => w.key)).size, WORLDS.length);
  for (const k of Object.keys(WORLD_NAMES)) assert.ok(WORLDS.some((w) => w.key === k), k);
  for (const w of WORLDS) {
    assert.match(w.key, /^[a-z][a-z0-9-]*$/);
    assert.ok(w.parts.length >= 2);
    assert.equal(new Set(w.parts.map(partKey)).size, w.parts.length, w.key);
  }
});

test("sagaPath: svet podľa kľúča, kolekcia podľa čísla", () => {
  assert.equal(sagaPath({ id: "marvel", world: true, slug: "x" }), "/saga/marvel");
  assert.equal(sagaPath({ id: "10", world: false, slug: "dune" }), "/saga/10-dune");
});

test("kód pozvánky: 8 znakov bez zameniteľných, čistenie vstupu", () => {
  for (let i = 0; i < 50; i++) assert.match(newCode(), /^[A-HJ-NP-Z2-9]{8}$/);
  assert.equal(cleanCode(" k7q2-xm8a "), "K7Q2XM8A");
});

test("pickWeighted: viac hlasov má väčšiu šancu, predošlý tip sa nezopakuje", () => {
  const pool = [{ id: 1, votes: 0 }, { id: 2, votes: 2 }];
  assert.equal(pickWeighted(pool, undefined, () => 0).id, 1);
  assert.equal(pickWeighted(pool, undefined, () => 0.2).id, 2);
  assert.equal(pickWeighted(pool, 2, () => 0.99).id, 1);
  assert.equal(pickWeighted([pool[0]], 1).id, 1);
});
