ALTER TABLE "api_keys" ALTER COLUMN "type" SET DEFAULT 'client';--> statement-breakpoint
-- v1 has only client keys: convert existing ones so the CHECK below can be added
UPDATE "api_keys" SET "type" = 'client' WHERE "type" <> 'client';--> statement-breakpoint
ALTER TABLE "api_keys" ADD CONSTRAINT "api_keys_type_client" CHECK ("type" = 'client');