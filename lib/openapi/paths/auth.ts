// Better Auth endpoints the app uses (mounted at /api/auth/* by app/api/auth/[...all]/route.ts).
// Sign-up through Better Auth is DISABLED: new organizations register via the /signup page.
//
// This file is only documentation: it is a plain object in OpenAPI format that Swagger UI renders.
// Nothing here runs on a request; the real handlers live in Better Auth.
// Shape: { "<url>": { <http method>: <operation> } }. An operation lists its input
// (parameters, requestBody) and every possible answer (responses), keyed by HTTP status.
import { ref, schemaRef } from "../components";
import { md } from "../md";
import { TAGS } from "../tags";
import type { Paths } from "../types";
import {
  LOGIN_LIMIT_PER_EMAIL,
  LOGIN_LIMIT_PER_EMAIL_AND_IP,
  LOGIN_LIMIT_PER_IP,
  LOGIN_WINDOW_SECONDS,
} from "@/server/constants/rateLimit";

// Builds one error response. Better Auth answers every error with the same JSON shape
// ({ message, code? }), so only the texts differ between statuses.
// description: shown in Swagger UI next to the status; message/code: the example body.
const authError = (description: string, message: string, code?: string) => ({
  description,

  content: {
    "application/json": {
      schema: schemaRef("AuthError"),
      example: code ? { message, code } : { message },
    },
  },
});

export const authPaths: Paths = {
  "/api/auth/sign-in/email": {
    post: {
      // Unique name of the operation. Other operations point to it by this name (see `links`).
      operationId: "signInEmail",
      // One-line title in the Swagger UI list; `description` is the full text when expanded.
      summary: "Sign in with email and password",
      // Swagger UI groups operations by tag ("Authentication" section).
      tags: [TAGS.auth],
      // The limits come from the same constants the server uses, so the docs cannot drift from the code.
      description: md`
        Checks the credentials and sets the **session cookie** (\`Set-Cookie\`).
        After a successful call in Swagger UI, every dashboard operation below works in this browser tab.

        **Brute-force protection** (per ${LOGIN_WINDOW_SECONDS / 60} min):
        ${LOGIN_LIMIT_PER_EMAIL_AND_IP} attempts per email + IP, ${LOGIN_LIMIT_PER_IP} per IP,
        ${LOGIN_LIMIT_PER_EMAIL} per email. Above that → **429**.

        Better Auth checks the \`Origin\` header of POST requests: call it from the same site
        (Swagger UI on this deployment does).

        **Note:** the app's \`/login\` page does not call this URL from the browser. Its form submits a Next.js Server Action
        (\`POST /login\`), which calls the same Better Auth sign-in on the server
        (\`app/(auth)/login/action.ts\`).
        That is why DevTools shows \`POST /login\` and not \`/api/auth/sign-in/email\`.
        The Server Action is internal (its id changes with every build), so it is not documented here and
        cannot be called from Swagger.
      `,
      // Empty list = no credentials needed: this is the call that creates them.
      security: [],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            // schemaRef("X") points to components.schemas.X in ../components.ts,
            // so one schema is described once and reused by many operations.
            schema: schemaRef("SignInRequest"),
            // Named examples: Swagger UI shows them in a dropdown and fills "Try it out" with the chosen one.
            examples: {
              basic: {
                summary: "Email + password",
                value: {
                  email: "owner@acme.dev",
                  password: "correct-horse-battery",
                },
              },
              shortSession: {
                summary: "Do not remember me",
                description: "The cookie disappears when the browser closes",
                value: {
                  email: "owner@acme.dev",
                  password: "correct-horse-battery",
                  rememberMe: false,
                },
              },
            },
          },
        },
      },
      responses: {
        "200": {
          description: "Signed in. The session cookie is set.",
          // ref(section, name) works like schemaRef for other parts of components:
          // here it is the shared description of the Set-Cookie response header.
          headers: { "Set-Cookie": ref("headers", "SetCookie") },
          content: {
            "application/json": { schema: schemaRef("SignInResponse") },
          },
          // "What you can call next": Swagger UI shows these operations under the 200 answer.
          links: {
            WhoAmI: {
              operationId: "me",
              description: "Now `me` returns this user",
            },
            ListFlags: {
              // Dashboard operations are tRPC procedures, so their ids look like "<router>.<procedure>".
              operationId: "flag.list",
              description: "Dashboard operations work with the new cookie",
            },
          },
        },
        "400": authError("Malformed email", "Invalid email", "INVALID_EMAIL"),
        // One message for "no such user" and "wrong password", so an attacker cannot
        // find out which emails are registered.
        "401": authError(
          "Wrong email or password (the same answer for both, on purpose)",
          "Invalid email or password",
          "INVALID_EMAIL_OR_PASSWORD",
        ),
        // Protection against CSRF: another site cannot sign a user in through their browser.
        "403": authError(
          "Request from another origin",
          "Invalid origin",
          "INVALID_ORIGIN",
        ),
        // No `code` here: this error comes from our own login rate limiter
        // (the `hooks.before` in server/auth/config.ts), not from Better Auth itself.
        "429": authError(
          "Too many sign-in attempts",
          "Too many sign-in attempts. Try again later.",
        ),
      },
    },
  },

  "/api/auth/get-session": {
    get: {
      operationId: "getSession",
      summary: "Current session and user",
      tags: [TAGS.auth],
      description:
        "Returns the session behind the cookie, or `null` when there is none (status is still 200). Also extends a session that is close to expiry.",
      // Each item is one allowed way to call: with the session cookie OR ({}) with nothing.
      // Without a cookie the call still succeeds, it just returns null.
      security: [{ SessionCookie: [] }, {}],
      // `in: "query"` = sent in the URL: /api/auth/get-session?disableRefresh=true
      parameters: [
        {
          name: "disableCookieCache",
          in: "query",
          required: false,
          description:
            "Read the session from the database instead of the cookie cache",
          schema: { type: "boolean" },
        },
        {
          name: "disableRefresh",
          in: "query",
          required: false,
          description: "Do not extend the session (pure check)",
          schema: { type: "boolean" },
        },
      ],
      responses: {
        "200": {
          description: "The session, or `null` if not logged in",
          content: {
            "application/json": {
              schema: {
                // oneOf = the body matches exactly one of these: { session, user } or null.
                oneOf: [
                  {
                    type: "object",
                    properties: {
                      session: schemaRef("AuthSession"),
                      user: schemaRef("AuthUser"),
                    },
                    required: ["session", "user"],
                  },
                  { type: "null" },
                ],
              },
            },
          },
        },
      },
    },
  },

  "/api/auth/sign-out": {
    post: {
      operationId: "signOut",
      summary: "Sign out",
      tags: [TAGS.auth],
      description:
        "Deletes the session in the database and clears the cookie. Send an empty JSON object `{}` as body.",
      // Only the cookie, no "{}" alternative: signing out requires being signed in.
      security: [{ SessionCookie: [] }],
      requestBody: {
        required: false,
        content: {
          "application/json": {
            // additionalProperties: false = an object with no fields at all, i.e. exactly {}.
            schema: { type: "object", additionalProperties: false },
            example: {},
          },
        },
      },
      responses: {
        "200": {
          description: "Signed out",
          // The same header as on sign-in, but now it tells the browser to delete the cookie.
          headers: { "Set-Cookie": ref("headers", "SetCookie") },
          content: {
            "application/json": {
              schema: {
                type: "object",
                // const: true = the value is always exactly true, never false.
                properties: { success: { const: true } },
                required: ["success"],
              },
              example: { success: true },
            },
          },
        },
      },
    },
  },

  // Handy to check that the /api/auth/* route is mounted and Better Auth starts without errors.
  "/api/auth/ok": {
    get: {
      operationId: "authOk",
      summary: "Auth service health check",
      tags: [TAGS.auth],
      security: [],
      responses: {
        "200": {
          description: "Better Auth is running",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: { ok: { const: true } },
                required: ["ok"],
              },
              example: { ok: true },
            },
          },
        },
      },
    },
  },
};
