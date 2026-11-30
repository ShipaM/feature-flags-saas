import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { hasRole } from "@/server/auth/roles";
import { getCurrentSession } from "@/server/auth/session";
import { ApiKeysPanel } from "../../../_components";
import { getProject } from "../get-project";

export async function generateMetadata(
  props: PageProps<"/projects/[projectId]/api-keys">,
): Promise<Metadata> {
  // Skip the lookup when the page will redirect or return 404 anyway
  const session = await getCurrentSession();

  if (!session || !hasRole(session.user.role, "admin")) {
    return { title: "API keys" };
  }

  const { projectId } = await props.params;
  const project = await getProject(projectId);

  return {
    title: project ? `API keys · ${project.name}` : "API keys",
    description: project ? `API keys of ${project.name}` : undefined,
  };
}

export default async function ApiKeysPage(
  props: PageProps<"/projects/[projectId]/api-keys">,
) {
  const session = await getCurrentSession();

  if (!session) redirect("/login");

  if (!hasRole(session.user.role, "admin")) notFound();

  const { projectId } = await props.params;

  const project = await getProject(projectId);

  if (!project) notFound();

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-8">
      <h1 className="text-2xl font-semibold">API keys · {project.name}</h1>
      <ApiKeysPanel projectId={project.id} />
    </main>
  );
}
