import "server-only";
import { listMembers } from "@/server/desk/members";
import { hasStore, store } from "./store";

/** Every hour: what is too old, what belongs to nobody any more, what a withdrawn consent covered, older keys. */
export async function maintainRafiqi(now = new Date()): Promise<void> {
  if (!hasStore()) return;
  const s = store();
  await s.expire(now);
  const members = new Map((await listMembers()).map((m) => [m.id, m]));
  // An empty list is more likely a data folder that is missing than a school without students: erase nothing then.
  if (members.size) for (const owner of await s.owners()) {
    const m = members.get(owner);
    if (!m) await s.eraseOwner(owner);
    // Only a clear no. An answer to an older text is asked again first.
    else if (m.consents?.rafiqi_personnalisation?.granted === false) await s.states.erase(owner);
  }
  await s.reseal();
}
