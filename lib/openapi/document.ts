// Builds the complete OpenAPI 3.1 document. Served as JSON by app/api/openapi.json/route.ts
// and rendered by Swagger UI at /docs.
import {
  examples,
  headers,
  parameters,
  responses,
  schemas,
  securitySchemes,
} from "./components";
import { authPaths } from "./paths/auth";
import { cronPaths } from "./paths/cron";
import { publicApiPaths } from "./paths/public-api";
import { trpcPaths } from "./paths/trpc";
import { tags } from "./tags";

export const PRODUCTION_URL = "https://feature-flags-saas.vercel.app";

export const API_VERSION = "1.0.0";

const DESCRIPTION = `
Feature flag service: turn features on and off and roll them out to a percentage of users
**without a deploy**.

This page documents **every HTTP endpoint** of the app. There are three kinds:

| Kind | Path | Who calls it | Auth |
| --- | --- | --- | --- |
| **Public API** | \`/api/v1/*\` | SDKs and your backend | API key: \`Authorization: Bearer ffk_...\` |
| **Authentication** | \`/api/auth/*\` | Browser (login page) | email + password → session cookie |
| **Dashboard API** (tRPC) | \`/api/trpc/*\` | The dashboard UI | session cookie + role |

## Quick start: try it here

1. **Public API:** click **Authorize**, paste an API key into *ApiKeyAuth*,
   open *Public API → GET /api/v1/flags*, click **Try it out → Execute**.
2. **Dashboard API:** open *Authentication → POST /api/auth/sign-in/email*, *Try it out*,
   enter your email and password, *Execute*.
   The browser now holds the session cookie, so every dashboard operation works in this tab.

## Roles

\`owner\` > \`admin\` > \`developer\` > \`readonly\`

- Each dashboard operation shows the minimum role (also in \`x-required-role\`).
- A lower role gets **403**.
- Data of other organizations is invisible: it answers **404**, never 403.

## How to call tRPC

The dashboard API is built with [tRPC](https://trpc.io) + [superjson](https://github.com/flightcontrolhq/superjson).
On the wire it is plain JSON over HTTP:

| | Query (read) | Mutation (write) |
| --- | --- | --- |
| Method | \`GET\` | \`POST\` |
| URL | \`/api/trpc/flag.list?input=<URL-encoded JSON>\` | \`/api/trpc/flag.create\` |
| Input | \`input={"json":{"projectId":1}}\` | body \`{"json":{"projectId":1,"key":"x","environment":"dev"}}\` |
| Answer | \`{"result":{"data":{"json": <value>, "meta": {...}}}}\` | same |

- \`meta\` appears when the value contains types JSON cannot hold:
  \`{"values":{"createdAt":["Date"]}}\` means *json.createdAt is a Date*.
- Errors use \`{"error":{"json":{"message","code","data":{"code","httpStatus","path"}}}}\`.

## Errors at a glance

| Status | Public API | Dashboard API |
| --- | --- | --- |
| 400 | — | \`BAD_REQUEST\`: input failed Zod validation |
| 401 | \`invalid_api_key\` | \`UNAUTHORIZED\`: not logged in |
| 403 | — | \`FORBIDDEN\`: role too low |
| 404 | — | \`NOT_FOUND\` (also: belongs to another organization) |
| 409 | — | \`CONFLICT\`: duplicate / wrong state |
| 429 | \`rate_limited\` + \`Retry-After\` | — |
| 503 | \`service_unavailable\` + \`Retry-After: 5\` | \`SERVICE_UNAVAILABLE\` |

## Machine-readable spec

- JSON: [\`/api/openapi.json\`](/api/openapi.json) — import it into Postman, Insomnia, Bruno
  or a code generator (e.g. \`openapi-typescript\`).
`.trim();

export function buildOpenApiDocument(origin?: string) {
  const servers = [
    ...(origin && origin !== PRODUCTION_URL
      ? [
          {
            url: origin,
            description: "This deployment (where the docs are open)",
          },
        ]
      : []),
    { url: PRODUCTION_URL, description: "Production" },
    ...(origin?.startsWith("http://localhost")
      ? []
      : [
          {
            url: "http://localhost:{port}",
            description: "Local development (`npm run dev`)",
            variables: {
              port: { default: "3000", description: "Port of `next dev`" },
            },
          },
        ]),
  ];
  return {
    openapi: "3.1.1",
    jsonSchemaDialect: "https://spec.openapis.org/oas/3.1/dialect/base",
    info: {
      title: "Feature Flags SaaS API",
      version: API_VERSION,
      summary:
        "Feature flags with percentage rollouts: public SDK API + dashboard API",
      description: DESCRIPTION,
      contact: {
        name: "Feature Flags SaaS on GitHub",
        url: "https://github.com/ShipaM/feature-flags-saas",
      },
    },
    externalDocs: {
      description: "SDK: @maksymshypytsia/flags-sdk",
      url: "https://github.com/ShipaM/feature-flags-sdk",
    },
    servers,
    tags,
    // Default for every operation; public ones override it with `security: []`
    security: [{ SessionCookie: [] }],
    paths: {
      ...publicApiPaths,
      ...authPaths,
      ...trpcPaths,
      ...cronPaths,
    },
    components: {
      securitySchemes,
      schemas,
      parameters,
      headers,
      responses,
      examples,
    },
  };
}

export type OpenApiDocument = ReturnType<typeof buildOpenApiDocument>;
