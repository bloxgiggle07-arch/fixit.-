export const THEMES = {
  emerald: { name: "Emerald Gold", accent: "#34d399", second: "#e8c36a", base: "#0f3b2c" },
  purple: { name: "Royal Purple", accent: "#a78bfa", second: "#f0c96b", base: "#2c1a52" },
  sapphire: { name: "Sapphire Blue", accent: "#60a5fa", second: "#bfdbfe", base: "#102a55" },
  crimson: { name: "Crimson Red", accent: "#fb7185", second: "#fbbf24", base: "#4a1120" },
  obsidian: { name: "Obsidian Black", accent: "#a1a1aa", second: "#e4e4e7", base: "#18181b" },
  rose: { name: "Rose Gold", accent: "#f4a6b4", second: "#f6d1b0", base: "#44222b" },
  silver: { name: "Arctic Silver", accent: "#a5d8e6", second: "#e2e8f0", base: "#1c3441" },
  aurora: { name: "Aurora", accent: "#5eead4", second: "#c4b5fd", base: "#10343f", needs: "Problem Solver" },
  dragonfire: { name: "Dragonfire", accent: "#fb923c", second: "#fde047", base: "#48200a", needs: "Rising Star" },
} as const;

export type ThemeId = keyof typeof THEMES;

/** CSS variables that recolour one profile only; the rest of the site keeps its own colours. */
export function themeStyle(theme: string, custom?: string | null) {
  const t = THEMES[theme as ThemeId] ?? THEMES.emerald;
  return { "--accent": custom || t.accent, "--second": t.second, "--base": t.base } as React.CSSProperties;
}

export const BANNERS = {
  aurora: "Aurora", embers: "Embers", starfield: "Starfield", waves: "Tides", runes: "Runes", royal: "Royal Sheen",
} as const;

const TITLES: [number, string][] = [
  [100, "FIXIT Elite"], [75, "Legend"], [50, "Master"], [35, "Expert"],
  [20, "Problem Solver"], [10, "Contributor"], [5, "Explorer"], [1, "Beginner"],
];
export const levelTitle = (level: number) => TITLES.find(([from]) => level >= from)![1];
export const LEVEL_TITLES = [...TITLES].reverse();

/** Total XP needed to reach a level. Must match the database formula. */
export const xpForLevel = (level: number) => 5 * (level - 1) * (level + 2);

export const RARITY = {
  common: "#9db8ab", rare: "#60a5fa", epic: "#c084fc", legendary: "#e8c36a", mythic: "#fb7185",
} as const;

export type Collectible = {
  id: string; kind: "card" | "frame" | "decoration" | "badge"; name: string; description: string;
  rarity: keyof typeof RARITY; rule: string; starts: string | null; ends: string | null;
};
export const COLLECTIBLE_FIELDS = "id, kind, name, description, rarity, rule, starts, ends";
