"use client";
import { FC } from "react";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { TableCell, TableHead, TableRow } from "@/components/ui/table";
import type { Role } from "@/server/auth/roles";
import { ROLE_LABEL, ROLES } from "@/shared/constants";
import { useUpdateMemberRole } from "../_hooks";
import type { Member } from "../_types";
import { DateTime } from "./date-time";

type MemberRowProps = {
  member: Member;
  isMe: boolean;
  canEdit: boolean;
};

export const MemberRow: FC<MemberRowProps> = ({ member, isMe, canEdit }) => {
  const updateRole = useUpdateMemberRole();

  // While pending, show the role the user picked instead of snapping back to the old one
  const role = updateRole.isPending ? updateRole.variables.role : member.role;

  return (
    <TableRow>
      <TableHead scope="row" className="font-normal">
        {member.email}
        {isMe && <span className="text-muted-foreground"> (you)</span>}
      </TableHead>
      <TableCell>{member.name}</TableCell>
      <TableCell>
        {/* Only the owner edits, and never their own row (the server forbids it too).
            Read-only roles are plain text: a disabled select is skipped by keyboard
            and screen reader users and looks broken without explaining why */}
        {canEdit && !isMe ? (
          <NativeSelect
            size="sm"
            aria-label={`Role for ${member.email}`}
            value={role}
            disabled={updateRole.isPending}
            onChange={(e) =>
              updateRole.mutate({ id: member.id, role: e.target.value as Role })
            }
          >
            {ROLES.map((r) => (
              <NativeSelectOption key={r} value={r}>
                {ROLE_LABEL[r]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        ) : (
          ROLE_LABEL[member.role]
        )}
      </TableCell>
      <TableCell>
        <DateTime value={member.createdAt} format="dd.MM.yyyy" />
      </TableCell>
    </TableRow>
  );
};
