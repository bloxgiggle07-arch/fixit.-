export type Stats = { problems: number; solutions: number; accepted: number; upvotes: number; reputation: number };

const badges: { name: string; how: string; stat: keyof Stats; goal: number }[] = [
  { name: "First Quest", how: "Post a problem", stat: "problems", goal: 1 },
  { name: "Helping Hand", how: "Share a solution", stat: "solutions", goal: 1 },
  { name: "Problem Solver", how: "Get a solution accepted", stat: "accepted", goal: 1 },
  { name: "Crowd Favourite", how: "Receive 10 upvotes", stat: "upvotes", goal: 10 },
  { name: "Guide", how: "Share 10 solutions", stat: "solutions", goal: 10 },
  { name: "Rising Star", how: "Reach 10 points", stat: "reputation", goal: 10 },
  { name: "Sage", how: "Get 10 solutions accepted", stat: "accepted", goal: 10 },
  { name: "Legend", how: "Reach 100 points", stat: "reputation", goal: 100 },
];

export const badgesFor = (stats: Stats) =>
  badges.map((b) => ({ ...b, progress: Math.min(stats[b.stat], b.goal), earned: stats[b.stat] >= b.goal }));
