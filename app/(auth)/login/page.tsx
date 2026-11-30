import type { Metadata } from "next";
import { LoginForm } from "../_components";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to manage your feature flags",
};

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <LoginForm />
    </main>
  );
}
