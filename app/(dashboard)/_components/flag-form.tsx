"use client";
import type { FC } from "react";
import { Controller } from "react-hook-form";
import { useFlagForm, type UseFlagFormParams } from "../_hooks";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ENVIRONMENTS } from "@/shared/constants";

type FlagFormProps = UseFlagFormParams;

export const FlagForm: FC<FlagFormProps> = (props) => {
  const { form, onSubmit, isEdit } = useFlagForm(props);
  const {
    register,
    control,
    formState: { errors, isSubmitting },
  } = form;

  const submitLabel = isSubmitting
    ? isEdit
      ? "Saving…"
      : "Creating…"
    : isEdit
      ? "Save"
      : "Create";

  return (
    <form
      onSubmit={onSubmit}
      aria-busy={isSubmitting}
      noValidate
      className="flex flex-col gap-4"
    >
      <FieldGroup>
        <Field data-invalid={!!errors.key}>
          <FieldLabel htmlFor="flag-key">Key</FieldLabel>
          <Input
            {...register("key")}
            id="flag-key"
            disabled={isEdit} // key is immutable in edit mode
            aria-invalid={!!errors.key}
            aria-describedby={
              errors.key ? "flag-key-hint flag-key-error" : "flag-key-hint"
            }
            placeholder="new-checkout"
            autoComplete="off"
          />
          <FieldDescription id="flag-key-hint">
            Lowercase letters, digits, hyphens and underscores.
          </FieldDescription>
          <FieldError id="flag-key-error" errors={[errors.key]} />
        </Field>

        <Field data-invalid={!!errors.description}>
          <FieldLabel htmlFor="flag-description">Description</FieldLabel>
          <Textarea
            {...register("description")}
            id="flag-description"
            aria-invalid={!!errors.description}
            aria-describedby={
              errors.description ? "flag-description-error" : undefined
            }
          />
          <FieldError
            id="flag-description-error"
            errors={[errors.description]}
          />
        </Field>

        {!isEdit && (
          <Field>
            <FieldLabel htmlFor="flag-env">Environment</FieldLabel>
            <NativeSelect {...register("environment")} id="flag-env">
              {ENVIRONMENTS.map((env) => (
                <NativeSelectOption key={env} value={env}>
                  {env}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
        )}

        <Controller
          name="rollout"
          control={control}
          render={({ field }) => (
            <Field>
              <FieldLabel id="flag-rollout-label">
                Rollout: <span className="tabular-nums">{field.value}%</span>
              </FieldLabel>
              <Slider
                aria-labelledby="flag-rollout-label"
                min={0}
                max={100}
                step={1}
                value={[field.value]}
                onValueChange={([n]) => field.onChange(n)}
              />
            </Field>
          )}
        />
        <Controller
          name="enabled"
          control={control}
          render={({ field }) => (
            <Field orientation="horizontal">
              <Switch
                checked={field.value}
                onCheckedChange={field.onChange}
                id="flag-enabled"
              />
              <FieldLabel htmlFor="flag-enabled">Enabled</FieldLabel>
            </Field>
          )}
        />
      </FieldGroup>
      <DialogFooter>
        <Button type="submit" disabled={isSubmitting}>
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
};
