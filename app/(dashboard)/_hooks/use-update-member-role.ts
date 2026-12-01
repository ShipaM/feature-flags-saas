"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTRPC } from "@/lib/trpc/client";

// One instance per row, so each row tracks its own pending state
export const useUpdateMemberRole = () => {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  return useMutation(
    trpc.member.updateRole.mutationOptions({
      onSuccess: (member) => {
        toast.success(`Role updated for ${member.email}`);
        return queryClient.invalidateQueries(trpc.member.list.pathFilter());
      },
      onError: (e) => toast.error(e.message),
    }),
  );
};
