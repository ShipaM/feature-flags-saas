import { redis } from "@/server/cache/redis";

// The client has no offline queue: a command sent before the connection is up fails at
// once. Tests that talk to Redis directly wait here first.
export async function waitForRedis() {
  if (redis.status !== "ready") {
    await new Promise((done) => redis.once("ready", done));
  }
}
