"use client";
import { FC } from "react";
import {
  Table,
  TableBody,
  TableCaption,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useMembers } from "../_hooks";
import { MemberRow } from "./member-row";
import { TableEmptyRow } from "./table-empty-row";
import { TableFrame } from "./table-frame";
import { TableSkeleton } from "./table-skeleton";

const COLUMNS = 4;

export const MembersTable: FC = () => {
  const { members, meId, isOwner, isError } = useMembers();

  const loading = !members && !isError;

  return (
    <TableFrame>
      <Table aria-busy={loading}>
        <TableCaption className="sr-only">Organization members</TableCaption>
        <TableHeader className="bg-muted/50">
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col">Email</TableHead>
            <TableHead scope="col">Name</TableHead>
            <TableHead scope="col">Role</TableHead>
            <TableHead scope="col">Joined</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading && <TableSkeleton columns={COLUMNS} />}
          {isError && (
            <TableEmptyRow colSpan={COLUMNS}>
              Could not load members. Try reloading the page.
            </TableEmptyRow>
          )}
          {members?.length === 0 && (
            <TableEmptyRow colSpan={COLUMNS}>No members yet</TableEmptyRow>
          )}
          {members?.map((m) => (
            <MemberRow
              key={m.id}
              member={m}
              isMe={m.id === meId}
              canEdit={isOwner}
            />
          ))}
        </TableBody>
      </Table>
      {/* Always rendered so the live region exists before its text changes; aria-busy alone is rarely announced */}
      <p role="status" className="sr-only">
        {loading ? "Loading members…" : ""}
      </p>
    </TableFrame>
  );
};
