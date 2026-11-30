"use client";
import { FC } from "react";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableHead, TableRow } from "@/components/ui/table";
import { ENV_BADGE } from "@/shared/constants";
import type { ApiKey, KeyAction } from "../_types";
import { ApiKeyActions } from "./api-key-actions";
import { ApiKeyStatusBadge } from "./api-key-status-badge";
import { DateTime } from "./date-time";

type ApiKeyRowProps = {
  apiKey: ApiKey;
  rotate: KeyAction;
  revoke: KeyAction;
};

export const ApiKeyRow: FC<ApiKeyRowProps> = ({ apiKey, rotate, revoke }) => (
  <TableRow>
    <TableHead scope="row" className="font-normal">
      {apiKey.name}
    </TableHead>
    <TableCell>
      <Badge className={ENV_BADGE[apiKey.environment]}>
        {apiKey.environment}
      </Badge>
    </TableCell>
    <TableCell>
      <code>
        {apiKey.keyPrefix}
        <span aria-hidden="true">••••••••</span>
        <span className="sr-only">, rest of the key hidden</span>
      </code>
    </TableCell>
    <TableCell>
      <DateTime value={apiKey.createdAt} format="dd.MM.yyyy HH:mm" />
    </TableCell>
    <TableCell>
      <ApiKeyStatusBadge revokedAt={apiKey.revokedAt} />
    </TableCell>
    <TableCell>
      {!apiKey.revokedAt && (
        <ApiKeyActions apiKey={apiKey} rotate={rotate} revoke={revoke} />
      )}
    </TableCell>
  </TableRow>
);
