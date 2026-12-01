import { FC } from "react";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { ACTION_BADGE } from "../_constants";
import type { AuditLog } from "../_types";
import { AuditLogActor } from "./audit-log-actor";
import { AuditLogChanges } from "./audit-log-changes";
import { DateTime } from "./date-time";

type AuditLogRowProps = {
  log: AuditLog;
};

export const AuditLogRow: FC<AuditLogRowProps> = ({ log }) => (
  <TableRow>
    <TableCell>
      <DateTime value={log.timestamp} format="dd.MM.yyyy HH:mm:ss" />
    </TableCell>
    <TableCell>
      <AuditLogActor log={log} />
    </TableCell>
    <TableCell>
      <Badge className={ACTION_BADGE[log.action]}>{log.action}</Badge>
    </TableCell>
    <TableCell>{log.entity}</TableCell>
    <TableCell>
      <AuditLogChanges before={log.before} after={log.after} />
    </TableCell>
  </TableRow>
);
