"use client";
import { FC, useId, useState } from "react";
import { Copy, Loader2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { ENVIRONMENTS } from "@/shared/constants";
import type { Environment } from "@/shared/types";
import { useFlagMutations } from "../_hooks";
import type { Flag } from "../_types";

type FlagCopyDialogProps = {
  flag: Flag;
};

export const FlagCopyDialog: FC<FlagCopyDialogProps> = ({ flag }) => {
  const { copy } = useFlagMutations();
  const selectId = useId();

  // Every environment except the flag's own one
  const targets = ENVIRONMENTS.filter((env) => env !== flag.environment);
  const [target, setTarget] = useState<Environment>(targets[0]);

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          size="icon-sm"
          variant="outline"
          disabled={copy.isPending}
          aria-label={`Copy ${flag.key} to another environment`}
          title="Copy to environment"
        >
          {copy.isPending ? <Loader2 className="animate-spin" /> : <Copy />}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Copy flag {flag.key}?</AlertDialogTitle>
          <AlertDialogDescription>
            If the flag exists in {target}, its state, rollout and description
            will be overwritten.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Field>
          <FieldLabel htmlFor={selectId}>Target environment</FieldLabel>
          <NativeSelect
            id={selectId}
            value={target}
            onChange={(e) => setTarget(e.target.value as Environment)}
          >
            {targets.map((env) => (
              <NativeSelectOption key={env} value={env}>
                {env}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant={target === "prod" ? "destructive" : "default"}
            onClick={() =>
              copy.mutate({ id: flag.id, targetEnvironment: target })
            }
          >
            Copy
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
