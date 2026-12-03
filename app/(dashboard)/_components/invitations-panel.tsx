"use client";
import { FC, FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { useTRPC } from "@/lib/trpc/client";
import { INVITABLE_ROLES } from "@/shared/schemas/invitation";

type Role = (typeof INVITABLE_ROLES)[number];

export const InvitationsPanel: FC = () => {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("developer");
  const [link, setLink] = useState<string | null>(null);

  const list = useQuery(trpc.invitation.list.queryOptions());
  const refresh = () =>
    queryClient.invalidateQueries(trpc.invitation.list.pathFilter());
  const fail = (e: { message: string }) => toast.error(e.message);

  const create = useMutation(
    trpc.invitation.create.mutationOptions({
      onSuccess: (d) => {
        setLink(`${window.location.origin}/invite#${d.token}`);
        setEmail("");
        return refresh();
      },
      onError: fail,
    }),
  );
  const revoke = useMutation(
    trpc.invitation.revoke.mutationOptions({
      onSuccess: () => {
        toast.success("Invitation revoked");
        setLink(null);
        return refresh();
      },
      onError: fail,
    }),
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate({ email, role });
  };

  return (
    <section aria-labelledby="invite-title" className="flex flex-col gap-3">
      <h2 id="invite-title" className="text-lg font-semibold">
        Invitations
      </h2>
      <form onSubmit={submit} className="flex flex-wrap gap-2">
        <Input
          type="email"
          required
          aria-label="Email to invite"
          placeholder="teammate@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-64"
        />
        <NativeSelect
          aria-label="Role"
          value={role}
          onChange={(e) => setRole(e.target.value as Role)}
        >
          {INVITABLE_ROLES.map((r) => (
            <NativeSelectOption key={r} value={r}>
              {r}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Button type="submit" disabled={create.isPending}>
          Create invite link
        </Button>
      </form>
      {link && (
        <div role="status" className="rounded-md bg-muted p-3 text-sm">
          <p>Copy this link now, it is shown only once. It works for 7 days.</p>
          <code className="break-all">{link}</code>
        </div>
      )}
      <ul className="flex flex-col gap-2">
        {list.data?.map((i) => (
          <li
            key={i.id}
            className="flex items-center justify-between gap-2 text-sm"
          >
            <span>
              {i.email} · {i.role}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={revoke.isPending}
              aria-label={`Revoke invitation for ${i.email}`}
              onClick={() => revoke.mutate({ id: i.id })}
            >
              Revoke
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
};
