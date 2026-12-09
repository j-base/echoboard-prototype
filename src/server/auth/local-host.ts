// The names this computer answers to on loopback. A page on another site can point a name it
// controls at this computer, and its scripts could then read the reply to a request under that name.
const LOCAL_NAMES: ReadonlySet<string> = new Set(["127.0.0.1", "localhost"]);
const LOCAL_ADDRESS = "http://127.0.0.1";
// A name and an optional port. An IPv6 literal such as [::1] fails it, as the server never listens there.
const HOST_FORM = /^([^:[\]]+)(?::(\d+))?$/;

/** True only for a Host header naming this computer's own loopback names, on any port. */
export function isLocalHost(host: string | null | undefined): boolean {
  const name = host ? HOST_FORM.exec(host)?.[1] : undefined;
  return name !== undefined && LOCAL_NAMES.has(name.toLowerCase());
}

/**
 * True only for a request addressed to this computer's own names that, if it names the page that sent
 * it, was sent from a page at one of them. A browser names that page on a POST, as `null` where it
 * hides it; a page load or a tool on this computer names none.
 */
export function isLocalRequest(host: string | null | undefined, origin: string | null | undefined): boolean {
  return isLocalHost(host) && (origin === null || origin === undefined || LOCAL_NAMES.has(originName(origin)));
}

function originName(origin: string): string {
  try {
    return new URL(origin).hostname;
  } catch {
    return "";
  }
}

/** The refusal shown for any other Host header, naming the address to use instead. */
export function notLocalMessage(host: string | null | undefined): string {
  const port = host ? HOST_FORM.exec(host)?.[2] : undefined;
  const address = port === undefined ? LOCAL_ADDRESS : `${LOCAL_ADDRESS}:${port}`;
  return `Echoboard answers only at its own address on this computer, such as ${address}.`;
}
