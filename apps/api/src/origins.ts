import { ApiError } from "./errors";
import type { Env } from "./env";

/** The websites that may sign people in: an exact list, with commas between. No wildcards. A mistake in it stops the API instead of letting somebody in. */
export function appOrigins(env: Pick<Env, "APP_ORIGINS">): string[] {
  const list = (env.APP_ORIGINS ?? "").split(",");
  for (const x of list) { let exact = ""; try { exact = new URL(x).origin; } catch { /* not an address */ } if (exact !== x || !/^https?:\/\/[a-z0-9.-]+(:\d+)?$/.test(x)) throw new Error("APP_ORIGINS must list exact addresses such as https://example.com"); }
  return list;
}
/** The site a request comes from. A program sends no Origin header and counts as the first site. Any other address is refused. */
export function siteOf(env: Pick<Env, "APP_ORIGINS">, origin: string | undefined): URL {
  const list = appOrigins(env); if (origin !== undefined && !list.includes(origin)) throw new ApiError("FORBIDDEN", "cross-origin request refused: this address is not a Clearing site");
  return new URL(origin ?? list[0]!);
}
