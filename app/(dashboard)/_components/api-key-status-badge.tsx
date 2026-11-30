import { FC } from "react";
import { Badge } from "@/components/ui/badge";
import { KEY_STATUS_BADGE } from "@/shared/constants";
import type { ApiKey } from "../_types";
import { DateTime } from "./date-time";

type ApiKeyStatusBadgeProps = {
  revokedAt: ApiKey["revokedAt"];
};

export const ApiKeyStatusBadge: FC<ApiKeyStatusBadgeProps> = ({ revokedAt }) => {
  if (!revokedAt) {
    return <Badge className={KEY_STATUS_BADGE.active}>Active</Badge>;
  }

  return (
    <Badge className={KEY_STATUS_BADGE.revoked}>
      Revoked <DateTime value={revokedAt} format="dd.MM.yyyy" />
    </Badge>
  );
};
