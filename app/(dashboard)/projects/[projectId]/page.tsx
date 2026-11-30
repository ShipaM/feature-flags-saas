import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCurrentSession } from "@/server/auth/session";
import { FlagList } from "../../_components";
import Link from "next/link";
import { hasRole } from "@/server/auth/roles";
import { getProject } from "./get-project";

export async function generateMetadata(
  props: PageProps<"/projects/[projectId]">,
): Promise<Metadata> {
  // Without a session byId throws UNAUTHORIZED, so let the page redirect to /login
  const session = await getCurrentSession();

  if (!session) return { title: "Project" };

  const { projectId } = await props.params;
  const project = await getProject(projectId);

  return {
    title: project?.name ?? "Project",
    description: project ? `Feature flags of ${project.name}` : undefined,
  };
}

export default async function ProjectFlagsPage(
  props: PageProps<"/projects/[projectId]">,
) {
  // Cached per request, shared with the layout and the tRPC caller
  const session = await getCurrentSession();

  if (!session) redirect("/login");

  const { projectId } = await props.params;

  const project = await getProject(projectId);

  if (!project) notFound();

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{project.name}</h1>
        {/* The page itself needs "admin", so we hide the link from lower roles */}
        {hasRole(session.user.role, "admin") && (
          <Link
            href={`/projects/${project.id}/api-keys`}
            className="text-sm hover:underline"
          >
            API keys →
          </Link>
        )}
      </div>
      <FlagList projectId={project.id} initialRole={session.user.role} />
    </main>
  );
}
