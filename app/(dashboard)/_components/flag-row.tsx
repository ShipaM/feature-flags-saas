"use client";
import { FC } from "react";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableHead, TableRow } from "@/components/ui/table";
import { ENV_BADGE } from "@/shared/constants";
import { useFlagMutations } from "../_hooks";
import type { Flag } from "../_types";
import { FlagActions } from "./flag-actions";
import { FlagToggle } from "./flag-toggle";
import { RolloutSlider } from "./rollout-slider";

export type FlagRowProps = {
  flag: Flag;
  canEdit: boolean;
};

export const FlagRow: FC<FlagRowProps> = ({ flag, canEdit }) => {
  const { setEnabled, setRollout, remove } = useFlagMutations();

  // While pending, show the value the user picked: the refetched flag can land
  // in the cache before the mutation settles, and !flag.enabled would flip back
  const enabled = setEnabled.isPending
    ? setEnabled.variables.enabled
    : flag.enabled;

  return (
    <TableRow>
      <TableHead scope="row" className="font-normal">
        <code>{flag.key}</code>
      </TableHead>
      <TableCell className="text-muted-foreground">
        {flag.description ?? "—"}
      </TableCell>
      <TableCell>
        <FlagToggle
          flagKey={flag.key}
          checked={enabled}
          canEdit={canEdit}
          pending={setEnabled.isPending}
          onChange={(checked) =>
            setEnabled.mutate({ id: flag.id, enabled: checked })
          }
        />
      </TableCell>
      <TableCell>
        <RolloutSlider
          label={`Rollout for ${flag.key}`}
          rollout={flag.rollout}
          disabled={!canEdit || setRollout.isPending}
          onCommit={(rollout) =>
            setRollout.mutateAsync({ id: flag.id, rollout })
          }
        />
      </TableCell>
      <TableCell>
        <Badge className={ENV_BADGE[flag.environment]}>
          {flag.environment}
        </Badge>
      </TableCell>
      {canEdit && (
        <TableCell>
          <FlagActions
            flag={flag}
            deleting={remove.isPending}
            onDelete={() => remove.mutate({ id: flag.id })}
          />
        </TableCell>
      )}
    </TableRow>
  );
};
