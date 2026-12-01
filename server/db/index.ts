// Scripts outside Next.js and tests should import "./client" directly,
// because this guard throws when it runs outside the Next.js build.
import "server-only";

export { db } from "./client";
