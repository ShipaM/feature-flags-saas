"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
  apiKeyFormSchema,
  type ApiKeyFormValues,
} from "@/shared/schemas/api-key-form";

export type CreateApiKey = {
  run: (values: ApiKeyFormValues) => Promise<unknown>;
  isPending: boolean;
};

export const useApiKeyCreateForm = (create: CreateApiKey) => {
  const form = useForm<ApiKeyFormValues>({
    resolver: zodResolver(apiKeyFormSchema),
    defaultValues: { name: "", environment: "dev", type: "server" },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await create.run(values);
      form.reset();
    } catch {
      // error toast already comes from onError
    }
  });

  return { form, onSubmit };
};
