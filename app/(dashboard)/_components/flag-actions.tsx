"use client";
import { FC } from "react";
import { Loader2, Pencil, Trash2 } from "lucide-react";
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
import type { Flag } from "../_types";
import { FlagCopyDialog } from "./flag-copy-dialog";
import { FlagDialog } from "./flag-dialog";

type FlagActionsProps = {
  flag: Flag;
  deleting: boolean;
  onDelete: () => void;
};

export const FlagActions: FC<FlagActionsProps> = ({
  flag,
  deleting,
  onDelete,
}) => (
  <div className="flex items-center justify-end gap-1">
    <FlagDialog
      projectId={flag.projectId}
      environment={flag.environment}
      flag={flag}
      trigger={
        <Button
          size="icon-sm"
          variant="outline"
          aria-label={`Edit ${flag.key}`}
          title="Edit"
        >
          <Pencil />
        </Button>
      }
    />
    <FlagCopyDialog flag={flag} />
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          size="icon-sm"
          variant="destructive"
          disabled={deleting}
          aria-label={`Delete ${flag.key}`}
          title="Delete"
        >
          {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete flag {flag.key}?</AlertDialogTitle>
          <AlertDialogDescription>
            The flag will be removed from {flag.environment}. Clients requesting
            it will no longer receive it. This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onDelete}>
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
);
