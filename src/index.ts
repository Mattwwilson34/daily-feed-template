/**
 * Serves the feed page to one person.
 *
 * Cloudflare Access asks for a login before this code runs. The check here is a
 * second lock: if Access is ever switched off, everyone is refused.
 */

import { createRemoteJWKSet, jwtVerify } from "jose";
import { listFeedback, parseUpdate, saveFeedback } from "./feedback.ts";

const HEADERS = {
  "Content-Security-Policy":
    "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex",
};

let accessKeys: ReturnType<typeof createRemoteJWKSet> | undefined;

/**
 * Checks the token Access signs for each request.
 *
 * ctx.access would be simpler, but Cloudflare does not pass it to a Worker that
 * also serves static files.
 */
async function isOwner(request: Request, env: Env): Promise<boolean> {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return false;
  try {
    accessKeys ??= createRemoteJWKSet(new URL("/cdn-cgi/access/certs", env.ACCESS_TEAM_URL));
    const { payload } = await jwtVerify<{ email?: string }>(token, accessKeys, {
      issuer: env.ACCESS_TEAM_URL,
      audience: env.ACCESS_AUD,
    });
    return payload.email?.toLowerCase() === env.OWNER_EMAIL.toLowerCase();
  } catch (error) {
    console.error("Refused an Access token", error);
    return false;
  }
}

async function handleFeedback(request: Request, env: Env): Promise<Response> {
  if (request.method === "GET") {
    return Response.json(await listFeedback(env.DB), { headers: HEADERS });
  }
  if (request.method !== "POST") {
    return new Response("Use GET or POST.", { status: 405, headers: HEADERS });
  }
  // Another site can't send this content type with my login, so it can't write ratings for me.
  if (request.headers.get("Content-Type") !== "application/json") {
    return new Response("Send JSON.", { status: 415, headers: HEADERS });
  }
  const update = parseUpdate(await request.json().catch(() => null));
  if (!update) return new Response("That rating isn't valid.", { status: 400, headers: HEADERS });
  await saveFeedback(env.DB, update);
  return new Response(null, { status: 204, headers: HEADERS });
}

export default {
  async fetch(request, env) {
    if (!(await isOwner(request, env))) {
      return new Response("This page is private.", { status: 403, headers: HEADERS });
    }

    if (new URL(request.url).pathname === "/api/feedback") return handleFeedback(request, env);

    // Always send the whole file: a browser that asks "has this changed?" can wrongly be told no.
    const headers = new Headers(request.headers);
    headers.delete("If-None-Match");
    const asset = await env.ASSETS.fetch(new Request(request, { headers }));
    const response = new Response(asset.body, asset);
    response.headers.delete("ETag");
    for (const [name, value] of Object.entries(HEADERS)) response.headers.set(name, value);
    return response;
  },
} satisfies ExportedHandler<Env>;
