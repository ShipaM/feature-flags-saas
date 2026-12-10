// Better Auth endpoints the app uses (mounted at /api/auth/* by app/api/auth/[...all]/route.ts).
// Sign-up through Better Auth is DISABLED: new organizations register via the /signup page.
import { ref, schemaRef } from "../components";
import { TAGS } from "../tags";
import type { Paths } from "../types";
import {
  LOGIN_LIMIT_PER_EMAIL,
  LOGIN_LIMIT_PER_EMAIL_AND_IP,
  LOGIN_LIMIT_PER_IP,
  LOGIN_WINDOW_SECONDS,
} from "@/server/constants/rateLimit";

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
      operationId: "signInEmail",
      summary: "Sign in with email and password",
      tags: [TAGS.auth],
      description: `Checks the credentials and sets the **session cookie** (\`Set-Cookie\`).
After a successful call in Swagger UI, every dashboard operation below works in this browser tab.

**Brute-force protection** (per ${LOGIN_WINDOW_SECONDS / 60} min): ${LOGIN_LIMIT_PER_EMAIL_AND_IP} attempts per email + IP,
${LOGIN_LIMIT_PER_IP} per IP, ${LOGIN_LIMIT_PER_EMAIL} per email. Above that → **429**.

Better Auth checks the \`Origin\` header of POST requests: call it from the same site (Swagger UI on this deployment does).

**Note:** the app's \`/login\` page does not call this URL from the browser. Its form submits a Next.js Server Action
(\`POST /login\`), which calls the same Better Auth sign-in on the server (\`app/(auth)/login/action.ts\`).
That is why DevTools shows \`POST /login\` and not \`/api/auth/sign-in/email\`.
The Server Action is internal (its id changes with every build), so it is not documented here and cannot be called from Swagger.`,
      security: [],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: schemaRef("SignInRequest"),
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
          headers: { "Set-Cookie": ref("headers", "SetCookie") },
          content: {
            "application/json": { schema: schemaRef("SignInResponse") },
          },
          links: {
            WhoAmI: {
              operationId: "me",
              description: "Now `me` returns this user",
            },
            ListFlags: {
              operationId: "flag.list",
              description: "Dashboard operations work with the new cookie",
            },
          },
        },
        "400": authError("Malformed email", "Invalid email", "INVALID_EMAIL"),
        "401": authError(
          "Wrong email or password (the same answer for both, on purpose)",
          "Invalid email or password",
          "INVALID_EMAIL_OR_PASSWORD",
        ),
        "403": authError(
          "Request from another origin",
          "Invalid origin",
          "INVALID_ORIGIN",
        ),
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
      security: [{ SessionCookie: [] }, {}],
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
      security: [{ SessionCookie: [] }],
      requestBody: {
        required: false,
        content: {
          "application/json": {
            schema: { type: "object", additionalProperties: false },
            example: {},
          },
        },
      },
      responses: {
        "200": {
          description: "Signed out",
          headers: { "Set-Cookie": ref("headers", "SetCookie") },
          content: {
            "application/json": {
              schema: {
                type: "object",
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
