/** Each topic has its own colour, used wherever the topic appears. */
const COLORS: Record<string, string> = {
  Home: "#ff9f7a", Tech: "#6bb4ff", Study: "#c59bff", Money: "#f0cd5f",
  Health: "#ff86b8", Travel: "#4fdbe6", Work: "#b4e35a", Other: "#34d399",
};

/** Put on an element, then style its children with var(--cat). */
export const catStyle = (category: string) => ({ "--cat": COLORS[category] ?? COLORS.Other }) as React.CSSProperties;
