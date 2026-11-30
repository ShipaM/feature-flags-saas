"use client";
import { FC } from "react";
import type { ApiKey, KeyAction } from "../_types";
import { ConfirmButton } from "./confirm-button";

type ApiKeyActionsProps = {
  apiKey: ApiKey;
  rotate: KeyAction;
  revoke: KeyAction;
};

export const ApiKeyActions: FC<ApiKeyActionsProps> = ({
  apiKey,
  rotate,
  revoke,
}) => (
  <div className="flex justify-end gap-2">
    <ConfirmButton
      label="Rotate"
      ariaLabel={`Rotate key ${apiKey.name}`}
      title={`Rotate "${apiKey.name}"?`}
      text="A new key is issued. The old key stops working immediately."
      disabled={rotate.isPending}
      onConfirm={() => rotate.run(apiKey.id)}
    />
    <ConfirmButton
      label="Revoke"
      ariaLabel={`Revoke key ${apiKey.name}`}
      destructive
      title={`Revoke "${apiKey.name}"?`}
      text="Clients using this key will get 401. This cannot be undone."
      disabled={revoke.isPending}
      onConfirm={() => revoke.run(apiKey.id)}
    />
  </div>
);
