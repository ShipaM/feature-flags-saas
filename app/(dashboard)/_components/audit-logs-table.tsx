import { FC } from "react";
import {
  Table,
  TableBody,
  TableCaption,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { AuditLog } from "../_types";
import { AuditLogRow } from "./audit-log-row";
import { TableEmptyRow } from "./table-empty-row";
import { TableFrame } from "./table-frame";
import { TableSkeleton } from "./table-skeleton";

const COLUMNS = 5;

type AuditLogsTableProps = {
  rows: AuditLog[] | undefined;
  busy?: boolean;
  skeletonRows: number;
};

export const AuditLogsTable: FC<AuditLogsTableProps> = ({
  rows,
  busy = false,
  skeletonRows,
}) => {
  const loading = !rows || busy;

  return (
    <TableFrame>
      <Table aria-busy={loading}>
        <TableCaption className="sr-only">Audit log</TableCaption>
        <TableHeader className="bg-muted/50">
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col">Time</TableHead>
            <TableHead scope="col">Actor</TableHead>
            <TableHead scope="col">Action</TableHead>
            <TableHead scope="col">Entity</TableHead>
            <TableHead scope="col">Changes</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className={cn("transition-opacity", busy && "opacity-60")}>
          {!rows && <TableSkeleton columns={COLUMNS} rows={skeletonRows} />}
          {rows?.length === 0 && (
            <TableEmptyRow colSpan={COLUMNS}>No entries yet</TableEmptyRow>
          )}
          {rows?.map((r) => (
            <AuditLogRow key={r.id} log={r} />
          ))}
        </TableBody>
      </Table>
      <p role="status" className="sr-only">
        {loading ? "Loading audit log…" : ""}
      </p>
    </TableFrame>
  );
};
