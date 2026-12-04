CREATE TYPE "plan" AS ENUM('free', 'pro');--> statement-breakpoint
CREATE TABLE "usage_daily" (
	"project_id" integer,
	"day" date,
	"reads" integer NOT NULL,
	CONSTRAINT "usage_daily_pkey" PRIMARY KEY("project_id","day"),
	CONSTRAINT "usage_daily_reads_positive" CHECK ("reads" > 0)
);
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "plan" "plan" DEFAULT 'free'::"plan" NOT NULL;--> statement-breakpoint
ALTER TABLE "usage_daily" ADD CONSTRAINT "usage_daily_project_id_projects_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id");