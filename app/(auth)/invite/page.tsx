import type { Metadata } from "next";
import { InviteForm } from "../_components/invite-form";

export const metadata: Metadata = {
  title: "Accept invitation",
  description: "Join an organization",
};

export default function InvitePage() {
  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <InviteForm />
    </main>
  );
}
