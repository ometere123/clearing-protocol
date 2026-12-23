// Checks who can sign in on a deployed API: pnpm exec tsx scripts/check-sign-in.mts <address> [--through-site]
// It signs in with throwaway keys and signs out again. It creates no organisation and sends nothing to Stellar.
// --through-site: <address> is one of our websites, which passes /v1 on to the API. Browsers use it that way.
import { createHash } from "node:crypto";
import { Keypair } from "@stellar/stellar-sdk";

const base = (process.argv[2] ?? "").replace(/\/$/, ""); if (!/^https?:\/\/[^/]+$/.test(base)) { console.error("Give the address, for example https://clearing-api-sandbox.delealufejoel.workers.dev"); process.exit(2); }
const SITES = ["https://clearing-web.vercel.app", "https://the-clearing-protocol.vercel.app"]; const sites = process.argv.includes("--through-site") ? SITES.filter((s) => s === base) : SITES;
if (!sites.length) { console.error(`${base} is not one of our sites: ${SITES.join(", ")}`); process.exit(2); }
const REFUSED = ["https://evil.example", "https://the-clearing-protocol.vercel.app.evil.example", "https://evil-clearing-web.vercel.app", "https://the-clearing-protocol-git-main-delealufejoel-4184s-projects.vercel.app", "http://the-clearing-protocol.vercel.app", "http://clearing-web.vercel.app", "null"];

let failed = 0; const check = (what: string, good: boolean, saw: unknown) => { if (!good) failed++; console.log(`${good ? "ok  " : "FAIL"} ${what}${good ? "" : `: ${JSON.stringify(saw)}`}`); };
async function send(method: string, path: string, origin: string | null, body?: unknown, extra: Record<string, string> = {}) {
  const r = await fetch(base + path, { method, headers: { "content-type": "application/json", ...(origin === null ? {} : { origin }), ...extra }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(20_000) });
  return { status: r.status, json: (await r.json().catch(() => null)) as any, cookie: r.headers.get("set-cookie") ?? "", allow: r.headers.get("access-control-allow-origin") };
}
async function signIn(from: string | null, to: string | null = from) {
  const key = Keypair.random(), address = key.publicKey(); const ch = await send("POST", "/v1/session/challenge", from, { address }); if (ch.status !== 200) return { ch, v: ch };
  const signature_b64 = Buffer.from(key.sign(createHash("sha256").update("Stellar Signed Message:\n" + ch.json.message).digest())).toString("base64");
  return { ch, v: await send("POST", "/v1/session/verify", to, { address, nonce: ch.json.nonce, signature_b64 }) };
}
const named = (r: { json: any }) => String(r.json?.message ?? "").split(" wants you to sign in")[0]; const using = (v: { cookie: string; json: any }) => ({ cookie: v.cookie.split(";")[0]!, "x-csrf-token": String(v.json?.csrf_token) });

const config = await send("GET", "/v1/config", null); console.log(`${base}: commit ${config.json?.release?.git_sha}, ${config.json?.network}`);
for (const site of sites) {
  const { ch, v } = await signIn(site); check(`${site} signs in`, v.status === 200 && /; Secure/.test(v.cookie) && v.allow === site, [ch, v.status, v.allow]); check("  its message names it", named(ch) === new URL(site).host, named(ch));
  const me = await send("GET", "/v1/session", site, undefined, using(v)); check("  the session works", me.json?.authenticated === true, me.json);
  const evil = await send("POST", "/v1/session/csrf", REFUSED[0]!, {}, using(v)); check("  another address cannot refresh it", evil.status === 403, evil.status);
  const fresh = await send("POST", "/v1/session/csrf", site, {}, using(v)); check("  the site can refresh it", fresh.status === 200, fresh);
  const bye = await send("POST", "/v1/session/logout", site, {}, { ...using(v), "x-csrf-token": String(fresh.json?.csrf_token) }); check("  the site can sign out", bye.status === 200, bye);
  for (const other of [...SITES.filter((s) => s !== site), null]) { if (other === null && site === SITES[0]) continue; const { v: swapped } = await signIn(site, other); check(`  its challenge fails ${other ? `on ${other}` : "for a program"}`, swapped.status === 401 && !swapped.cookie, swapped.status); }
}
const program = await signIn(null); check("a program without an Origin header signs in", program.v.status === 200 && named(program.ch) === new URL(SITES[0]!).host, [program.v.status, named(program.ch)]);
if (program.v.status === 200) check("  and signs out", (await send("POST", "/v1/session/logout", null, {}, using(program.v))).status === 200, "not signed out");
for (const origin of REFUSED) { const { ch } = await signIn(origin); check(`${origin} is refused`, ch.status === 403 && ch.allow === null, [ch.status, ch.allow]); }
console.log(failed ? `${failed} checks FAILED` : "All checks passed."); process.exitCode = failed ? 1 : 0;
