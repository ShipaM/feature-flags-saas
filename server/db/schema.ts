import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import type {
  AuditAction,
  AuditEntity,
  AuditSnapshot,
} from "@/server/constants/audit";

export const planEnum = pgEnum("plan", ["free", "pro"]);

export const userRoleEnum = pgEnum("user_role", [
  "owner",
  "admin",
  "developer",
  "readonly",
]);

export const environmentEnum = pgEnum("environment", [
  "dev",
  "staging",
  "prod",
]);

// all timestamps are timestamptz
const tz = (name: string) => timestamp(name, { withTimezone: true });

// shared columns; functions so every table gets its own builder instance
const createdAt = () => tz("created_at").defaultNow().notNull();
const updatedAt = () =>
  tz("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull();

export const organizations = pgTable("organizations", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  name: varchar("name", { length: 255 }).notNull(),
  // The organization is the billing subject. Changed by the operator: there is no payment provider yet
  plan: planEnum("plan").notNull().default("free"),
  createdAt: createdAt(),
});

export const users = pgTable(
  "users",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    // --- our fields (Better Auth does not know about them) ---
    organizationId: integer("organization_id")
      .references(() => organizations.id)
      .notNull(),
    role: userRoleEnum("role").notNull().default("developer"),
    // --- fields required by Better Auth ---
    name: varchar("name", { length: 255 }).notNull(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index("users_organization_id_idx").on(table.organizationId)],
);

// sessions: one row = one logged-in browser. Delete the row -> user is logged out
export const sessions = pgTable("sessions", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  token: text("token").notNull().unique(), // the value stored in the cookie
  expiresAt: tz("expires_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// accounts: HOW the user logs in. Email+password -> providerId "credential", hash in `password`
export const accounts = pgTable("accounts", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  password: text("password"), // password HASH (scrypt), only for "credential"
  // OAuth fields (GitHub, Google...). Empty for email+password
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: tz("access_token_expires_at"),
  refreshTokenExpiresAt: tz("refresh_token_expires_at"),
  scope: text("scope"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// verifications: one-time tokens (email confirmation, password reset)
export const verifications = pgTable("verifications", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: tz("expires_at").notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// invitations: a one-time link that adds a new user to an organization
export const invitations = pgTable(
  "invitations",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    organizationId: integer("organization_id")
      .references(() => organizations.id)
      .notNull(),
    email: varchar("email", { length: 255 }).notNull(),
    role: userRoleEnum("role").notNull(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(), // SHA-256 hex
    createdBy: integer("created_by")
      .references(() => users.id)
      .notNull(),
    createdAt: createdAt(),
    expiresAt: tz("expires_at").notNull(),
    acceptedAt: tz("accepted_at"),
    revokedAt: tz("revoked_at"),
  },
  (table) => [
    index("invitations_organization_id_idx").on(table.organizationId),
    check("invitations_role_not_owner", sql`${table.role} <> 'owner'`),
  ],
);

export const projects = pgTable(
  "projects",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    organizationId: integer("organization_id")
      .references(() => organizations.id)
      .notNull(),
    name: varchar("name", { length: 255 }).notNull(),
  },
  (table) => [index("projects_organization_id_idx").on(table.organizationId)],
);

// Flag read requests per project and UTC day: the permanent copy of the Redis counters
export const usageDaily = pgTable(
  "usage_daily",
  {
    projectId: integer("project_id")
      .references(() => projects.id)
      .notNull(),
    day: date("day").notNull(),
    reads: integer("reads").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.projectId, table.day] }),
    check("usage_daily_reads_positive", sql`${table.reads} > 0`),
  ],
);

export const flags = pgTable(
  "flags",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    projectId: integer("project_id")
      .references(() => projects.id)
      .notNull(),
    key: varchar("key", { length: 255 }).notNull(),
    description: text("description"),
    enabled: boolean("enabled").notNull().default(false),
    rollout: integer("rollout").notNull().default(0),
    environment: environmentEnum("environment").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("flags_project_key_env_idx").on(
      table.projectId,
      table.key,
      table.environment,
    ),
    check("flags_rollout_range", sql`${table.rollout} BETWEEN 0 AND 100`),
  ],
);

export const apiKeys = pgTable(
  "api_keys",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    projectId: integer("project_id")
      .references(() => projects.id)
      .notNull(),
    environment: environmentEnum("environment").notNull(),
    name: varchar("name", { length: 100 }).notNull(), // human label: "CI server"
    keyPrefix: varchar("key_prefix", { length: 32 }).notNull(), // "ffk_prod_a1B2" - safe to show
    hashedKey: varchar("hashed_key", { length: 255 }).notNull().unique(), // SHA-256 hex
    type: varchar("type", { length: 255 }).notNull().default("client"), // v1: client read-only keys only
    createdAt: createdAt(),
    revokedAt: tz("revoked_at"),
  },
  (table) => [
    index("api_keys_project_id_idx").on(table.projectId),
    check("api_keys_type_client", sql`${table.type} = 'client'`),
  ],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    organizationId: integer("organization_id")
      .references(() => organizations.id)
      .notNull(),
    actorId: integer("actor_id")
      .references(() => users.id)
      .notNull(),
    action: varchar("action", { length: 100 }).$type<AuditAction>().notNull(),
    entity: varchar("entity", { length: 100 }).$type<AuditEntity>().notNull(),
    before: jsonb("before").$type<AuditSnapshot>(),
    after: jsonb("after").$type<AuditSnapshot>(),
    timestamp: tz("timestamp").defaultNow().notNull(),
  },
  // (organization_id, id): newest-first pages, COUNT and MAX(id) per organization
  (table) => [
    index("audit_logs_organization_id_id_idx").on(
      table.organizationId,
      table.id,
    ),
  ],
);
