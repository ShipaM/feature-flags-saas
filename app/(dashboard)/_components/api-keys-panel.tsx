"use client";
import { FC } from "react";
import { useApiKeys } from "../_hooks";
import { ApiKeyCreateForm } from "./api-key-create-form";
import { ApiKeysTable } from "./api-keys-table";
import { SecretKeyDialog } from "./secret-key-dialog";

type ApiKeysPanelProps = {
  projectId: number;
};

export const ApiKeysPanel: FC<ApiKeysPanelProps> = ({ projectId }) => {
  const { keys, create, rotate, revoke, secret, closeSecret } =
    useApiKeys(projectId);

  return (
    <div className="flex flex-col gap-4">
      <ApiKeyCreateForm create={create} />
      <ApiKeysTable keys={keys} rotate={rotate} revoke={revoke} />
      <SecretKeyDialog secret={secret} onClose={closeSecret} />
    </div>
  );
};
