// Internal endpoint for Vercel Cron (see vercel.json). Not meant for people or SDKs.
import { TAGS } from "../tags";
import type { Paths } from "../types";

export const cronPaths: Paths = {
  "/api/cron/usage": {
    get: {
      operationId: "cronFlushUsage",
      summary: "Save usage counters from Redis to Postgres",
      tags: [TAGS.cron],
      description: [
        "Runs **once a day at 02:23 UTC** (`vercel.json` → `crons`).",
        "Moves the per-project flag read counters from Redis into the `usage_daily` table,",
        "so billing data survives a Redis restart.",
        "Closed (401) unless the environment variable `CRON_SECRET` is set",
        "and sent as `Authorization: Bearer <CRON_SECRET>`.",
        "The secret is compared in constant time.",
      ].join("\n"),
      externalDocs: {
        description: "Vercel Cron Jobs",
        url: "https://vercel.com/docs/cron-jobs",
      },
      security: [{ CronSecret: [] }],
      "x-internal": true,
      "x-schedule": "23 2 * * *",
      responses: {
        "200": {
          description: "Counters saved",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  saved: {
                    type: "integer",
                    minimum: 0,
                    description:
                      "How many (project, day) counters were written",
                  },
                },
                required: ["saved"],
              },
              example: { saved: 3 },
            },
          },
        },
        "401": {
          description: "Missing or wrong `CRON_SECRET` (plain text body)",
          content: {
            "text/plain": {
              schema: { type: "string", const: "Unauthorized" },
            },
          },
        },
        "500": {
          description: "Saving failed",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: { error: { const: "internal_error" } },
              },
              example: { error: "internal_error" },
            },
          },
        },
      },
    },
  },
};
