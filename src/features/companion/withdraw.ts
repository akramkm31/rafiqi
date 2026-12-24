import { L } from "@/features/hub/kit";
import type { Lang } from "@/lib/types";

/** The posts this person published, with the token that deletes each one. */
export const MINE_KEY = "rafiqi.amitie.mine";

const STILL_ONLINE = L(
  "Ta demande d'amitié ou d'accueil n'a pas pu être retirée du site (connexion ou serveur). Si tu effaces maintenant, elle restera en ligne et tu ne pourras plus la supprimer. Effacer quand même ?",
  "Your friendship or welcome request could not be taken off the site (connection or server). If you erase now, it stays online and you can no longer delete it. Erase anyway?",
  "تعذّر سحب طلب الصداقة أو الاستقبال من الموقع (الاتصال أو الخادم). إذا مسحت الآن فسيبقى منشوراً ولن تستطيع حذفه. هل تمسح رغم ذلك؟",
);

/** Deletes published posts from the server. False when at least one may still be online. */
export async function withdrawPosts(raw: string | null | undefined): Promise<boolean> {
  let mine: { id: string; token: string }[];
  try {
    const v: unknown = JSON.parse(raw ?? "[]");
    mine = Array.isArray(v) ? v : [];
  } catch {
    return true; // unreadable: there is no token left to use
  }
  const gone = await Promise.all(mine.map(async ({ id, token }) => {
    try {
      const res = await fetch("/api/amitie", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "delete", id, token }), signal: AbortSignal.timeout(10_000),
      });
      return res.ok || res.status === 404;
    } catch (e) {
      console.error("amitie: could not withdraw a post", e);
      return false;
    }
  }));
  return gone.every(Boolean);
}

/** Before erasing the tokens: withdraws the posts, and asks when that failed. True when erasing may go on. */
export const readyToErase = async (lang: Lang, raw: string | null | undefined) =>
  (await withdrawPosts(raw)) || window.confirm(STILL_ONLINE[lang]);
