import { FC } from "react";
import type { Json } from "../_types";
import { changedFields, show } from "../_utils";

type AuditLogChangesProps = {
  before: Json;
  after: Json;
};

// Collapsible list of changed fields; a dash when nothing meaningful changed
export const AuditLogChanges: FC<AuditLogChangesProps> = ({ before, after }) => {
  const changes = changedFields(before, after);

  if (changes.length === 0) {
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <details>
      <summary className="cursor-pointer">Changes</summary>
      <ul>
        {changes.map((c) => (
          <li key={c.field}>
            <code>{c.field}</code>: {show(c.from)} → {show(c.to)}
          </li>
        ))}
      </ul>
    </details>
  );
};
