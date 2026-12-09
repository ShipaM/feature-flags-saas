// Dashboard API: every tRPC procedure of server/trpc/router.ts, described as an HTTP operation.
//
// tRPC is not REST, but on the wire it is plain HTTP + JSON:
//   query    -> GET  /api/trpc/<path>?input=<URL-encoded {"json": <input>}>
//   mutation -> POST /api/trpc/<path>   body: {"json": <input>}
//   answer   -> {"result": {"data": {"json": <output>, "meta"?: {...}}}}
// ("json"/"meta" come from the superjson transformer, see server/trpc/trpc.ts)
//
// Input schemas are generated from the SAME Zod schemas the server validates with.
// A test (server/trpc/openapi-coverage.test.ts) fails if a procedure is missing here.
import type { z } from "zod";
import {
  createApiKeyInput,
  apiKeyIdInput,
  listApiKeysInput,
} from "@/server/trpc/schemas/apiKey";
import { listAuditLogsInput } from "@/server/trpc/schemas/auditLog";
import { idInput } from "@/server/trpc/schemas/common";
import { updateMemberRoleInput } from "@/server/trpc/schemas/member";
import { createProjectInput } from "@/server/trpc/schemas/project";
import {
  copyFlagInput,
  createFlagInput,
  flagIdInput,
  listFlagsInput,
  toggleFlagInput,
  updateFlagInput,
} from "@/server/trpc/schemas/flag";
import { inviteSchema } from "@/shared/schemas/invitation";
import { ref, schemaRef } from "../components";
import { TAGS } from "../tags";
import type {
  Example,
  JsonSchema,
  Link,
  Operation,
  Parameter,
  Paths,
  Reference,
} from "../types";
import { zodToJsonSchema } from "../zod";

type Role = "owner" | "admin" | "developer" | "readonly";

type Procedure = {
  path: string; // e.g. "flag.create"
  type: "query" | "mutation";
  tag: string;
  summary: string;
  description: string;
  // "public" = no session needed; "member" = any logged-in user; otherwise the minimum role
  access: "public" | "member" | Role;
  input?: z.ZodType;
  inputRequired?: boolean;
  inputExamples?: Record<string, Example>;
  output: JsonSchema | Reference;
  outputExample?: unknown;
  errors?: ("TrpcBadRequest" | "TrpcNotFound" | "TrpcConflict")[];
  links?: Record<string, Link>;
};

// Long descriptions are written one sentence per line and joined into one paragraph
const text = (...sentences: string[]) => sentences.join(" ");

// ---------------------------------------------------------------------------
// The catalogue. One entry per procedure.
// ---------------------------------------------------------------------------
export const procedures: Procedure[] = [
  // ----- System -----
  {
    path: "ping",
    type: "query",
    tag: TAGS.system,
    summary: "Health check",
    description: text(
      "Proves the whole chain works: HTTP → route handler → tRPC context → database.",
      "No login needed.",
    ),
    access: "public",
    output: schemaRef("Ping"),
    outputExample: {
      message: "pong",
      at: "2026-12-07T10:15:30.000Z",
      db: "ok",
    },
  },
  {
    path: "me",
    type: "query",
    tag: TAGS.system,
    summary: "Current user",
    description: text(
      "Who am I?",
      "Returns id, email, role and organization of the logged-in user.",
    ),
    access: "member",
    output: schemaRef("SessionUser"),
    outputExample: {
      id: 1,
      email: "owner@acme.dev",
      role: "owner",
      organizationId: 1,
    },
  },

  // ----- Flags -----
  {
    path: "flag.list",
    type: "query",
    tag: TAGS.flags,
    summary: "List flags (paginated)",
    description: text(
      "Flags of your organization, optionally filtered by project and environment, ordered by id.",
      "**`readonly` users always get only `prod` flags**, whatever `environment` they send.",
    ),
    access: "member",
    input: listFlagsInput,
    inputExamples: {
      all: {
        summary: "First page, all flags",
        value: { json: {} },
      },
      filtered: {
        summary: "Project 1, prod, 20 per page",
        value: {
          json: { projectId: 1, environment: "prod", page: 1, perPage: 20 },
        },
      },
    },
    output: schemaRef("FlagPage"),
    errors: ["TrpcBadRequest"],
  },
  {
    path: "flag.create",
    type: "mutation",
    tag: TAGS.flags,
    summary: "Create a flag",
    description: text(
      "Creates a flag in one environment of a project.",
      "The key must be unique per project + environment.",
      "Writes an audit entry `flag.create` and clears the flag cache, so SDKs see it within seconds.",
    ),
    access: "admin",
    input: createFlagInput,
    inputRequired: true,
    inputExamples: {
      minimal: {
        summary: "Minimal (off, 0 %)",
        value: {
          json: { projectId: 1, key: "new-checkout", environment: "dev" },
        },
      },
      full: {
        summary: "All fields",
        value: {
          json: {
            projectId: 1,
            key: "new-checkout",
            environment: "prod",
            enabled: true,
            rollout: 25,
            description: "New one-page checkout",
          },
        },
      },
    },
    output: schemaRef("Flag"),
    errors: ["TrpcBadRequest", "TrpcNotFound", "TrpcConflict"],
    links: {
      Toggle: {
        operationId: "flag.toggle",
        description: "Switch the new flag on/off with its `id`",
      },
      CopyToEnvironment: {
        operationId: "flag.copyToEnvironment",
        description: "Copy it to another environment",
      },
    },
  },
  {
    path: "flag.update",
    type: "mutation",
    tag: TAGS.flags,
    summary: "Change a flag",
    description: text(
      "Changes `description`, `enabled` and/or `rollout` (at least one).",
      "The key and environment cannot change.",
      "Audit action: `flag.rollout_change` if the rollout changed, otherwise `flag.update`.",
    ),
    access: "admin",
    input: updateFlagInput,
    inputRequired: true,
    inputExamples: {
      rollout: {
        summary: "Roll out to 50 %",
        value: { json: { id: 1, rollout: 50 } },
      },
      clearDescription: {
        summary: "Remove the description",
        value: { json: { id: 1, description: null } },
      },
    },
    output: schemaRef("Flag"),
    errors: ["TrpcBadRequest", "TrpcNotFound"],
  },
  {
    path: "flag.toggle",
    type: "mutation",
    tag: TAGS.flags,
    summary: "Turn a flag on or off",
    description: text(
      'Sets `enabled` to the **given** value (not "flip"), so repeating the call is safe:',
      "if the flag is already in that state nothing is written and no audit entry is created.",
    ),
    access: "admin",
    input: toggleFlagInput,
    inputRequired: true,
    inputExamples: {
      on: {
        summary: "Turn on",
        value: { json: { id: 1, enabled: true } },
      },
      off: {
        summary: "Turn off",
        value: { json: { id: 1, enabled: false } },
      },
    },
    output: schemaRef("Flag"),
    errors: ["TrpcBadRequest", "TrpcNotFound"],
  },
  {
    path: "flag.copyToEnvironment",
    type: "mutation",
    tag: TAGS.flags,
    summary: "Copy a flag to another environment",
    description: text(
      "Copies `enabled`, `rollout` and `description` to the same key in `targetEnvironment`:",
      "creates the flag there or overwrites it.",
      "Audit action `flag.environment_override`.",
    ),
    access: "admin",
    input: copyFlagInput,
    inputRequired: true,
    inputExamples: {
      promote: {
        summary: "Promote staging → prod",
        value: { json: { id: 7, targetEnvironment: "prod" } },
      },
    },
    output: schemaRef("Flag"),
    errors: ["TrpcBadRequest", "TrpcNotFound"],
  },
  {
    path: "flag.delete",
    type: "mutation",
    tag: TAGS.flags,
    summary: "Delete a flag",
    description: text(
      "Deletes the flag in **one** environment.",
      "SDKs then treat it as unknown → `isEnabled()` returns `false`.",
    ),
    access: "admin",
    input: flagIdInput,
    inputRequired: true,
    inputExamples: {
      one: {
        summary: "Delete flag 1",
        value: { json: { id: 1 } },
      },
    },
    output: schemaRef("DeletedFlag"),
    outputExample: { id: 1 },
    errors: ["TrpcBadRequest", "TrpcNotFound"],
  },

  // ----- Projects -----
  {
    path: "project.list",
    type: "query",
    tag: TAGS.projects,
    summary: "List projects",
    description: "All projects of your organization, ordered by id.",
    access: "member",
    output: { type: "array", items: schemaRef("Project") },
    outputExample: [{ id: 1, organizationId: 1, name: "Web shop" }],
  },
  {
    path: "project.byId",
    type: "query",
    tag: TAGS.projects,
    summary: "Get one project",
    description:
      "Another organization's project answers 404, exactly like a missing one.",
    access: "member",
    input: idInput,
    inputRequired: true,
    inputExamples: {
      one: {
        summary: "Project 1",
        value: { json: { id: 1 } },
      },
    },
    output: schemaRef("Project"),
    errors: ["TrpcBadRequest", "TrpcNotFound"],
  },
  {
    path: "project.create",
    type: "mutation",
    tag: TAGS.projects,
    summary: "Create a project",
    description: text(
      "Creates a project in your organization.",
      "Audit action `project.create`.",
    ),
    access: "admin",
    input: createProjectInput,
    inputRequired: true,
    inputExamples: {
      shop: {
        summary: "New project",
        value: { json: { name: "Web shop" } },
      },
    },
    output: schemaRef("Project"),
    errors: ["TrpcBadRequest"],
    links: {
      CreateFlag: {
        operationId: "flag.create",
        description: "Add a flag to the new project (`projectId` = `id`)",
      },
      CreateApiKey: {
        operationId: "apiKeys.create",
        description: "Create an API key for it",
      },
    },
  },

  // ----- API keys -----
  {
    path: "apiKeys.list",
    type: "query",
    tag: TAGS.apiKeys,
    summary: "List API keys",
    description: text(
      "Active and revoked keys, optionally of one project.",
      "Never contains the secret.",
    ),
    access: "admin",
    input: listApiKeysInput,
    inputExamples: {
      all: {
        summary: "All projects",
        value: { json: {} },
      },
      project: {
        summary: "Project 1",
        value: { json: { projectId: 1 } },
      },
    },
    output: { type: "array", items: schemaRef("ApiKey") },
    errors: ["TrpcBadRequest"],
  },
  {
    path: "apiKeys.create",
    type: "mutation",
    tag: TAGS.apiKeys,
    summary: "Create an API key",
    description: text(
      "Creates a key for one project + environment.",
      "**The plaintext `key` is in this response only**: the server keeps just its SHA-256 hash.",
      "Use it with *Public API → getFlags* (click **Authorize** → `ApiKeyAuth`).",
    ),
    access: "admin",
    input: createApiKeyInput,
    inputRequired: true,
    inputExamples: {
      prod: {
        summary: "Production key",
        value: {
          json: { projectId: 1, environment: "prod", name: "Web app (prod)" },
        },
      },
    },
    output: schemaRef("ApiKeyWithSecret"),
    errors: ["TrpcBadRequest", "TrpcNotFound"],
    links: {
      UseKey: {
        operationId: "getFlags",
        description:
          "Paste `key` into Authorize → ApiKeyAuth and call getFlags",
      },
    },
  },
  {
    path: "apiKeys.revoke",
    type: "mutation",
    tag: TAGS.apiKeys,
    summary: "Revoke an API key",
    description: text(
      "The key stops working **immediately** (its cache entry is dropped).",
      "Repeating the call keeps the first `revokedAt`.",
    ),
    access: "admin",
    input: apiKeyIdInput,
    inputRequired: true,
    inputExamples: {
      one: {
        summary: "Revoke key 3",
        value: { json: { id: 3 } },
      },
    },
    output: schemaRef("ApiKey"),
    errors: ["TrpcBadRequest", "TrpcNotFound"],
  },
  {
    path: "apiKeys.rotate",
    type: "mutation",
    tag: TAGS.apiKeys,
    summary: "Rotate an API key",
    description: text(
      "Creates a new key with the same name / project / environment",
      "and revokes the old one in the same transaction.",
      "Returns the new plaintext key once.",
    ),
    access: "admin",
    input: apiKeyIdInput,
    inputRequired: true,
    inputExamples: {
      one: {
        summary: "Rotate key 3",
        value: { json: { id: 3 } },
      },
    },
    output: schemaRef("RotatedApiKey"),
    errors: ["TrpcBadRequest", "TrpcNotFound", "TrpcConflict"],
  },

  // ----- Organization & members -----
  {
    path: "organization.current",
    type: "query",
    tag: TAGS.organization,
    summary: "My organization",
    description:
      "The organization comes from the session: there is no input to forge.",
    access: "member",
    output: schemaRef("Organization"),
    outputExample: {
      id: 1,
      name: "Acme Inc.",
      plan: "free",
      createdAt: "2026-09-22T10:00:00.000Z",
    },
    errors: ["TrpcNotFound"],
  },
  {
    path: "member.list",
    type: "query",
    tag: TAGS.members,
    summary: "List members",
    description: "Users of your organization, ordered by id.",
    access: "admin",
    output: { type: "array", items: schemaRef("Member") },
  },
  {
    path: "member.updateRole",
    type: "mutation",
    tag: TAGS.members,
    summary: "Change a member's role",
    description: text(
      "Owner only.",
      "You cannot change your own role (so the organization always keeps an owner).",
      "Audit action `member.role_update`.",
    ),
    access: "owner",
    input: updateMemberRoleInput,
    inputRequired: true,
    inputExamples: {
      promote: {
        summary: "Make user 2 an admin",
        value: { json: { id: 2, role: "admin" } },
      },
    },
    output: schemaRef("Member"),
    errors: ["TrpcBadRequest", "TrpcNotFound"],
  },

  // ----- Invitations -----
  {
    path: "invitation.list",
    type: "query",
    tag: TAGS.invitations,
    summary: "List pending invitations",
    description: text(
      "Only invitations that are not accepted, not revoked and not expired.",
      "Newest first.",
    ),
    access: "owner",
    output: { type: "array", items: schemaRef("Invitation") },
  },
  {
    path: "invitation.create",
    type: "mutation",
    tag: TAGS.invitations,
    summary: "Invite a person",
    description: text(
      "Creates a one-time link valid for 7 days.",
      "A newer invitation for the same email replaces the older one.",
      "The role `owner` cannot be invited.",
      "Returns the secret `token` once.",
    ),
    access: "owner",
    input: inviteSchema,
    inputRequired: true,
    inputExamples: {
      dev: {
        summary: "Invite a developer",
        value: { json: { email: "new.dev@acme.dev", role: "developer" } },
      },
    },
    output: schemaRef("InvitationWithToken"),
    errors: ["TrpcBadRequest", "TrpcConflict"],
  },
  {
    path: "invitation.revoke",
    type: "mutation",
    tag: TAGS.invitations,
    summary: "Revoke an invitation",
    description: text(
      "The link stops working.",
      "Accepted, expired or foreign invitations answer 404.",
    ),
    access: "owner",
    input: idInput,
    inputRequired: true,
    inputExamples: {
      one: {
        summary: "Revoke invitation 5",
        value: { json: { id: 5 } },
      },
    },
    output: schemaRef("IdOnly"),
    outputExample: { id: 5 },
    errors: ["TrpcBadRequest", "TrpcNotFound"],
  },

  // ----- Audit log -----
  {
    path: "auditLog.list",
    type: "query",
    tag: TAGS.auditLog,
    summary: "Read the audit log (paginated)",
    description: text(
      "Newest first. Filter by `entity` and/or `action`.",
      "For stable paging pass the `anchor` from the first page to the next pages.",
    ),
    access: "admin",
    input: listAuditLogsInput,
    inputExamples: {
      first: {
        summary: "First page",
        value: { json: {} },
      },
      flagsOnly: {
        summary: "Only flag toggles, page 2",
        value: {
          json: {
            entity: "flag",
            action: "flag.toggle",
            page: 2,
            perPage: 10,
            anchor: 120,
          },
        },
      },
    },
    output: schemaRef("AuditLogPage"),
    errors: ["TrpcBadRequest"],
  },

  // ----- Usage -----
  {
    path: "usage.summary",
    type: "query",
    tag: TAGS.usage,
    summary: "Usage of this month and history",
    description: text(
      "Flag reads of the current month vs. the plan limit,",
      "per-day numbers and 6 monthly statements.",
    ),
    access: "owner",
    output: schemaRef("UsageSummary"),
  },
];

// ---------------------------------------------------------------------------
// Turning the catalogue into OpenAPI paths
// ---------------------------------------------------------------------------
const ROLE_TEXT: Record<Procedure["access"], string> = {
  public: "🌐 **Access:** anyone, no login",
  member: "👤 **Access:** any logged-in user",
  readonly: "👤 **Access:** role `readonly` or higher",
  developer: "🔑 **Access:** role `developer` or higher",
  admin: "🛡️ **Access:** role `admin` or `owner`",
  owner: "👑 **Access:** role `owner` only",
};

// The "json" wrapper of superjson around a schema
const wrapJson = (
  schema: JsonSchema | Reference,
  metaToo = false,
): JsonSchema => ({
  type: "object",
  properties: {
    json: schema,
    ...(metaToo ? { meta: schemaRef("SuperjsonMeta") } : {}),
  },
  required: ["json"],
});

const successEnvelope = (output: JsonSchema | Reference): JsonSchema => ({
  type: "object",
  properties: {
    result: {
      type: "object",
      properties: { data: wrapJson(output, true) },
      required: ["data"],
    },
  },
  required: ["result"],
});

function toOperation(p: Procedure): Operation {
  const isQuery = p.type === "query";
  const inputSchema = p.input ? zodToJsonSchema(p.input) : undefined;
  const exampleList = Object.values(p.inputExamples ?? {});
  const firstExample = exampleList[0]?.value;

  // More examples of a GET input are listed in the description (see below)
  const moreExamples =
    isQuery && exampleList.length > 1
      ? "\n\n**Input examples** (paste into `input`):\n" +
        exampleList
          .map((e) => `- ${e.summary}: \`${JSON.stringify(e.value)}\``)
          .join("\n")
      : "";

  // ----- Parameters -----
  const parameters: Parameter[] = [];

  if (isQuery && inputSchema) {
    // GET: the input travels in the query string, as URL-encoded JSON
    parameters.push({
      name: "input",
      in: "query",
      required: p.inputRequired ?? false,
      description:
        'Procedure input wrapped by superjson: `{"json": {...}}`. Swagger UI URL-encodes it for you.',
      content: {
        "application/json": {
          schema: wrapJson(inputSchema),
          // Swagger UI pre-fills a query parameter from `example` (it ignores `examples` there)
          ...(firstExample !== undefined ? { example: firstExample } : {}),
        },
      },
    });
  }

  if (isQuery) {
    parameters.push(ref("parameters", "TrpcBatch") as unknown as Parameter);
  }

  // ----- Responses -----
  const errors = p.errors ?? [];
  const isPublic = p.access === "public";
  const needsRole = !isPublic && p.access !== "member";

  const responses: Operation["responses"] = {
    "200": {
      description: "Success. The value is in `result.data.json`.",
      content: {
        "application/json": {
          schema: successEnvelope(p.output),
          ...(p.outputExample !== undefined
            ? { example: { result: { data: { json: p.outputExample } } } }
            : {}),
        },
      },
      ...(p.links ? { links: p.links } : {}),
    },
  };

  if (errors.includes("TrpcBadRequest")) {
    responses["400"] = ref("responses", "TrpcBadRequest");
  }
  if (!isPublic) {
    responses["401"] = ref("responses", "TrpcUnauthorized");
  }
  if (needsRole) {
    responses["403"] = ref("responses", "TrpcForbidden");
  }
  if (errors.includes("TrpcNotFound")) {
    responses["404"] = ref("responses", "TrpcNotFound");
  }
  if (errors.includes("TrpcConflict")) {
    responses["409"] = ref("responses", "TrpcConflict");
  }
  responses["503"] = ref("responses", "TrpcServiceUnavailable");

  // ----- Request body (mutations only) -----
  const requestBody =
    !isQuery && inputSchema
      ? {
          required: true,
          description: 'Procedure input wrapped by superjson: `{"json": {...}}`',
          content: {
            "application/json": {
              schema: wrapJson(inputSchema),
              ...(p.inputExamples ? { examples: p.inputExamples } : {}),
            },
          },
        }
      : undefined;

  // ----- The operation -----
  const description = [
    p.description + moreExamples,
    ROLE_TEXT[p.access],
    `\`tRPC ${p.type}\` · procedure \`${p.path}\``,
  ].join("\n\n");

  return {
    operationId: p.path,
    summary: p.summary,
    tags: [p.tag],
    description,
    security: isPublic ? [] : [{ SessionCookie: [] }],
    ...(parameters.length ? { parameters } : {}),
    ...(requestBody ? { requestBody } : {}),
    responses,
    "x-trpc-procedure": p.path,
    "x-trpc-type": p.type,
    "x-required-role": p.access,
  };
}

export const trpcPaths: Paths = Object.fromEntries(
  procedures.map((p) => [
    `/api/trpc/${p.path}`,
    { [p.type === "query" ? "get" : "post"]: toOperation(p) },
  ]),
);

// How toOperation() turns one procedure into an OpenAPI operation:
//
// 1. Detect the procedure type
//    Check whether it is a query or a mutation.
// 2. Convert the input schema
//    Zod schema → JSON Schema.
// 3. Collect the examples
//    Take all input examples and the first one.
// 4. Build the extra examples
//    For GET, list the additional examples in the description.
// 5. Build the parameters
//    For GET, add `input` and `TrpcBatch`.
// 6. Build the responses
//    Create the 200 success response and the possible HTTP errors.
// 7. Build the requestBody
//    For a mutation, describe the body of the POST request.
// 8. Assemble the description
//    Procedure description, role requirement and technical details.
// 9. Return the Operation
//    Combine everything into a single OpenAPI object.
