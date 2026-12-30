import { connection } from "next/server";
import { Denied, enter, failure, reply } from "@/server/rafiqi/gateway";
import { readyGuides } from "@/server/rafiqi/guides";

/** All the checked answers at once: which question the student opens stays on their device. No AI is involved. */
export async function GET(request: Request) {
  await connection();
  try {
    await enter(request, "guides");
    const lang = new URL(request.url).searchParams.get("lang");
    if (lang !== "fr" && lang !== "en" && lang !== "ar") throw new Denied("validation", 400);
    return reply({ guides: readyGuides(lang) });
  } catch (e) { return failure(e); }
}
