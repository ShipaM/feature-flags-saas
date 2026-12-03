import { hasRole } from "@/server/auth/roles";
import { getCurrentSession } from "@/server/auth/session";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import {
  CardSkeleton,
  InvitationsPanel,
  MembersTable,
  OrganizationCard,
} from "../_components";

export const metadata: Metadata = {
  title: "Settings",
  description: "Organization settings and members",
};

export default async function SettingsPage() {
  const session = await getCurrentSession();

  if (!session) redirect("/login");

  if (!hasRole(session.user.role, "admin")) notFound();

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-8">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <Suspense fallback={<CardSkeleton withContent />}>
        <OrganizationCard />
      </Suspense>
      <MembersTable />
      {session.user.role === "owner" && <InvitationsPanel />}
    </main>
  );
}
