"use client";
import type { Environment } from "@/shared/types";
import {
  Table,
  TableBody,
  TableCaption,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FC } from "react";
import type { Flag } from "../_types";
import { FlagRow } from "./flag-row";
import { TableEmptyRow } from "./table-empty-row";
import { TableFrame } from "./table-frame";
import { TableSkeleton } from "./table-skeleton";

type FlagTableProps = {
  flags: Flag[] | undefined; // undefined while the list is loading
  environment: Environment;
  canEdit: boolean;
  skeletonRows: number; // matches perPage so the layout does not jump when data arrives
};

export const FlagTable: FC<FlagTableProps> = ({
  flags,
  environment,
  canEdit,
  skeletonRows,
}) => {
  const columns = canEdit ? 6 : 5;

  return (
    <TableFrame>
      <Table aria-busy={!flags}>
        <TableCaption className="sr-only">Flags in {environment}</TableCaption>
        <TableHeader className="bg-muted/50">
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col">Key</TableHead>
            <TableHead scope="col">Description</TableHead>
            <TableHead scope="col">Enabled</TableHead>
            <TableHead scope="col">Rollout</TableHead>
            <TableHead scope="col">Environment</TableHead>
            {canEdit && (
              <TableHead scope="col">
                <span className="sr-only">Actions</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {!flags && <TableSkeleton columns={columns} rows={skeletonRows} />}
          {flags?.length === 0 && (
            <TableEmptyRow colSpan={columns}>
              No flags in {environment}
            </TableEmptyRow>
          )}
          {flags?.map((flag) => (
            <FlagRow key={flag.id} flag={flag} canEdit={canEdit} />
          ))}
        </TableBody>
      </Table>
      {/* Always rendered so the live region exists before its text changes; aria-busy alone is rarely announced */}
      <p role="status" className="sr-only">
        {flags ? "" : "Loading flags…"}
      </p>
    </TableFrame>
  );
};
