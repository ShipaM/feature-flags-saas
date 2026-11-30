import "server-only";
import { TRPCError } from "@trpc/server";
import { cache } from "react";
import { caller } from "@/lib/trpc/server";

export const getProject = cache(async (projectId: string) => {
  const id = Number(projectId);

  if (!Number.isInteger(id) || id <= 0) return null;

  return caller.project.byId({ id }).catch((e: unknown) => {
    if (e instanceof TRPCError && e.code === "NOT_FOUND") return null;
    throw e;
  });
});
