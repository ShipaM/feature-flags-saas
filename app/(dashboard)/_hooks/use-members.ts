"use client";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc/client";

export const useMembers = () => {
  const trpc = useTRPC();

  const me = useQuery(trpc.me.queryOptions());
  const members = useQuery(trpc.member.list.queryOptions());

  // Wait for both queries so "(you)" and the editable selects appear together with the rows
  const loaded = me.data && members.data;

  return {
    members: loaded ? members.data : undefined, // undefined while loading
    meId: me.data?.id,
    isOwner: me.data?.role === "owner",
    isError: me.isError || members.isError,
  };
};
