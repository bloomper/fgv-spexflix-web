/**
 * The page of everything someone takes part in: a spexare's by their id in Spexregister, anyone else's by their name,
 * which the server matches without regard to case.
 */
export function creditHref(credit: { name?: string | null; spexareId?: string | null }): string {
  return credit.spexareId
    ? `/credits/spexare/${encodeURIComponent(credit.spexareId)}`
    : `/credits/${encodeURIComponent((credit.name ?? "").trim())}`;
}
