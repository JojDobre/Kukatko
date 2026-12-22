/** Vzácnosť kariet v albume (bez serverových závislostí, používa ju aj vzhľad). */
export const RARITIES = ["legendary", "rare", "uncommon", "common", "premiere"] as const;
export type Rarity = (typeof RARITIES)[number];
export const asRarity = (s: string | null | undefined): Rarity => ((RARITIES as readonly string[]).includes(s ?? "") ? (s as Rarity) : "common");
