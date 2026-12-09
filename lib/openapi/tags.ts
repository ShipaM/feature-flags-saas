// Tags group operations in Swagger UI. The order here is the order on the page.
export const TAGS = {
  publicApi: "Public API (SDK)",
  auth: "Authentication",
  system: "System",
  flags: "Flags",
  projects: "Projects",
  apiKeys: "API keys",
  organization: "Organization",
  members: "Members",
  invitations: "Invitations",
  auditLog: "Audit log",
  usage: "Usage & billing",
  cron: "Internal: cron",
} as const;

const REPO = "https://github.com/ShipaM/feature-flags-saas";

export const tags = [
  {
    name: TAGS.publicApi,
    description:
      "REST API for **SDKs and backend servers**. Auth: project API key (`Authorization: Bearer ffk_...`). Stable, versioned (`/v1`).",
    externalDocs: {
      description: "Rollout hashing (ADR)",
      url: `${REPO}/blob/master/docs/adr/rollout-hashing.md`,
    },
  },
  {
    name: TAGS.auth,
    description:
      "Login / logout / session of dashboard users ([Better Auth](https://www.better-auth.com/)). Sign-in sets the session cookie that all *dashboard* operations below need.",
  },
  {
    name: TAGS.system,
    description:
      "Health check and the current user. Like everything below, served by **tRPC** under `/api/trpc/<procedure>` (see *How to call tRPC* at the top).",
  },
  {
    name: TAGS.flags,
    description:
      "Create, change, toggle, copy and delete feature flags. Every change is written to the audit log.",
  },
  {
    name: TAGS.projects,
    description: "Projects group flags and API keys inside an organization.",
  },
  {
    name: TAGS.apiKeys,
    description:
      "Keys for the public API. One key = one project + one environment. The plaintext key is returned **only once** (create / rotate).",
  },
  {
    name: TAGS.organization,
    description: "The organization of the logged-in user.",
  },
  {
    name: TAGS.members,
    description: "Users of the organization and their roles.",
  },
  {
    name: TAGS.invitations,
    description:
      "One-time links that add a person to the organization (owner only).",
  },
  {
    name: TAGS.auditLog,
    description:
      "Read-only history of every change. Entries can never be edited or deleted.",
    externalDocs: {
      description: "Multitenancy (ADR)",
      url: `${REPO}/blob/master/docs/adr/multitenancy.md`,
    },
  },
  {
    name: TAGS.usage,
    description: "Flag read counters and plan limits (owner only).",
  },
  {
    name: TAGS.cron,
    description:
      "Called by Vercel Cron, not by people. Protected by `CRON_SECRET`.",
  },
];
