import { test } from "node:test";
import assert from "node:assert/strict";
import { buildAliases, canonList, serviceKey } from "../src/lib/provcanon";

const rows = [
  [8, "Netflix"], [1796, "Netflix Standard with Ads"], [9, "Amazon Prime Video"], [2100, "Amazon Prime Video with Ads"],
  [613, "Amazon Prime Video Free with Ads"], [350, "Apple TV"], [2243, "Apple TV Amazon Channel"], [1899, "HBO Max"],
  [1825, "HBO Max Amazon Channel"], [531, "Paramount Plus"], [582, "Paramount+ Amazon Channel"], [2303, "Paramount Plus Premium"],
  [386, "Peacock Premium"], [387, "Peacock Premium Plus"], [1773, "SkyShowtime"], [2241, "Sky Showtime Amazon Channel"],
  [283, "Crunchyroll"], [1968, "Crunchyroll Amazon Channel"], [337, "Disney Plus"], [73, "Tubi TV"], [2079, "Amazon MX Player"],
  [1729, "Crave Amazon Channel"],
].map(([id, name]) => ({ id: id as number, name: name as string, logo_path: null }));

test("serviceKey spája zápisy tej istej služby", () => {
  assert.equal(serviceKey("Disney+").key, serviceKey("Disney Plus").key);
  assert.equal(serviceKey("Max").key, serviceKey("HBO Max").key);
  assert.equal(serviceKey("Apple TV+").key, serviceKey("Apple TV").key);
  assert.equal(serviceKey("Paramount Plus Basic with Ads").key, "paramountplus");
});

test("varianty smerujú na hlavnú platformu", () => {
  const a = buildAliases(rows);
  const to = (id: number) => a.get(id)?.id;
  assert.equal(to(1796), 8);
  assert.equal(to(2100), 9);
  assert.equal(to(613), 9);
  assert.equal(to(2243), 350);
  assert.equal(to(1825), 1899);
  assert.equal(to(582), 531);
  assert.equal(to(2303), 531);
  assert.equal(to(387), 386);
  assert.equal(to(2241), 1773);
  assert.equal(to(1968), 283);
  assert.equal(to(2079), undefined);   // MX Player je iná služba
  assert.equal(to(1729), undefined);   // bez hlavnej platformy ostáva, ako je
  assert.equal(to(8), undefined);
});

test("canonList odstráni duplicity a uprednostní predplatné", () => {
  const a = buildAliases(rows);
  const out = canonList([
    { id: 1796, name: "Netflix Standard with Ads", logo_path: "x", type: "ads" },
    { id: 8, name: "Netflix", logo_path: "n", type: "flatrate" },
    { id: 2243, name: "Apple TV Amazon Channel", logo_path: "y", type: "flatrate" },
  ], a);
  assert.deepEqual(out.map((p) => [p.id, p.name, p.type]), [[8, "Netflix", "flatrate"], [350, "Apple TV", "flatrate"]]);
});
