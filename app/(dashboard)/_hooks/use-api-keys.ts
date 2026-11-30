"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { useTRPC } from "@/lib/trpc/client";
import type { ApiKeyFormValues } from "@/shared/schemas/api-key-form";

type Secret = { name: string; key: string };

export const useApiKeys = (projectId: number) => {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [secret, setSecret] = useState<Secret | null>(null);

  const keys = useQuery(trpc.apiKeys.list.queryOptions({ projectId }));

  const refresh = () =>
    queryClient.invalidateQueries(trpc.apiKeys.list.pathFilter());
  const fail = (e: { message: string }) => toast.error(e.message);

  // create and rotate both hand back the plaintext key ONE time
  const showSecret = {
    onSuccess: (d: Secret) => {
      setSecret({ name: d.name, key: d.key });
      return refresh();
    },
    onError: fail,
  };
  const create = useMutation(trpc.apiKeys.create.mutationOptions(showSecret));
  const rotate = useMutation(trpc.apiKeys.rotate.mutationOptions(showSecret));
  const revoke = useMutation(
    trpc.apiKeys.revoke.mutationOptions({
      onSuccess: (d) => {
        toast.success(`Key "${d.name}" revoked`);
        return refresh();
      },
      onError: fail,
    }),
  );

  const closeSecret = () => {
    setSecret(null);
    create.reset(); // wipe the secret from TanStack Query's memory too
    rotate.reset();
  };

  return {
    keys: keys.data,
    create: {
      run: (values: ApiKeyFormValues) =>
        create.mutateAsync({ projectId, ...values }),
      isPending: create.isPending,
    },
    rotate: {
      run: (id: number) => rotate.mutate({ id }),
      isPending: rotate.isPending,
    },
    revoke: {
      run: (id: number) => revoke.mutate({ id }),
      isPending: revoke.isPending,
    },
    secret,
    closeSecret,
  };
};
