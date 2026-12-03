"use client";
import { useActionState, useSyncExternalStore } from "react";
import { User } from "lucide-react";
import { acceptInviteAction } from "@/app/(auth)/invite/action";
import { AuthCard } from "./auth-card";
import { AuthFooterLink } from "./auth-footer-link";
import { FormError } from "./form-error";
import { IconField } from "./icon-field";
import { PasswordField } from "./password-field";
import { SubmitButton } from "./submit-button";
import { useFieldError } from "../hooks";

const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

export const InviteForm = () => {
  // The token sits after "#": browsers never send that part to the server, so it stays out of access logs
  const token = useSyncExternalStore(
    subscribe,
    () => window.location.hash.slice(1),
    () => "",
  );
  const [state, formAction, isPending] = useActionState(
    acceptInviteAction,
    null,
  );
  const { errorId, errorProps } = useFieldError(state?.error);

  return (
    <AuthCard
      title="Join your team"
      description="Set your name and password to accept the invitation"
      action={formAction}
      pending={isPending}
      footer={
        <AuthFooterLink
          text="Already have an account?"
          href="/login"
          label="Sign in"
        />
      }
    >
      <input type="hidden" name="token" value={token} />
      <IconField
        icon={User}
        label="Your name"
        name="name"
        autoComplete="name"
        placeholder="Jane Doe"
        maxLength={255}
        defaultValue={state?.name}
        {...errorProps}
      />
      <PasswordField
        autoComplete="new-password"
        placeholder="At least 12 characters"
        minLength={12}
        maxLength={128}
        {...errorProps}
      />
      <FormError id={errorId} message={state?.error} />
      <SubmitButton pendingLabel="Joining…">Accept invitation</SubmitButton>
    </AuthCard>
  );
};
