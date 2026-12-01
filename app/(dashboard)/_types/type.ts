import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/server/trpc/router";
import { Role } from "@/server/auth/roles";
import { Environment } from "@/shared/types";
import { AUDIT_ACTIONS, AUDIT_ENTITIES } from "@/server/constants/audit";

export type LinkType = {
  href: string;
  label: string;
  minRole: Role;
};

export type EditableFlag = {
  id: number;
  key: string;
  description: string | null;
  enabled: boolean;
  rollout: number;
  environment: Environment;
};

export type Flag = inferRouterOutputs<AppRouter>["flag"]["list"]["items"][number];

export type ApiKey = inferRouterOutputs<AppRouter>["apiKeys"]["list"][number];

// A row action on an API key (rotate, revoke) with its loading state
export type KeyAction = {
  run: (id: number) => void;
  isPending: boolean;
};

export type AuditLog =
  inferRouterOutputs<AppRouter>["auditLog"]["list"]["items"][number];

export type Entity =(typeof AUDIT_ENTITIES)[number];
export type Action = (typeof AUDIT_ACTIONS)[number];
export type Json = Record<string, unknown> | null;

export type Member = inferRouterOutputs<AppRouter>["member"]["list"][number];
