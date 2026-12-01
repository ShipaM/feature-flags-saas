// Allowed values live in ONE place, so a typo like "flag.togle" will not compile
export const AUDIT_ACTIONS = [
  "flag.create",
  "flag.update",
  "flag.rollout_change", // rollout percentage changed (spec: "Rollout changed")
  "flag.toggle",
  "flag.delete",
  "member.role_update", // new
] as const;

export const AUDIT_ENTITIES = ["flag", "member"] as const; // "member" is new

export type AuditAction = (typeof AUDIT_ACTIONS)[number];
export type AuditEntity = (typeof AUDIT_ENTITIES)[number];

// A row snapshot stored in before / after (null for create / delete)
export type AuditSnapshot = Record<string, unknown>;
