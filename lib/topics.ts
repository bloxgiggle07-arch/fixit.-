import { CATEGORIES } from "./constants";

/** The topics someone picked, ignoring anything that isn't a real category. */
export const topicsOf = (metadata: Record<string, unknown> | undefined) =>
  CATEGORIES.filter((c) => Array.isArray(metadata?.topics) && metadata.topics.includes(c));
