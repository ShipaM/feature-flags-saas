import type { Metadata } from "next";
import { SignupForm } from "../_components";

export const metadata: Metadata = {
  title: "Sign up",
  description: "Create an organization and start managing feature flags",
};

export default function SignupPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <SignupForm />
    </main>
  );
}
