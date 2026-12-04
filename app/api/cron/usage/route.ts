import { createHash, timingSafeEqual } from "node:crypto";
import { flushUsage } from "@/server/billing/usage";
import { db } from "@/server/db";
import { projects } from "@/server/db/schema";

export const dynamic = "force-dynamic";

const digest = (value: string) => createHash("sha256").update(value).digest();

// Called once a day by Vercel Cron (see vercel.json). Closed unless CRON_SECRET is set
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqual(digest(given), digest(`Bearer ${secret}`))) {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    const ids = await db.select({ id: projects.id }).from(projects);
    const saved = await flushUsage(ids.map((p) => p.id));
    return Response.json({ saved });
  } catch (error) {
    console.error("[usage] cron failed:", (error as Error).message);
    return Response.json({ error: "internal_error" }, { status: 500 });
  }
}
