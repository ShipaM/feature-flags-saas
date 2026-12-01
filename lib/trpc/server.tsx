import "server-only";

import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";
import { headers } from "next/headers";
import { cache } from "react";
import { createTRPCContext } from "@/server/trpc/context";
import { getCurrentSession } from "@/server/auth/session";
import { appRouter } from "@/server/trpc/router";
import { makeQueryClient } from "./query-client";

// One QueryClient per server request.
export const getQueryClient = cache(makeQueryClient);

// One context per request.
const createContext = cache(async () =>
  createTRPCContext({
    headers: await headers(),
    session: await getCurrentSession(),
  }),
);

export const trpc = createTRPCOptionsProxy({
  ctx: createContext,
  router: appRouter,
  queryClient: getQueryClient,
});

// Direct calls; results do not go into the TanStack Query cache.
export const caller = appRouter.createCaller(createContext);
