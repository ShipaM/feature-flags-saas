"use client";
import { FC } from "react";
import { Switch } from "@/components/ui/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type FlagToggleProps = {
  flagKey: string;
  checked: boolean;
  canEdit: boolean;
  pending: boolean;
  onChange: (checked: boolean) => void;
};

export const FlagToggle: FC<FlagToggleProps> = ({
  flagKey,
  checked,
  canEdit,
  pending,
  onChange,
}) => {
  const toggle = (
    <Switch
      checked={checked}
      disabled={!canEdit || pending}
      onCheckedChange={onChange}
      aria-label={`Toggle ${flagKey}`}
    />
  );

  if (canEdit) return toggle;

  return (
    <Tooltip>
      {/* Disabled buttons get no pointer events, so the wrapper is the trigger */}
      <TooltipTrigger asChild>
        <span tabIndex={0} className="inline-flex">
          {toggle}
        </span>
      </TooltipTrigger>
      <TooltipContent>Only admins and owners can toggle flags</TooltipContent>
    </Tooltip>
  );
};
