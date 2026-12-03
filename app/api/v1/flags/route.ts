import { and, eq } from "drizzle-orm";
import { etagFor, ifNoneMatchHas } from "@/lib/etag";
import { authenticateApiKey } from "@/server/auth/apiKey";
import {
  getCachedFlags,
  getStaleFlags,
  setCachedFlags,
} from "@/server/cache/flags";
import { checkRateLimit, type RateLimitResult } from "@/server/cache/rateLimit";
import { countFlagRead } from "@/server/cache/usage";
import {
  FAILED_AUTH_LIMIT,
  FAILED_AUTH_WINDOW_SECONDS,
  FLAGS_RATE_LIMIT,
  FLAGS_RATE_WINDOW_SECONDS,
} from "@/server/constants/rateLimit";
import { db } from "@/server/db";
import { flags } from "@/server/db/schema";
import { logSecurityEvent } from "@/server/security/log";
import { isDbUnavailable } from "@/server/db/errors";

// The answer depends on the Authorization header, so it is `private` (browser/SDK cache only,
// never a shared CDN). Fresh for 30s, then usable for 60s more while the client revalidates.
const CACHE_CONTROL = "private, max-age=30, stale-while-revalidate=60";

// Browser SDKs call this API from other origins. "*" is safe here: the only
// credential is the Bearer key, and cookies are never allowed cross-origin.
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Expose-Headers": "ETag, Retry-After, X-Cache",
};

// Preflight: the Authorization header makes the browser ask first
export function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      ...CORS_HEADERS,
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Authorization, If-None-Match",
      "Access-Control-Max-Age": "86400",
    },
  });
}

function unauthorized() {
  return Response.json(
    { error: "invalid_api_key" },
    {
      status: 401,
      headers: {
        "WWW-Authenticate": 'Bearer realm="feature-flags"',
        "Cache-Control": "no-store", // never cache an error
      },
    },
  );
}

function tooManyRequests(r: RateLimitResult) {
  return Response.json(
    { error: "rate_limited" },
    {
      status: 429,
      headers: {
        "Retry-After": String(r.retryAfterSeconds),
        "X-RateLimit-Limit": String(r.limit),
        "X-RateLimit-Remaining": "0",
        "Cache-Control": "no-store",
      },
    },
  );
}

export async function GET(request: Request) {
  const response = await handleGet(request);
  // Every answer, errors included, must be readable by the calling page
  for (const [name, value] of Object.entries(CORS_HEADERS)) {
    response.headers.set(name, value);
  }
  return response;
}

// GET /api/v1/flags: raw flag data for the project + environment bound to the API key.
// It does NOT decide who gets a flag: that is the client SDK's job (see ADR-002).
async function handleGet(request: Request) {
  try {
    const auth = await authenticateApiKey(request);

    if (!auth) {
      // Failed auth: limit by IP to slow down key guessing
      const ip =
        request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
        "unknown";
      const r = await checkRateLimit(
        `ip:${ip}`,
        FAILED_AUTH_LIMIT,
        FAILED_AUTH_WINDOW_SECONDS,
      );
      if (!r.allowed) {
        logSecurityEvent("rate_limited", { ip });
        return tooManyRequests(r);
      }
      logSecurityEvent("api_key_rejected", { ip });
      return unauthorized();
    }

    // Right after successful auth, BEFORE reading cache/DB: limit per key
    const rl = await checkRateLimit(
      `key:${auth.keyId}`,
      FLAGS_RATE_LIMIT,
      FLAGS_RATE_WINDOW_SECONDS,
    );
    if (!rl.allowed) {
      logSecurityEvent("rate_limited", { keyId: auth.keyId });
      return tooManyRequests(rl);
    }

    // 1. Try Redis first. null = miss.
    let body = await getCachedFlags(auth.projectId, auth.environment);
    let servedStale = false;

    if (body === null) {
      try {
        // 2. Miss: read from Postgres
        const rows = await db
          .select({
            key: flags.key,
            enabled: flags.enabled,
            rollout: flags.rollout,
          })
          .from(flags)
          .where(
            // BOTH come from the key's row in the database, never from the request
            and(
              eq(flags.projectId, auth.projectId),
              eq(flags.environment, auth.environment),
            ),
          )
          .orderBy(flags.key); // stable order -> stable body -> stable ETag

        body = JSON.stringify({
          flags: Object.fromEntries(
            rows.map((r) => [
              r.key,
              { enabled: r.enabled, rollout: r.rollout },
            ]),
          ),
        });

        // 3. Remember the answer for the next requests (TTL 60 s)
        await setCachedFlags(auth.projectId, auth.environment, body);
      } catch (error) {
        const stale = isDbUnavailable(error)
          ? await getStaleFlags(auth.projectId, auth.environment)
          : null;
        if (stale === null) throw error;
        body = stale;
        servedStale = true;
        logSecurityEvent("served_stale", { what: "flags" });
      }
    }

    // body is a string both after a hit and after a miss
    const etag = etagFor(body);

    const headers: Record<string, string> = {
      ETag: etag,
      "Cache-Control": servedStale ? "no-store" : CACHE_CONTROL,
      Vary: "Authorization",
    };
    if (servedStale) headers["X-Cache"] = "stale";

    // Billing counts flag reads: both 200 and 304, never 401
    await countFlagRead(auth.projectId);
    // The client already has this exact version: send headers only (304, no body)

    if (ifNoneMatchHas(request.headers.get("if-none-match"), etag)) {
      return new Response(null, { status: 304, headers });
    }
    return new Response(body, {
      status: 200,
      headers: {
        ...headers,
        "Content-Type": "application/json; charset=utf-8",
      },
    });
  } catch (error) {
    // DB unavailable: not a bug but a temporary outage -> 503 + "retry in 5 s"
    if (isDbUnavailable(error)) {
      logSecurityEvent("db_unavailable", { route: "GET /api/v1/flags" });
      return Response.json(
        { error: "service_unavailable" },
        {
          status: 503,
          headers: { "Retry-After": "5", "Cache-Control": "no-store" },
        },
      );
    }
    // Anything else is a real bug. Log only the message, not the whole object
    console.error("GET /api/v1/flags failed:", (error as Error).message);
    return Response.json(
      { error: "internal_error" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
