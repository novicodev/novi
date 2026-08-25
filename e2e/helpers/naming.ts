/**
 * E2E naming convention (design D9): every run gets a unique runId so slugs
 * never collide across re-runs (scenario "Suite green twice") or across
 * parallel spec files. The random salt keeps two files started in the same
 * millisecond from sharing a runId; the timestamp makes consecutive runs
 * differ.
 */
export function makeRunId(
  now: number = Date.now(),
  salt: string = Math.random().toString(36).slice(2, 6),
): string {
  return `${now.toString(36)}-${salt}`;
}

/** Event title convention: E2E-{runId}-{caso} (slug derives via generateSlug). */
export function eventTitle(runId: string, caso: string): string {
  return `E2E-${runId}-${caso}`;
}