import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { hasRole } from "@/server/auth/roles";
import { getCurrentSession } from "@/server/auth/session";
import { UsagePanel } from "../_components";

export const metadata: Metadata = {
  title: "Usage & billing",
  description: "Flag read requests of your organization",
};

export default async function UsagePage() {
  const session = await getCurrentSession();

  if (!session) redirect("/login");

  if (!hasRole(session.user.role, "owner")) notFound();

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-8">
      <h1 className="text-2xl font-semibold">Usage & billing</h1>
      <UsagePanel />
    </main>
  );
}
