"use client";
import { FC } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { ENVIRONMENTS, KEY_TYPES } from "@/shared/constants";
import { type CreateApiKey, useApiKeyCreateForm } from "../_hooks";

type ApiKeyCreateFormProps = {
  create: CreateApiKey;
};

export const ApiKeyCreateForm: FC<ApiKeyCreateFormProps> = ({ create }) => {
  const { form, onSubmit } = useApiKeyCreateForm(create);
  const { register, formState } = form;
  const nameError = formState.errors.name;

  return (
    <form
      onSubmit={onSubmit}
      aria-label="Create API key"
      aria-busy={create.isPending}
      noValidate
      className="flex flex-wrap items-end gap-2"
    >
      <Field data-invalid={!!nameError} className="w-64">
        <FieldLabel htmlFor="key-name">Name</FieldLabel>
        <Input
          {...register("name")}
          id="key-name"
          aria-required
          aria-invalid={!!nameError}
          aria-describedby={nameError ? "key-name-error" : undefined}
          placeholder="Backend server"
          autoComplete="off"
        />
        {nameError && <FieldError id="key-name-error" errors={[nameError]} />}
      </Field>

      <Field className="w-32">
        <FieldLabel htmlFor="key-env">Environment</FieldLabel>
        <NativeSelect {...register("environment")} id="key-env">
          {ENVIRONMENTS.map((env) => (
            <NativeSelectOption key={env} value={env}>
              {env}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>

      <Field className="w-32">
        <FieldLabel htmlFor="key-type">Type</FieldLabel>
        <NativeSelect {...register("type")} id="key-type">
          {KEY_TYPES.map((type) => (
            <NativeSelectOption key={type} value={type}>
              {type}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>

      <Button type="submit" disabled={create.isPending}>
        {create.isPending ? "Creating…" : "Create key"}
      </Button>
    </form>
  );
};
