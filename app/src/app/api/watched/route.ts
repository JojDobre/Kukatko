import { sql } from "@/lib/db";
import { bad, handler } from "@/lib/api";
import { cookies } from "next/headers";
import { todayISO } from "@/lib/format";
import { newCardFor } from "@/lib/album";
import { DEFAULT_LANG, isLang } from "@/lib/locales";

/** Odpoveď po zmene: ak tým užívateľ titul dopozeral, aj nová karta do albumu. */
async function done(dev: string, titleId: number) {
  const l = (await cookies()).get("lang")?.value;
  return { ok: true, card: await newCardFor(dev, titleId, isLang(l) ? l : DEFAULT_LANG).catch(() => null) };
}

/** Označí epizódu (alebo celú sezónu, ak chýba episode; celý seriál pri all: true) ako pozretú. */
export const POST = handler(async (dev, b) => {
  if (b?.all === true) {
    const id = Number(b?.titleId);
    if (!Number.isInteger(id) || id <= 0) throw bad("Neplatný titul");
    if (b?.on) await sql`INSERT INTO watched (device_id, title_id, season, episode)
      SELECT ${dev}, title_id, season, episode FROM episodes WHERE title_id = ${id} AND season > 0 AND air_date <= ${todayISO()}
      ON CONFLICT DO NOTHING`;
    else await sql`DELETE FROM watched WHERE device_id = ${dev} AND title_id = ${id} AND season > 0`;
    return done(dev, id);
  }
  const titleId = Number(b?.titleId), season = Number(b?.season);
  const episode = b?.episode == null ? null : Number(b.episode);
  if (!Number.isInteger(titleId) || !Number.isInteger(season) || (episode !== null && !Number.isInteger(episode))) throw bad("Neplatná epizóda");
  // Film: pozretie ukladáme ako season = 0, episode = 0.
  if (season === 0) {
    if (b?.on) await sql`INSERT INTO watched (device_id, title_id, season, episode) SELECT ${dev}, id, 0, 0 FROM titles WHERE id = ${titleId} AND kind = 'movie' ON CONFLICT DO NOTHING`;
    else await sql`DELETE FROM watched WHERE device_id = ${dev} AND title_id = ${titleId} AND season = 0`;
    return done(dev, titleId);
  }
  const where = sql`title_id = ${titleId} AND season = ${season} ${episode !== null ? sql`AND episode = ${episode}` : sql``}`;
  if (b?.on) {
    await sql`INSERT INTO watched (device_id, title_id, season, episode)
      SELECT ${dev}, title_id, season, episode FROM episodes WHERE ${where} AND air_date <= ${todayISO()}
      ON CONFLICT DO NOTHING`;
  } else {
    await sql`DELETE FROM watched WHERE device_id = ${dev} AND ${where}`;
  }
  return done(dev, titleId);
});
