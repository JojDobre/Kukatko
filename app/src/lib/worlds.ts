import type { Kind } from "./tmdb";

/**
 * Veľké svety, kde sa miešajú filmy so seriálmi. Poradie v zozname = poradie podľa DEJA
 * (podľa vydania si ho appka zoradí sama). Bežné filmové série (kolekcie) dopĺňa TMDB, tu nie sú.
 * m = film, t = seriál, číslo je TMDB id. Názov a rok slúžia na kontrolu a ako náhrada, kým titul nie je v katalógu.
 */
export type WorldPart = { kind: Kind; tmdb_id: number; name: string; year: number };
export type World = { key: string; name: string; parts: WorldPart[] };

const m = (tmdb_id: number, name: string, year: number): WorldPart => ({ kind: "movie", tmdb_id, name, year });
const t = (tmdb_id: number, name: string, year: number): WorldPart => ({ kind: "tv", tmdb_id, name, year });

export const WORLDS: World[] = [
  { key: "marvel", name: "Marvel Cinematic Universe", parts: [
    m(1771, "Captain America: The First Avenger", 2011), m(299537, "Captain Marvel", 2019), m(1726, "Iron Man", 2008), m(10138, "Iron Man 2", 2010),
    m(1724, "The Incredible Hulk", 2008), m(10195, "Thor", 2011), m(24428, "The Avengers", 2012), m(76338, "Thor: The Dark World", 2013),
    m(68721, "Iron Man 3", 2013), m(100402, "Captain America: The Winter Soldier", 2014), m(118340, "Guardians of the Galaxy", 2014),
    m(283995, "Guardians of the Galaxy Vol. 2", 2017), t(61889, "Daredevil", 2015), t(38472, "Jessica Jones", 2015), m(99861, "Avengers: Age of Ultron", 2015),
    m(102899, "Ant-Man", 2015), t(62126, "Luke Cage", 2016), t(62127, "Iron Fist", 2017), t(62285, "The Defenders", 2017),
    m(271110, "Captain America: Civil War", 2016), m(497698, "Black Widow", 2021), m(284054, "Black Panther", 2018),
    m(315635, "Spider-Man: Homecoming", 2017), t(67178, "The Punisher", 2017), m(284052, "Doctor Strange", 2016), m(284053, "Thor: Ragnarok", 2017),
    m(363088, "Ant-Man and the Wasp", 2018), m(299536, "Avengers: Infinity War", 2018), m(299534, "Avengers: Endgame", 2019), t(84958, "Loki", 2021),
    t(91363, "What If...?", 2021), t(85271, "WandaVision", 2021), m(566525, "Shang-Chi and the Legend of the Ten Rings", 2021),
    t(88396, "The Falcon and the Winter Soldier", 2021), m(429617, "Spider-Man: Far From Home", 2019), m(524434, "Eternals", 2021),
    m(634649, "Spider-Man: No Way Home", 2021), m(453395, "Doctor Strange in the Multiverse of Madness", 2022), t(88329, "Hawkeye", 2021),
    t(92749, "Moon Knight", 2022), m(505642, "Black Panther: Wakanda Forever", 2022), t(122226, "Echo", 2024), t(92783, "She-Hulk: Attorney at Law", 2022),
    t(92782, "Ms. Marvel", 2022), m(616037, "Thor: Love and Thunder", 2022), t(114471, "Ironheart", 2025), m(894205, "Werewolf by Night", 2022),
    m(774752, "The Guardians of the Galaxy Holiday Special", 2022), m(640146, "Ant-Man and the Wasp: Quantumania", 2023),
    m(447365, "Guardians of the Galaxy Vol. 3", 2023), t(114472, "Secret Invasion", 2023), m(609681, "The Marvels", 2023),
    m(533535, "Deadpool & Wolverine", 2024), t(138501, "Agatha All Along", 2024), t(202555, "Daredevil: Born Again", 2025),
    m(822119, "Captain America: Brave New World", 2025), m(986056, "Thunderbolts*", 2025), m(617126, "The Fantastic Four: First Steps", 2025),
    t(198178, "Wonder Man", 2026), m(969681, "Spider-Man: Brand New Day", 2026), m(1003596, "Avengers: Doomsday", 2026),
  ] },
  { key: "star-wars", name: "Star Wars", parts: [
    t(114479, "The Acolyte", 2024), m(1893, "Star Wars: Episode I - The Phantom Menace", 1999), m(1894, "Star Wars: Episode II - Attack of the Clones", 2002),
    m(12180, "Star Wars: The Clone Wars", 2008), t(4194, "Star Wars: The Clone Wars", 2008), t(203085, "Star Wars: Tales of the Jedi", 2022),
    m(1895, "Star Wars: Episode III - Revenge of the Sith", 2005), t(105971, "Star Wars: The Bad Batch", 2021), m(348350, "Solo: A Star Wars Story", 2018),
    t(92830, "Obi-Wan Kenobi", 2022), t(60554, "Star Wars Rebels", 2014), t(83867, "Andor", 2022), m(330459, "Rogue One: A Star Wars Story", 2016),
    m(11, "Star Wars", 1977), m(1891, "The Empire Strikes Back", 1980), m(1892, "Return of the Jedi", 1983), t(82856, "The Mandalorian", 2019),
    t(115036, "The Book of Boba Fett", 2021), t(114461, "Ahsoka", 2023), t(202879, "Star Wars: Skeleton Crew", 2024),
    m(1228710, "The Mandalorian and Grogu", 2026), t(79093, "Star Wars Resistance", 2018), m(140607, "Star Wars: The Force Awakens", 2015),
    m(181808, "Star Wars: The Last Jedi", 2017), m(181812, "Star Wars: The Rise of Skywalker", 2019),
  ] },
  { key: "middle-earth", name: "Middle-earth", parts: [
    t(84773, "The Lord of the Rings: The Rings of Power", 2022), m(839033, "The Lord of the Rings: The War of the Rohirrim", 2024),
    m(49051, "The Hobbit: An Unexpected Journey", 2012), m(57158, "The Hobbit: The Desolation of Smaug", 2013), m(122917, "The Hobbit: The Battle of the Five Armies", 2014),
    m(120, "The Lord of the Rings: The Fellowship of the Ring", 2001), m(121, "The Lord of the Rings: The Two Towers", 2002), m(122, "The Lord of the Rings: The Return of the King", 2003),
  ] },
  { key: "wizarding-world", name: "Wizarding World", parts: [
    m(259316, "Fantastic Beasts and Where to Find Them", 2016), m(338952, "Fantastic Beasts: The Crimes of Grindelwald", 2018), m(338953, "Fantastic Beasts: The Secrets of Dumbledore", 2022),
    m(671, "Harry Potter and the Philosopher's Stone", 2001), m(672, "Harry Potter and the Chamber of Secrets", 2002), m(673, "Harry Potter and the Prisoner of Azkaban", 2004),
    m(674, "Harry Potter and the Goblet of Fire", 2005), m(675, "Harry Potter and the Order of the Phoenix", 2007), m(767, "Harry Potter and the Half-Blood Prince", 2009),
    m(12444, "Harry Potter and the Deathly Hallows: Part 1", 2010), m(12445, "Harry Potter and the Deathly Hallows: Part 2", 2011),
  ] },
  { key: "x-men", name: "X-Men", parts: [
    m(49538, "X-Men: First Class", 2011), m(127585, "X-Men: Days of Future Past", 2014), m(2080, "X-Men Origins: Wolverine", 2009), m(246655, "X-Men: Apocalypse", 2016),
    m(320288, "Dark Phoenix", 2019), m(36657, "X-Men", 2000), m(36658, "X2", 2003), m(36668, "X-Men: The Last Stand", 2006), m(76170, "The Wolverine", 2013),
    m(293660, "Deadpool", 2016), m(383498, "Deadpool 2", 2018), m(340102, "The New Mutants", 2020), m(533535, "Deadpool & Wolverine", 2024), m(263115, "Logan", 2017),
  ] },
  { key: "dceu", name: "DC Extended Universe", parts: [
    m(297762, "Wonder Woman", 2017), m(464052, "Wonder Woman 1984", 2020), m(49521, "Man of Steel", 2013), m(209112, "Batman v Superman: Dawn of Justice", 2016),
    m(297761, "Suicide Squad", 2016), m(141052, "Justice League", 2017), m(297802, "Aquaman", 2018), m(287947, "Shazam!", 2019), m(495764, "Birds of Prey", 2020),
    m(436969, "The Suicide Squad", 2021), t(110492, "Peacemaker", 2022), m(436270, "Black Adam", 2022), m(594767, "Shazam! Fury of the Gods", 2023),
    m(298618, "The Flash", 2023), m(565770, "Blue Beetle", 2023), m(572802, "Aquaman and the Lost Kingdom", 2023),
  ] },
  { key: "game-of-thrones", name: "Game of Thrones", parts: [
    t(94997, "House of the Dragon", 2022), t(224372, "A Knight of the Seven Kingdoms", 2026), t(1399, "Game of Thrones", 2011),
  ] },
  { key: "breaking-bad", name: "Breaking Bad", parts: [
    t(60059, "Better Call Saul", 2015), t(1396, "Breaking Bad", 2008), m(559969, "El Camino: A Breaking Bad Movie", 2019),
  ] },
  { key: "witcher", name: "The Witcher", parts: [
    t(106541, "The Witcher: Blood Origin", 2022), m(666243, "The Witcher: Nightmare of the Wolf", 2021), t(71912, "The Witcher", 2019), m(1203329, "The Witcher: Sirens of the Deep", 2025),
  ] },
  { key: "walking-dead", name: "The Walking Dead", parts: [
    t(62286, "Fear the Walking Dead", 2015), t(1402, "The Walking Dead", 2010), t(136248, "Tales of the Walking Dead", 2022), t(94305, "The Walking Dead: World Beyond", 2020),
    t(206586, "The Walking Dead: The Ones Who Live", 2024), t(211684, "The Walking Dead: Daryl Dixon", 2023), t(194583, "The Walking Dead: Dead City", 2023),
  ] },
  { key: "yellowstone", name: "Yellowstone", parts: [ t(118357, "1883", 2021), t(157744, "1923", 2022), t(73586, "Yellowstone", 2018) ] },
  { key: "vikings", name: "Vikings", parts: [ t(44217, "Vikings", 2013), t(116135, "Vikings: Valhalla", 2022) ] },
  { key: "dune", name: "Dune", parts: [
    t(90228, "Dune: Prophecy", 2024), m(438631, "Dune", 2021), m(693134, "Dune: Part Two", 2024), m(1170608, "Dune: Part Three", 2026),
  ] },
  { key: "john-wick", name: "John Wick", parts: [
    t(72710, "The Continental", 2023), m(245891, "John Wick", 2014), m(324552, "John Wick: Chapter 2", 2017), m(458156, "John Wick: Chapter 3 - Parabellum", 2019),
    m(541671, "Ballerina", 2025), m(603692, "John Wick: Chapter 4", 2023),
  ] },
  { key: "alien", name: "Alien", parts: [
    m(70981, "Prometheus", 2012), m(126889, "Alien: Covenant", 2017), t(157239, "Alien: Earth", 2025), m(348, "Alien", 1979), m(945961, "Alien: Romulus", 2024),
    m(679, "Aliens", 1986), m(8077, "Alien 3", 1992), m(8078, "Alien Resurrection", 1997),
  ] },
  { key: "conjuring", name: "The Conjuring", parts: [
    m(439079, "The Nun", 2018), m(396422, "Annabelle: Creation", 2017), m(968051, "The Nun II", 2023), m(250546, "Annabelle", 2014), m(138843, "The Conjuring", 2013),
    m(521029, "Annabelle Comes Home", 2019), m(259693, "The Conjuring 2", 2016), m(423108, "The Conjuring: The Devil Made Me Do It", 2021), m(1038392, "The Conjuring: Last Rites", 2025),
  ] },
  { key: "fast-furious", name: "Fast & Furious", parts: [
    m(9799, "The Fast and the Furious", 2001), m(584, "2 Fast 2 Furious", 2003), m(13804, "Fast & Furious", 2009), m(51497, "Fast Five", 2011), m(82992, "Fast & Furious 6", 2013),
    m(9615, "The Fast and the Furious: Tokyo Drift", 2006), m(168259, "Furious 7", 2015), m(337339, "The Fate of the Furious", 2017),
    m(384018, "Fast & Furious Presents: Hobbs & Shaw", 2019), m(385128, "F9", 2021), m(385687, "Fast X", 2023),
  ] },
  { key: "jurassic", name: "Jurassic Park", parts: [
    m(329, "Jurassic Park", 1993), m(330, "The Lost World: Jurassic Park", 1997), m(331, "Jurassic Park III", 2001), m(135397, "Jurassic World", 2015),
    t(93741, "Jurassic World Camp Cretaceous", 2020), m(351286, "Jurassic World: Fallen Kingdom", 2018), t(237512, "Jurassic World: Chaos Theory", 2024),
    m(507086, "Jurassic World Dominion", 2022), m(1234821, "Jurassic World Rebirth", 2025),
  ] },
  { key: "monsterverse", name: "MonsterVerse", parts: [
    m(293167, "Kong: Skull Island", 2017), m(124905, "Godzilla", 2014), t(202411, "Monarch: Legacy of Monsters", 2023), m(373571, "Godzilla: King of the Monsters", 2019),
    m(399566, "Godzilla vs. Kong", 2021), m(823464, "Godzilla x Kong: The New Empire", 2024),
  ] },
  { key: "transformers", name: "Transformers", parts: [
    m(698687, "Transformers One", 2024), m(424783, "Bumblebee", 2018), m(667538, "Transformers: Rise of the Beasts", 2023), m(1858, "Transformers", 2007),
    m(8373, "Transformers: Revenge of the Fallen", 2009), m(38356, "Transformers: Dark of the Moon", 2011), m(91314, "Transformers: Age of Extinction", 2014), m(335988, "Transformers: The Last Knight", 2017),
  ] },
  { key: "hunger-games", name: "The Hunger Games", parts: [
    m(695721, "The Hunger Games: The Ballad of Songbirds & Snakes", 2023), m(1300968, "The Hunger Games: Sunrise on the Reaping", 2026), m(70160, "The Hunger Games", 2012),
    m(101299, "The Hunger Games: Catching Fire", 2013), m(131631, "The Hunger Games: Mockingjay - Part 1", 2014), m(131634, "The Hunger Games: Mockingjay - Part 2", 2015),
  ] },
  { key: "indiana-jones", name: "Indiana Jones", parts: [
    m(87, "Indiana Jones and the Temple of Doom", 1984), m(85, "Raiders of the Lost Ark", 1981), m(89, "Indiana Jones and the Last Crusade", 1989),
    m(217, "Indiana Jones and the Kingdom of the Crystal Skull", 2008), m(335977, "Indiana Jones and the Dial of Destiny", 2023),
  ] },
  { key: "saw", name: "Saw", parts: [
    m(176, "Saw", 2004), m(951491, "Saw X", 2023), m(215, "Saw II", 2005), m(214, "Saw III", 2006), m(663, "Saw IV", 2007), m(11917, "Saw V", 2008),
    m(22804, "Saw VI", 2009), m(41439, "Saw 3D", 2010), m(298250, "Jigsaw", 2017), m(602734, "Spiral: From the Book of Saw", 2021),
  ] },
  { key: "rocky", name: "Rocky & Creed", parts: [
    m(1366, "Rocky", 1976), m(1367, "Rocky II", 1979), m(1371, "Rocky III", 1982), m(1374, "Rocky IV", 1985), m(1375, "Rocky V", 1990), m(1246, "Rocky Balboa", 2006),
    m(312221, "Creed", 2015), m(480530, "Creed II", 2018), m(677179, "Creed III", 2023),
  ] },
  { key: "minions", name: "Despicable Me & Minions", parts: [
    m(211672, "Minions", 2015), m(438148, "Minions: The Rise of Gru", 2022), m(20352, "Despicable Me", 2010), m(93456, "Despicable Me 2", 2013), m(324852, "Despicable Me 3", 2017), m(519182, "Despicable Me 4", 2024),
  ] },
  { key: "shrek", name: "Shrek", parts: [
    m(417859, "Puss in Boots", 2011), m(808, "Shrek", 2001), m(809, "Shrek 2", 2004), m(810, "Shrek the Third", 2007), m(10192, "Shrek Forever After", 2010), m(315162, "Puss in Boots: The Last Wish", 2022),
  ] },
  { key: "big-bang", name: "The Big Bang Theory", parts: [
    t(71728, "Young Sheldon", 2017), t(243875, "Georgie & Mandy's First Marriage", 2024), t(1418, "The Big Bang Theory", 2007),
  ] },
  { key: "dexter", name: "Dexter", parts: [
    t(219937, "Dexter: Original Sin", 2024), t(1405, "Dexter", 2006), t(131927, "Dexter: New Blood", 2021), t(259909, "Dexter: Resurrection", 2025),
  ] },
  { key: "star-trek", name: "Star Trek", parts: [
    t(314, "Star Trek: Enterprise", 2001), t(67198, "Star Trek: Discovery", 2017), t(103516, "Star Trek: Strange New Worlds", 2022), t(253, "Star Trek", 1966),
    t(1992, "Star Trek: The Animated Series", 1973), m(152, "Star Trek: The Motion Picture", 1979), m(154, "Star Trek II: The Wrath of Khan", 1982), m(157, "Star Trek III: The Search for Spock", 1984),
    m(168, "Star Trek IV: The Voyage Home", 1986), m(172, "Star Trek V: The Final Frontier", 1989), m(174, "Star Trek VI: The Undiscovered Country", 1991),
    t(655, "Star Trek: The Next Generation", 1987), m(193, "Star Trek: Generations", 1994), t(580, "Star Trek: Deep Space Nine", 1993), t(1855, "Star Trek: Voyager", 1995),
    m(199, "Star Trek: First Contact", 1996), m(200, "Star Trek: Insurrection", 1998), m(201, "Star Trek: Nemesis", 2002), t(85948, "Star Trek: Lower Decks", 2020),
    t(106393, "Star Trek: Prodigy", 2021), t(85949, "Star Trek: Picard", 2020),
  ] },
];

/** Zaužívané miestne názvy svetov (kde chýba, platí `name`). */
export const WORLD_NAMES: Record<string, Record<string, string>> = {
  "middle-earth": { sk: "Stredozem (Pán prsteňov)", cs: "Středozem (Pán prstenů)", en: "Middle-earth (Lord of the Rings)", pl: "Śródziemie (Władca Pierścieni)", hu: "Középfölde (A Gyűrűk Ura)", de: "Mittelerde (Der Herr der Ringe)" },
  "wizarding-world": { sk: "Čarodejnícky svet (Harry Potter)", cs: "Kouzelnický svět (Harry Potter)", en: "Wizarding World (Harry Potter)", pl: "Świat czarodziejów (Harry Potter)", hu: "Varázsvilág (Harry Potter)", de: "Wizarding World (Harry Potter)" },
  "game-of-thrones": { sk: "Hra o tróny", cs: "Hra o trůny", pl: "Gra o tron", hu: "Trónok harca" },
  "breaking-bad": { sk: "Perníkový tatko", cs: "Perníkový táta", hu: "Totál szívás" },
  "witcher": { sk: "Zaklínač", cs: "Zaklínač", pl: "Wiedźmin", hu: "Vaják" },
  "walking-dead": { sk: "Živí mŕtvi", cs: "Živí mrtví" },
  "vikings": { sk: "Vikingovia", cs: "Vikingové", pl: "Wikingowie", hu: "Vikingek" },
  "dune": { sk: "Duna", cs: "Duna", pl: "Diuna", hu: "Dűne" },
  "alien": { sk: "Votrelec", cs: "Vetřelec", pl: "Obcy" },
  "fast-furious": { sk: "Rýchlo a zbesilo", cs: "Rychle a zběsile", pl: "Szybcy i wściekli", hu: "Halálos iramban" },
  "jurassic": { sk: "Jurský park", cs: "Jurský park", pl: "Park Jurajski" },
  "hunger-games": { sk: "Hry o život", cs: "Hunger Games", pl: "Igrzyska śmierci", hu: "Az éhezők viadala", de: "Die Tribute von Panem" },
  "minions": { sk: "Ja, zloduch a Mimoni", cs: "Já, padouch a Mimoni", pl: "Jak ukraść Księżyc i Minionki", hu: "Gru és a Minyonok", de: "Ich – Einfach unverbesserlich & Minions" },
  "big-bang": { sk: "Teória veľkého tresku", cs: "Teorie velkého třesku", pl: "Teoria wielkiego podrywu", hu: "Agymenők" },
  "conjuring": { sk: "V zajatí démonov", cs: "V zajetí démonů", pl: "Obecność", hu: "Démonok között" },
};
