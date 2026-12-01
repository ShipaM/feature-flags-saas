import { FC } from "react";
import type { AuditLog } from "../_types";

type AuditLogActorProps = {
  log: Pick<AuditLog, "actorId" | "actorName" | "actorEmail">;
};

// Name and email of who made the change; the id alone if the user no longer exists
export const AuditLogActor: FC<AuditLogActorProps> = ({ log }) =>
  log.actorName ? (
    <>
      <div>{log.actorName}</div>
      <div className="text-xs text-muted-foreground">{log.actorEmail}</div>
    </>
  ) : (
    `user #${log.actorId}`
  );
