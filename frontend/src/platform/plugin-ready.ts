/** OpenCode starts plugins per location in the background; see plugin/tests/runtime.test.ts. */
const READY_TIMEOUT = 10_000;
const RETRY_DELAY = 200;

function isPluginCall(input: RequestInfo | URL) {
  const url = input instanceof Request ? input.url : String(input);
  return new URL(url, window.location.href).pathname.includes("/api/rpc/");
}

async function pluginUnavailable(response: Response) {
  if (response.status !== 400) return false;
  const body: unknown = await response
    .clone()
    .json()
    .catch(() => undefined);
  return (
    typeof body === "object" &&
    body !== null &&
    "type" in body &&
    body.type === "rpc.unavailable"
  );
}

function delay(signal: AbortSignal | null | undefined) {
  return new Promise<void>((resolve, reject) => {
    signal?.throwIfAborted();
    const timer = setTimeout(done, RETRY_DELAY);
    function done() {
      signal?.removeEventListener("abort", abort);
      resolve();
    }
    function abort() {
      clearTimeout(timer);
      reject(signal?.reason);
    }
    signal?.addEventListener("abort", abort, { once: true });
  });
}

/** Retry plugin RPCs, for any location, until that location's plugin has loaded. */
export async function fetchWhenPluginReady(
  send: typeof fetch,
  input: RequestInfo | URL,
  init?: RequestInit,
) {
  // Request bodies are single-use; the SDK sends URLs with string bodies.
  if (!isPluginCall(input) || input instanceof Request)
    return send(input, init);
  const deadline = Date.now() + READY_TIMEOUT;
  for (;;) {
    const response = await send(input, init);
    if (Date.now() >= deadline || !(await pluginUnavailable(response)))
      return response;
    await response.body?.cancel();
    await delay(init?.signal);
  }
}
