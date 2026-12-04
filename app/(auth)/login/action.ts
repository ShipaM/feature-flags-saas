"use server";
import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/server/auth/config";

export type LoginState = { error?: string; email?: string };

export async function loginAction(
  _prev: LoginState | null,
  formData: FormData,
): Promise<LoginState> {
  const email = formData.get("email")?.toString().trim().toLowerCase() ?? "";
  const password = formData.get("password")?.toString() ?? "";

  if (!email || !password) {
    return { error: "Enter email and password", email };
  }

  try {
    await auth.api.signInEmail({
      body: { email, password },
      headers: await headers(),
    });
  } catch (error) {
    if (error instanceof APIError) {
      return {
        error:
          error.status === "UNAUTHORIZED"
            ? "Invalid email or password"
            : error.status === "TOO_MANY_REQUESTS"
              ? "Too many sign-in attempts. Try again in 15 minutes."
              : "Something went wrong, please try again",
        email,
      };
    }
    throw error;
  }

  redirect("/");
}
