import { test } from "node:test";
import assert from "node:assert/strict";
import { mapCrew, mapPerson, mapReviews, mapTitle, mapVideos } from "../src/lib/tmdb";
import { genreEquivalents, isTab } from "../src/lib/detail";
import { worthVerdict } from "../src/lib/platform";
import { platformPrice } from "../src/lib/platforms";

test("mapCrew: tvorca seriálu, zlúčené profesie, poradie", () => {
  const crew = mapCrew("tv", {
    created_by: [{ id: 1, name: "Craig Mazin" }, { id: 2, name: "Neil Druckmann" }],
    credits: { crew: [{ id: 1, name: "Craig Mazin", job: "Writer" }, { id: 3, name: "Gustavo Santaolalla", job: "Original Music Composer" }, { id: 4, name: "X", job: "Gaffer" }, { id: 5, name: "P", job: "Producer" }] },
  });
  assert.deepEqual(crew.map((c) => c.name), ["Craig Mazin", "Neil Druckmann", "Gustavo Santaolalla"]);
  assert.deepEqual(crew[0].jobs, ["Creator", "Writer"]);
});

test("mapCrew: film má réžiu a scenár", () => {
  const crew = mapCrew("movie", { credits: { crew: [{ id: 9, name: "Denis Villeneuve", job: "Screenplay" }, { id: 9, name: "Denis Villeneuve", job: "Director" }] } });
  assert.deepEqual(crew, [{ id: 9, name: "Denis Villeneuve", jobs: ["Director", "Screenplay"] }]);
});

test("mapVideos: len YouTube, trailery prvé, bez duplikátov a cudzích jazykov", () => {
  const v = mapVideos({ videos: { results: [
    { site: "YouTube", key: "c", type: "Clip", iso_639_1: "en", name: "Clip" },
    { site: "YouTube", key: "t", type: "Trailer", iso_639_1: "en", official: true, name: "Trailer" },
    { site: "YouTube", key: "t", type: "Trailer", iso_639_1: "en", name: "dup" },
    { site: "Vimeo", key: "v", type: "Trailer", iso_639_1: "en" },
    { site: "YouTube", key: "j", type: "Trailer", iso_639_1: "ja" },
    { site: "YouTube", key: "s", type: "Teaser", iso_639_1: "sk", name: "Teaser SK" },
  ] } }, ["sk"]);
  assert.deepEqual(v.map((x) => x.key), ["t", "s", "c"]);
});

test("mapReviews: krátke vyhodí, dlhé skráti, nebezpečný odkaz zahodí", () => {
  const r = mapReviews({ reviews: { results: [
    { author: "a", content: "short", author_details: { rating: 5 } },
    { author: "b", content: "x ".repeat(1000), url: "javascript:alert(1)", created_at: "2024-01-02T00:00:00Z", author_details: { username: "bob", rating: 9 } },
  ] } });
  assert.equal(r.length, 1);
  assert.equal(r[0].author, "bob");
  assert.equal(r[0].rating, 9);
  assert.equal(r[0].url, null);
  assert.equal(r[0].date, "2024-01-02");
  assert.ok(r[0].body.length <= 1501 && r[0].body.endsWith("…"));
});

test("mapTitle: kolekcia, odporúčania a recenzie", () => {
  const r = mapTitle("movie", { id: 693134, title: "Dune: Part Two", original_title: "Dune: Part Two", belongs_to_collection: { id: 726871, name: "Dune Collection" },
    recommendations: { results: [{ id: 1 }, { id: 2 }] }, reviews: { results: [] } }, ["sk"], ["SK"]);
  assert.deepEqual(r.collection, { id: 726871, name: "Dune Collection" });
  assert.deepEqual(r.recs, [1, 2]);
  assert.deepEqual(r.ext_reviews, []);
  assert.equal(mapTitle("tv", { id: 1, name: "X", belongs_to_collection: { id: 5 } }, ["sk"], ["SK"]).collection, null);
});

test("mapPerson: herec a réžia zvlášť, vystúpenia „Self“ vynechané", () => {
  const p = mapPerson({ id: 1, name: "Greta Gerwig", combined_credits: {
    cast: [{ media_type: "movie", id: 10, title: "Frances Ha", character: "Frances", release_date: "2012-09-01", popularity: 5 },
      { media_type: "tv", id: 11, name: "Talk Show", character: "Self", first_air_date: "2020-01-01", popularity: 50 }],
    crew: [{ media_type: "movie", id: 12, title: "Barbie", job: "Director", release_date: "2023-07-19", popularity: 90 },
      { media_type: "movie", id: 12, title: "Barbie", job: "Screenplay", release_date: "2023-07-19", popularity: 90 }],
  } }, ["sk"]);
  assert.deepEqual(p.credits.map((c) => [c.name, c.job, c.character]), [["Barbie", "Crew", "Director, Screenplay"], ["Frances Ha", "Acting", "Frances"]]);
});

test("genreEquivalents: sci-fi seriálu nájde aj sci-fi film", () => {
  assert.deepEqual(genreEquivalents([10765, 18]).sort((a, b) => a - b), [14, 18, 878, 10765]);
  assert.ok(isTab("cast") && !isTab("x"));
});

test("worthVerdict a ceny", () => {
  assert.equal(worthVerdict(6.99, 30, 8).level, "none");
  const good = worthVerdict(6.99, 14 * 60, 8);
  assert.equal(good.level, "good");
  assert.ok(Math.abs(good.perHour! - 0.4993) < 0.01);
  assert.equal(worthVerdict(6.99, 60, 8).level, "bad");
  assert.equal(worthVerdict(6.99, 90, 8).level, "ok");
  assert.deepEqual(platformPrice("SK", "HBO Max"), { price: 6.99, currency: "EUR", cinema: 8 });
  assert.equal(platformPrice("US", "Netflix"), null);
});

test("catalogQuery: jedna platforma (p) má prednosť pred all", async () => {
  const { catalogQuery } = await import("../src/lib/catalogUrl");
  const base = { kind: "all", sort: "score", genre: null, year: null, runtime: null, score: null, lang: null, all: true, view: "grid" } as const;
  assert.equal(catalogQuery({ ...base, p: 8 }), "?p=8");
  assert.equal(catalogQuery({ ...base, p: 8, genre: "18.35" }), "?genre=18.35&p=8");
  assert.equal(catalogQuery({ ...base, p: null }), "?all=1");
});
