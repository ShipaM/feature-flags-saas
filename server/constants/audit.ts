// Allowed values live in ONE place, so a typo like "flag.togle" will not compile
export const AUDIT_ACTIONS = [
  "flag.create",
  "flag.update",
  "flag.rollout_change", // rollout percentage changed (spec: "Rollout changed")
  "flag.toggle",
  "flag.environment_override", // values copied from another environment (spec: "Environment override")
  "flag.delete",
  "member.role_update",
  "project.create",
  "api_key.create",
  "api_key.revoke",
  "api_key.rotate",
  "invitation.create",
  "invitation.revoke",
  "invitation.accept",
] as const;

export const AUDIT_ENTITIES = ["flag", "member", "project", "api_key", "invitation"] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];
export type AuditEntity = (typeof AUDIT_ENTITIES)[number];

// A row snapshot stored in before / after (null for create / delete)
export type AuditSnapshot = Record<string, unknown>;
