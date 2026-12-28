/**
 * Reading the server's refusals, so no screen digs through an axios error.
 * Refusals carry `{ statusCode, code, message }`; old endpoints have no `code`.
 * Imported by its own path: `@/lib/api/errors`.
 */
type Body = { code?: unknown; message?: unknown } | undefined;
const body = (e: unknown): Body => (e as { response?: { data?: Body } } | null)?.response?.data;

/** The machine-readable reason, or null when there is none (offline, or an old endpoint). */
export function errorCode(e: unknown): string | null {
  const code = body(e)?.code;
  return typeof code === 'string' ? code : null;
}

/** The server's words for the person, or `fallback` when it sent none. Validation sends a list; the first is enough. */
export function errorWords(e: unknown, fallback: string): string {
  const message = body(e)?.message;
  const words = Array.isArray(message) ? message[0] : message;
  return typeof words === 'string' && words ? words : fallback;
}

/** An error of the same shape, for sample answers that refuse. */
export function sampleError(code: string, message: string): Error {
  return Object.assign(new Error(message), { response: { status: 400, data: { statusCode: 400, code, message } } });
}
