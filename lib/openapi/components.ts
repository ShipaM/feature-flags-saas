// Reusable building blocks of the OpenAPI document ("components").
// Paths refer to them with { $ref: "#/components/<section>/<Name>" } instead of repeating them.
import { AUDIT_ACTIONS, AUDIT_ENTITIES } from "@/server/constants/audit";
import {
  FAILED_AUTH_LIMIT,
  FAILED_AUTH_WINDOW_SECONDS,
  FLAGS_RATE_LIMIT,
  FLAGS_RATE_WINDOW_SECONDS,
} from "@/server/constants/rateLimit";
import { PLANS } from "@/shared/constants/plans";
import type { Example, Header, JsonSchema, Parameter, Response } from "./types";

// ref("headers", "ETag") → { $ref: "#/components/headers/ETag" }.
// The target must exist in the matching export below, or Swagger UI shows an unresolved reference.
export const ref = <S extends string>(section: S, name: string) => ({
  $ref: `#/components/${section}/${name}`,
});

export const schemaRef = (name: string) => ref("schemas", name);

const ENVIRONMENTS = ["dev", "staging", "prod"] as const;

const ROLES = ["owner", "admin", "developer", "readonly"] as const;

const dateTime = (description: string): JsonSchema => ({
  type: "string",
  format: "date-time",
  description,
  examples: ["2026-12-07T10:15:30.000Z"],
});

// OpenAPI 3.1 = JSON Schema 2020-12: "nullable" is written as a type list
const nullableDateTime = (description: string): JsonSchema => ({
  type: ["string", "null"],
  format: "date-time",
  description,
  examples: [null],
});

// readOnly: the server generates the id, so clients never send it in a request body
const positiveId = (description: string): JsonSchema => ({
  type: "integer",
  minimum: 1,
  description,
  examples: [1],
  readOnly: true,
});

// --------------------------------------------------------------------------
// Security schemes: HOW a client proves who it is
// --------------------------------------------------------------------------
export const securitySchemes = {
  ApiKeyAuth: {
    type: "http",
    scheme: "bearer",
    bearerFormat: "ffk_{env}_{secret}",
    description: [
      "**Project API key** for SDKs and servers (machine-to-machine).",
      "",
      "- Created in the dashboard: *Projects → your project → API keys → Create* (or `apiKeys.create`).",
      "- Format: `ffk_<dev|staging|prod>_<43 base64url chars>`, e.g. `ffk_prod_Q2hhbmdlTWUtVGhpc0lzQUZha2VLZXlGb3JEb2NzMTIzNDU2Nzg`.",
      "- Sent as `Authorization: Bearer <key>`.",
      "- The key itself decides the **project and environment**: you never pass them in the request.",
      "- The plaintext key is shown only once. The server stores only its SHA-256 hash.",
      "",
      "In Swagger UI: click **Authorize**, paste the key (without the word `Bearer`), click *Authorize*.",
    ].join("\n"),
  },
  SessionCookie: {
    type: "apiKey",
    in: "cookie",
    name: "better-auth.session_token",
    description: [
      "**Browser session** of a logged-in dashboard user (Better Auth).",
      "",
      "- Set by `POST /api/auth/sign-in/email` (or by the normal login page) as an `HttpOnly` cookie.",
      "- On HTTPS deployments the cookie name has the prefix `__Secure-` (`__Secure-better-auth.session_token`).",
      "- Browsers do not let JavaScript set cookies on a request, so **Authorize** cannot inject it.",
      " Instead, log in first (the login page or *Authentication → Sign in* below) in the **same browser**:",
      " every *Try it out* request then carries the cookie automatically.",
    ].join("\n"),
  },
  CronSecret: {
    type: "http",
    scheme: "bearer",
    description:
      "Shared secret `CRON_SECRET` (environment variable). Vercel Cron sends it as `Authorization: Bearer <CRON_SECRET>`. Not for humans or SDKs.",
  },
} as const;

// --------------------------------------------------------------------------
// Schemas: the shape of JSON bodies
// --------------------------------------------------------------------------
const flagState: JsonSchema = {
  type: "object",
  description:
    "Raw state of one flag. The SDK decides per user (see `rollout`).",
  properties: {
    enabled: {
      type: "boolean",
      description: "Master switch. `false` = off for everybody",
    },
    rollout: {
      type: "integer",
      minimum: 0,
      maximum: 100,
      description:
        'Percentage of users who get the flag when it is enabled. The SDK puts each user into a bucket `FNV-1a(userKey + ":" + flagKey) % 100` (0-99); the flag is on for the user when `bucket < rollout`.',
    },
  },
  required: ["enabled", "rollout"],
  additionalProperties: false,
  examples: [{ enabled: true, rollout: 25 }],
};

export const schemas: Record<string, JsonSchema> = {
  Environment: {
    type: "string",
    enum: [...ENVIRONMENTS],
    description: "Deployment environment",
    examples: ["prod"],
  },

  Role: {
    type: "string",
    enum: [...ROLES],
    description:
      "User role, strongest first: `owner` > `admin` > `developer` > `readonly`",
    examples: ["admin"],
  },

  // ---- Public API ----
  FlagState: flagState,

  FlagsResponse: {
    type: "object",
    description:
      "All flags of the project + environment the API key belongs to, sorted by key. Same body → same `ETag`.",
    properties: {
      flags: {
        type: "object",
        description: "Map: flag key → flag state",
        // A map has no fixed property names: propertyNames validates the keys,
        // additionalProperties validates every value
        propertyNames: { pattern: "^[a-z0-9_-]+$", maxLength: 255 },
        additionalProperties: schemaRef("FlagState"),
      },
    },
    required: ["flags"],
    additionalProperties: false,
  },

  PublicApiError: {
    type: "object",
    description:
      "Error body of the public API. `error` is a stable machine code.",
    properties: {
      error: {
        type: "string",
        enum: [
          "invalid_api_key",
          "rate_limited",
          "service_unavailable",
          "internal_error",
        ],
      },
    },
    required: ["error"],
  },

  // ---- Database rows returned by the dashboard API ----
  Flag: {
    type: "object",
    properties: {
      id: positiveId("Flag id"),
      projectId: { type: "integer", minimum: 1, examples: [1] },
      key: {
        type: "string",
        pattern: "^[a-z0-9_-]+$",
        maxLength: 255,
        examples: ["new-checkout"],
      },
      description: {
        type: ["string", "null"],
        maxLength: 1000,
        examples: ["New one-page checkout"],
      },
      enabled: { type: "boolean", examples: [true] },
      rollout: { type: "integer", minimum: 0, maximum: 100, examples: [25] },
      environment: schemaRef("Environment"),
      createdAt: dateTime("When the flag was created"),
      updatedAt: dateTime("Last change"),
    },
    required: [
      "id",
      "projectId",
      "key",
      "description",
      "enabled",
      "rollout",
      "environment",
      "createdAt",
      "updatedAt",
    ],
  },

  FlagPage: {
    type: "object",
    description: "One page of flags",
    properties: {
      items: { type: "array", items: schemaRef("Flag") },
      total: {
        type: "integer",
        minimum: 0,
        description: "Matching flags on all pages",
      },
      page: { type: "integer", minimum: 1 },
      perPage: { type: "integer", minimum: 1, maximum: 100 },
    },
    required: ["items", "total", "page", "perPage"],
  },

  DeletedFlag: {
    type: "object",
    properties: { id: positiveId("Id of the deleted flag") },
    required: ["id"],
  },

  Project: {
    type: "object",
    properties: {
      id: positiveId("Project id"),
      organizationId: { type: "integer", minimum: 1, readOnly: true },
      name: { type: "string", maxLength: 255, examples: ["Web shop"] },
    },
    required: ["id", "organizationId", "name"],
  },

  Organization: {
    type: "object",
    properties: {
      id: positiveId("Organization id"),
      name: { type: "string", maxLength: 255, examples: ["Acme Inc."] },
      plan: {
        type: "string",
        enum: Object.keys(PLANS),
        description: "Billing plan",
      },
      createdAt: dateTime("When the organization was created"),
    },
    required: ["id", "name", "plan", "createdAt"],
  },

  SessionUser: {
    type: "object",
    description: "The logged-in user, as the server sees it",
    properties: {
      id: positiveId("User id"),
      email: { type: "string", format: "email", examples: ["owner@acme.dev"] },
      role: schemaRef("Role"),
      organizationId: { type: "integer", minimum: 1 },
    },
    required: ["id", "email", "role", "organizationId"],
  },

  Member: {
    type: "object",
    properties: {
      id: positiveId("User id"),
      name: { type: "string", examples: ["Jane Doe"] },
      email: { type: "string", format: "email", examples: ["jane@acme.dev"] },
      role: schemaRef("Role"),
      createdAt: dateTime("When the user joined"),
    },
    required: ["id", "name", "email", "role", "createdAt"],
  },

  ApiKey: {
    type: "object",
    description:
      "Public data of an API key. The secret and its hash are never returned here.",
    properties: {
      id: positiveId("API key id"),
      projectId: { type: "integer", minimum: 1 },
      environment: schemaRef("Environment"),
      name: { type: "string", maxLength: 100, examples: ["Web app (prod)"] },
      keyPrefix: {
        type: "string",
        description:
          "First characters of the key: safe to show, helps tell keys apart",
        examples: ["ffk_prod_Q2hh"],
      },
      createdAt: dateTime("When the key was created"),
      revokedAt: nullableDateTime("When the key was revoked. `null` = active"),
    },
    required: [
      "id",
      "projectId",
      "environment",
      "name",
      "keyPrefix",
      "createdAt",
      "revokedAt",
    ],
  },

  ApiKeyWithSecret: {
    description:
      "A new key. **`key` is shown only in this response**: store it now.",
    // allOf = "all of these schemas at once": every ApiKey field plus `key`
    allOf: [
      schemaRef("ApiKey"),
      {
        type: "object",
        properties: {
          key: {
            type: "string",
            pattern: "^ffk_(dev|staging|prod)_[A-Za-z0-9_-]{43}$",
            description:
              "The plaintext API key. Use it as `Authorization: Bearer <key>`",
            examples: [
              "ffk_prod_Q2hhbmdlTWUtVGhpc0lzQUZha2VLZXlGb3JEb2NzMTIzNDU2Nzg",
            ],
          },
        },
        required: ["key"],
      },
    ],
  },

  RotatedApiKey: {
    description:
      "The replacement key. The old key (`rotatedFromId`) is revoked at the same moment.",
    allOf: [
      schemaRef("ApiKeyWithSecret"),
      {
        type: "object",
        properties: {
          rotatedFromId: {
            type: "integer",
            minimum: 1,
            description: "Id of the revoked key",
          },
        },
        required: ["rotatedFromId"],
      },
    ],
  },

  Invitation: {
    type: "object",
    properties: {
      id: positiveId("Invitation id"),
      email: {
        type: "string",
        format: "email",
        examples: ["new.dev@acme.dev"],
      },
      role: { type: "string", enum: ["admin", "developer", "readonly"] },
      createdAt: dateTime("When the invitation was created"),
      expiresAt: dateTime("The link stops working after this moment (7 days)"),
    },
    required: ["id", "email", "role", "createdAt", "expiresAt"],
  },

  InvitationWithToken: {
    description:
      "A new invitation. **`token` is shown only here**: send the link `/invite?token=<token>` to the person.",
    allOf: [
      schemaRef("Invitation"),
      {
        type: "object",
        properties: {
          token: {
            type: "string",
            pattern: "^[A-Za-z0-9_-]{43}$",
            description: "One-time secret of the invitation link",
          },
        },
        required: ["token"],
      },
    ],
  },

  IdOnly: {
    type: "object",
    properties: { id: positiveId("Id of the affected row") },
    required: ["id"],
  },

  AuditLogEntry: {
    type: "object",
    description:
      "One change made by a user. Audit entries can never be changed or deleted.",
    properties: {
      id: positiveId("Entry id (grows over time)"),
      organizationId: { type: "integer", minimum: 1 },
      actorId: {
        type: "integer",
        minimum: 1,
        description: "Who made the change",
      },
      actorName: {
        type: ["string", "null"],
        description: "`null` if the user is gone",
      },
      actorEmail: { type: ["string", "null"], format: "email" },
      action: { type: "string", enum: [...AUDIT_ACTIONS] },
      entity: { type: "string", enum: [...AUDIT_ENTITIES] },
      before: {
        type: ["object", "null"],
        description: "Row snapshot before the change (`null` for create)",
      },
      after: {
        type: ["object", "null"],
        description: "Row snapshot after the change (`null` for delete)",
      },
      timestamp: dateTime("When it happened"),
    },
    required: [
      "id",
      "organizationId",
      "actorId",
      "actorName",
      "actorEmail",
      "action",
      "entity",
      "before",
      "after",
      "timestamp",
    ],
  },

  AuditLogPage: {
    type: "object",
    properties: {
      items: { type: "array", items: schemaRef("AuditLogEntry") },
      total: { type: "integer", minimum: 0 },
      page: { type: "integer", minimum: 1 },
      perPage: { type: "integer", minimum: 1, maximum: 100 },
      anchor: {
        type: ["integer", "null"],
        description:
          "Newest entry id at the time of the first page. Send it back with the next pages (`input.anchor`) so new entries do not shift them",
      },
    },
    required: ["items", "total", "page", "perPage", "anchor"],
  },

  UsageSummary: {
    type: "object",
    // Limits are read from PLANS, so the docs cannot drift from the real values
    // (same idea for the rate limit numbers in `responses` below)
    description: `Flag read requests (\`GET /api/v1/flags\`, 200 and 304) counted per month. Limits: ${Object.values(
      PLANS,
    )
      .map((p) => `${p.label} ${p.monthlyReads.toLocaleString("en-US")}`)
      .join(", ")} reads/month.`,
    properties: {
      plan: { type: "string", examples: ["Free"] },
      limit: { type: "integer", examples: [PLANS.free.monthlyReads] },
      month: {
        type: "string",
        pattern: "^\\d{4}-\\d{2}$",
        examples: ["2026-12"],
      },
      used: { type: "integer", minimum: 0, examples: [12345] },
      status: {
        type: "string",
        enum: ["ok", "warning", "exceeded"],
        description: "`warning` from 80 % of the limit, `exceeded` above 100 %",
      },
      upToDate: {
        type: "boolean",
        description:
          "`false` if the latest counters could not be read (Redis down)",
      },
      days: {
        type: "array",
        description: "Current month, per UTC day, newest first",
        items: {
          type: "object",
          properties: {
            day: { type: "string", format: "date", examples: ["2026-12-07"] },
            reads: { type: "integer" },
          },
          required: ["day", "reads"],
        },
      },
      statements: {
        type: "array",
        description:
          "Last 6 months. No money is charged: `over` is informational",
        items: {
          type: "object",
          properties: {
            month: { type: "string", examples: ["2026-11"] },
            reads: { type: "integer" },
            over: {
              type: "integer",
              minimum: 0,
              description: "Reads above the limit",
            },
          },
          required: ["month", "reads", "over"],
        },
      },
    },
    required: [
      "plan",
      "limit",
      "month",
      "used",
      "status",
      "upToDate",
      "days",
      "statements",
    ],
  },
  Ping: {
    type: "object",
    properties: {
      message: { const: "pong" },
      at: dateTime("Server time"),
      db: {
        type: "string",
        enum: ["ok", "error"],
        description: "Database reachable?",
      },
    },
    required: ["message", "at", "db"],
  },

  // ---- tRPC wire format ----
  SuperjsonMeta: {
    type: "object",
    description:
      'Added by [superjson](https://github.com/flightcontrolhq/superjson) when the value has types JSON cannot hold (e.g. `Date`). Example: `{ "values": { "createdAt": ["Date"] } }` means `json.createdAt` is a Date written as an ISO string.',
    properties: { values: { type: "object" } },
  },

  TrpcErrorCode: {
    type: "string",
    description: "tRPC error code → HTTP status",
    enum: [
      "BAD_REQUEST",
      "UNAUTHORIZED",
      "FORBIDDEN",
      "NOT_FOUND",
      "METHOD_NOT_SUPPORTED",
      "CONFLICT",
      "TOO_MANY_REQUESTS",
      "INTERNAL_SERVER_ERROR",
      "SERVICE_UNAVAILABLE",
    ],
  },

  TrpcError: {
    type: "object",
    description: "Error envelope of every `/api/trpc/*` call",
    properties: {
      error: {
        type: "object",
        properties: {
          // The extra `json` level comes from superjson (see SuperjsonMeta)
          json: {
            type: "object",
            properties: {
              message: { type: "string", description: "Human readable reason" },
              code: {
                type: "integer",
                description: "JSON-RPC 2.0 code, e.g. -32001 (UNAUTHORIZED)",
                examples: [-32001],
              },
              data: {
                type: "object",
                properties: {
                  code: schemaRef("TrpcErrorCode"),
                  httpStatus: { type: "integer", examples: [401] },
                  path: {
                    type: "string",
                    description: "Procedure name",
                    examples: ["flag.list"],
                  },
                  stack: { type: "string", description: "Only in development" },
                },
                required: ["code", "httpStatus"],
              },
            },
            required: ["message", "code", "data"],
          },
        },
        required: ["json"],
      },
    },
    required: ["error"],
  },

  // ---- Better Auth ----
  AuthUser: {
    type: "object",
    description: "User object as Better Auth returns it",
    properties: {
      id: {
        type: "string",
        description: "User id (as a string)",
        examples: ["1"],
      },
      name: { type: "string", examples: ["Jane Doe"] },
      email: { type: "string", format: "email", examples: ["jane@acme.dev"] },
      emailVerified: { type: "boolean" },
      image: { type: ["string", "null"] },
      organizationId: { type: "integer" },
      role: schemaRef("Role"),
      createdAt: dateTime("Created"),
      updatedAt: dateTime("Updated"),
    },
    required: ["id", "name", "email"],
  },

  AuthSession: {
    type: "object",
    properties: {
      id: { type: "string" },
      userId: { type: "string" },
      token: {
        type: "string",
        description: "Same value as the session cookie",
      },
      expiresAt: dateTime("Session end (7 days, extended while used)"),
      ipAddress: { type: ["string", "null"] },
      userAgent: { type: ["string", "null"] },
      createdAt: dateTime("Created"),
      updatedAt: dateTime("Updated"),
    },
    required: ["id", "userId", "token", "expiresAt"],
  },

  SignInRequest: {
    type: "object",
    properties: {
      email: { type: "string", format: "email", examples: ["owner@acme.dev"] },
      password: {
        type: "string",
        format: "password",
        writeOnly: true,
        minLength: 1,
        description: "Account password (12-128 characters at sign-up)",
      },
      rememberMe: {
        type: "boolean",
        default: true,
        description: "`false` = the cookie ends with the browser session",
      },
      callbackURL: {
        type: "string",
        description:
          "Optional. If set, the response has `redirect: true` and a `Location` header",
      },
    },
    required: ["email", "password"],
  },

  SignInResponse: {
    type: "object",
    properties: {
      redirect: { type: "boolean" },
      token: {
        type: "string",
        description: "Session token (also set as cookie)",
      },
      url: { type: ["string", "null"] },
      user: schemaRef("AuthUser"),
    },
    required: ["redirect", "token", "user"],
    examples: [
      {
        redirect: false,
        token: "kZ3c9bV1pQ7sR2xT8wY4uN6mL0aE5fGh",
        user: {
          id: "1",
          name: "Jane Doe",
          email: "owner@acme.dev",
          emailVerified: false,
          image: null,
          organizationId: 1,
          role: "owner",
          createdAt: "2026-09-22T10:00:00.000Z",
          updatedAt: "2026-09-22T10:00:00.000Z",
        },
      },
    ],
  },

  AuthError: {
    type: "object",
    description: "Error body of `/api/auth/*`",
    properties: {
      message: { type: "string", examples: ["Invalid email or password"] },
      code: { type: "string", examples: ["INVALID_EMAIL_OR_PASSWORD"] },
    },
    required: ["message"],
  },
};

// --------------------------------------------------------------------------
// Headers (response headers, referenced from `responses`)
// --------------------------------------------------------------------------
// Note: header and parameter objects use OpenAPI's single `example`,
// while schemas above use JSON Schema's `examples` array.
export const headers: Record<string, Header> = {
  ETag: {
    description:
      "Version of the body (strong validator, SHA-256 based). Send it back as `If-None-Match` to get `304` when nothing changed.",
    schema: { type: "string" },
    example: '"pXo2r1Zt7k4m9qLwB0cVhXyJ3dE5fGa"',
  },

  CacheControl: {
    description:
      "`private, max-age=30, stale-while-revalidate=60` for normal answers; `no-store` for errors and stale answers.",
    schema: { type: "string" },
    example: "private, max-age=30, stale-while-revalidate=60",
  },

  Vary: {
    description: "The answer depends on the API key",
    schema: { type: "string", const: "Authorization" },
  },

  XCache: {
    description:
      "`stale` = the database was down, this is the last known copy from Redis. Missing on normal answers.",
    schema: { type: "string", enum: ["stale"] },
  },

  RetryAfter: {
    description: "Seconds to wait before trying again",
    schema: { type: "integer", minimum: 1 },
    example: 42,
  },

  RateLimitLimit: {
    description: "Allowed requests per window",
    schema: { type: "integer" },
    example: FLAGS_RATE_LIMIT,
  },

  RateLimitRemaining: {
    description: "Requests left in the window (always 0 on a 429)",
    schema: { type: "integer" },
    example: 0,
  },

  AccessControlAllowOrigin: {
    description: "CORS: any origin may call the public API from a browser",
    schema: { type: "string", const: "*" },
  },

  AccessControlExposeHeaders: {
    description: "CORS: response headers a browser script may read",
    schema: { type: "string" },
    example: "ETag, Retry-After, X-Cache",
  },

  WWWAuthenticate: {
    description: "Tells the client which auth scheme is expected",
    schema: { type: "string" },
    example: 'Bearer realm="feature-flags"',
  },

  SetCookie: {
    description:
      "Session cookie (`HttpOnly`, `SameSite=Lax`, `Secure` on HTTPS)",
    schema: { type: "string" },
    example:
      "better-auth.session_token=abc123.signature; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800",
  },
};

// --------------------------------------------------------------------------
// Parameters
// --------------------------------------------------------------------------
export const parameters: Record<string, Parameter> = {
  IfNoneMatch: {
    name: "If-None-Match",
    in: "header",
    required: false,
    description:
      "The `ETag` you got last time. If the flags did not change, the server answers `304 Not Modified` with no body (saves traffic). The SDK does this automatically.",
    schema: { type: "string" },
    examples: {
      none: { summary: "First request (no header)", value: "" },
      known: {
        summary: "Revalidate a cached copy",
        value: '"pXo2r1Zt7k4m9qLwB0cVhXyJ3dE5fGa"',
      },
    },
  },

  TrpcBatch: {
    name: "batch",
    in: "query",
    required: false,
    description:
      'Optional. `1` = batched call: several procedures in one request (`/api/trpc/a,b?batch=1&input= {"0":{"json":...},"1":...}`). The dashboard does this automatically; for manual calls leave it empty.',
    schema: { type: "integer", enum: [1] },
  },
};

// --------------------------------------------------------------------------
// Examples: named sample bodies, shown in a dropdown in Swagger UI
// --------------------------------------------------------------------------
export const examples: Record<string, Example> = {
  FlagsTypical: {
    summary: "Three flags",
    description:
      "`new-checkout` is on for 25 % of users, `dark-mode` for everybody, `beta-search` is off.",
    value: {
      flags: {
        "beta-search": { enabled: false, rollout: 0 },
        "dark-mode": { enabled: true, rollout: 100 },
        "new-checkout": { enabled: true, rollout: 25 },
      },
    },
  },

  FlagsEmpty: {
    summary: "Project without flags",
    value: { flags: {} },
  },

  InvalidApiKey: {
    summary: "Missing, malformed, unknown or revoked key",
    value: { error: "invalid_api_key" },
  },

  RateLimited: {
    summary: "Too many requests",
    value: { error: "rate_limited" },
  },

  ServiceUnavailable: {
    summary: "Database down and no cached copy",
    value: { error: "service_unavailable" },
  },

  InternalError: {
    summary: "Unexpected bug",
    value: { error: "internal_error" },
  },

  TrpcUnauthorized: {
    summary: "Not logged in",
    value: {
      error: {
        json: {
          message: "UNAUTHORIZED",
          code: -32001,
          data: { code: "UNAUTHORIZED", httpStatus: 401, path: "flag.list" },
        },
      },
    },
  },

  TrpcForbidden: {
    summary: "Role too low",
    value: {
      error: {
        json: {
          message: 'Requires role "admin" or higher',
          code: -32003,
          data: { code: "FORBIDDEN", httpStatus: 403, path: "flag.create" },
        },
      },
    },
  },

  TrpcNotFound: {
    summary: "Missing (or another organization's) row",
    value: {
      error: {
        json: {
          message: "NOT_FOUND",
          code: -32004,
          data: { code: "NOT_FOUND", httpStatus: 404, path: "flag.toggle" },
        },
      },
    },
  },

  TrpcBadRequest: {
    summary: "Input failed validation",
    value: {
      error: {
        json: {
          message:
            '[\n  {\n    "origin": "string",\n    "code": "invalid_format",\n    "format": "regex",\n    "pattern": "/^[a-z0-9_-]+$/",\n    "path": [\n      "key"\n    ],\n    "message": "Invalid string: must match pattern /^[a-z0-9_-]+$/"\n  }\n]',
          code: -32600,
          data: { code: "BAD_REQUEST", httpStatus: 400, path: "flag.create" },
        },
      },
    },
  },

  TrpcConflict: {
    summary: "Duplicate",
    value: {
      error: {
        json: {
          message: 'Flag "new-checkout" already exists in prod',
          code: -32009,
          data: { code: "CONFLICT", httpStatus: 409, path: "flag.create" },
        },
      },
    },
  },

  TrpcServiceUnavailable: {
    summary: "Database down",
    value: {
      error: {
        json: {
          message:
            "Service temporarily unavailable. Please try again in a moment.",
          code: -32603,
          data: {
            code: "SERVICE_UNAVAILABLE",
            httpStatus: 503,
            path: "flag.list",
          },
        },
      },
    },
  },
};

// --------------------------------------------------------------------------
// Responses (reused by many operations)
// --------------------------------------------------------------------------
// `example` is the key used both in `examples` above and in the response's examples map
const publicError = (description: string, example: string): Response => ({
  description,
  headers: {
    "Cache-Control": ref("headers", "CacheControl"),
    "Access-Control-Allow-Origin": ref("headers", "AccessControlAllowOrigin"),
  },
  content: {
    "application/json": {
      schema: schemaRef("PublicApiError"),
      examples: { [example]: ref("examples", example) },
    },
  },
});

const trpcError = (description: string, example: string): Response => ({
  description,
  content: {
    "application/json": {
      schema: schemaRef("TrpcError"),
      examples: { [example]: ref("examples", example) },
    },
  },
});

export const responses: Record<string, Response> = {
  // Spread is shallow: a `headers` key below replaces the helper's headers
  // completely, so the common ones (Cache-Control, CORS) are listed again
  InvalidApiKey: {
    ...publicError(
      "**Unauthorized.** The key is missing, malformed, unknown or revoked. The server never says which one (that would help attackers).",
      "InvalidApiKey",
    ),
    headers: {
      "WWW-Authenticate": ref("headers", "WWWAuthenticate"),
      "Cache-Control": ref("headers", "CacheControl"),
      "Access-Control-Allow-Origin": ref("headers", "AccessControlAllowOrigin"),
    },
  },

  RateLimited: {
    ...publicError(
      `**Too many requests.** Limits: ${FLAGS_RATE_LIMIT} requests per ${FLAGS_RATE_WINDOW_SECONDS} s per API key; ${FAILED_AUTH_LIMIT} failed authentications per ${FAILED_AUTH_WINDOW_SECONDS} s per IP. Wait \`Retry-After\` seconds.`,
      "RateLimited",
    ),
    headers: {
      "Retry-After": ref("headers", "RetryAfter"),
      "X-RateLimit-Limit": ref("headers", "RateLimitLimit"),
      "X-RateLimit-Remaining": ref("headers", "RateLimitRemaining"),
      "Cache-Control": ref("headers", "CacheControl"),
      "Access-Control-Allow-Origin": ref("headers", "AccessControlAllowOrigin"),
    },
  },

  ServiceUnavailable: {
    ...publicError(
      "**Temporary outage** (database unavailable, no cached copy). Retry after 5 seconds.",
      "ServiceUnavailable",
    ),
    headers: {
      "Retry-After": ref("headers", "RetryAfter"),
      "Cache-Control": ref("headers", "CacheControl"),
      "Access-Control-Allow-Origin": ref("headers", "AccessControlAllowOrigin"),
    },
  },

  InternalError: publicError(
    "**Unexpected server error** (a bug).",
    "InternalError",
  ),

  TrpcBadRequest: trpcError(
    "**Invalid input.** `message` holds the list of Zod validation issues as JSON text.",
    "TrpcBadRequest",
  ),

  TrpcUnauthorized: trpcError(
    "**Not logged in.** No or expired session cookie: sign in first.",
    "TrpcUnauthorized",
  ),

  TrpcForbidden: trpcError(
    "**Role too low** for this procedure (see `x-required-role`).",
    "TrpcForbidden",
  ),

  TrpcNotFound: trpcError(
    "**Not found.** Rows of other organizations look exactly like missing ones (tenant isolation).",
    "TrpcNotFound",
  ),

  TrpcConflict: trpcError(
    "**Conflict** with the current state.",
    "TrpcConflict",
  ),

  TrpcServiceUnavailable: trpcError(
    "**Temporary outage**: the database is unavailable.",
    "TrpcServiceUnavailable",
  ),
};
