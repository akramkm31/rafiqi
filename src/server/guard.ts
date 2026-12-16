import "server-only";
import { notFound, redirect } from "next/navigation";
import { decide, type Level, type Viewer } from "./auth/access";
import { getViewer } from "./auth/session";

/**
 * First line of every protected page and Server Action:
 *   const viewer = await requireAccess("verified");
 * With Cache Components, render the calling component inside <Suspense>.
 */
export async function requireAccess(level: Level): Promise<Viewer> {
  const viewer = await getViewer();
  const decision = decide(viewer, level);
  if (decision === "login") redirect("/connexion");
  if (decision === "verify") redirect("/inscription"); // becomes /verification with AUTH-06
  if (decision === "forbidden" || !viewer) notFound();
  return viewer;
}
