/**
 * An error's message followed by each cause in its chain, so a failure wrapped on its way up (a
 * query error around the database's own) still names why. A cause met twice ends the chain.
 */
export function failureText(error: unknown): string {
  const causes: string[] = [];
  const seen = new Set<unknown>([error]);
  let cause = error instanceof Error ? error.cause : undefined;
  while (cause !== undefined && cause !== null && !seen.has(cause)) {
    seen.add(cause);
    causes.push(cause instanceof Error ? cause.message : String(cause));
    cause = cause instanceof Error ? cause.cause : undefined;
  }
  const message = error instanceof Error ? error.message : String(error);
  return causes.length === 0 ? message : `${message} (cause: ${causes.join("; its cause: ")})`;
}
