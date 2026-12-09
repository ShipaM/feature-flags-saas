// Public REST API: what SDKs and backend servers call with a project API key.
import { ref, schemaRef } from "../components";
import { md } from "../md";
import type { Paths } from "../types";
import { TAGS } from "../tags";
import {
  FAILED_AUTH_LIMIT,
  FAILED_AUTH_WINDOW_SECONDS,
  FLAGS_RATE_LIMIT,
  FLAGS_RATE_WINDOW_SECONDS,
} from "@/server/constants/rateLimit";

const SDK_SAMPLE = md`
  import { getFlags } from "@maksymshypytsia/flags-sdk";

  const flags = await getFlags({
    apiKey: process.env.FLAGS_API_KEY!, // ffk_prod_...
    userKey: "user-42", // stable id of YOUR user
    baseUrl: "https://feature-flags-saas.vercel.app",
  });

  if (flags.isEnabled("new-checkout")) {
    // show the new checkout
  }
`;

const FETCH_SAMPLE = md`
  const res = await fetch("https://feature-flags-saas.vercel.app/api/v1/flags", {
    headers: {
      Authorization: \`Bearer \${process.env.FLAGS_API_KEY}\`,
      ...(lastEtag ? { "If-None-Match": lastEtag } : {}),
    },
  });

  if (res.status === 304) {
    // nothing changed: keep using the flags you already have
  } else if (res.ok) {
    const { flags } = await res.json(); // { "new-checkout": { enabled: true, rollout: 25 } }
    lastEtag = res.headers.get("ETag");
  }
`;

const CURL_SAMPLE = md`
  curl -i https://feature-flags-saas.vercel.app/api/v1/flags \\
    -H "Authorization: Bearer $FLAGS_API_KEY" \\
    -H 'If-None-Match: "pXo2r1Zt7k4m9qLwB0cVhXyJ3dE5fGa"'
`;

const successHeaders = {
  ETag: ref("headers", "ETag"),
  "Cache-Control": ref("headers", "CacheControl"),
  Vary: ref("headers", "Vary"),
  "X-Cache": ref("headers", "XCache"),
  "Access-Control-Allow-Origin": ref("headers", "AccessControlAllowOrigin"),
  "Access-Control-Expose-Headers": ref("headers", "AccessControlExposeHeaders"),
};

export const publicApiPaths: Paths = {
  "/api/v1/flags": {
    summary: "Flags of one project + environment",
    description:
      "Also reachable without the `/api` prefix: `GET /v1/flags` is rewritten to this route (see `next.config.ts`).",
    get: {
      operationId: "getFlags",
      summary: "Get all flags for the API key's project and environment",
      tags: [TAGS.publicApi],
      description: md`
        Returns the **raw** state of every flag of the project and environment that the API key belongs to.

        **The server does not decide who gets a flag.** It returns \`enabled\` and \`rollout\`,
        and the SDK evaluates locally: \`bucket = FNV-1a(userKey + ":" + flagKey) % 100\`,
        flag is on when \`enabled && bucket < rollout\`.
        That is why the request has no user id: one cached answer serves every user.

        ### How it works step by step

        1. The \`Authorization: Bearer <key>\` header is checked
           (format → SHA-256 hash → lookup, cached in Redis).
        2. Rate limit per key: **${FLAGS_RATE_LIMIT} requests / ${FLAGS_RATE_WINDOW_SECONDS} s**.
           Failed authentications: **${FAILED_AUTH_LIMIT} / ${FAILED_AUTH_WINDOW_SECONDS} s per IP**.
        3. Flags are read from Redis (60 s TTL) or Postgres, sorted by key.
        4. An \`ETag\` is computed from the body. If \`If-None-Match\` matches → **304** without a body.
        5. Every 200 and 304 is counted as one *flag read* for billing (401 is never counted).

        ### Resilience

        If Postgres is down, the last copy from Redis is served with \`X-Cache: stale\`
        and \`Cache-Control: no-store\`. Without a copy the answer is **503** with \`Retry-After: 5\`.

        ### Who calls it

        The official SDK [\`@maksymshypytsia/flags-sdk\`](https://www.npmjs.com/package/@maksymshypytsia/flags-sdk)
        calls this endpoint once, caches the result for 60 s in memory and sends \`If-None-Match\` on refresh.

        ### Code samples

        **SDK (recommended)**

        \`\`\`ts
        ${SDK_SAMPLE}
        \`\`\`

        **Plain fetch with ETag**

        \`\`\`js
        ${FETCH_SAMPLE}
        \`\`\`

        **curl**

        \`\`\`bash
        ${CURL_SAMPLE}
        \`\`\`
      `,
      externalDocs: {
        description: "SDK README",
        url: "https://github.com/ShipaM/feature-flags-sdk#readme",
      },
      security: [{ ApiKeyAuth: [] }],
      parameters: [ref("parameters", "IfNoneMatch")],
      responses: {
        "200": {
          description: "Flags of the project + environment",
          headers: successHeaders,
          content: {
            "application/json": {
              schema: schemaRef("FlagsResponse"),
              examples: {
                typical: ref("examples", "FlagsTypical"),
                empty: ref("examples", "FlagsEmpty"),
              },
            },
          },
        },
        "304": {
          description:
            "**Not Modified.** Your `If-None-Match` equals the current `ETag`: keep your cached flags. No body.",
          headers: successHeaders,
        },
        "401": ref("responses", "InvalidApiKey"),
        "429": ref("responses", "RateLimited"),
        "500": ref("responses", "InternalError"),
        "503": ref("responses", "ServiceUnavailable"),
      },
      "x-rate-limit": {
        requests: FLAGS_RATE_LIMIT,
        windowSeconds: FLAGS_RATE_WINDOW_SECONDS,
        scope: "api-key",
      },
    },
    options: {
      operationId: "getFlagsPreflight",
      summary: "CORS preflight",
      tags: [TAGS.publicApi],
      description:
        "Sent **by the browser automatically** before a cross-origin `GET` with an `Authorization` header. You never call it yourself. The answer allows any origin, `GET`/`OPTIONS`, and the headers `Authorization` and `If-None-Match`, cached for 24 h.",
      security: [],
      parameters: [
        {
          name: "Origin",
          in: "header",
          required: false,
          description: "Origin of the calling page",
          schema: { type: "string" },
          example: "https://my-shop.example",
        },
        {
          name: "Access-Control-Request-Method",
          in: "header",
          required: false,
          schema: { type: "string", enum: ["GET"] },
        },
      ],
      responses: {
        "204": {
          description: "Preflight accepted",
          headers: {
            "Access-Control-Allow-Origin": ref(
              "headers",
              "AccessControlAllowOrigin",
            ),
            "Access-Control-Allow-Methods": {
              schema: { type: "string" },
              example: "GET, OPTIONS",
            },
            "Access-Control-Allow-Headers": {
              schema: { type: "string" },
              example: "Authorization, If-None-Match",
            },
            "Access-Control-Max-Age": {
              description: "Seconds the browser may reuse this answer",
              schema: { type: "integer" },
              example: 86400,
            },
          },
        },
      },
    },
  },
};
